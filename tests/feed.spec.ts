// サイトマップ、Atom、年ごとの記録に、公開しているページと記事がそろうかの確認。
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test.skip(({ isMobile }) => isMobile, "画面の広さで変わらないので1回でよい");

const SAMPLE = "http://localhost:8001";

/** 組み立てたページのうち、検索に出す物の canonical */
function canonicals(dist: string): string[] {
  return readdirSync(dist, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".html"))
    .map((file) => readFileSync(`${dist}/${file}`, "utf8"))
    .filter((html) => !html.includes('<meta name="robots" content="noindex"'))
    .map((html) => html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? "canonical が無い");
}

for (const [dist, base] of [
  ["dist", ""],
  ["dist-sample", SAMPLE],
]) {
  test(`サイトマップに全部のページがある: ${dist}`, async ({ request }) => {
    const xml = await (await request.get(`${base}/sitemap.xml`)).text();
    const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), ([, loc]) => loc);
    expect(locs.toSorted()).toEqual(canonicals(dist).toSorted());
  });
}

test("サイトマップの直した日は、記事に書いた日と同じ", async ({ request }) => {
  const xml = await (await request.get(`${SAMPLE}/sitemap.xml`)).text();
  expect(xml).toContain("sample-article/</loc><lastmod>2026-02-10</lastmod>");
  expect(xml).toContain("older-article/</loc><lastmod>2025-05-28</lastmod>");
  expect(xml).toContain("/about/</loc></url>");
});

test("Atom に、RFC 4287 で必ず要る物がそろう", async ({ page }) => {
  await page.goto(`${SAMPLE}/posts/`);
  const href = await page.locator('link[type="application/atom+xml"]').getAttribute("href");
  const feed = await page.evaluate(async (url) => {
    const xml = await (await fetch(url)).text();
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    const read = (parent: Element) =>
      Object.fromEntries(
        [...parent.children]
          .filter((el) => !["entry", "link", "author"].includes(el.localName))
          .map((el) => [el.localName, el.textContent]),
      );
    return {
      broken: doc.querySelector("parsererror")?.textContent ?? null,
      namespace: doc.documentElement.namespaceURI,
      self: doc.querySelector('feed > link[rel="self"]')?.getAttribute("href"),
      author: doc.querySelector("feed > author > name")?.textContent,
      top: read(doc.documentElement),
      entries: [...doc.querySelectorAll("entry")].map((entry) => ({
        ...read(entry),
        link: entry.querySelector('link[rel="alternate"]')?.getAttribute("href"),
      })),
    };
  }, href!);

  const list = "https://kajitack.com/posts/";
  // 住所を変えても、id は変えない
  const name = "https://kajitack.com/blog/";
  expect(feed).toMatchObject({
    broken: null,
    namespace: "http://www.w3.org/2005/Atom",
    self: `${list}atom.xml`,
    author: "梶川 琢馬",
    top: { id: name, updated: "2026-02-10T00:00:00+09:00" },
    entries: [
      {
        id: `${name}sample-article/`,
        link: `${list}sample-article/`,
        published: "2026-01-03T00:00:00+09:00",
        updated: "2026-02-10T00:00:00+09:00",
      },
      { id: `${name}older-article/`, title: "前の年の見本の記事 A & B" },
    ],
  });
});

test("src/content/posts の記事が、全部ページになり、一覧と Atom に載る", async ({ page, request }) => {
  const names = readdirSync("src/content/posts", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => `/posts/${name}/`);
  expect(names.length).toBeGreaterThan(0);
  for (const path of names) expect((await request.get(path)).status(), path).toBe(200);

  await page.goto("/posts/");
  const listed = await page
    .locator(".kj-posts a")
    .evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
  expect(listed.toSorted()).toEqual(names.toSorted());

  const xml = await (await request.get("/posts/atom.xml")).text();
  const entries = xml.split("<entry>").slice(1);
  const links = entries.map(
    (entry) => entry.match(/<link [^>]*href="https:\/\/kajitack\.com([^"]+)"/)?.[1] ?? "link が無い",
  );
  expect(links.toSorted()).toEqual(names.toSorted());
  // id は、住所を変える前の形のまま
  const ids = entries.map(
    (entry) => entry.match(/<id>https:\/\/kajitack\.com([^<]+)<\/id>/)?.[1] ?? "id が無い",
  );
  expect(ids.toSorted()).toEqual(names.map((path) => path.replace("/posts/", "/blog/")).toSorted());
});

test("年ごとの記録に、記事が日付の順で混ざる", async ({ page }) => {
  await page.goto(`${SAMPLE}/`);
  const row = page.locator(".kj-log li", { hasText: "見本の記事 長い題名" });
  await expect(row.locator("time")).toHaveText("01/03");
  await expect(row.locator("a")).toHaveAttribute("href", "/posts/sample-article/");
  await expect(row.locator("a")).not.toHaveAttribute("target");
  await expect(row.locator("img")).toHaveCount(0);
  const dates = await page
    .locator(".kj-log time")
    .evaluateAll((els) => els.map((el) => el.getAttribute("datetime") ?? ""));
  expect(dates).toEqual(dates.toSorted().toReversed());

  await page.goto(`${SAMPLE}/talks/`);
  await expect(page.getByText("見本の記事")).toHaveCount(0);
});

test("転送の先に、全部ページかファイルがある", () => {
  const lines = readFileSync("public/_redirects", "utf8")
    .split("\n")
    .filter((line) => line !== "" && !line.startsWith("#"));
  expect(lines.length).toBeGreaterThan(0);
  for (const line of lines) {
    const [from, to, status] = line.split(" ");
    expect(status, line).toBe("301");
    expect(existsSync(`dist${to.endsWith("/") ? `${to}index.html` : to}`), line).toBe(true);
    expect(existsSync(`dist${from.endsWith("/") ? `${from}index.html` : from}`), line).toBe(false);
  }
});
