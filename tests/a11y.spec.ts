// 読みやすさと使いやすさの自動の検査（axe）。明るい画面と暗い画面の両方で、WCAG 2.2 の A と AA を見る。
import { expect, test } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const paths = ["/", "/about/", "/talks/", "/en/", "/404.html"];

test.describe("自動の検査では見つからない決まり", () => {
  test.use({ locale: "ja-JP", contextOptions: { reducedMotion: "reduce" } });

  for (const path of paths) {
    test(`印の無いリストに role がある: ${path}`, async ({ page }) => {
      await page.goto(path);
      const lists = page.locator("main :is(ol, ul)");
      expect(await lists.count()).toBeGreaterThan(0);
      await expect(page.locator('main :is(ol, ul):not([role="list"])')).toHaveCount(0);
    });
  }

  test("動きを減らす設定で、切り替えもアニメーションもすぐ終わる", async ({ page }) => {
    await page.goto("/");
    const longest = await page.locator(".kj-fav").first().evaluate((el) => {
      const style = getComputedStyle(el);
      return Math.max(parseFloat(style.transitionDuration), parseFloat(style.animationDuration));
    });
    expect(longest).toBeLessThan(0.001);
  });
});

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`theme=${colorScheme}`, () => {
    test.use({ colorScheme, locale: "ja-JP", contextOptions: { reducedMotion: "reduce" } });

    for (const path of paths) {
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
