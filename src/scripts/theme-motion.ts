// 明暗を替える時の動き。明るい方が、押したボタンから丸く広がる（暗くする時は、ボタンへ縮む）。
// 見た目は src/styles/components/theme-motion.css に書き、ここでは中心と半径だけを渡す。

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const lightScheme = matchMedia("(prefers-color-scheme: light)");

/** スマホのアドレス欄が隠れて、画面が縦に伸びた分 */
const SLACK = 80;

type Theme = "light" | "dark" | "system";

let current: ViewTransition | null = null;

const isLight = (theme: string | undefined) =>
  theme === "light" || (theme !== "dark" && lightScheme.matches);

/** apply で明暗を替える。動かせない時と、見た目が変わらない時は、その場で替える */
export function switchTheme(theme: Theme, from: Element, apply: () => void) {
  const root = document.documentElement;
  const light = isLight(theme);
  if (
    reducedMotion.matches ||
    !("startViewTransition" in document) ||
    light === isLight(root.dataset.theme)
  ) {
    apply();
    return;
  }

  const box = from.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + SLACK;
  root.style.setProperty("--motion-x", `${x}px`);
  root.style.setProperty("--motion-y", `${y}px`);
  root.style.setProperty("--motion-r", `${Math.ceil(radius)}px`);
  root.dataset.themeTo = light ? "light" : "dark";

  const transition = document.startViewTransition(apply);
  current = transition;
  // 画面が隠れている時など、動かせなくても apply は呼ばれる
  transition.ready.catch(() => {});
  const clean = () => {
    if (current !== transition) return;
    current = null;
    delete root.dataset.themeTo;
    for (const name of ["--motion-x", "--motion-y", "--motion-r"]) root.style.removeProperty(name);
  };
  transition.finished.then(clean, clean);
}
