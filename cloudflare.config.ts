import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "kajitack-website",
    compatibilityDate: "2026-06-01",
    workersDev: false,
    previewUrls: false,
    assets: {
      notFoundHandling: "404-page",
    },
  },
});
