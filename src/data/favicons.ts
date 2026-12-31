import { darkIconUrl, imageType, pickIconUrl } from "./icon-link";

/** ビルドの時に favicon を取りに行くサイト。鍵は記録やリンクに書く URL のホスト名 */
const sites: Record<string, { name: string; page: string; hasDark?: true }> = {
  "github.com": { name: "github", page: "https://github.com/", hasDark: true },
  "twitter.com": { name: "x", page: "https://x.com/" },
  "www.facebook.com": { name: "facebook", page: "https://www.facebook.com/" },
  "speakerdeck.com": { name: "speakerdeck", page: "https://speakerdeck.com/" },
  "www.slideshare.net": { name: "slideshare", page: "https://www.slideshare.net/" },
  "zenn.dev": { name: "zenn", page: "https://zenn.dev/" },
  "qiita.com": { name: "qiita", page: "https://qiita.com/" },
  "note.com": { name: "note", page: "https://note.com/" },
};

interface Icon {
  /** /favicons/ の下での名前 */
  file: string;
  body: ArrayBuffer;
}

export interface Favicon {
  host: string;
  icon: Icon;
  /** 暗い画面用が別にあるサイトだけ */
  dark?: Icon;
}

async function get(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return response;
}

async function getIcon(host: string, name: string, url: string): Promise<Icon> {
  const body = await (await get(url)).arrayBuffer();
  const type = imageType(new Uint8Array(body));
  if (!type || body.byteLength > 100_000) throw new Error(`使えない画像: ${url}`);
  console.log(`favicon: ${host} ${url} (${body.byteLength} バイト)`);
  return { file: `${name}.${type}`, body };
}

async function load(
  host: string,
  { name, page, hasDark }: (typeof sites)[string],
): Promise<Favicon | undefined> {
  try {
    // トップのページを見せてくれないサイトでも、標準の置き場所なら取れることがある
    const html = await get(page).then((response) => response.text(), () => "");
    const url = pickIconUrl(html, page);
    const [icon, dark] = await Promise.all([
      getIcon(host, name, url),
      hasDark && getIcon(host, `${name}-dark`, darkIconUrl(url)),
    ]);
    return { host, icon, dark };
  } catch (error) {
    console.warn(`favicon: ${host} は取れないので手元の印を使う:`, error);
    return undefined;
  }
}

/** 取れた favicon。取れなかったサイトは入らない */
export const favicons: Favicon[] = (
  await Promise.all(Object.entries(sites).map(([host, site]) => load(host, site)))
).filter((icon) => icon !== undefined);
