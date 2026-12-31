import { satteri } from "@astrojs/markdown-satteri";
import { defineConfig } from "astro/config";
import { fonts } from "./src/integrations/fonts.ts";
import { newTabLinks } from "./src/markdown/new-tab-links.ts";
import { personIcons } from "./src/markdown/person-icons.ts";
import { photos } from "./src/markdown/photos.ts";

const site = "https://kajitack.com";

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
