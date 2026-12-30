import { getPosts, isoDay } from "./blog";
import { parseNoteRss } from "./note-rss";
import records from "./timeline.json";

export interface TimelineEntry {
  /** YYYY-MM-DD */
  date: string;
  title: string;
  url: string;
  place: string;
  /** このサイトの中のページ */
  own?: true;
}

const places: Record<string, string> = {
  "speakerdeck.com": "Speaker Deck",
  "zenn.dev": "Zenn",
  "note.com": "note",
};

function placeOf(url: string): string {
  const { hostname } = new URL(url);
  const place = places[hostname];
  if (!place) throw new Error(`timeline: 置き場所の名前が無い: ${hostname}`);
  return place;
}

const isNote = ({ url }: { url: string }) => new URL(url).hostname === "note.com";

/**
 * 公開中の note の記事を、ビルドの時に RSS から取る。取れない時は timeline.json に控えてある分を使う。
 * 画面テストでは絵が変わらないように、NOTE_RSS=off で控えだけを使う。
 */
async function noteArticles() {
  const saved = records.filter(isNote);
  if (import.meta.env.NOTE_RSS === "off") return saved;
  try {
    const response = await fetch("https://note.com/kajitack/rss", {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const articles = parseNoteRss(await response.text());
    console.log(`timeline: note の RSS から ${articles.length} 件`);
    return articles;
  } catch (error) {
    console.warn(`timeline: note の RSS が取れないので控えの ${saved.length} 件を使う:`, error);
    return saved;
  }
}

/** ほかのサイトに置いた物。登壇と Zenn は timeline.json に手で足す。公開済みの物だけを入れる */
const outside: TimelineEntry[] = [
  ...records.filter((record) => !isNote(record)),
  ...(await noteArticles()),
]
  .toSorted((a, b) => b.date.localeCompare(a.date))
  .map((record) => ({ ...record, place: placeOf(record.url) }));

function byYear(list: TimelineEntry[]) {
  return [...new Set(list.map(({ date }) => date.slice(0, 4)))].map((year) => ({
    year,
    entries: list.filter(({ date }) => date.startsWith(year)),
  }));
}

/** 年ごとの記録。ブログの記事も混ぜる */
export async function getYears() {
  const posts = (await getPosts()).map(({ id, data }) => ({
    date: isoDay(data.date),
    title: data.title,
    url: `/blog/${id}/`,
    place: "Blog",
    own: true as const,
  }));
  return byYear([...outside, ...posts].toSorted((a, b) => b.date.localeCompare(a.date)));
}

/** 登壇だけの一覧。Speaker Deck に置いたスライドを登壇として数える */
export const talkYears = byYear(outside.filter(({ place }) => place === "Speaker Deck"));
