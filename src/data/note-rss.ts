export interface NoteArticle {
  /** YYYY-MM-DD（日本時間） */
  date: string;
  title: string;
  url: string;
}

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function text(xml: string, tag: string): string {
  const inner = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1] ?? "";
  const cdata = inner.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/)?.[1];
  if (cdata !== undefined) return cdata.trim();
  return inner
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
      if (hex) return String.fromCodePoint(Number.parseInt(hex, 16));
      if (dec) return String.fromCodePoint(Number(dec));
      return entities[name] ?? all;
    })
    .trim();
}

/** note の RSS から記事を取り出す。RSS に載るのは公開中の記事だけ */
export function parseNoteRss(xml: string): NoteArticle[] {
  if (!/<rss[\s>]/.test(xml) || !xml.includes("</rss>")) throw new Error("RSS ではない応答");
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item = ""]) => {
    // 本文に入ったタグを題名や URL と取り違えないように、先に外す
    const head = item.replace(/<description>[\s\S]*?<\/description>/, "");
    const [title, url, pubDate] = [text(head, "title"), text(head, "link"), text(head, "pubDate")];
    const time = new Date(pubDate);
    if (!title || !url.startsWith("https://note.com/") || Number.isNaN(time.getTime())) {
      throw new Error(`読めない記事がある: ${title || url || pubDate}`);
    }
    return { title, url, date: time.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }) };
  });
}
