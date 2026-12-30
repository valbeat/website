import { expect, test } from "@playwright/test";
import { darkIconUrl, imageType, pickIconUrl } from "../src/data/icon-link.ts";

test.skip(({ isMobile }) => isMobile, "画面を使わないので1回でよい");

const page = "https://example.com/";

test("picks the smallest raster icon that is at least 32px", () => {
  const html = `<link rel="icon" sizes="16x16" href="/16.png"><link rel='shortcut icon' sizes='192x192' href='/192.png'><link href="https://cdn.example.com/32.png?a=1&amp;b=2" sizes="32x32" rel="icon"><link rel="icon" type="image/svg+xml" href="/a.svg"><link rel="apple-touch-icon" sizes="180x180" href="/apple.png">`;
  expect(pickIconUrl(html, page)).toBe("https://cdn.example.com/32.png?a=1&b=2");
});

test("falls back to the standard location", () => {
  expect(pickIconUrl("", page)).toBe("https://example.com/favicon.ico");
  expect(pickIconUrl('<link rel="icon" href="/a.svg">', page)).toBe("https://example.com/favicon.ico");
  expect(pickIconUrl('<link rel="icon" href=/a.png>', page)).toBe("https://example.com/a.png");
});

test("names the icon for dark screens", () => {
  expect(darkIconUrl("https://example.com/a.b/favicon.png")).toBe("https://example.com/a.b/favicon-dark.png");
});

test("recognizes images by their first bytes", () => {
  const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
  expect(imageType(bytes("\x89PNG\r\n\x1a\n0000"))).toBe("png");
  expect(imageType(bytes("\x00\x00\x01\x00\x01\x00"))).toBe("ico");
  expect(imageType(bytes("RIFF0000WEBP"))).toBe("webp");
  expect(imageType(bytes("<!DOCTYPE html>"))).toBeUndefined();
});
