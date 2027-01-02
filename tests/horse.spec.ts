import { expect, test, type Page } from "@playwright/test";
import { goTo, openMenu, pickTheme } from "./menu.ts";

test.use({
  locale: "ja-JP",
  colorScheme: "dark",
  launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
});

const allowSoftwareRendering = (page: Page) =>
  page.addInitScript(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      options?: object,
    ) {
      return getContext.call(this, type, { ...options, failIfMajorPerformanceCaveat: false });
    } as typeof getContext;
    const { getParameter } = WebGL2RenderingContext.prototype;
    const UNMASKED_RENDERER_WEBGL = 0x9246;
    WebGL2RenderingContext.prototype.getParameter = function (name) {
      return name === UNMASKED_RENDERER_WEBGL ? "GPU" : getParameter.call(this, name);
    };
  });

const patient = expect.configure({ timeout: 30_000 });

function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

const canvas = (page: Page) => page.locator("[data-horse-stage] canvas");

test("canvas is drawn over the still image without errors", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await allowSoftwareRendering(page);
  await page.goto("/");
  await patient(canvas(page)).toHaveClass(/on/);
  await page.screenshot({ path: `current-screenshots/live-top-${testInfo.project.name}.png` });

  await page.getByRole("region", { name: /^\d{4}年の記録$/ }).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 900);
  await page.waitForTimeout(500);
  await page.screenshot({ path: `current-screenshots/live-scroll-${testInfo.project.name}.png` });
  expect(errors).toEqual([]);
});

test("the horse on the top page keeps clear of the text", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "文字と馬が横に並ぶ画面だけで確かめる");
  for (const [width, height] of [[1280, 720], [1512, 860], [1920, 1080], [2560, 1300]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const image = page.locator('[data-horse-stage] picture[data-view="near"].kj-on-dark img');
    await expect(image).toBeVisible();
    const box = await image.evaluate((element) => element.getBoundingClientRect().toJSON());
    const text = await page.locator(".kj-lead .kj-panel").evaluate((element) => element.getBoundingClientRect().right);
    expect(box.x + box.width * 0.057, `${width}x${height}`).toBeGreaterThan(text + 30);
    expect(box.x + box.width, `${width}x${height}`).toBeGreaterThanOrEqual(width - 1);
    expect(box.y, `${width}x${height}`).toBeLessThanOrEqual(1);
    expect(box.y + box.height, `${width}x${height}`).toBeGreaterThanOrEqual(height - 1);
    await page.screenshot({ path: `current-screenshots/top-${width}-${testInfo.project.name}.png` });
  }
});

test("the horse stays while moving between top and about", async ({ page }, testInfo) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  await allowSoftwareRendering(page);
  await page.goto("/");
  await patient(canvas(page)).toHaveClass(/on/);
  await canvas(page).evaluate((element: HTMLCanvasElement) => {
    element.dataset.probe = "same";
  });

  await goTo(page, "Profile");
  await patient(page).toHaveURL(/\/about\/$/);
  await patient(page.getByRole("heading", { name: "受賞歴" })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `current-screenshots/live-moving-${testInfo.project.name}.png` });
  await patient(canvas(page)).toHaveCount(1);
  await patient(canvas(page)).toHaveAttribute("data-probe", "same");
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `current-screenshots/live-about-${testInfo.project.name}.png` });

  await page.goBack();
  await patient(page).toHaveURL(/\/$/);
  await patient(page.getByRole("region", { name: /^\d{4}年の記録$/ })).toBeVisible();
  await patient(canvas(page)).toHaveAttribute("data-probe", "same");
  expect(errors).toEqual([]);
});

test("the live horse changes with the theme", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await allowSoftwareRendering(page);
  await page.goto("/");
  await patient(canvas(page)).toHaveClass(/on/);

  await page.locator('.theme-switcher [data-theme-value="light"]').evaluate(async (button: HTMLElement) => {
    button.click();
    const moving = () =>
      document.getAnimations().filter(({ effect }) =>
        effect instanceof KeyframeEffect && effect.pseudoElement === "::view-transition-new(root)");
    const limit = performance.now() + 20_000;
    while (!moving().length && performance.now() < limit) await new Promise(requestAnimationFrame);
    for (const animation of moving()) {
      animation.pause();
      animation.currentTime = 200;
    }
  });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `current-screenshots/live-theme-${testInfo.project.name}.png` });

  await page.evaluate(() => document.getAnimations().forEach((animation) => animation.play()));
  await patient(page.locator("html")).not.toHaveAttribute("data-theme-to");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `current-screenshots/live-light-${testInfo.project.name}.png` });
  expect(errors).toEqual([]);
});

test("the canvas follows changes of the reduced motion setting", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 480, height: 480 });
  const errors = collectErrors(page);
  await allowSoftwareRendering(page);
  await page.goto("/");
  await patient(canvas(page)).toHaveCount(1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await patient(canvas(page)).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await patient(canvas(page)).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("the still image stays when only software rendering is available", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(canvas(page)).toHaveCount(0);
  await expect(
    page.locator('[data-horse-stage] picture[data-view="near"].kj-on-dark img'),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("the theme choice survives moving between pages", async ({ page }) => {
  await page.goto("/");
  await pickTheme(page, "light");
  await goTo(page, "Profile");
  await expect(page).toHaveURL(/\/about\/$/);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator('.theme-switcher [data-theme-value="light"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    "rgb(242, 240, 234)",
  );

  await pickTheme(page, "dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("browsers set to English stay on the Japanese page", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, locale: "en-US" });
  const page = await context.newPage();
  for (const path of ["/", "/about/", "/talks/", "/404.html"]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
    await expect(page.locator('a[href^="/en"]')).toHaveCount(0);
  }
  await page.goto("/");
  await expect(page).toHaveURL(/:\d+\/$/);
  await context.close();
});

test("the menu links every page and marks the current one", async ({ page }) => {
  for (const [path, current] of [
    ["/", "Home"],
    ["/about/", "Profile"],
    ["/talks/", "Talks"],
  ]) {
    await page.goto(path);
    await openMenu(page);
    const menu = page.getByRole("navigation", { name: "メニュー" });
    await expect(menu.getByRole("listitem")).toHaveText(["Home", "Profile", "Talks", "Posts"]);
    await expect(menu.locator('[aria-current="page"]')).toHaveText(current);
    await expect(menu.getByRole("link")).toHaveCount(4);
  }
});

test("choosing the current page in the menu goes back to its top", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [path, current] of [
    ["/", "Home"],
    ["/about/", "Profile"],
    ["/talks/", "Talks"],
  ]) {
    await page.goto(path);
    await page.evaluate(() => scrollTo(0, 600));
    const entries = await page.evaluate(() => history.length);
    await openMenu(page);
    await page.getByRole("link", { name: current, exact: true }).evaluate((link: HTMLElement) => link.click());
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
    await expect(page.locator(".kj-drawer:popover-open")).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe(path);
    expect(await page.evaluate(() => history.length)).toBe(entries);
    await expect(page.locator('.kj-menu [aria-current="page"]')).toHaveText(current);
  }
});

test("the 404 page links to every page in the menu", async ({ page }) => {
  await page.goto("/404.html");
  const menu = page.getByRole("navigation", { name: "メニュー" });
  await expect(menu.getByRole("link")).toHaveText(["Home", "Profile", "Talks", "Posts"]);
});

test("links to other sites open in a new tab", async ({ page }) => {
  for (const path of ["/", "/about/", "/talks/", "/posts/"]) {
    await page.goto(path);
    const links = await page.locator("a[href]").evaluateAll((elements: HTMLAnchorElement[]) =>
      elements.map((element) => ({
        external: element.origin !== location.origin,
        target: element.target,
        described: Boolean(document.getElementById(element.getAttribute("aria-describedby") ?? "")),
      })),
    );
    expect(links.some(({ external }) => external), path).toBe(path !== "/posts/");
    for (const { external, target, described } of links) {
      expect({ path, target, described }).toEqual({
        path,
        target: external ? "_blank" : "",
        described: external,
      });
    }
  }
});

test.describe("reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("only the still image is shown", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(canvas(page)).toHaveCount(0);
    await goTo(page, "Profile");
    await expect(page).toHaveURL(/\/about\/$/);
    await expect(
      page.locator('[data-horse-stage] picture[data-view="side"].kj-on-dark img'),
    ).toBeVisible();
    await expect(
      page.locator('[data-horse-stage] picture[data-view="near"].kj-on-dark img'),
    ).toBeHidden();
  });

  test("the still image follows the theme", async ({ page }) => {
    await page.goto("/");
    const still = (theme: string) =>
      page.locator(`[data-horse-stage] picture[data-view="near"].kj-on-${theme} img`);
    for (const [theme, other] of [["light", "dark"], ["dark", "light"]] as const) {
      await pickTheme(page, theme);
      await page.keyboard.press("Escape");
      await expect(still(theme)).toBeVisible();
      await expect(still(other)).toBeHidden();
    }
  });
});

const sizes = [
  [360, 740],
  [390, 800],
  [768, 1024],
  [1024, 1366],
  [844, 390],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
] as const;

test.describe("screen sizes", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  for (const [width, height] of sizes) {
    test(`${width}x${height}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop", "大きさは自分で決めるので1回でよい");
      await page.setViewportSize({ width, height });
      for (const path of ["/", "/about/", "/talks/"]) {
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => document.fonts.ready);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `${path} が横にはみ出している`,
        ).toBe(true);
        await expect(page.locator("h1")).toBeInViewport({ ratio: 1 });
        const menu = page.getByRole("navigation", { name: "メニュー" });
        await expect(menu.or(page.getByRole("button", { name: "メニューを開く" }))).toBeInViewport({ ratio: 1 });
        if (path === "/about/") {
          await expect(page.getByRole("link", { name: "Facebook", exact: true })).toBeInViewport({
            ratio: 1,
          });
        }
        const name = path === "/" ? "top" : path.replaceAll("/", "");
        await page.screenshot({
          path: `current-screenshots/size-${name}-${width}x${height}.png`,
        });
      }
    });
  }
});
