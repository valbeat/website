import { expect, test } from "@playwright/test";

const themes = [
  { name: "light", colorScheme: "light" },
  { name: "dark", colorScheme: "dark" },
] as const;

for (const theme of themes) {
  test.describe(`theme=${theme.name}`, () => {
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

    for (const [name, path] of [
      ["top", "/"],
      ["about", "/about/"],
    ]) {
      test(`${name} page on a wide screen`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== "desktop", "幅の広い画面だけで確かめる");
        await page.setViewportSize({ width: 1920, height: 1080 });
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => document.fonts.ready);

        const baseName = `${name}-wide-${theme.name}`;
        await page.screenshot({ path: `current-screenshots/${baseName}.png` });
        await expect(page).toHaveScreenshot(`${baseName}.png`);
      });
    }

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
  });
}
