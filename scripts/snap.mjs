import { mkdir } from "node:fs/promises";
import path from "node:path";
import { once } from "node:events";
import { startServer } from "./serve.mjs";

const game = "/games/tousouchuu/";
const play = `${game}?debug=1&seed=5&autoplay=1&elapsed=18&start=`;
const defaults = [
  `title=${game}@1280x720@1000`,
  `runner=${play}runner@1280x720@1000`,
  `hunter=${play}hunter@1280x720@1000`,
  `mobile=${play}runner@844x390@1000`,
];

function parseShot(value) {
  const match = /^([\w-]+)=(.+)@(\d+)x(\d+)@(\d+)$/.exec(value);
  if (!match) throw new Error(`Invalid shot: ${value} (name=url@WxH@waitMs)`);
  const [, name, url, width, height, wait] = match;
  if (+width < 1 || +height < 1 || +width > 2560 || +height > 1600 || +wait > 60000)
    throw new Error("Use a viewport up to 2560x1600 and wait up to 60000ms.");
  return { name, url, width: +width, height: +height, wait: +wait };
}

const [outDir = "test-results/snapshots", ...args] = process.argv.slice(2);
let browser;
let launchPromise;
let server;
let cleanupPromise;
function cleanup() {
  cleanupPromise ??= (async () => {
    try {
      const activeBrowser = browser || await launchPromise?.catch(() => undefined);
      await activeBrowser?.close();
    } finally {
      if (server) {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
      }
    }
  })();
  return cleanupPromise;
}
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    void cleanup().finally(() => process.exit(130));
  });
}

try {
  const shots = (args.length ? args : defaults).map(parseShot);
  if (shots.length > 4) throw new Error("At most 4 shots per run.");
  // Loaded only when shooting, so argument checks work without Playwright (CI).
  const { chromium } = await import("@playwright/test");
  const { chromiumExecutablePath } = await import("./chromium.mjs");
  await mkdir(outDir, { recursive: true });
  server = startServer(0);
  await once(server, "listening");
  const baseURL = `http://127.0.0.1:${server.address().port}`;
  launchPromise = chromium.launch({
    executablePath: chromiumExecutablePath(),
    headless: true,
    args: ["--disable-gpu", "--disable-extensions", "--renderer-process-limit=1"],
  });
  browser = await launchPromise;
  for (const shot of shots) {
    const context = await browser.newContext({
      viewport: { width: shot.width, height: shot.height },
      deviceScaleFactor: 1,
      isMobile: shot.width < 900,
      hasTouch: shot.width < 900,
      reducedMotion: process.env.SNAP_REDUCED_MOTION === "1" ? "reduce" : "no-preference",
    });
    try {
      const page = await context.newPage();
      page.on("console", (message) => {
        if (message.type() === "error") console.error(`[${shot.name}] console: ${message.text()}`);
      });
      page.on("pageerror", (error) => {
        console.error(`[${shot.name}] page: ${error.message}`);
        process.exitCode = 1;
      });
      await page.goto(new URL(shot.url, baseURL).href, { waitUntil: "networkidle" });
      await page.waitForTimeout(shot.wait);
      await page.screenshot({ path: path.join(outDir, `${shot.name}.png`) });
      console.log(`Saved ${shot.name}.png (${shot.width}x${shot.height})`);
      const state = await page.evaluate(() => ({
        mode: window.__game?.mode,
        phase: window.__game?.phase,
        time: Math.round(window.__game?.time || 0),
        horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
      }));
      console.log(JSON.stringify(state));
    } finally {
      await context.close();
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await cleanup();
}
