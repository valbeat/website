import { expect, test } from "@playwright/test";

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
