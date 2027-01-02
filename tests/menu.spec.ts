import { expect, test, type Page } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";
import { openMenu } from "./menu.ts";

test.use({ viewport: { width: 390, height: 800 }, locale: "ja-JP" });

const PAGES = ["/", "/about/", "/talks/", "/posts/"];

const drawer = (page: Page) => page.locator(".kj-drawer");
const opener = (page: Page) => page.getByRole("button", { name: "メニューを開く" });
const closer = (page: Page) => page.getByRole("button", { name: "メニューを閉じる" });

for (const path of PAGES) {
  test(`スクロールしても開けて、画面をふさぐ ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(drawer(page)).toBeHidden();
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const before = await opener(page).boundingBox();
    await opener(page).click();
    await expect(closer(page)).toBeFocused();
    await expect(page.getByRole("link")).toHaveText(["Home", "Profile", "Talks", "Posts"]);
    expect(await drawer(page).boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 800 });
    await expect.poll(() => drawer(page).evaluate((el) =>
      el.getAnimations({ subtree: true }).filter(({ playState }) => playState !== "finished").length)).toBe(0);
    const plates = await page.locator(".kj-drawer > i").evaluateAll((els) =>
      els.map((el) => el.getBoundingClientRect()).map(({ left, right, top, bottom }) => [left, right, top, bottom]));
    expect(plates[0][0]).toBe(0);
    expect(plates[1][0]).toBeLessThanOrEqual(plates[0][1]);
    expect(plates[2][0]).toBeLessThanOrEqual(plates[1][1]);
    expect(plates[2][1]).toBeGreaterThanOrEqual(390);
    for (const [, , top, bottom] of plates) expect([top, bottom]).toEqual([0, 800]);
    expect(await closer(page).boundingBox()).toEqual(before);
  });
}

test("Esc と閉じる印で閉じ、選んでいた所に戻る", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const close of [() => page.keyboard.press("Escape"), () => closer(page).click()]) {
    await opener(page).click();
    await expect(closer(page)).toBeVisible();
    await close();
    await expect(drawer(page)).toBeHidden();
    await expect(opener(page)).toBeFocused();
  }
});

test("開いている間は、後ろのリンクを選べない", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await openMenu(page);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => {
      const { activeElement } = document;
      return activeElement === document.body || activeElement === document.documentElement
        || Boolean(activeElement?.closest(".kj-drawer"));
    })).toBe(true);
  }
});

test("ページを移ると閉じていて、戻っても開いていない", async ({ page }) => {
  for (const name of ["Talks", "Posts"]) {
    await page.goto("/");
    await openMenu(page);
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${name.toLowerCase()}/$`));
    await expect(page.locator(".kj-drawer:popover-open")).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.locator(".kj-drawer:popover-open")).toHaveCount(0);
  }
});

test("横長の画面では、印を出さず1行に並べる", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(opener(page)).toHaveCount(0);
  await expect(closer(page)).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "メニュー" })).toBeVisible();
});

test("JavaScript が無くても開く", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 800 } });
  const page = await context.newPage();
  await page.goto("/");
  await opener(page).click();
  await expect(page.getByRole("link", { name: "Talks", exact: true })).toBeVisible();
  await context.close();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe: 開いたメニュー ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await page.goto("/");
    await openMenu(page);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target.join(" ")) }))).toEqual([]);
  });
}
