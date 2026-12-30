// Functional tests for the theme switcher's interaction with the two
// <meta name="theme-color"> tags. The site renders correctly via CSS in all
// modes, but the meta tags drive the browser chrome (address bar, status
// bar) color. We need the meta values to stay consistent with what the user
// will actually see — even when the OS theme changes mid-session while the
// switcher is on "Auto".
import { expect, test, type Page } from "@playwright/test";

function readMetas(page: Page) {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('meta[name="theme-color"]')).map(
      (m) => ({
        media: m.getAttribute("media"),
        content: m.getAttribute("content"),
      }),
    )
  );
}

test.describe("theme-color meta tracking", () => {
  test("Auto mode keeps media-gated defaults so the browser tracks OS changes", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    expect(await readMetas(page)).toEqual([
      { media: "(prefers-color-scheme: light)", content: "#f2f0ea" },
      { media: "(prefers-color-scheme: dark)", content: "#0a0a0b" },
    ]);

    // The OS flips to dark. The browser will switch to the dark-media meta;
    // its content must already be the dark color.
    await page.emulateMedia({ colorScheme: "dark" });
    expect(await readMetas(page)).toEqual([
      { media: "(prefers-color-scheme: light)", content: "#f2f0ea" },
      { media: "(prefers-color-scheme: dark)", content: "#0a0a0b" },
    ]);
  });

  test("Forced Light in dark OS forces both meta tags to the light color", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await page.click('.theme-switcher [data-theme-value="light"]');

    expect(
      (await readMetas(page)).map((m) => m.content),
    ).toEqual(["#f2f0ea", "#f2f0ea"]);
  });

  test("Forced Dark in light OS forces both meta tags to the dark color", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await page.click('.theme-switcher [data-theme-value="dark"]');

    expect(
      (await readMetas(page)).map((m) => m.content),
    ).toEqual(["#0a0a0b", "#0a0a0b"]);
  });

  test("Auto after Dark restores the media-gated defaults", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await page.click('.theme-switcher [data-theme-value="dark"]');
    await page.click('.theme-switcher [data-theme-value="system"]');

    expect(await readMetas(page)).toEqual([
      { media: "(prefers-color-scheme: light)", content: "#f2f0ea" },
      { media: "(prefers-color-scheme: dark)", content: "#0a0a0b" },
    ]);
  });

  test("Forced Dark stays dark when OS flips to dark", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await page.click('.theme-switcher [data-theme-value="dark"]');
    await page.emulateMedia({ colorScheme: "dark" });

    expect(
      (await readMetas(page)).map((m) => m.content),
    ).toEqual(["#0a0a0b", "#0a0a0b"]);
    expect(
      await page.evaluate(() =>
        getComputedStyle(document.body).backgroundColor
      ),
    ).toBe("rgb(10, 10, 11)");
  });

  test("Auto → Dark → Auto, then OS flips, page and metas stay in sync", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await page.click('.theme-switcher [data-theme-value="dark"]');
    await page.click('.theme-switcher [data-theme-value="system"]');
    await page.emulateMedia({ colorScheme: "dark" });

    expect(await readMetas(page)).toEqual([
      { media: "(prefers-color-scheme: light)", content: "#f2f0ea" },
      { media: "(prefers-color-scheme: dark)", content: "#0a0a0b" },
    ]);
    expect(
      await page.evaluate(() =>
        getComputedStyle(document.body).backgroundColor
      ),
    ).toBe("rgb(10, 10, 11)");
  });

  test("Persists Dark across reload via the FOUC head script", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await page.click('.theme-switcher [data-theme-value="dark"]');
    await page.reload();
    await page.waitForLoadState("networkidle");

    expect(
      await page.evaluate(() => ({
        dataTheme: document.documentElement.getAttribute("data-theme"),
        ls: localStorage.getItem("theme"),
        bodyBg: getComputedStyle(document.body).backgroundColor,
      })),
    ).toEqual({
      dataTheme: "dark",
      ls: "dark",
      bodyBg: "rgb(10, 10, 11)",
    });
    expect(
      (await readMetas(page)).map((m) => m.content),
    ).toEqual(["#0a0a0b", "#0a0a0b"]);
  });
});

// 馬の描画は、枠の背景色を rgb(r, g, b) の形で読む（src/scripts/horse/stage.ts の ground）。
test.describe("明暗と色", () => {
  const light = "rgb(242, 240, 234)";
  const dark = "rgb(10, 10, 11)";
  const cases = [
    { os: "light", choice: null, ground: light },
    { os: "dark", choice: null, ground: dark },
    { os: "dark", choice: "light", ground: light },
    { os: "light", choice: "dark", ground: dark },
  ] as const;

  for (const { os, choice, ground } of cases) {
    test(`端末が ${os}、選択が ${choice ?? "Auto"}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: os, reducedMotion: "reduce" });
      await page.goto("/about/");
      if (choice) await page.click(`.theme-switcher [data-theme-value="${choice}"]`);

      const isLight = ground === light;
      await expect(page.locator("body")).toHaveCSS("background-color", ground);
      await expect(page.locator(".kj-horse")).toHaveCSS("background-color", ground);
      await expect(page.locator("body")).toHaveCSS("color", isLight ? dark : light);
      await expect(page.locator(".kj-horse picture.kj-on-light[data-view=side] img")).toBeVisible({ visible: isLight });
      await expect(page.locator(".kj-horse picture.kj-on-dark[data-view=side] img")).toBeVisible({ visible: !isLight });
    });
  }
});
