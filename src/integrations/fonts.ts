import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import type { AstroIntegration } from "astro";
import subsetFont from "subset-font";

const sources = {
  400: new URL("../../fonts/KJSans-Regular.woff2", import.meta.url),
  500: new URL("../../fonts/KJSans-Medium.woff2", import.meta.url),
};

type Weight = keyof typeof sources;
const weights = Object.keys(sources).map(Number) as Weight[];

const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i));

const always = [...range(0x20, 0x7e), ...range(0x3000, 0x3015), ...range(0x3041, 0x30ff), ..."·×—―‘’“”…！（）：？～"];

const BOLD = /<(h[1-6]|b|strong)\b[^>]*>([\s\S]*?)<\/\1>/g;

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };

function textOf(html: string): string {
  return html
    .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
      hex || dec ? String.fromCodePoint(Number.parseInt(hex ?? dec, hex ? 16 : 10)) : (entities[name] ?? all),
    );
}

export function charsOf(html: string): Record<Weight, Set<string>> {
  const body = html.slice(html.indexOf("<body"));
  const bold = Array.from(body.matchAll(BOLD), ([, , inner]) => textOf(inner)).join("");
  return { 400: new Set(textOf(body)), 500: new Set(bold) };
}

export function unicodeRange(chars: Iterable<string>): string {
  const codes = Array.from(chars, (char) => char.codePointAt(0)!).sort((a, b) => a - b);
  const spans: [number, number][] = [];
  for (const code of codes) {
    const last = spans.at(-1);
    if (last && code === last[1] + 1) last[1] = code;
    else spans.push([code, code]);
  }
  const hex = (code: number) => code.toString(16).toUpperCase();
  return spans.map(([from, to]) => `U+${hex(from)}${to > from ? `-${hex(to)}` : ""}`).join(",");
}

export function fonts(): AstroIntegration {
  return {
    name: "site-fonts",
    hooks: {
      "astro:server:setup": ({ server }) => {
        server.middlewares.use(async (request, response, next) => {
          const weight = request.url?.match(/^\/fonts\/kj-sans-(400|500)\.woff2$/)?.[1];
          if (!weight) return next();
          response.setHeader("Content-Type", "font/woff2");
          response.end(await readFile(sources[Number(weight) as Weight]));
        });
      },
      "astro:build:done": async ({ dir, logger }) => {
        const files = await readdir(dir, { recursive: true });
        const pages = await Promise.all(
          files
            .filter((file) => file.endsWith(".html"))
            .map(async (file) => {
              const url = new URL(file, dir);
              const html = await readFile(url, "utf8");
              return { file, url, html, chars: charsOf(html), post: file.startsWith("posts/") };
            }),
        );
        await mkdir(new URL("fonts/posts/", dir), { recursive: true });

        const faces = new Map<string, string[]>();
        for (const weight of weights) {
          const source = await readFile(sources[weight]);
          const write = async (path: string, chars: Iterable<string>) => {
            const font = await subsetFont(source, [...chars].join(""), { targetFormat: "woff2" });
            await writeFile(new URL(`.${path}`, dir), font);
            logger.info(`${path} ${(font.length / 1024).toFixed(1)}KB`);
          };

          const shared = new Set(weight === 400 ? always : []);
          for (const page of pages) {
            if (!page.post) for (const char of page.chars[weight]) shared.add(char);
          }
          await write(`/fonts/kj-sans-${weight}.woff2`, shared);

          for (const { file, chars, post } of pages) {
            const extra = [...chars[weight]].filter((char) => !shared.has(char) && char >= " ");
            if (!post || extra.length === 0) continue;
            const path = `/fonts/${file.replace(/\/index\.html$/, "")}-${weight}.woff2`;
            await write(path, extra);
            const face = `@font-face{font-family:"KJ Sans";src:url("${path}") format("woff2");font-weight:${weight};font-display:swap;unicode-range:${unicodeRange(extra)}}`;
            faces.set(file, [...(faces.get(file) ?? []), face]);
          }
        }
        await Promise.all(
          pages
            .filter(({ file }) => faces.has(file))
            .map(({ file, url, html }) =>
              writeFile(url, html.replace("</head>", `<style>${faces.get(file)!.join("")}</style></head>`)),
            ),
        );
      },
    },
  };
}
