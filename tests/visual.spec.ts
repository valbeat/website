import { expect, test } from "@playwright/test";

const themes = [
  { name: "light", colorScheme: "light" },
  { name: "dark", colorScheme: "dark" },
] as const;

for (const theme of themes) {
  test.describe(`theme=${theme.name}`, () => {
    // locale を ja-JP で固定する。既定の en-US のままだと index.astro の言語
    // 自動判定が働いて "/" が "/en/" へリダイレクトされ、日本語トップの代わりに
    // 英語ページを撮ってしまう（top-* と top-en-* が同じ絵になる）。
    // "/en/" と "/404.html" は判定スクリプトを持たないのでこの指定の影響を受けない。
    // 動きを減らす設定にして、馬は静止画を撮る。canvas の描画は環境で少し変わるため、
    // 動く馬は tests/horse.spec.ts で確かめる。
    test.use({
      colorScheme: theme.colorScheme,
      locale: "ja-JP",
      contextOptions: { reducedMotion: "reduce" },
    });

    test("top page", async ({ page }, testInfo) => {
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);

      // Playwright auto-suffixes toHaveScreenshot with -{project}-{platform},
      // so keep the explicit name short and add the project to the current
      // screenshot path manually to keep desktop/mobile separate.
      const baseName = `top-${theme.name}`;
      await page.screenshot({
        path: `current-screenshots/${baseName}-${testInfo.project.name}.png`,
        fullPage: true,
      });

      await expect(page).toHaveScreenshot(`${baseName}.png`, {
        fullPage: true,
      });
    });

    test("about page", async ({ page }, testInfo) => {
      await page.goto("/about/");
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);

      const baseName = `about-${theme.name}`;
      await page.screenshot({
        path: `current-screenshots/${baseName}-${testInfo.project.name}.png`,
        fullPage: true,
      });

      await expect(page).toHaveScreenshot(`${baseName}.png`, {
        fullPage: true,
      });
    });

    test("talks page", async ({ page }, testInfo) => {
      await page.goto("/talks/");
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);

      const baseName = `talks-${theme.name}`;
      await page.screenshot({
        path: `current-screenshots/${baseName}-${testInfo.project.name}.png`,
        fullPage: true,
      });

      await expect(page).toHaveScreenshot(`${baseName}.png`, {
        fullPage: true,
      });
    });

    test("404 page", async ({ page }, testInfo) => {
      await page.goto("/404.html");
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);

      const baseName = `404-${theme.name}`;
      await page.screenshot({
        path: `current-screenshots/${baseName}-${testInfo.project.name}.png`,
        fullPage: true,
      });

      await expect(page).toHaveScreenshot(`${baseName}.png`, {
        fullPage: true,
      });
    });

    test("top page (en)", async ({ page }, testInfo) => {
      await page.goto("/en/");
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);

      const baseName = `top-en-${theme.name}`;
      await page.screenshot({
        path: `current-screenshots/${baseName}-${testInfo.project.name}.png`,
        fullPage: true,
      });

      await expect(page).toHaveScreenshot(`${baseName}.png`, {
        fullPage: true,
      });
    });
  });
}
