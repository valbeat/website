import type { APIRoute } from "astro";
import { type BlogPost, getPosts, isoDay } from "../../data/blog";
import { escapeXml } from "../../data/xml";

/** 記事が1件も無い間は作らない */
export async function getStaticPaths() {
  return (await getPosts()).length > 0 ? [{ params: { feed: "atom" } }] : [];
}

/** 記事の日付は時刻を持たないので、日本時間の0時にする */
const time = (date: Date) => `${isoDay(date)}T00:00:00+09:00`;
const modified = ({ data }: BlogPost) => data.updated ?? data.date;

/** 新着の一覧（Atom、RFC 4287）。id は、公開したあとに変えない */
export const GET: APIRoute = async ({ site }) => {
  const posts = await getPosts();
  const blog = new URL("/blog/", site).href;
  const latest = new Date(Math.max(...posts.map((post) => modified(post).getTime())));

  const entries = posts.map((post) => {
    const url = new URL(`${post.id}/`, blog).href;
    return `  <entry>
    <title>${escapeXml(post.data.title)}</title>
    <id>${url}</id>
    <link rel="alternate" type="text/html" href="${url}"/>
    <published>${time(post.data.date)}</published>
    <updated>${time(modified(post))}</updated>
    <summary>${escapeXml(post.data.description)}</summary>
  </entry>
`;
  });

  const feed = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ja">
  <title>梶川 琢馬のブログ</title>
  <id>${blog}</id>
  <link rel="alternate" type="text/html" href="${blog}"/>
  <link rel="self" type="application/atom+xml" href="${blog}atom.xml"/>
  <updated>${time(latest)}</updated>
  <author>
    <name>梶川 琢馬</name>
    <uri>${new URL("/", site).href}</uri>
  </author>
${entries.join("")}</feed>
`;
  return new Response(feed, { headers: { "Content-Type": "application/atom+xml; charset=utf-8" } });
};
