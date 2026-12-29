import posts from "./note-posts.json";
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
  "github.com": "GitHub",
  "note.com": "note",
};

function placeOf(url: string): string {
  const { hostname } = new URL(url);
  const place = places[hostname];
  if (!place) throw new Error(`timeline: 置き場所の名前が無い: ${hostname}`);
  return place;
}

/**
 * 年ごとの記録。登壇、Zenn、GitHub は timeline.json、note は記事データから作る。
 * サイト内のブログ（/blog/）は完成するまで載せず、note の記事は note のページへつなぐ。
 */
const entries: TimelineEntry[] = [
  ...records,
  // note は公開の時刻まであるので、同じ日の中も新しい順にできる
  ...posts,
]
  .sort((a, b) => b.date.localeCompare(a.date))
  .map(({ date, title, url }) => ({ date: date.slice(0, 10), title, url, place: placeOf(url) }));

export const years = [...new Set(entries.map(({ date }) => date.slice(0, 4)))].map((year) => ({
  year,
  entries: entries.filter(({ date }) => date.startsWith(year)),
}));
