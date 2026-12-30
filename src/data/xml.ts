const escapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };

/** XML の文字の中と属性の中に、そのまま置ける形にする */
export const escapeXml = (text: string) => text.replace(/[&<>"]/g, (char) => escapes[char]);
