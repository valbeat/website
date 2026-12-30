// 画面の文字が全部、サイトの書体（KJ Sans）で描かれているかの確認。
// 書体にはページに出る文字だけを入れるので、足りない文字があると、そこだけ端末の書体になる。
import { readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

test.use({ locale: "ja-JP", contextOptions: { reducedMotion: "reduce" } });

const SAMPLE = "http://localhost:8001";
const articles = readdirSync("src/content/posts", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => `/posts/${name}/`);

for (const path of [
  "/",
  "/about/",
  "/talks/",
  "/404.html",
  "/posts/",
  ...articles,
  `${SAMPLE}/posts/`,
  `${SAMPLE}/posts/sample-article/`,
  `${SAMPLE}/posts/older-article/`,
]) {
  test(`every text uses only KJ Sans: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);

    const client = await page.context().newCDPSession(page);
    await client.send("DOM.enable");
    await client.send("CSS.enable");
    const { root } = await client.send("DOM.getDocument");
    const { nodeIds } = await client.send("DOM.querySelectorAll", {
      nodeId: root.nodeId,
      // ボタンの中の名前は読み上げだけに使い、画面には出ない
      selector:
        "body :is(h1, h2, h3, p, li, a, b, strong, span, small, time, .kj-name):not(button *)",
    });
    expect(nodeIds.length).toBeGreaterThan(0);

    const wrong: string[] = [];
    let checked = 0;
    for (const nodeId of nodeIds) {
      const { fonts } = await client.send("CSS.getPlatformFontsForNode", { nodeId });
      checked += fonts.length;
      if (fonts.every((font) => font.isCustomFont)) continue;
      const { outerHTML } = await client.send("DOM.getOuterHTML", { nodeId });
      wrong.push(outerHTML.slice(0, 200));
    }
    expect(checked).toBeGreaterThan(0);
    expect(wrong).toEqual([]);
  });
}

test("a post page adds only the characters the shared font lacks", async ({ page }) => {
  await page.goto(`${SAMPLE}/posts/sample-article/`);
  const ranges = await page
    .locator("head style")
    .evaluateAll((els) => els.map((el) => el.textContent ?? "").join(""));
  expect(ranges).toContain("U+9C24");
  // かなは共通の書体に入っている
  expect(ranges.match(/font-weight:400[^}]*/)?.[0]).not.toContain("U+304");
  await page.goto("/");
  await expect(page.locator("head style", { hasText: "@font-face" })).toHaveCount(0);
});
