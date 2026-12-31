import records from "./talks.json" with { type: "json" };

export interface Talk {
  /**
   * 話した日 YYYY-MM-DD。スライドを公開した日ではない。
   * 何日か続く催しで話した日が分からなければ初日、催しの日も分からなければ YYYY-MM
   */
  date: string;
  title: string;
  event: { name: string; url?: string };
  slides?: string;
  video?: string;
}

/** 登壇。終わった物だけを talks.json に手で足す */
export const talks: Talk[] = records.toSorted((a, b) => b.date.localeCompare(a.date));
