import { expect, test, type Page } from "@playwright/test";

const motions = (page: Page) =>
  page.evaluate(() =>
    document.getAnimations()
      .filter(({ effect }) => effect instanceof KeyframeEffect && effect.target?.closest(".kj-sky"))
      .map(({ effect }) => effect!.getComputedTiming())
      .map(({ iterations, endTime }) => ({ iterations, endTime })));

for (const path of ["/", "/about/", "/talks/"]) {
  test(`開いた時に1回だけ夜が明け、5秒より前に止まる ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: "commit" });
    await expect.poll(async () => (await motions(page)).length).toBe(3);
    for (const { iterations, endTime } of await motions(page)) {
      expect(iterations).toBe(1);
      expect(endTime).toBeLessThan(5000);
    }
  });
}

test("ページを移っても、もう一度は動かない", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await expect(page).toHaveURL(/\/about\/$/);
  await expect(page.locator(".kj-sky")).toHaveCount(1);
  expect(await motions(page)).toEqual([]);
});

test("動きを減らす設定では、夜が明けた色のまま動かない", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  expect(await motions(page)).toEqual([]);
  await expect(page.locator(".kj-sky i").last()).toHaveCSS("opacity", "1");
});

for (const path of ["/posts/", "/404.html"]) {
  test(`馬が動かないページには置かない ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator(".kj-sky")).toHaveCount(0);
  });
}
