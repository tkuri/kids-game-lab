import { defineConfig } from "@playwright/test";
import { chromiumExecutablePath } from "./scripts/chromium.mjs";
const executablePath = chromiumExecutablePath();
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  reporter: "list",
  use: {
    baseURL: process.env.KGL_BASE_URL || "http://127.0.0.1:5173",
    browserName: "chromium",
    headless: true,
    launchOptions: { executablePath },
  },
  webServer: process.env.KGL_EXTERNAL_SERVER
    ? undefined
    : {
        command: "node scripts/serve.mjs",
        url: "http://127.0.0.1:5173",
        reuseExistingServer: false,
        timeout: 15000,
        gracefulShutdown: { signal: "SIGTERM", timeout: 1000 },
      },
  outputDir: "test-results",
});
