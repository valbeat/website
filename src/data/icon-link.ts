export function pickIconUrl(html: string, page: string): string {
  const icons = [...html.matchAll(/<link\b[^>]*>/gi)].flatMap(([tag]) => {
    const attr = (name: string) =>
      tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(1).find(Boolean) ?? "";
    const href = attr("href").replaceAll("&amp;", "&");
    if (!attr("rel").toLowerCase().split(/\s+/).includes("icon") || !href) return [];
    const url = new URL(href, page);
    if (url.protocol !== "https:" || /svg/i.test(attr("type")) || url.pathname.endsWith(".svg")) return [];
    return [{ url: url.href, size: Number.parseInt(attr("sizes"), 10) || 0 }];
  });
  const sharp = icons.filter(({ size }) => size >= 32).sort((a, b) => a.size - b.size)[0];
  const rest = icons.sort((a, b) => b.size - a.size)[0];
  return (sharp ?? rest)?.url ?? new URL("/favicon.ico", page).href;
}

export function darkIconUrl(url: string): string {
  return url.replace(/(\.\w+)$/, "-dark$1");
}

export function imageType(bytes: Uint8Array): "png" | "ico" | "webp" | undefined {
  const head = String.fromCharCode(...bytes.subarray(0, 12));
  if (head.startsWith("\x89PNG\r\n")) return "png";
  if (head.startsWith("\x00\x00\x01\x00")) return "ico";
  if (head.startsWith("RIFF") && head.endsWith("WEBP")) return "webp";
  return undefined;
}
