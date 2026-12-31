import { readFile } from "node:fs/promises";
import type { SatteriProcessorOptions } from "@astrojs/markdown-satteri";
import { imageMetadata } from "astro/assets/utils";

type HastPlugins = NonNullable<SatteriProcessorOptions["hastPlugins"]>;
type HastPlugin = Exclude<
  HastPlugins[number],
  ((...args: never[]) => unknown) | readonly unknown[] | false | null | undefined
>;
type ElementVisitor = Exclude<NonNullable<HastPlugin["element"]>, readonly unknown[]>;
type Element = Parameters<ElementVisitor["visit"]>[0];

interface Image {
  src: string;
  alt: string;
  caption: string;
}

interface Photo extends Image {
  id: string;
  /** 横 ÷ 縦 */
  ratio: number;
  /** 元の画像の縦の長さ（px） */
  height: number;
}

/** 記事の文章の幅と、写真の高さの上限（rem）。CSS の --measure-tall と --photo-height と同じ */
const COLUMN = 40;
const HEIGHT = 36;

const round = (value: number) => Math.round(value * 1000) / 1000;

function element(
  tagName: string,
  properties: Element["properties"],
  children: Element["children"] = [],
): Element {
  return { type: "element", tagName, properties, children };
}

/** 3枚までを1列にする。4枚は2枚ずつ、5枚は3枚と2枚に分ける */
export function rowsOf<T>(items: T[]): T[][] {
  const rows: T[][] = [];
  for (let rest = items; rest.length > 0; rest = rest.slice(rows.at(-1)!.length)) {
    rows.push(rest.slice(0, Math.ceil(rest.length / Math.ceil(rest.length / 3))));
  }
  return rows;
}

/** 画像だけの段落なら、その画像を返す。サイトの中に置いた画像だけを扱う */
function imagesOf(paragraph: Element): Image[] {
  const images: Image[] = [];
  for (const child of paragraph.children) {
    if (child.type === "text" && child.value.trim() === "") continue;
    if (child.type !== "element") return [];
    if (child.tagName === "br") continue;
    const { src, alt, title } = child.properties;
    if (child.tagName !== "img" || typeof src !== "string" || !src.startsWith(".")) return [];
    images.push({ src, alt: String(alt ?? ""), caption: String(title ?? "") });
  }
  return images;
}

function photoRow(row: Photo[]): Element {
  const total = row.reduce((sum, { ratio }) => sum + ratio, 0);
  const limit = Math.min(...row.map(({ height }) => height));
  return element(
    "div",
    { className: ["kj-photo-row"], style: `--total: ${round(total)}; --limit: ${limit}px` },
    row.map((photo) => figure(photo, photo.ratio / total)),
  );
}

function figure({ id, src, alt, caption, ratio }: Photo, share: number): Element {
  const sizes = [
    `${round(100 * share)}vw`,
    `${round(COLUMN * share)}rem`,
    `${round(HEIGHT * ratio)}rem`,
    `${round(60 * ratio)}vh`,
  ];
  return element("figure", { className: ["kj-photo"], style: `--ratio: ${round(ratio)}` }, [
    element("button", { type: "button", popovertarget: id, title: "大きく見る" }, [
      element("img", { src, alt, sizes: `min(${sizes.join(", ")})` }),
    ]),
    ...(caption ? [element("figcaption", {}, [{ type: "text", value: caption }])] : []),
    element("div", { id, popover: "auto", role: "dialog", "aria-label": alt || caption || "写真の拡大表示", className: ["kj-zoom"] }, [
      element("button", { type: "button", popovertarget: id, popovertargetaction: "hide", autofocus: true }, [
        element("img", { src, alt: "", sizes: `min(100vw, ${round(100 * ratio)}vh)` }),
        element("span", {}, [{ type: "text", value: "閉じる" }]),
      ]),
    ]),
  ]);
}

/**
 * 画像だけの段落を、写真の並びにする。
 * 続けて書いた画像は横に並べ、空の行で分けた画像は1枚ずつ中央に置く。
 */
export function photos(): HastPlugins[number] {
  // 番号は記事ごとに1から付ける
  return () => {
    let count = 0;
    return {
      name: "photos",
      element: {
        filter: ["p"],
        async visit(node, ctx) {
          const { fileURL } = ctx;
          const images = imagesOf(node);
          if (!fileURL || images.length === 0) return;
          const ids = images.map(() => `photo-${++count}`);
          const items = await Promise.all(
            images.map(async (image, i) => {
              const { width, height } = await imageMetadata(await readFile(new URL(image.src, fileURL)), image.src);
              return { ...image, id: ids[i], ratio: width / height, height };
            }),
          );
          return element("div", { className: ["kj-photos"] }, rowsOf(items).map(photoRow));
        },
      },
    };
  };
}
