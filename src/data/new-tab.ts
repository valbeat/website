/**
 * 外部サイトへのリンクに付ける属性。新しいタブで開く。
 * 読み上げでは、SiteLayout に置いた説明（#new-tab）がリンクの名前の後に続く。
 */
export const newTab = {
  target: "_blank",
  rel: "noopener",
  "aria-describedby": "new-tab",
} as const;
