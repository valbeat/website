import { expect, test } from "@playwright/test";
import sharp from "sharp";

const LINKS = [
  ["/", ".kj-title"],
  ["/about/", ".kj-name a"],
  ["/about/", ".kj-menu a"],
  ["/about/", ".kj-links a"],
  ["/about/", ".kj-intro a"],
  ["/talks/", ".kj-log small a"],
  ["/posts/", ".kj-posts a"],
] as const;

for (const [path, selector] of LINKS) {
  test(`リンクを選ぶと、後ろに色が付く ${path} ${selector}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const link = page.locator(selector).first();
    const painted = selector === ".kj-posts a" ? link.locator("span") : link;
    const look = () => painted.evaluate((el) => {
      const { backgroundImage, backgroundSize } = getComputedStyle(el);
      return { colored: backgroundImage !== "none", width: backgroundSize.split(" ")[0] };
    });
    const place = () => link.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x, y, width, height];
    });

    const before = await place();
    expect(await look()).toEqual({ colored: false, width: "0px" });
    await page.keyboard.press("Tab");
    await link.evaluate((el: HTMLElement) => el.focus({ preventScroll: true }));
    expect(await look()).toEqual({ colored: true, width: "100%" });
    expect(await place()).toEqual(before);
  });
}

for (const colorScheme of ["dark", "light"] as const) {
  test(`色の上の文字は4.5対1以上 ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    const lowest = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement("i"));
      const context = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const luminance = (color: string) => {
        probe.style.color = color;
        context.fillStyle = getComputedStyle(probe).color;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((value) => {
          const c = value / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const text = luminance("var(--on-glow)");
      const steps = Array.from({ length: 21 }, (_, i) => i * 5);
      return Math.min(
        ...["--glow-1", "--glow-2"].flatMap((from, i) =>
          steps.map((step) => {
            const ground = luminance(`color-mix(in oklab, var(${from}), var(--glow-${i + 2}) ${step}%)`);
            return (Math.max(ground, text) + 0.05) / (Math.min(ground, text) + 0.05);
          })),
      );
    });
    expect(lowest).toBeGreaterThanOrEqual(4.5);
  });
}

for (const colorScheme of ["dark", "light"] as const) {
  for (const path of ["/", "/about/", "/talks/"]) {
    test(`メニューと切り替えの後ろは、地の色だけ ${colorScheme} ${path}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const boxes = await page.locator(".kj-menu a, .theme-switcher svg").evaluateAll((els) =>
        els.map((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const { x, y, width, height } = (el.matches("svg") ? el : range).getBoundingClientRect();
          return { x: Math.ceil(x), y: Math.ceil(y), width: Math.floor(width) - 1, height: Math.floor(height) - 1 };
        }));
      expect(boxes).toHaveLength(7);
      await page.addStyleTag({
        content: ".kj-bar * { color: transparent !important; text-decoration: none !important; }",
      });
      for (const clip of boxes) {
        const { channels } = await sharp(await page.screenshot({ clip })).removeAlpha().stats();
        expect(channels.map(({ min, max }) => max - min)).toEqual([0, 0, 0]);
      }
    });
  }
}

test("キーボードで選んだ枠は、箱の中に出る", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/about/");
  await page.keyboard.press("Tab");
  for (const selector of [".kj-menu a", ".theme-switcher button"]) {
    const target = page.locator(selector).first();
    await target.evaluate((el: HTMLElement) => el.focus({ preventScroll: true }));
    const { offset, width } = await target.evaluate((el) => {
      const { outlineOffset, outlineWidth } = getComputedStyle(el);
      return { offset: Number.parseFloat(outlineOffset), width: Number.parseFloat(outlineWidth) };
    });
    expect(width).toBe(2);
    expect(offset + width).toBeLessThanOrEqual(-5);
  }
});
