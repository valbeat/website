import { satteri } from "@astrojs/markdown-satteri";
import { defineConfig } from "astro/config";
import { fonts } from "./src/integrations/fonts.ts";
import { newTabLinks } from "./src/markdown/new-tab-links.ts";
import { personIcons } from "./src/markdown/person-icons.ts";
import { photos } from "./src/markdown/photos.ts";

const site = "https://kajitack.com";

// 素の HTML/CSS からの移行。JavaScript が無くても全部読める静的 HTML を配る。
// - site: canonical / OGP url / 将来の sitemap を絶対 URL で生成するため
// - trailingSlash + format:directory: 末尾が / の URL 形を維持
// - compressHTML:false: インライン要素間の空白を著者記述のまま保持し、
//   フッターの言語/テーマスイッチャーの描画を現行とピクセル一致させる
//   （VRT の据え置きベースラインを緑にするため）
export default defineConfig({
  site,
  integrations: [fonts()],
  trailingSlash: "always",
  compressHTML: false,
  build: {
    format: "directory",
  },
  image: {
    service: { entrypoint: "./src/image-service.ts" },
  },
  markdown: {
    syntaxHighlight: false,
    processor: satteri({
      features: { smartPunctuation: false },
      hastPlugins: [newTabLinks(site), personIcons(), photos()],
    }),
  },
});
