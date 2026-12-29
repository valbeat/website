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
 * 年ごとの記録。timeline.json にある、公開済みの物だけを載せる。
 * note-posts.json には note で公開していない記事も入っているので、ここでは読まない。
 */
const entries: TimelineEntry[] = records
  .toSorted((a, b) => b.date.localeCompare(a.date))
  .map((record) => ({ ...record, place: placeOf(record.url) }));

export const years = [...new Set(entries.map(({ date }) => date.slice(0, 4)))].map((year) => ({
  year,
  entries: entries.filter(({ date }) => date.startsWith(year)),
}));
