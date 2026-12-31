import { defineConfig, devices } from "@playwright/test";

const PORT = 8000;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ["html", { open: "never" }],
    ["json", { outputFile: "test-results/results.json" }],
    ["list"],
  ],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    // X の表示は中身が変わるので、つながない。tests/x-posts.spec.ts では代わりの物を返す
    launchOptions: { args: ["--host-resolver-rules=MAP platform.x.com ~NOTFOUND"] },
  },
  webServer: {
    // Astro のビルド出力 (dist/) を配信する。Workers 本番と同じ静的ファイルを
    // 撮影するため、素の静的サーバーで dist/ をそのまま配る。
    // note の新しい記事で画面が変わらないように、控えの記事だけで組み立てる。
    // 記事は、見本の記事を入れて組み立てた物を 8001 番でも配る。
    command: [
      "NOTE_RSS=off pnpm build",
      "POSTS_SAMPLE=on NOTE_RSS=off pnpm build --outDir dist-sample",
      `(python3 -m http.server 8001 --directory dist-sample & python3 -m http.server ${PORT} --directory dist)`,
    ].join(" && "),
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  expect: {
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
      caret: "hide",
    },
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1280, height: 800 },
      },
    },
    {
      // Pixel 5 device descriptor defaults to chromium so we don't need to
      // install webkit just for mobile emulation.
      name: "mobile",
      use: { ...devices["Pixel 5"] },
    },
  ],
});
