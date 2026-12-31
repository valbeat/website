import { expect, test } from "@playwright/test";

test("全部の指定が、どれかの層に入っている", async ({ page }) => {
  await page.goto("/about/");
  const { sheets, loose } = await page.evaluate(() => {
    const linked = [...document.styleSheets].filter((sheet) => sheet.href);
    return {
      sheets: linked.length,
      loose: linked
        .flatMap((sheet) => [...sheet.cssRules])
        .filter((rule) => !(rule instanceof CSSLayerBlockRule || rule instanceof CSSLayerStatementRule))
        .map((rule) => rule.cssText)
        .filter((text) => !text.includes("astro")),
    };
  });
  expect(sheets).toBeGreaterThan(0);
  expect(loose).toEqual([]);
});
