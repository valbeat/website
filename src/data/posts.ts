import { type CollectionEntry, getCollection } from "astro:content";

export type Post = CollectionEntry<"posts">;

export async function getPosts(): Promise<Post[]> {
  const posts = await getCollection("posts");
  return posts.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

const longDay = new Intl.DateTimeFormat("ja-JP", { dateStyle: "long", timeZone: "UTC" });

export const readableDay = (date: Date) => longDay.format(date);
