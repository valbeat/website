// 名前とメニューが、どのページでも同じ所にあること。
import { expect, test } from "@playwright/test";
import { SCENE_SCROLL, sceneStarts } from "../src/scripts/horse/scroll.ts";

test.use({ contextOptions: { reducedMotion: "reduce" } });

const pages = ["/", "/about/", "/talks/", "/posts/"];

/** 名前、メニュー、明暗の切り替えの位置 */
const places = () =>
  [".kj-name", ".kj-menu", ".theme-switcher"].map((selector) => {
    const { x, y } = document.querySelector(selector)!.getBoundingClientRect();
    return { selector, x: Math.round(x), y: Math.round(y) };
  });

for (const [width, height] of [
  [844, 390],
  [1024, 768],
  [1280, 720],
  [1512, 860],
  [1920, 1080],
  [2560, 1300],
]) {
  test(`${width}x${height}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop", "大きさは自分で決めるので1回でよい");
    await page.setViewportSize({ width, height });
    await page.goto(pages[0]);
    const first = await page.evaluate(places);
    // 名前とメニューと切り替えは、画面の上の1行に並ぶ
    for (const { y, selector } of first) expect(y, selector).toBeLessThan(48);
    for (const path of pages) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(places), path).toEqual(first);
      const name = path.replaceAll("/", "") || "top";
      await page.screenshot({ path: `current-screenshots/position-${name}-${width}x${height}.png` });
    }
  });
}

test("幅320pxの横長の画面でも、名前とメニューが文章に重ならない", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 240 });
  for (const path of pages) {
    await page.goto(path);
    const bar = (await page.locator(".kj-bar").boundingBox())!;
    const space = await page.evaluate(() => {
      const box = document.querySelector(".kj-lead .kj-panel, .kj-page")!;
      return Number.parseFloat(getComputedStyle(box).paddingTop);
    });
    expect(bar.y + bar.height, path).toBeLessThanOrEqual(space);
  }
});

test("each scene keeps enough scroll to finish changing", () => {
  // 最初の章が短くても、開いた時は最初の場面だけになる
  expect(sceneStarts([0, 200, 1500], 1000)).toEqual([0, 850, 1700]);
  // 章が長ければ、章の始まりに合わせる
  expect(sceneStarts([0, 900, 2200], 1000)).toEqual([0, 900, 2200]);
  expect(SCENE_SCROLL).toBeLessThan(1);
});

test("アイコンと今の仕事、外部のリンクの列は、Profile だけに置く", async ({ page }) => {
  for (const path of pages) {
    await page.goto(path);
    const count = path === "/about/" ? 1 : 0;
    await expect(page.locator(".kj-lead-in"), path).toHaveCount(count);
    await expect(page.locator(".kj-links"), path).toHaveCount(count);
  }
});

test("画面に出る名前は旧字の琢（U+FA4A）で書く", async ({ page }) => {
  for (const path of pages) {
    await page.goto(path);
    await expect(page.locator(".kj-name"), path).toHaveText("梶川 \u{FA4A}馬");
    expect(await page.locator("body").innerText(), path).not.toContain("\u7422");
  }
});
