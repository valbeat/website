// 馬の舞台。先に出ている静止画の上に、動かせる環境でだけ canvas を重ねる。
// - 普段は描き直さない。触れた時、スクロールした時、ページを移る時だけ動く
// - 動きを減らす設定、WebGL2 か GPU が無い環境では何もしない（静止画のまま）
// - 馬のデータと描画は大きいので、必要になってから読み込む
import CAMERAS from "./cameras.json";

/** 光が広がり始める、目のブロックの位置 */
const EYE = [0, -1.21, 2.28];
/** ページを移る時に、次の角度へ回る長さ（ミリ秒） */
const TURN_MS = 900;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const lightScheme = matchMedia("(prefers-color-scheme: light)");

let horse = null;
let mix = null;
let turning = null;
let starting = false;

const clamp01 = (x) => Math.max(0, Math.min(1, x));

/** 今のページの場面。<main> の中の data-horse-view と data-horse-light を上から並べる */
const scenes = () =>
  [...document.querySelectorAll("main [data-horse-view]")].map((el) => ({
    el,
    view: el.dataset.horseView,
    light: el.dataset.horseLight || "studio",
  }));

/** 地の色。--ink をそのまま使う */
function ground() {
  const value = getComputedStyle(document.documentElement).getPropertyValue("--ink").trim();
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  return hex ? [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)) : [10, 10, 11];
}

/** 明るい地では rim の輪郭が溶けるので、studio に替える */
const fitLight = (light) => (light === "rim" && ground()[0] > 127 ? "studio" : light);

/** 縦長の枠では、スマホ用のカメラにする */
function cameraFor(view) {
  const { clientWidth: w, clientHeight: h } = horse.cv;
  return (w / h < 1.1 && CAMERAS[`${view}Phone`]) || CAMERAS[view];
}

/** カメラを馬のまわりの弧に沿って動かす。まっすぐ動かすと途中で近づきすぎ、文字に重なる */
function arc(from, to, t) {
  const camera = mix(from, to, t);
  const offset = (c) => c.eye.map((x, i) => x - c.tgt[i]);
  const a = offset(from);
  const b = offset(to);
  const la = Math.hypot(...a);
  const lb = Math.hypot(...b);
  const direction = a.map((x, i) => x / la + (b[i] / lb - x / la) * t);
  const scale = (la + (lb - la) * t) / Math.hypot(...direction);
  return { ...camera, eye: direction.map((x, i) => camera.tgt[i] + x * scale) };
}

/** スクロールの位置から、カメラと光を決める。ページを移っている途中なら、そこへ向かう途中を見せる */
function update() {
  if (!horse) return;
  const list = scenes();
  if (!list.length) return;

  const h = innerHeight;
  const y = scrollY;
  const tops = list.map(({ el }, i) => (i ? el.getBoundingClientRect().top + y : 0));
  let i = 0;
  while (i < tops.length - 1 && y >= tops[i + 1]) i++;
  const here = list[i];
  const next = list[i + 1];

  let t = next ? clamp01((y - (tops[i + 1] - h * 0.85)) / (h * 0.85)) : 0;
  t = t * t * (3 - 2 * t);
  const from = cameraFor(here.view);
  const camera = next ? mix(from, cameraFor(next.view), t) : from;
  const light = fitLight(here.light);
  const nextLight = next ? fitLight(next.light) : light;

  horse.o.spread = turning ? EYE : 0;
  if (!turning) {
    horse.cam = camera;
    horse.light(nextLight, [light, t]);
    return;
  }
  const p = turning.progress;
  const eased = p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2;
  horse.cam = arc(turning.camera, camera, eased);
  horse.light(t > 0.5 ? nextLight : light, [turning.light, eased]);
}

/** ページを移った直後に呼ぶ。今の姿から、光を広げながら次のページの角度へ回る */
function turn() {
  if (!horse) return;
  const [a, b, t] = horse.lt;
  const mine = { camera: horse.cam, light: t > 0.5 ? b : a, progress: 0 };
  const start = performance.now();
  turning = mine;
  update();
  const step = (now) => {
    if (turning !== mine) return;
    mine.progress = clamp01((now - start) / TURN_MS);
    if (mine.progress >= 1) turning = null;
    update();
    if (turning) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** icon の光を使うページでだけ、凹凸と明暗の画像を読み込む */
async function loadIcon() {
  if (!scenes().some(({ light }) => light === "icon")) return;
  await import("./icon.js");
  horse?.kick();
}

async function start() {
  const stage = document.querySelector("[data-horse-stage]");
  if (!stage || horse || starting || reducedMotion.matches) return;
  starting = true;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  try {
    const engine = await import("./engine.js");
    // 読み込みを待つ間に、動きを減らす設定へ変わることがある
    if (reducedMotion.matches) return;
    mix = engine.mix;
    stage.append(canvas);
    const first = scenes()[0];
    horse = new engine.Horse(canvas, {
      cam: CAMERAS[first?.view] ?? CAMERAS.near,
      light: fitLight(first?.light ?? "studio"),
      bg: ground(),
      hit: document.documentElement,
      level: 0,
      top: 0.3,
      dof: true,
      radius: 0.5,
      soft: 0.26,
      lift: 0.085,
      speed: 1.5,
      step: 0.2,
    });
    update();
    await loadIcon();
  } catch {
    // WebGL2 や GPU が無い時など。静止画のままにする
    canvas.remove();
    horse = null;
  } finally {
    starting = false;
  }
}

function onTheme() {
  if (!horse) return;
  horse.o.bg = ground();
  update();
  horse.kick();
}

addEventListener("scroll", update, { passive: true });
addEventListener("resize", update);
new MutationObserver(onTheme).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});
lightScheme.addEventListener("change", onTheme);
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches && horse) {
    horse.dispose();
    horse = null;
    turning = null;
  } else start();
});

document.addEventListener("astro:after-swap", () => {
  turn();
  loadIcon();
});
document.addEventListener("astro:page-load", start);
