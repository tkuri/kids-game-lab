import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const screenshots = "test-results/screenshots";
test("portal → runner movement, pause / resume, hunter; responsive screenshots", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await mkdir(screenshots, { recursive: true });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Kids Game Lab" }),
  ).toBeVisible();
  // New games keep joining the portal, so only require that the list is filled in.
  await expect(page.locator(".game-card").nth(2)).toBeVisible();
  await expect(page.locator(".coming-card")).toBeVisible();
  // The portal lists several games; this spec covers the first one, とうそうちゅう.
  const card = page.locator(".game-card").filter({
    has: page.locator('a[href="games/tousouchuu/index.html"]'),
  });
  await card.locator("img").evaluate((img) => img.decode());
  await page.screenshot({
    path: screenshots + "/portal-desktop.png",
    fullPage: true,
    animations: "disabled",
  });
  await card.getByRole("link", { name: "あそぶ！" }).click();
  await expect(page.locator(".game-logo")).toBeVisible();
  await page.screenshot({ path: screenshots + "/title-desktop.png" });
  await page.goto("/games/tousouchuu/?debug=1&seed=8");
  await page
    .getByRole("button", { name: "とうそうしゃで あそぶ", exact: false })
    .click();
  await page.getByRole("button", { name: "はじめる！", exact: false }).click();
  await expect(page.locator("#hud")).toBeVisible();
  const start = await page.evaluate(() => ({
    x: window.__game.actors[0].x,
    y: window.__game.actors[0].y,
  }));
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(1200);
  await page.keyboard.up("ArrowUp");
  const moved = await page.evaluate(() => ({
    x: window.__game.actors[0].x,
    y: window.__game.actors[0].y,
  }));
  expect(Math.hypot(moved.x - start.x, moved.y - start.y)).toBeGreaterThan(0.2);
  await page.waitForTimeout(8500);
  await expect(page.locator("#countdown")).toHaveText("");
  await page.screenshot({ path: screenshots + "/runner-desktop.png" });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "ポーズ" })).toBeVisible();
  const time = await page.evaluate(() => window.__game.time);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__game.time)).toBe(time);
  await page.getByRole("button", { name: "つづける", exact: false }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__game.time)).toBeGreaterThan(time);
  for (const [name, size] of [
    ["landscape", { width: 844, height: 390 }],
    ["portrait", { width: 390, height: 844 }],
  ]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${screenshots}/runner-${name}.png` });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const buttons = await page.locator(".controls button").evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      }),
    );
    expect(
      buttons.every(
        (r) =>
          r.left >= 0 &&
          r.right <= size.width &&
          r.top >= 0 &&
          r.bottom <= size.height,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 844, height: 390 });
  await page.evaluate(async () => {
    const { capture } = await import("/games/tousouchuu/src/simulation.js");
    const s = window.__game,
      p = s.actors[0],
      h = s.actors.find((a) => a.role === "hunter");
    s.time = s.prep + 1;
    p.buffs.invincible = 0;
    p.buffs.barrier = 0;
    capture(s, h, p);
    p.rescue = 3;
  });
  await expect(page.locator("#spectate")).toBeVisible();
  await expect(page.locator("#countdown")).toHaveClass(/captured/);
  const captureNotice = await page.locator("#countdown").boundingBox();
  const captureBanner = await page.locator("#banner").boundingBox();
  expect(captureNotice.y).toBeGreaterThan(
    captureBanner.y + captureBanner.height,
  );
  await page.screenshot({ path: screenshots + "/capture-landscape.png" });
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "タイトルへ", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: screenshots + "/title-portrait.png" });
  await page
    .getByRole("button", { name: "ハンターで あそぶ", exact: false })
    .click();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(250);
  expect(
    await page
      .locator(".prep-options")
      .evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
  ).toBe(true);
  const startButton = page.getByRole("button", {
    name: "はじめる！",
    exact: false,
  });
  await expect(startButton).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: screenshots + "/hunter-prep-desktop.png" });
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(startButton).toBeInViewport({ ratio: 1 });
  await page.locator(".prep-options").evaluate((e) => {
    e.scrollTop = e.scrollHeight;
  });
  await expect(startButton).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: screenshots + "/hunter-prep-landscape.png" });
  await page.getByRole("button", { name: "はじめる！", exact: false }).click();
  expect(await page.evaluate(() => window.__game.mode)).toBe("hunter");
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => {
    window.__game.time = 4.05;
  });
  await expect(page.locator("#countdown b")).toHaveText("6");
  const digits = await page.locator("#countdown b").boundingBox();
  const caption = await page.locator("#countdown small").boundingBox();
  expect(digits.y + digits.height).toBeLessThan(caption.y);
  await page.screenshot({
    path: screenshots + "/hunter-countdown-desktop.png",
  });
  await page.setViewportSize({ width: 844, height: 390 });
  await page.screenshot({ path: screenshots + "/hunter-landscape.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/games/tousouchuu/?debug=1&result=runner");
  await expect(page.getByRole("dialog", { name: "リザルト" })).toBeVisible();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: screenshots + "/result-portrait.png" });
  expect(errors).toEqual([]);
});
test("shop, collection, help, settings; blocked storage and reduced motion", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/games/tousouchuu/");
  await page
    .getByRole("button", { name: "スキンショップ", exact: false })
    .click();
  await expect(page.locator(".skin-card")).toHaveCount(9);
  await page.screenshot({ path: screenshots + "/shop-desktop.png" });
  await page.getByRole("button", { name: "もどる", exact: false }).click();
  await page
    .getByRole("button", { name: "コレクション", exact: false })
    .click();
  await expect(page.locator(".achievement-card")).toHaveCount(15);
  await page.getByRole("button", { name: "もどる", exact: false }).click();
  await page.getByRole("button", { name: "あそびかた", exact: false }).click();
  await expect(page.locator(".help-step")).toHaveCount(3);
  await page.getByRole("button", { name: "もどる", exact: false }).click();
  await page.getByRole("button", { name: "せってい", exact: false }).click();
  await page.getByLabel("おとの おおきさ").fill("0");
  await page.getByRole("button", { name: "もどる", exact: false }).click();
  await page
    .getByRole("button", { name: "とうそうしゃで あそぶ", exact: false })
    .click();
  await page.getByRole("button", { name: "はじめる！", exact: false }).click();
  await expect(page.locator("#hud")).toBeVisible();
  expect(errors).toEqual([]);
});
test("real touch joystick, touch abilities, automatic result, saved records and retry", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5173/games/tousouchuu/?debug=1&seed=8");
  await page
    .getByRole("button", { name: "とうそうしゃで あそぶ", exact: false })
    .tap();
  await page.getByRole("button", { name: "はじめる！", exact: false }).tap();
  const team = await page.locator(".team-panel").boundingBox();
  const hint = await page.locator(".touch-help").boundingBox();
  expect(team.y + team.height).toBeLessThan(hint.y);
  await page.screenshot({ path: screenshots + "/touch-landscape.png" });
  const before = await page.evaluate(() => ({
    x: window.__game.actors[0].x,
    y: window.__game.actors[0].y,
  }));
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 160, y: 240 }],
  });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: 160, y: 200 }],
  });
  await page.waitForTimeout(650);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  const after = await page.evaluate(() => ({
    x: window.__game.actors[0].x,
    y: window.__game.actors[0].y,
  }));
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(
    0.2,
  );
  await page.locator("#slot0").tap();
  expect(await page.evaluate(() => window.__game.actors[0].used)).toBe(1);
  await page.evaluate(() => {
    window.__game.duration = 0.5;
    window.__game.prep = 0.1;
  });
  await expect(page.getByRole("dialog", { name: "リザルト" })).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("kids-game-lab:tousouchuu:v1")).records
          .runner.matches,
    ),
  ).toBe(1);
  await page.getByRole("button", { name: "もういちど！", exact: false }).tap();
  await expect(page.locator("#hud")).toBeVisible();
  expect(await page.evaluate(() => window.__game.phase)).toBe("playing");
  expect(errors).toEqual([]);
  await context.close();
});
