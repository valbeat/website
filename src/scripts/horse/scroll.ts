/** 次の場面へ移り終わるまでに、スクロールする長さ。画面の高さを1とする */
export const SCENE_SCROLL = 0.85;

/**
 * 場面が始まるスクロールの位置。文字が短い場面でも、次へ移る長さは取る。
 * 取らないと、開いた時にもう次の場面が混ざる
 */
export function sceneStarts(tops: number[], height: number): number[] {
  const starts: number[] = [];
  for (const top of tops) {
    const previous = starts.at(-1);
    starts.push(previous === undefined ? 0 : Math.max(top, previous + height * SCENE_SCROLL));
  }
  return starts;
}
