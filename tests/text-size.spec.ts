import { expect, test } from "@playwright/test";

const SCALE = 24 / 16;

test.use({ locale: "ja-JP", contextOptions: { reducedMotion: "reduce" } });

for (const path of ["/", "/about/", "/talks/", "/404.html"]) {
  test(`文字が大きくなり、横にはみ出さない: ${path}`, async ({ page }, testInfo) => {
    const sizes = () =>
      page.locator("main :is(h1, h2, p, a, small, time)").evaluateAll((els) =>
        els.map((el) => parseFloat(getComputedStyle(el).fontSize)),
      );
    await page.goto(path);
    const before = await sizes();

    const client = await page.context().newCDPSession(page);
    await client.send("Page.setFontSizes", { fontSizes: { standard: 24 } });
    await expect.poll(async () => Math.min(...(await sizes()))).toBeGreaterThan(Math.min(...before));

    const after = await sizes();
    after.forEach((size, i) => {
      expect(size).toBeGreaterThanOrEqual(before[i] * SCALE * (16 / 17) - 0.1);
      expect(size).toBeLessThanOrEqual(before[i] * SCALE + 0.1);
    });
    await page.screenshot({ path: testInfo.outputPath("large-text.png"), fullPage: true });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    const cut = await page.locator("main .kj-panel *").evaluateAll((els) =>
      els
        .filter((el) => !el.closest(".theme-switcher"))
        .filter((el) => el.getBoundingClientRect().right > innerWidth + 0.5)
        .map((el) => el.outerHTML.slice(0, 80)),
    );
    expect(cut).toEqual([]);
  });
}
