// 年ごとの記録の行の見え方の確認
import { expect, test } from "@playwright/test";

test.use({ locale: "ja-JP", contextOptions: { reducedMotion: "reduce" } });

for (const path of ["/", "/talks/"]) {
  test(`置き場所は印だけで見せ、名前は読み上げに残す: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const links = page.locator(".kj-title");
    expect(await links.count()).toBeGreaterThan(0);
    await expect(links.filter({ hasText: "Speaker Deck" })).toHaveCount(0);
    await expect(page.locator(".kj-log").getByRole("link", { name: / Speaker Deck/ }).first()).toBeVisible();
    await expect(links.locator('img[alt=""]')).toHaveCount(0);

    const wrong = await links.evaluateAll((els) =>
      els.flatMap((a) => {
        const icon = Array.from(a.querySelectorAll("img")).find((img) => img.checkVisibility());
        // 題名の最後の1字
        const end = document.createRange();
        end.selectNodeContents(a.querySelector("span")!.firstChild!);
        const last = end.getBoundingClientRect();
        const box = icon?.getBoundingClientRect();
        const beside =
          box &&
          box.left >= last.right &&
          box.left - last.right < 12 &&
          Math.abs((box.top + box.bottom - last.top - last.bottom) / 2) < 4 &&
          box.right <= a.closest("li")!.getBoundingClientRect().right;
        return beside ? [] : [a.textContent];
      }),
    );
    expect(wrong).toEqual([]);
  });
}
