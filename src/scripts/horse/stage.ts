import { CAMERAS, NEAR_GAP, NEAR_REACH } from "./cameras.ts";
import { SCENE_SCROLL, sceneStarts } from "./scroll.ts";
import type { Camera, Horse, LightName } from "./engine.ts";
import type { Vec3 } from "./mesh.ts";

const EYE: Vec3 = [0, -1.21, 2.28];
const TURN_MS = 900;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const wideScreen = matchMedia("(min-aspect-ratio: 3/2)");
const lightScheme = matchMedia("(prefers-color-scheme: light)");

let live: { horse: Horse; mix: typeof import("./engine.ts").mix } | null = null;
let turning: { camera: Camera; light: number; progress: number } | null = null;
let starting = false;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

const scenes = () =>
  [...document.querySelectorAll<HTMLElement>("main [data-horse-view]")].map((el) => ({
    el,
    view: el.dataset.horseView ?? "near",
    light: (el.dataset.horseLight || "studio") as LightName,
  }));

function ground(): Vec3 {
  const stage = document.querySelector("[data-horse-stage]");
  const value = stage ? getComputedStyle(stage).backgroundColor : "";
  const rgb = /^rgb\((\d+), (\d+), (\d+)\)$/.exec(value);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : [10, 10, 11];
}

const ON_LIGHT: Partial<Record<LightName, LightName>> = { studio: "day", rim: "studio" };
const fitLight = (light: LightName) => (ground()[0] > 127 && ON_LIGHT[light]) || light;

function fillWidth(h: number, el: HTMLElement): Camera {
  const { near, nearWide } = CAMERAS;
  const panel = el.querySelector(".kj-panel");
  if (!panel) return near;
  const reach = (innerWidth - panel.getBoundingClientRect().right - NEAR_GAP) / h;
  const t = clamp01((reach - NEAR_REACH.near) / (NEAR_REACH.wide - NEAR_REACH.near));
  const lerp = (a: number, b: number) => a + (b - a) * t;
  const zoom = ({ fov }: Camera) => 1 / Math.tan((fov * Math.PI) / 360);
  return {
    ...near,
    fov: (360 / Math.PI) * Math.atan(1 / lerp(zoom(near), zoom(nearWide))),
    s: lerp(near.s, nearWide.s),
    sy: lerp(near.sy ?? 0, nearWide.sy ?? 0),
  };
}

function cameraFor(horse: Horse, { view, el }: { view: string; el: HTMLElement }) {
  const { clientWidth: w, clientHeight: h } = horse.cv;
  if (view === "near" && wideScreen.matches) return fillWidth(h, el);
  return (w / h < 1.1 && CAMERAS[`${view}Phone`]) || CAMERAS[view];
}

function arc(camera: Camera, from: Camera, to: Camera, t: number): Camera {
  const offset = (c: Camera) => c.eye.map((x, i) => x - c.tgt[i]);
  const a = offset(from);
  const b = offset(to);
  const la = Math.hypot(...a);
  const lb = Math.hypot(...b);
  const direction = a.map((x, i) => x / la + (b[i] / lb - x / la) * t);
  const scale = (la + (lb - la) * t) / Math.hypot(...direction);
  const along = (i: number) => camera.tgt[i] + direction[i] * scale;
  return { ...camera, eye: [along(0), along(1), along(2)] };
}

function update() {
  if (!live) return;
  const { horse, mix } = live;
  const list = scenes();
  if (!list.length) return;

  const h = innerHeight;
  const y = scrollY;
  const starts = sceneStarts(list.map(({ el }) => el.getBoundingClientRect().top + y), h);
  let i = 0;
  while (i < starts.length - 1 && y >= starts[i + 1]) i++;
  const here = list[i];
  const next = list.at(i + 1);

  let t = next ? clamp01((y - starts[i + 1]) / (h * SCENE_SCROLL) + 1) : 0;
  t = t * t * (3 - 2 * t);
  const from = cameraFor(horse, here);
  const camera = next ? mix(from, cameraFor(horse, next), t) : from;
  const light = fitLight(here.light);
  const nextLight = next ? fitLight(next.light) : light;

  horse.o.spread = turning ? EYE : undefined;
  if (!turning) {
    horse.cam = camera;
    horse.light(nextLight, [light, t]);
    return;
  }
  const p = turning.progress;
  const eased = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
  horse.cam = arc(mix(turning.camera, camera, eased), turning.camera, camera, eased);
  horse.light(t > 0.5 ? nextLight : light, [turning.light, eased]);
}

function turn() {
  if (!live) return;
  const [a, b, t] = live.horse.lt;
  const mine = { camera: live.horse.cam, light: t > 0.5 ? b : a, progress: 0 };
  const start = performance.now();
  turning = mine;
  update();
  const step = (now: number) => {
    if (turning !== mine) return;
    mine.progress = clamp01((now - start) / TURN_MS);
    if (mine.progress >= 1) turning = null;
    update();
    if (turning) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

async function loadIcon() {
  if (!scenes().some(({ light }) => light === "icon")) return;
  await import("./icon.ts");
  live?.horse.kick();
}

async function start() {
  const stage = document.querySelector("[data-horse-stage]");
  if (!stage || live || starting || reducedMotion.matches) return;
  starting = true;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  try {
    const engine = await import("./engine.ts");
    if (reducedMotion.matches) return;
    stage.append(canvas);
    const first = scenes().at(0);
    const horse = new engine.Horse(canvas, {
      cam: CAMERAS[first?.view ?? "near"] ?? CAMERAS.near,
      light: fitLight(first?.light ?? "studio"),
      bg: ground(),
      hit: document.documentElement,
      level: 0,
      top: 0.3,
      radius: 0.5,
      soft: 0.26,
      lift: 0.085,
      speed: 1.5,
      step: 0.2,
    });
    live = { horse, mix: engine.mix };
    update();
    await loadIcon();
  } catch {
    canvas.remove();
    live = null;
  } finally {
    starting = false;
  }
}

function onTheme() {
  if (!live) return;
  live.horse.o.bg = ground();
  update();
  live.horse.kick();
}

addEventListener("scroll", update, { passive: true });
addEventListener("resize", update);
new MutationObserver(onTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});
lightScheme.addEventListener("change", onTheme);
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches && live) {
    live.horse.dispose();
    live = null;
    turning = null;
  } else start();
});

document.addEventListener("astro:before-swap", () => {
  document.querySelector("[data-horse-stage]")?.setAttribute("data-dawn", "done");
});
document.addEventListener("astro:after-swap", () => {
  turn();
  loadIcon();
});
document.addEventListener("astro:page-load", start);
