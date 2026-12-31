import records from "./talks.json" with { type: "json" };

export interface Talk {
  date: string;
  title: string;
  event: { name: string; url?: string };
  slides?: string;
  video?: string;
}

export const talks: Talk[] = records.toSorted((a, b) => b.date.localeCompare(a.date));
