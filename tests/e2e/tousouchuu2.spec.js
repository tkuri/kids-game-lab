import { test, expect } from "@playwright/test";

function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

test("portal → plaza → runner movement → pause / resume → hunter → real result", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.locator(".game-card")).toHaveCount(3);
  await page.locator('.game-card').filter({ hasText: "とうそうちゅう2" }).getByRole("link", { name: "あそぶ！" }).click();
  await expect(page.getByRole("heading", { name: "とうそうちゅう2" })).toBeVisible();
  await page.goto("/games/tousouchuu2/?debug=1&seed=8");
  await page.getByRole("button", { name: "あそぶ！" }).click();
  await page.locator('[data-mode="runner"]').click();
  await page.getByRole("button", { name: "スタート！" }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  await expect(page.locator(".countdown")).toHaveCount(0, { timeout: 6000 });
  const before = await page.evaluate(() => ({ ...window.__game.actors.find((a) => a.player) }));
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(450);
  await page.keyboard.up("ArrowUp");
  const after = await page.evaluate(() => window.__game.actors.find((a) => a.player));
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(0.4);
  await page.locator("#world").click({ position: { x: 740, y: 420 } });
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__game.actors.find((a) => a.player).x)).toBeGreaterThan(after.x + 0.2);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "ポーズ" })).toBeVisible();
  const time = await page.evaluate(() => window.__game.time);
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => window.__game.time)).toBe(time);
  await page.getByRole("button", { name: "つづける", exact: true }).click();
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__game.time)).toBeGreaterThan(time);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "ひろばへ", exact: true }).click();
  await page.getByRole("button", { name: "あそぶ！" }).click();
  await page.locator('[data-mode="hunter"]').click();
  await page.getByRole("button", { name: "スタート！" }).click();
  await expect(page.locator(".countdown")).toHaveCount(0, { timeout: 6000 });
  expect(await page.evaluate(() => window.__game.config.role)).toBe("hunter");
  await page.getByRole("button", { name: "ダッシュ", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.__game.actors.find((a) => a.player).dashCooldown)).toBeGreaterThan(0);
  await page.evaluate(() => { window.__game.config.durationSec = window.__game.time + 0.05; });
  await expect(page.getByRole("dialog", { name: "リザルト" })).toBeVisible();
  const stars = await page.evaluate(() => JSON.parse(localStorage.getItem("kids-game-lab:tousouchuu2:v1")).stars);
  expect(stars).toBeGreaterThanOrEqual(10);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kids-game-lab:tousouchuu2:v1")).totals.games)).toBe(1);
  await page.getByRole("button", { name: "もういちど！" }).click();
  await expect(page.locator("#hud")).toBeVisible();
  expect(errors).toEqual([]);
});

test("touch joystick, help action, automatic rescue, visibility pause, save and wardrobe", async ({ browser }) => {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true });
  try {
    const page = await context.newPage();
    const errors = watchErrors(page);
    await page.goto("/games/tousouchuu2/?debug=1&start=runner&seed=8");
    const before = await page.evaluate(() => window.__game.actors.find((a) => a.player).y);
    const cdp = await context.newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 250, y: 290 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 250, y: 240 }] });
    await page.waitForTimeout(400);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    expect(Math.abs(await page.evaluate(() => window.__game.actors.find((a) => a.player).y) - before)).toBeGreaterThan(0.4);
    await page.evaluate(async () => {
      const { captureActor } = await import("/games/tousouchuu2/src/sim/capture.js");
      const g = window.__game;
      const p = g.actors.find((a) => a.player);
      const h = g.actors.find((a) => a.role === "hunter");
      p.jumpZ = 0;
      p.invulnT = 0;
      captureActor(g, h, p);
      Object.assign(h, { x: 40, y: 30 });
    });
    await page.getByRole("button", { name: "たすけて！", exact: true }).tap();
    await expect.poll(() => page.evaluate(() => window.__game.actors.find((a) => a.player).helpT)).toBeGreaterThan(0);
    await page.evaluate(() => {
      const g = window.__game;
      const p = g.actors.find((a) => a.player);
      const helper = g.actors.find((a) => a.role === "runner" && !a.player);
      Object.assign(helper, { x: p.x + 0.5, y: p.y, ai: false, item: "hammer" });
    });
    await expect.poll(() => page.evaluate(() => window.__game.actors.find((a) => a.player).state)).not.toBe("caged");
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await expect(page.getByRole("dialog", { name: "ポーズ" })).toBeVisible();
    await page.getByRole("button", { name: "ひろばへ", exact: true }).tap();
    await page.evaluate(async () => {
      const { defaultProgress } = await import("/games/tousouchuu2/src/sim/progress.js");
      const progress = defaultProgress();
      progress.stars = 100;
      localStorage.setItem("kids-game-lab:tousouchuu2:v1", JSON.stringify(progress));
    });
    await page.goto("/games/tousouchuu2/?debug=1&screen=wardrobe");
    await page.locator('[data-cosmetic="hat:knit"]').tap();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("kids-game-lab:tousouchuu2:v1")).stars)).toBe(75);
    await page.reload();
    await expect(page.locator('[data-cosmetic="hat:knit"]')).toHaveClass(/selected/);
    for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 720 }]) {
      await page.setViewportSize(viewport);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test("debug gating, preview result without saving, broken and unavailable storage", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/games/tousouchuu2/?start=hunter&screen=wardrobe&result=hunter");
  expect(await page.evaluate(() => window.__game)).toBeUndefined();
  await expect(page.getByRole("heading", { name: "とうそうちゅう2" })).toBeVisible();
  await page.goto("/games/tousouchuu2/?debug=1&result=hunter&outcome=lose");
  await expect(page.getByRole("dialog", { name: "リザルト" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("kids-game-lab:tousouchuu2:v1"))).toBeNull();
  await page.evaluate(() => localStorage.setItem("kids-game-lab:tousouchuu2:v1", "broken"));
  await page.goto("/games/tousouchuu2/");
  await expect(page.getByRole("button", { name: "あそぶ！" })).toBeVisible();
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/games/tousouchuu2/?debug=1&start=free");
  await expect(page.locator("#hud")).toBeVisible();
  expect(await page.evaluate(() => window.__game.timeLeft)).toBeNull();
  expect(errors).toEqual([]);
});

test("custom setup and settings are remembered; party and free modes offer both roles", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/games/tousouchuu2/?debug=1&screen=setup");
  await page.getByLabel("じかん", { exact: true }).selectOption("custom");
  await page.getByLabel("じぶんで きめる（1〜15ふん）").fill("1");
  await page.getByLabel("わくわくイベント", { exact: true }).uncheck();
  await page.getByRole("button", { name: "スタート！" }).click();
  expect(await page.evaluate(() => window.__game.config.durationSec)).toBe(60);
  await page.reload();
  await expect(page.getByLabel("じかん", { exact: true })).toHaveValue("custom");
  await expect(page.getByLabel("じぶんで きめる（1〜15ふん）")).toHaveValue("1");
  await expect(page.getByLabel("わくわくイベント", { exact: true })).not.toBeChecked();
  await page.goto("/games/tousouchuu2/?debug=1&screen=settings");
  await page.getByLabel("ボタンの おおきさ", { exact: true }).selectOption("1.4");
  await page.getByLabel("イベントを はじめから ON", { exact: true }).uncheck();
  await page.reload();
  await expect(page.getByLabel("ボタンの おおきさ", { exact: true })).toHaveValue("1.4");
  await page.goto("/games/tousouchuu2/?debug=1&screen=modes");
  await page.locator('[data-mode="party"]').click();
  await page.getByLabel("どっちで あそぶ？", { exact: true }).selectOption("hunter");
  await expect(page.locator("#selected-preview img")).toHaveAttribute("alt", "ぐらさん");
  await page.getByRole("button", { name: "スタート！" }).click();
  expect(await page.evaluate(() => window.__game.config.mode)).toBe("party");
  expect(await page.evaluate(() => window.__game.config.role)).toBe("hunter");
  await page.goto("/games/tousouchuu2/?debug=1&screen=modes");
  await page.locator('[data-mode="free"]').click();
  await expect(page.getByLabel("ハンター", { exact: true })).toHaveValue("0");
  expect(errors).toEqual([]);
});
