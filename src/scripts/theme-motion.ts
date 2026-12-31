const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const lightScheme = matchMedia("(prefers-color-scheme: light)");

const SLACK = 80;

type Theme = "light" | "dark" | "system";

let current: ViewTransition | null = null;
let latest = 0;

const isLight = (theme: string | undefined) =>
  theme === "light" || (theme !== "dark" && lightScheme.matches);

export function switchTheme(theme: Theme, from: Element, apply: () => void) {
  const root = document.documentElement;
  const light = isLight(theme);
  const turn = ++latest;
  if (
    reducedMotion.matches ||
    !("startViewTransition" in document) ||
    light === isLight(root.dataset.theme)
  ) {
    current?.skipTransition();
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

  const transition = document.startViewTransition(() => {
    if (turn === latest) apply();
  });
  current = transition;
  transition.ready.catch(() => {});
  const clean = () => {
    if (current !== transition) return;
    current = null;
    delete root.dataset.themeTo;
    for (const name of ["--motion-x", "--motion-y", "--motion-r"]) root.style.removeProperty(name);
  };
  transition.finished.then(clean, clean);
}
