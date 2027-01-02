import { expect, test } from "@playwright/test";

const themes = [
  { name: "light", colorScheme: "light" },
  { name: "dark", colorScheme: "dark" },
] as const;

for (const theme of themes) {
  test.describe(`theme=${theme.name}`, () => {
    test.use({
      colorScheme: theme.colorScheme,
      locale: "ja-JP",
      contextOptions: { reducedMotion: "reduce" },
    });

    test("top page", async ({ page }, testInfo) => {
      await page.goto("/");
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => document.fonts.ready);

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

    test("menu on a phone", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "mobile", "スマホの画面だけで確かめる");
      await page.goto("/about/");
      await page.evaluate(() => document.fonts.ready);
      await page.getByRole("button", { name: "メニューを開く" }).click();
      await expect(page.getByRole("button", { name: "メニューを閉じる" })).toBeVisible();

      const baseName = `menu-${theme.name}`;
      await page.screenshot({ path: `current-screenshots/${baseName}.png` });
      await expect(page).toHaveScreenshot(`${baseName}.png`);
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
  });
}
