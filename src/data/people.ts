import { readdir, readFile } from "node:fs/promises";
import sharp from "sharp";
import { type Person, iconPath, personOf } from "../markdown/person";
import { getPosts } from "./posts";

const KEPT = "src/data/people";
const SIZE = 60;
const GROUND = "#e8e5dd";

const kept = await readdir(KEPT).catch(() => []);

async function portrait({ place, id }: Person): Promise<Uint8Array | undefined> {
  const file = kept.find((name) => name.toLowerCase().startsWith(`${place}-${id}.`));
  if (file) return readFile(`${KEPT}/${file}`);
  if (place !== "github" || process.env.POSTS_SAMPLE === "on") return undefined;
  try {
    const url = `https://github.com/${id}.png?size=${SIZE}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
    return new Uint8Array(await response.arrayBuffer());
  } catch (error) {
    console.warn(`people: ${id} のアイコンは取れないので GitHub の印を使う:`, error);
    return undefined;
  }
}

async function mark(place: Person["place"]): Promise<Uint8Array> {
  const margin = SIZE / 5;
  return sharp(`public/images/favicons/${place}-light.svg`, { density: 300 })
    .resize(SIZE - margin * 2, SIZE - margin * 2, { fit: "contain", background: "#0000" })
    .extend({ top: margin, bottom: margin, left: margin, right: margin, background: "#0000" })
    .png()
    .toBuffer();
}

async function icon(person: Person): Promise<Uint8Array> {
  const image = (await portrait(person)) ?? (await mark(person.place));
  return sharp(image).resize(SIZE, SIZE).flatten({ background: GROUND }).webp({ quality: 90 }).toBuffer();
}

export async function getPeople(): Promise<{ file: string; body: Uint8Array }[]> {
  const links = (await getPosts()).flatMap(({ body = "" }) => body.match(/https:\/\/[^\s)>\]"]+/g) ?? []);
  const people = new Map(
    links.flatMap((href) => {
      const person = personOf(href);
      return person ? [[iconPath(person), person] as const] : [];
    }),
  );
  return Promise.all(
    [...people].map(async ([path, person]) => ({ file: path.split("/").at(-1)!, body: await icon(person) })),
  );
}
