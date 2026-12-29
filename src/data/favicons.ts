import { imageType, pickIconUrl } from "./icon-link";

/** ビルドの時に favicon を取りに行くサイト。鍵は記録やリンクに書く URL のホスト名 */
const sites: Record<string, { name: string; page: string }> = {
  "twitter.com": { name: "x", page: "https://x.com/" },
  "www.facebook.com": { name: "facebook", page: "https://www.facebook.com/" },
  "speakerdeck.com": { name: "speakerdeck", page: "https://speakerdeck.com/" },
  "note.com": { name: "note", page: "https://note.com/" },
};

export interface Favicon {
  host: string;
  /** /favicons/ の下での名前 */
  file: string;
  body: ArrayBuffer;
}

async function get(url: string): Promise<Response> {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`);
  return response;
}

async function load(host: string, name: string, page: string): Promise<Favicon | undefined> {
  try {
    // トップのページを見せてくれないサイトでも、標準の置き場所なら取れることがある
    const html = await get(page).then((response) => response.text(), () => "");
    const url = pickIconUrl(html, page);
    const body = await (await get(url)).arrayBuffer();
    const type = imageType(new Uint8Array(body));
    if (!type || body.byteLength > 100_000) throw new Error(`使えない画像: ${url}`);
    console.log(`favicon: ${host} ${url} (${body.byteLength} バイト)`);
    return { host, file: `${name}.${type}`, body };
  } catch (error) {
    console.warn(`favicon: ${host} は取れないので手元の印を使う:`, error);
    return undefined;
  }
}

/** 取れた favicon。取れなかったサイトは入らない */
export const favicons: Favicon[] = (
  await Promise.all(Object.entries(sites).map(([host, { name, page }]) => load(host, name, page)))
).filter((icon) => icon !== undefined);
