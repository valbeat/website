// 記事の中で、X のポストへのリンクだけの段落を、X の公式の表示に替える。
// 読み込めない時や、ポストが消えている時は、リンクのまま残す。
// https://docs.x.com/x-for-websites/javascript-api/guides/scripting-factory-functions

interface Widgets {
  createTweet(
    id: string,
    target: HTMLElement,
    options: Record<string, string | boolean>,
  ): Promise<HTMLElement | undefined>;
}

type Ready = (x: { widgets: Widgets }) => void;

declare global {
  interface Window {
    twttr?: { _e?: Ready[]; ready(f: Ready): void };
  }
}

const POST = /^https:\/\/(?:x|twitter)\.com\/\w+\/status\/(\d+)/;
const darkScheme = matchMedia("(prefers-color-scheme: dark)");

let loading: Promise<Widgets> | undefined;

function load(): Promise<Widgets> {
  loading ??= new Promise((resolve, reject) => {
    // widgets.js は、読み込まれた時に _e に並んだ関数を呼ぶ
    const queue: Ready[] = [];
    window.twttr = { _e: queue, ready: (f) => void queue.push(f) };
    queue.push(({ widgets }) => resolve(widgets));
    const script = document.createElement("script");
    script.src = "https://platform.x.com/widgets.js";
    script.async = true;
    script.onerror = () => reject(new Error("X の表示を読み込めない"));
    document.head.append(script);
  });
  return loading;
}

function theme(): "dark" | "light" {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === "dark" || chosen === "light") return chosen;
  return darkScheme.matches ? "dark" : "light";
}

/** 段落の代わりに出す箱。明暗が替わった時は、新しい表示ができてから入れ替える */
const shown = new Map<HTMLElement, { id: string; box: HTMLElement; theme?: string }>();

async function show(paragraph: HTMLElement) {
  const post = shown.get(paragraph);
  const now = theme();
  if (!post || post.theme === now) return;
  post.theme = now;
  const next = document.createElement("div");
  post.box.append(next);
  try {
    const widgets = await load();
    const widget = await widgets.createTweet(post.id, next, {
      theme: now,
      lang: "ja",
      conversation: "none",
      dnt: true,
    });
    if (!widget || post.theme !== now) {
      next.remove();
      return;
    }
    post.box.replaceChildren(next);
    paragraph.hidden = true;
  } catch {
    next.remove();
  }
}

// 画面に近づいた物から読み込む
const near = new IntersectionObserver(
  (entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting || !(target instanceof HTMLElement)) continue;
      near.unobserve(target);
      const link = target.querySelector("a");
      const id = link && POST.exec(link.href)?.[1];
      if (!id) continue;
      const box = document.createElement("div");
      box.className = "kj-x-post";
      target.after(box);
      shown.set(target, { id, box });
      void show(target);
    }
  },
  { rootMargin: "600px 0px" },
);

let notice = document.querySelector<HTMLTemplateElement>("#x-post-notice");

for (const link of document.querySelectorAll<HTMLAnchorElement>(".kj-prose > p > a:only-child")) {
  const paragraph = link.parentElement;
  if (POST.test(link.href) && paragraph?.textContent?.trim() === link.textContent?.trim()) {
    // 最初のポストの前に、送られる情報の説明を出す
    if (notice) {
      paragraph!.before(notice.content);
      notice = null;
    }
    near.observe(paragraph!);
  }
}

const follow = () => shown.forEach((_, paragraph) => void show(paragraph));
new MutationObserver(follow).observe(document.documentElement, { attributeFilter: ["data-theme"] });
darkScheme.addEventListener("change", follow);

export {};
