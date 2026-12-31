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
    launchOptions: { args: ["--host-resolver-rules=MAP platform.x.com ~NOTFOUND"] },
  },
  webServer: {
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
      name: "mobile",
      use: { ...devices["Pixel 5"] },
    },
  ],
});
