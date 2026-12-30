import type { APIRoute } from "astro";
import { type Post, getPosts, isoDay } from "../../data/posts";
import { escapeXml } from "../../data/xml";

/** 記事が1件も無い間は作らない */
export async function getStaticPaths() {
  return (await getPosts()).length > 0 ? [{ params: { feed: "atom" } }] : [];
}

/** 記事の日付は時刻を持たないので、日本時間の0時にする */
const time = (date: Date) => `${isoDay(date)}T00:00:00+09:00`;
const modified = ({ data }: Post) => data.updated ?? data.date;

/** 新着の一覧（Atom、RFC 4287）。id は、公開したあとに変えない */
export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const list = new URL("/posts/", site).href;
  // id は住所ではなく、記事を見分ける名札。住所を /blog/ から変えたあとも、公開した時のまま使う
  const name = new URL("/blog/", site).href;
  const latest = new Date(Math.max(...posts.map((post) => modified(post).getTime())));

  const entries = posts.map((post) => {
    const url = new URL(`${post.id}/`, list).href;
    return `  <entry>
    <title>${escapeXml(post.data.title)}</title>
    <id>${name}${post.id}/</id>
    <link rel="alternate" type="text/html" href="${url}"/>
    <published>${time(post.data.date)}</published>
    <updated>${time(modified(post))}</updated>
    <summary>${escapeXml(post.data.description)}</summary>
  </entry>
`;
  });

  const feed = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ja">
  <title>梶川 琢馬の記事</title>
  <id>${name}</id>
  <link rel="alternate" type="text/html" href="${list}"/>
  <link rel="self" type="application/atom+xml" href="${list}atom.xml"/>
  <updated>${time(latest)}</updated>
  <author>
    <name>梶川 琢馬</name>
    <uri>${new URL("/", site).href}</uri>
  </author>
${entries.join("")}</feed>
`;
  return new Response(feed, { headers: { "Content-Type": "application/atom+xml; charset=utf-8" } });
};
