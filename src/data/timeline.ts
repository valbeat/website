import { getPosts, isoDay } from "./posts";
import { parseNoteRss } from "./note-rss";
import { talks } from "./talks";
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
  "qiita.com": "Qiita",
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

/** スライドを公開した登壇 */
const slides = talks.flatMap(({ date, title, slides: url }) => (url ? [{ date, title, url }] : []));

/** ほかのサイトに置いた物。Zenn と Qiita は timeline.json に手で足す。公開済みの物だけを入れる */
const outside: TimelineEntry[] = [
  ...slides,
  ...records.filter((record) => !isNote(record)),
  ...(await noteArticles()),
]
  .toSorted((a, b) => b.date.localeCompare(a.date))
  .map((record) => ({ ...record, place: placeOf(record.url) }));

function byYear<T extends { date: string }>(list: T[]) {
  return [...new Set(list.map(({ date }) => date.slice(0, 4)))].map((year) => ({
    year,
    entries: list.filter(({ date }) => date.startsWith(year)),
  }));
}

/** 年ごとの記録。記事も混ぜる */
export async function getYears() {
  const posts = (await getPosts()).map(({ id, data }) => ({
    date: isoDay(data.date),
    title: data.title,
    url: `/posts/${id}/`,
    place: "Posts",
    own: true as const,
  }));
  return byYear([...outside, ...posts].toSorted((a, b) => b.date.localeCompare(a.date)));
}

/** 登壇だけの一覧。スライドの無い登壇も入れる */
export const talkYears = byYear(talks);
