import { mkdir, writeFile } from "node:fs/promises";
import { once } from "node:events";
import { chromium } from "@playwright/test";
import { startServer } from "./serve.mjs";
import { chromiumExecutablePath } from "./chromium.mjs";

const server = startServer(0);
let browser;
try {
  await once(server, "listening");
  browser = await chromium.launch({
    executablePath: chromiumExecutablePath(),
    headless: true,
    args: ["--disable-gpu", "--renderer-process-limit=1"],
  });
  const page = await browser.newPage({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(
    `http://127.0.0.1:${server.address().port}/games/tousouchuu2/?debug=1&view=thumbnail&seed=42`,
  );
  await page.waitForTimeout(500);
  if (errors.length) throw new Error(errors.join("\n"));
  const dataURL = await page.locator("#world").evaluate((canvas) => canvas.toDataURL("image/webp", 0.94));
  if (!dataURL.startsWith("data:image/webp;base64,")) throw new Error("WebP export unavailable");
  const directory = new URL("../games/tousouchuu2/assets/", import.meta.url);
  await mkdir(directory, { recursive: true });
  await writeFile(new URL("thumbnail.webp", directory), Buffer.from(dataURL.split(",")[1], "base64"));
  console.log("Saved tousouchuu2/assets/thumbnail.webp (640×360)");
} finally {
  await browser?.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
