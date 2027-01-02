import { expect, test } from "@playwright/test";
import { openMenu } from "./menu.ts";
import { AxeBuilder } from "@axe-core/playwright";

const ARTICLE = "/posts/sample-article/";

test.use({
  baseURL: "http://localhost:8001",
  locale: "ja-JP",
  contextOptions: { reducedMotion: "reduce" },
});

test("一覧は新しい順で、日付を年と月で出す", async ({ page }) => {
  await page.goto("/posts/");
  await expect(page.locator("main h2")).toHaveCount(0);
  const dates = page.locator(".kj-posts time");
  const months = await dates.evaluateAll((els) => els.map((el) => (el.getAttribute("datetime") ?? "").slice(0, 7).replace("-", "/")));
  expect(months.length).toBeGreaterThan(1);
  expect(months).toEqual(months.toSorted().toReversed());
  await expect(dates).toHaveText(months);
  await page.getByRole("link", { name: /見本の記事 長い題名/ }).click();
  await expect(page).toHaveURL(ARTICLE);
});

test("GitHub と X の人のページへのリンクには、アイコンが付く", async ({ page }) => {
  await page.goto(ARTICLE);
  for (const [i, place] of ["github", "x"].entries()) {
    const link = page.locator(".kj-person").nth(i);
    await expect(link).toHaveText("見本さん");
    const icon = link.locator("img");
    await expect(icon).toHaveAttribute("src", `/people/${place}-example.webp`);
    await icon.scrollIntoViewIfNeeded();
    await expect.poll(() => icon.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(60);
  }
  await expect(page.locator(".kj-person")).toHaveCount(2);
});

test("メニューの Posts がリンクになり、一覧では今いるページの印が付く", async ({ page }) => {
  const menu = page.getByRole("navigation", { name: "メニュー" });
  for (const path of ["/", ARTICLE]) {
    await page.goto(path);
    await openMenu(page);
    await expect(menu.getByRole("listitem")).toHaveText(["Home", "Profile", "Talks", "Posts"]);
    await expect(menu.getByRole("link", { name: "Posts" })).toHaveAttribute("href", "/posts/");
  }
  await page.goto("/posts/");
  await openMenu(page);
  await expect(menu.locator('[aria-current="page"]')).toHaveText("Posts");
  await expect(menu.locator('[aria-current="page"]')).toHaveAttribute("href", "/posts/");
});

test("記事の題名、日付、説明が、画面と head に出る", async ({ page }) => {
  await page.goto(ARTICLE);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toContainText("見本の記事");
  await expect(page.locator(".kj-date")).toHaveText(/^\s*2026年1月3日\s*（2026年2月10日に更新）\s*$/);
  const meta = (name: string) => page.locator(`meta[property="${name}"]`);
  await expect(meta("og:type")).toHaveAttribute("content", "article");
  await expect(meta("article:published_time")).toHaveAttribute("content", "2026-01-03");
  await expect(meta("article:modified_time")).toHaveAttribute("content", "2026-02-10");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `https://kajitack.com${ARTICLE}`,
  );
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /画面テスト/);
});

test("引用符と記号を、書いたとおりに出す", async ({ page }) => {
  await page.goto(ARTICLE);
  await expect(page.locator(".kj-prose")).toContainText('"引用符"と、2つの記号 -- を');
});

test("記事の中の外部リンクだけが、新しいタブで開く", async ({ page }) => {
  await page.goto(ARTICLE);
  const outside = page.locator('.kj-prose a[href^="https://example.com"]').first();
  await expect(outside).toHaveAttribute("target", "_blank");
  await expect(outside).toHaveAttribute("rel", "noopener");
  await expect(outside).toHaveAccessibleDescription("新しいタブで開きます");
  await expect(page.locator('.kj-prose a[href="/talks/"]')).not.toHaveAttribute("target");
});

test("画像は1280pxまでに縮め、元より大きくしない", async ({ page }) => {
  await page.goto(ARTICLE);
  const [large, small] = await page.locator(".kj-photo > button img").all();
  await expect(large).toHaveAttribute("width", "1280");
  await expect(large).toHaveAttribute("height", "720");
  await expect(large).toHaveAttribute("srcset", /640w, .*1280w$/);
  await expect(small).toHaveAttribute("srcset", /600w$/);
  await small.scrollIntoViewIfNeeded();
  await expect.poll(() => small.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  expect(await small.evaluate((el: HTMLImageElement) => el.currentSrc)).toMatch(/\.webp$/);
});

test("JavaScript が無くても読める", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: "http://localhost:8001", javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(ARTICLE);
  await expect(page.getByText("画像の後の文章。")).toBeVisible();
  await context.close();
});

test("本文のリストに印があり、一覧のリストには role がある", async ({ page }) => {
  await page.goto(ARTICLE);
  const marks = await page
    .locator(".kj-prose :is(ol, ul)")
    .evaluateAll((els) => els.map((el) => getComputedStyle(el).listStyleType));
  expect(marks).toEqual(['"・"', "decimal"]);
  await page.goto("/posts/");
  await expect(page.locator('main :is(ol, ul):not([role="list"])')).toHaveCount(0);
});

test("文字を大きくしても、横にはみ出さない", async ({ page }, testInfo) => {
  for (const path of ["/posts/", ARTICLE]) {
    await page.goto(path);
    const client = await page.context().newCDPSession(page);
    await client.send("Page.setFontSizes", { fontSizes: { standard: 24 } });
    await expect
      .poll(() => page.locator("main").evaluate((el) => parseFloat(getComputedStyle(el).fontSize)))
      .toBe(24);
    const overflow = () =>
      page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(await overflow(), path).toBeLessThanOrEqual(0);
    await page.screenshot({ path: testInfo.outputPath("large-text.png"), fullPage: true });
  }
});

for (const [width, height] of [
  [820, 1180],
  [1024, 768],
  [1280, 720],
  [1512, 860],
  [1920, 1080],
  [2560, 1300],
]) {
  test(`記事と一覧は画面の真ん中に置き、名前とメニューは同じ所に置く ${width}x${height}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "大きさは自分で決めるので1回でよい");
    await page.setViewportSize({ width, height });
    const place = (selector: string) =>
      page.locator(selector).evaluate((el) => {
        const { x, y } = el.getBoundingClientRect();
        return [Math.round(x), Math.round(y)];
      });
    const header = async () => [await place(".kj-name"), await place(".kj-menu"), await place(".theme-switcher")];

    const column = () =>
      page.locator("main").evaluate((el) => {
        const box = el.getBoundingClientRect();
        return [box.left, document.documentElement.clientWidth - box.right];
      });

    await page.goto("/posts/");
    await page.evaluate(() => document.fonts.ready);
    const first = await header();
    const list = await column();
    expect(Math.abs(list[0] - list[1])).toBeLessThanOrEqual(1);
    await page.goto(ARTICLE);
    await page.evaluate(() => document.fonts.ready);
    expect(await header()).toEqual(first);
    expect(await column()).toEqual(list);
    await page.screenshot({ path: `current-screenshots/article-${width}x${height}.png` });
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`theme=${colorScheme}`, () => {
    test.use({ colorScheme });

    for (const [name, path] of [
      ["posts", "/posts/"],
      ["article", ARTICLE],
    ]) {
      test(`${name} page`, async ({ page }, testInfo) => {
        await page.goto(path);
        for (const image of await page.locator("main img:visible").all()) {
          await image.scrollIntoViewIfNeeded();
          await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete)).toBe(true);
        }
        await page.evaluate(() => scrollTo(0, 0));
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({
          path: `current-screenshots/${name}-${colorScheme}-${testInfo.project.name}.png`,
          fullPage: true,
        });
        await expect(page).toHaveScreenshot(`${name}-${colorScheme}.png`, { fullPage: true });
      });

      test(`axe: ${name}`, async ({ page }) => {
        await page.goto(path);
        const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
        const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
        expect(violations.map(({ id, nodes }) => ({ id, html: nodes.map((node) => node.html) }))).toEqual([]);
      });
    }
  });
}
