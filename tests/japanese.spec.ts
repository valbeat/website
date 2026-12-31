// 日本語の字間の指定が、文章に効き、コードには効かない事を確かめる。
import { expect, test } from "@playwright/test";

const widths = (page: import("@playwright/test").Page, tag: "p" | "code") =>
  page.evaluate((name) => {
    const measure = (text: string, css = "") => {
      const el = document.createElement(name);
      el.style.cssText = `position: absolute; white-space: nowrap; font-size: 16px; ${css}`;
      el.textContent = text;
      document.body.append(el);
      const { width } = el.getBoundingClientRect();
      el.remove();
      return width;
    };
    return {
      spaced: measure("型とResult型") - measure("型とResult型", "text-autospace: no-autospace"),
      bracket: measure("『型") - measure("『型", "text-spacing-trim: space-all"),
    };
  }, tag);

for (const path of ["/", "/about/", "/talks/", "/posts/"]) {
  test(`字間と行の先頭のかっこ: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);

    const text = await widths(page, "p");
    expect(text.spaced).toBeGreaterThan(2);
    expect(text.bracket).toBeLessThan(-6);

    const code = await widths(page, "code");
    expect(code.spaced).toBe(0);
    expect(code.bracket).toBe(0);
  });
}
