export const SCENE_SCROLL = 0.85;

export function sceneStarts(tops: number[], height: number): number[] {
  const starts: number[] = [];
  for (const top of tops) {
    const previous = starts.at(-1);
    starts.push(previous === undefined ? 0 : Math.max(top, previous + height * SCENE_SCROLL));
  }
  return starts;
}
