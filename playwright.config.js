import { defineConfig } from "@playwright/test";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
// Reuse a preinstalled Chromium when a newer Playwright package expects another revision.
const cache = process.env.LOCALAPPDATA
  ? path.join(process.env.LOCALAPPDATA, "ms-playwright")
  : "";
const existing =
  cache && existsSync(cache)
    ? readdirSync(cache)
        .filter((n) => /^chromium-\d+$/.test(n))
        .sort()
        .reverse()
        .map((n) => path.join(cache, n, "chrome-win64", "chrome.exe"))
        .find(existsSync)
    : undefined;
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ||
  (!existsSync(chromium.executablePath()) ? existing : undefined);
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:5173",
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
