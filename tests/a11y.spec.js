// @ts-check
// 読みやすさと使いやすさの自動の検査（axe）。明るい画面と暗い画面の両方で、WCAG 2.2 の A と AA を見る。
const { test, expect } = require("@playwright/test");
const { default: AxeBuilder } = require("@axe-core/playwright");

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const colorScheme of /** @type {const} */ (["light", "dark"])) {
  test.describe(`theme=${colorScheme}`, () => {
    test.use({ colorScheme, locale: "ja-JP", contextOptions: { reducedMotion: "reduce" } });

    for (const path of ["/", "/about/", "/en/", "/404.html"]) {
      test(`axe: ${path}`, async ({ page }) => {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
        const found = violations.map(({ id, nodes }) => ({
          id,
          targets: nodes.map(({ target }) => target.join(" ")),
        }));
        expect(found).toEqual([]);
      });
    }
  });
}
