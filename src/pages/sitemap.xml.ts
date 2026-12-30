import type { APIRoute } from "astro";
import { getPosts, isoDay } from "../data/posts";
import { escapeXml } from "../data/xml";

/** 記事のほかのページ。直した日は確かに分からないので書かない */
const pages = ["/", "/about/", "/talks/"];

export const GET: APIRoute = async ({ site }) => {
  const posts = (await getPosts()).map(({ id, data }) => ({
    path: `/posts/${id}/`,
    modified: isoDay(data.updated ?? data.date),
  }));
  const latest = posts.map(({ modified }) => modified).sort().at(-1);
  const urls: { path: string; modified?: string }[] = [
    ...pages.map((path) => ({ path })),
    ...(latest ? [{ path: "/posts/", modified: latest }, ...posts] : []),
  ];

  const body = urls.map(({ path, modified }) => {
    const lastmod = modified ? `<lastmod>${modified}</lastmod>` : "";
    return `  <url><loc>${escapeXml(new URL(path, site).href)}</loc>${lastmod}</url>\n`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body.join("")}</urlset>
`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
};
