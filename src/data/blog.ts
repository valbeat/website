import { type CollectionEntry, getCollection } from "astro:content";

export type BlogPost = CollectionEntry<"blog">;

/** 公開しているブログの記事を、新しい順に返す */
export async function getPosts(): Promise<BlogPost[]> {
  const posts = await getCollection("blog");
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** 記事の日付は時刻を持たない。YAML の日付は UTC の0時になるので、UTC のまま読む */
export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

const longDay = new Intl.DateTimeFormat("ja-JP", { dateStyle: "long", timeZone: "UTC" });

/** 2026年1月3日 */
export const readableDay = (date: Date) => longDay.format(date);
