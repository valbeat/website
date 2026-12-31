// 記事の写真。続けて書くと横に並び、空の行で分けると1枚ずつ中央に出る。押すと画面いっぱいに開く。
import { readdirSync } from "node:fs";
import { type Locator, expect, test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

const ARTICLE = "/posts/sample-article/";

test.use({
  baseURL: "http://localhost:8001",
  locale: "ja-JP",
  contextOptions: { reducedMotion: "reduce" },
});

/** 公開する記事のうち、写真がある物 */
const articles = readdirSync("src/content/posts", { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && readdirSync(`src/content/posts/${entry.name}`).includes("images"))
  .map((entry) => entry.name);

const boxes = (images: Locator) =>
  images.evaluateAll((els) =>
    els.map((el) => {
      const { left, right, top, width, height } = el.getBoundingClientRect();
      return { left, right, top, width, height };
    }),
  );

test("書き方のとおりに、列に分かれる", async ({ page }) => {
  await page.goto(ARTICLE);
  const rows = await page
    .locator(".kj-photo-row")
    .evaluateAll((els) => els.map((el) => el.querySelectorAll("figure").length));
  expect(rows).toEqual([1, 1, 1, 2, 3, 2, 2]);
  await expect(page.locator(".kj-photos")).toHaveCount(6);
});

test("同じ列の写真は、縦横が混ざっても高さがそろう", async ({ page }) => {
  await page.goto(ARTICLE);
  const column = (await page.locator(".kj-prose").boundingBox())!;
  for (const row of await page.locator(".kj-photo-row").all()) {
    const items = await boxes(row.locator("figure > button img"));
    for (const item of items) {
      expect(Math.abs(item.height - items[0].height)).toBeLessThan(1);
      expect(Math.abs(item.top - items[0].top)).toBeLessThan(1);
    }
    const left = items[0].left - column.x;
    const right = column.x + column.width - items.at(-1)!.right;
    expect(left).toBeGreaterThan(-1);
    expect(Math.abs(left - right)).toBeLessThan(1);
  }
});

test("写真の高さは、画面の6割までにする", async ({ page }) => {
  await page.goto(ARTICLE);
  const limit = page.viewportSize()!.height * 0.6;
  for (const { height } of await boxes(page.locator(".kj-photo > button img"))) {
    expect(height).toBeLessThanOrEqual(limit + 1);
  }
});

test("一言は、写真の下の中央に出る", async ({ page }) => {
  await page.goto(ARTICLE);
  const photo = page.locator(".kj-photo", { hasText: "縦長が1枚" });
  await expect(photo.locator("figcaption")).toHaveText("縦長が1枚");
  await expect(photo.locator("figcaption")).toHaveCSS("text-align", "center");
  await expect(photo.locator("img").first()).not.toHaveAttribute("title");
});

for (const javaScriptEnabled of [true, false]) {
  test(`押すと画面いっぱいに開き、もう一度押すか Esc で閉じる（JavaScript: ${javaScriptEnabled}）`, async ({
    browser,
  }, testInfo) => {
    const context = await browser.newContext({
      baseURL: "http://localhost:8001",
      javaScriptEnabled,
      viewport: testInfo.project.use.viewport,
    });
    const page = await context.newPage();
    await page.goto(ARTICLE);
    const open = page.getByRole("button", { name: "縦に並んだ灰色の丸" });
    const zoom = page.getByRole("dialog", { name: "縦に並んだ灰色の丸" });
    await expect(zoom).toBeHidden();

    await open.click();
    await expect(zoom).toBeVisible();
    const { width, height } = page.viewportSize()!;
    const box = (await zoom.boundingBox())!;
    expect(box).toMatchObject({ x: 0, y: 0, height });
    // スクロールバーの幅は空けておく。ページが横にずれない
    expect(width - box.width).toBeLessThan(20);
    await expect(zoom.getByRole("button", { name: "閉じる" })).toBeFocused();
    // 後ろのリンクやボタンへは移らない
    await expect(page.locator(".kj-photo > button:visible")).toHaveCount(0);
    for (const key of ["Tab", "Shift+Tab"]) {
      await page.keyboard.press(key);
      const outside = await page
        .locator(":focus")
        .evaluateAll((els) => els.filter((el) => !el.closest(".kj-zoom")).map((el) => el.outerHTML.slice(0, 200)));
      expect(outside, key).toEqual([]);
    }
    await expect
      .poll(() => zoom.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await page.screenshot({ path: `current-screenshots/photo-zoom-${testInfo.project.name}.png` });
    await zoom.getByRole("button", { name: "閉じる" }).click();
    await expect(zoom).toBeHidden();

    await open.click();
    await expect(zoom).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(zoom).toBeHidden();
    await expect(open).toBeFocused();
    await context.close();
  });
}

test("axe: 写真を開いた時", async ({ page }) => {
  await page.goto(ARTICLE);
  await page.getByRole("button", { name: "縦に並んだ灰色の丸" }).click();
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  expect(violations.map(({ id, nodes }) => ({ id, html: nodes.map((node) => node.html) }))).toEqual([]);
});

for (const id of articles) {
  test(`${id}: 写真が読み込まれ、横にはみ出さない`, async ({ page }, testInfo) => {
    await page.goto(`http://localhost:8000/posts/${id}/`);
    const photos = page.locator(".kj-photos");
    for (const image of await photos.locator(".kj-photo > button img").all()) {
      await image.scrollIntoViewIfNeeded();
      await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    }
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await photos.first().evaluate((el) => el.scrollIntoView({ block: "center" }));
    await page.screenshot({ path: `current-screenshots/photos-${id}-${testInfo.project.name}.png` });
  });
}
