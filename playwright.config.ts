import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/browser",
  timeout: 240000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4410",
    viewport: { width: 1440, height: 1000 },
    launchOptions: process.env.EDGE_PATH
      ? { executablePath: process.env.EDGE_PATH }
      : {},
  },
  webServer: {
    command: "node tests/serve.mjs",
    url: "http://127.0.0.1:4410",
    reuseExistingServer: false,
  },
});
