// @ts-check
const { test, expect } = require("@playwright/test");
const { parseNoteRss } = require("../src/data/note-rss.ts");

const item = (/** @type {string} */ inner) =>
  `<rss version="2.0"><channel><title>kajitack</title><link>https://note.com/kajitack</link>${inner}</channel></rss>`;

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "画面を使わないので1回でよい");
});

test("reads title, url and the Japanese date of each article", () => {
  const xml = item(`<item><title>A &amp; B</title><description><![CDATA[<title>本文</title><link>https://example.com/</link>]]></description><pubDate>Tue, 15 Dec 2026 16:20:58 +0000</pubDate><link>https://note.com/kajitack/n/n1</link></item><item><title><![CDATA[C < D]]></title><pubDate>Tue, 01 Dec 2026 09:00:00 +0900</pubDate><link>https://note.com/kajitack/n/n2</link></item>`);
  expect(parseNoteRss(xml)).toEqual([
    { title: "A & B", url: "https://note.com/kajitack/n/n1", date: "2026-12-16" },
    { title: "C < D", url: "https://note.com/kajitack/n/n2", date: "2026-12-01" },
  ]);
});

test("returns nothing when no article is published", () => {
  expect(parseNoteRss(item(""))).toEqual([]);
});

test("rejects responses that are not a readable feed", () => {
  expect(() => parseNoteRss("<html>error</html>")).toThrow();
  expect(() => parseNoteRss(item("<item><title>A</title></item>"))).toThrow();
});
