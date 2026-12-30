// 年ごとの記録の行の見え方の確認
import { expect, test } from "@playwright/test";

test.use({ locale: "ja-JP", contextOptions: { reducedMotion: "reduce" } });

for (const path of ["/", "/talks/"]) {
  test(`置き場所は題名の前の印だけで見せ、名前は読み上げに残す: ${path}`, async ({ page }) => {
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
        // このサイトの記事には印を付けない
        if (a.getAttribute("target") !== "_blank") return icon ? [a.textContent] : [];
        // 題名の最初の1字
        const start = document.createRange();
        start.setStart(a.firstChild!, 0);
        start.setEnd(a.firstChild!, 1);
        const first = start.getBoundingClientRect();
        const box = icon?.getBoundingClientRect();
        const beside =
          box &&
          box.right <= first.left &&
          first.left - box.right < 12 &&
          Math.abs((box.top + box.bottom - first.top - first.bottom) / 2) < 4 &&
          box.left >= a.closest("li")!.querySelector("time")!.getBoundingClientRect().right;
        return beside ? [] : [a.textContent];
      }),
    );
    expect(wrong).toEqual([]);

    // 印の無い行も、題名の左端がそろう
    const lefts = await page.locator(".kj-log li > div").evaluateAll((els) =>
      els.map((el) => {
        const range = document.createRange();
        const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (node) =>
          node.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP,
        ).nextNode()!;
        const at = text.textContent!.search(/\S/);
        range.setStart(text, at);
        range.setEnd(text, at + 1);
        return Math.round(range.getBoundingClientRect().left);
      }),
    );
    expect(new Set(lefts).size).toBe(1);
  });
}
