// 記事の原稿の確認。元の画像も公開リポジトリから読めるので、中の情報まで見る。
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import sharp from "sharp";

test.skip(({ isMobile }) => isMobile, "画面を使わないので1回でよい");

const articles = ["src/content/posts", "tests/posts"].flatMap((base) =>
  readdirSync(base, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ name: entry.name, dir: join(base, entry.name) })),
);

test("フォルダ名は、日付で始まらない英小文字と数字とハイフンだけ", () => {
  const wrong = articles.filter(
    ({ name }) => !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || /^\d{4}-\d{2}/.test(name),
  );
  expect(wrong).toEqual([]);
});

test("どのフォルダにも index.md があり、画像に説明が付いている", () => {
  for (const { dir } of articles) {
    const file = join(dir, "index.md");
    expect(existsSync(file), file).toBe(true);
    expect(readFileSync(file, "utf8"), file).not.toMatch(/!\[\s*\]/);
  }
});

test("画像に、撮影場所などの情報が残っていない", async () => {
  const images = articles.flatMap(({ dir }) =>
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter((file) => !file.endsWith(".md") && file.includes("."))
      .map((file) => join(dir, file)),
  );
  expect(images.length).toBeGreaterThan(0);
  for (const image of images) {
    const { exif, xmp, iptc } = await sharp(image).metadata();
    expect({ image, exif, xmp, iptc }).toEqual({ image, exif: undefined, xmp: undefined, iptc: undefined });
  }
});
