import { getPosts, isoDay } from "./posts";
import { parseNoteRss } from "./note-rss";
import { placeOf } from "./places";
import { talks } from "./talks";
import records from "./timeline.json";

export interface TimelineEntry {
  date: string;
  title: string;
  url: string;
  place: string;
  own?: true;
}

const isNote = ({ url }: { url: string }) => new URL(url).hostname === "note.com";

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

const slides = talks.flatMap(({ date, title, slides: url }) => (url ? [{ date, title, url }] : []));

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

export async function getTimeline() {
  const posts = (await getPosts()).map(({ id, data }) => ({
    date: isoDay(data.date),
    title: data.title,
    url: `/posts/${id}/`,
    place: "Posts",
    own: true as const,
  }));
  const entries = [...outside, ...posts].toSorted((a, b) => b.date.localeCompare(a.date));
  const year = entries[0].date.slice(0, 4);
  return {
    year,
    latest: entries.filter(({ date }) => date.startsWith(year)),
    older: entries.filter(({ date }) => !date.startsWith(year)),
  };
}

export const talkYears = byYear(talks);
