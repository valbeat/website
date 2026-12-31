import { expect, test } from "@playwright/test";
import { shortDate } from "../src/data/record-date.ts";
import { talks } from "../src/data/talks.ts";

test.describe("記録", () => {
  test.skip(({ isMobile }) => isMobile, "画面を使わないので1回でよい");

  test("every date is a real YYYY-MM-DD or YYYY-MM", () => {
    const wrong = talks.filter(({ date }) => {
      const day = date.length === 7 ? `${date}-01` : date;
      const time = Date.parse(`${day}T00:00:00Z`);
      return Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day;
    });
    expect(wrong).toEqual([]);
  });

  test("日の分からない記録は、月だけを出す", () => {
    expect(shortDate("2026-12-05")).toBe("12/05");
    expect(shortDate("2013-09")).toBe("9月");
  });

  test("every talk has a title and an event", () => {
    const wrong = talks.filter(({ title, event }) =>
      [title, event.name].some((text) => text === "" || text.trim() !== text),
    );
    expect(wrong).toEqual([]);
  });

  test("every link is https and appears once", () => {
    const urls = talks.flatMap(({ event, slides, video }) =>
      [event.url, slides, video].filter((url) => url !== undefined),
    );
    expect(urls.filter((url) => !url.startsWith("https://"))).toEqual([]);
    expect(urls.filter((url, index) => urls.indexOf(url) !== index)).toEqual([]);
  });
});

test("Talks に、全部の登壇の催しと動画が出る", async ({ page }) => {
  await page.goto("/talks/");
  await expect(page.locator(".kj-log li")).toHaveCount(talks.length);
  const videos = talks.filter(({ video }) => video);
  await expect(page.getByRole("link", { name: /の動画/ })).toHaveCount(videos.length);
  for (const { event, video } of videos) {
    const link = page.getByRole("link", { name: `${event.name}の動画`, exact: false });
    await expect(link).toHaveAttribute("href", video!);
  }
});

test("スライドの無い登壇は、題名をリンクにしない", async ({ page }) => {
  await page.goto("/talks/");
  const slides = talks.filter((talk) => talk.slides);
  await expect(page.locator(".kj-title")).toHaveCount(slides.length);
  for (const { date, title } of talks.filter((talk) => !talk.slides)) {
    const row = page.locator(".kj-log li").filter({ hasText: title }).filter({ has: page.locator(`time[datetime="${date}"]`) });
    await expect(row).toBeVisible();
    await expect(row.getByRole("link", { name: title })).toHaveCount(0);
  }
});
