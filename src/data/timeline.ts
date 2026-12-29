import { parseNoteRss } from "./note-rss";
import records from "./timeline.json";

export interface TimelineEntry {
  /** YYYY-MM-DD */
  date: string;
  title: string;
  url: string;
  place: string;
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

/** 年ごとの記録。登壇と Zenn は timeline.json に手で足す。公開済みの物だけを入れる */
const entries: TimelineEntry[] = [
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

export const years = byYear(entries);

/** これからの登壇。終わったら外し、スライドを timeline.json に足す */
export const upcomingTalks: TimelineEntry[] = [
  {
    date: "2027-01-09",
    title: "代数的データ型って何が嬉しいの？",
    url: "https://fortee.jp/burikaigi-2027/proposal/d26e7a8c-25df-4ac7-86ff-881947aa613d",
    place: "BuriKaigi 2027",
  },
  {
    date: "2027-01-16",
    title: "設計の良し悪しを結合バランスで考えてみる",
    url: "https://fortee.jp/phpcon-kansai2026/proposal/84217ca1-3de3-4ecf-ad30-684dc01fdcc7",
    place: "PHPカンファレンス関西 2026",
  },
];

/** 登壇だけの一覧。Speaker Deck に置いたスライドを登壇として数える */
export const talkYears = byYear(entries.filter(({ place }) => place === "Speaker Deck"));
