// 手で足す年ごとの記録（timeline.json）の書き間違いの確認
import { expect, test } from "@playwright/test";
import records from "../src/data/timeline.json" with { type: "json" };

test.skip(({ isMobile }) => isMobile, "画面を使わないので1回でよい");

test("every date is a real YYYY-MM-DD", () => {
  const wrong = records.filter(({ date }) => {
    const time = Date.parse(`${date}T00:00:00Z`);
    return Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== date;
  });
  expect(wrong).toEqual([]);
});

test("every record has a title and an https link", () => {
  const wrong = records.filter(({ title, url }) => {
    return title.trim() !== title || title === "" || !url.startsWith("https://");
  });
  expect(wrong).toEqual([]);
});

test("no link appears twice", () => {
  const urls = records.map(({ url }) => url);
  expect(urls.filter((url, index) => urls.indexOf(url) !== index)).toEqual([]);
});
