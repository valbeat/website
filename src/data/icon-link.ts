/** HTML の <link rel="icon"> から、16px で見せるのに合う画像の URL を選ぶ。無ければ /favicon.ico */
export function pickIconUrl(html: string, page: string): string {
  const icons = [...html.matchAll(/<link\b[^>]*>/gi)].flatMap(([tag]) => {
    const attr = (name: string) =>
      tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(1).find(Boolean) ?? "";
    const href = attr("href").replaceAll("&amp;", "&");
    if (!attr("rel").toLowerCase().split(/\s+/).includes("icon") || !href) return [];
    const url = new URL(href, page);
    // SVG は自分のサイトから配るとスクリプトを含みうるので使わない
    if (url.protocol !== "https:" || /svg/i.test(attr("type")) || url.pathname.endsWith(".svg")) return [];
    return [{ url: url.href, size: Number.parseInt(attr("sizes"), 10) || 0 }];
  });
  // 高精細の画面でもぼけない 32px 以上で、一番小さい物。無ければ一番大きい物
  const sharp = icons.filter(({ size }) => size >= 32).sort((a, b) => a.size - b.size)[0];
  const rest = icons.sort((a, b) => b.size - a.size)[0];
  return (sharp ?? rest)?.url ?? new URL("/favicon.ico", page).href;
}

/** GitHub の暗い画面用の favicon。明るい画面用の名前の末尾に -dark が付く */
export function darkIconUrl(url: string): string {
  return url.replace(/(\.\w+)$/, "-dark$1");
}

/** 中身の先頭を見て、画像の種類を決める。画像でなければ undefined */
export function imageType(bytes: Uint8Array): "png" | "ico" | "webp" | undefined {
  const head = String.fromCharCode(...bytes.subarray(0, 12));
  if (head.startsWith("\x89PNG\r\n")) return "png";
  if (head.startsWith("\x00\x00\x01\x00")) return "ico";
  if (head.startsWith("RIFF") && head.endsWith("WEBP")) return "webp";
  return undefined;
}
