import { expect, test } from "@playwright/test";

test.use({ locale: "ja-JP", contextOptions: { reducedMotion: "reduce" } });

for (const path of ["/", "/talks/"]) {
  test(`置き場所は題名の前の印だけで見せ、名前は読み上げに残す: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    const links = page.locator(".kj-title");
    expect(await links.count()).toBeGreaterThan(0);
    await expect(links.filter({ hasText: "Speaker Deck" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: / Speaker Deck/ }).first()).toBeVisible();
    await expect(links.locator('img[alt=""]')).toHaveCount(0);

    const wrong = await links.evaluateAll((els) =>
      els.flatMap((a) => {
        const icon = Array.from(a.querySelectorAll("img")).find((img) => img.checkVisibility());
        if (a.getAttribute("target") !== "_blank") return icon ? [a.textContent] : [];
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
          box.left >= (a.closest(".kj-log")?.querySelector("time")?.getBoundingClientRect().right ?? 0);
        return beside ? [] : [a.textContent];
      }),
    );
    expect(wrong).toEqual([]);

    const lefts = await page.locator(":is(.kj-log, .kj-records) li > div").evaluateAll((els) =>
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

test("Home の記録は年で区切らず、日付を右端にそろえる", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("main h2")).toHaveCount(0);
  const rows = await page.locator(".kj-records li").evaluateAll((els) =>
    els.map((el) => {
      const time = el.querySelector("time")!;
      const row = el.getBoundingClientRect();
      const expected = time.dateTime.slice(0, 7).replace("-", "/");
      return {
        gap: Math.round(row.right - time.getBoundingClientRect().right),
        same: time.textContent === expected,
        top: row.top,
        bottom: row.bottom,
      };
    }));
  expect(rows.filter(({ gap, same }) => gap !== 0 || !same)).toEqual([]);
  const spaces = rows.slice(1).map(({ top }, i) => Math.round(top - rows[i].bottom));
  expect(spaces.filter((space) => space !== 0)).toEqual([]);
});
