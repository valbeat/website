/** 記録の行き先の名前。鍵は URL のホスト名 */
const places: Record<string, string> = {
  "speakerdeck.com": "Speaker Deck",
  "www.slideshare.net": "SlideShare",
  "zenn.dev": "Zenn",
  "qiita.com": "Qiita",
  "note.com": "note",
  "kjktk.hateblo.jp": "はてなブログ",
};

export function placeOf(url: string): string {
  const { hostname } = new URL(url);
  const place = places[hostname];
  if (!place) throw new Error(`places: 置き場所の名前が無い: ${hostname}`);
  return place;
}
