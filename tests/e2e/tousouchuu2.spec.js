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
  // New games keep joining the portal, so only require that the list is filled in.
  await expect(page.locator(".game-card").nth(2)).toBeVisible();
  await page
    .locator(".game-card")
    .filter({ hasText: "とうそうちゅう2" })
    .getByRole("link", { name: "あそぶ！" })
    .click();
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
  expect(await page.evaluate(() => window.__game.actors.find((a) => a.player).x)).toBeGreaterThan(
    after.x + 0.2,
  );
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
  await expect(page.locator(".countdown")).toBeVisible();
  await expect(page.locator(".countdown")).toHaveCount(0, { timeout: 6000 });
  expect(await page.evaluate(() => window.__game.config.role)).toBe("hunter");
  await page.getByRole("button", { name: "ダッシュ", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => window.__game.actors.find((a) => a.player).dashCooldown))
    .toBeGreaterThan(0);
  await page.evaluate(() => {
    window.__game.config.durationSec = window.__game.time + 0.05;
  });
  await expect(page.getByRole("dialog", { name: "リザルト" })).toBeVisible();
  const stars = await page.evaluate(
    () => JSON.parse(localStorage.getItem("kids-game-lab:tousouchuu2:v1")).stars,
  );
  expect(stars).toBeGreaterThanOrEqual(10);
  await page.waitForTimeout(200);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("kids-game-lab:tousouchuu2:v1")).totals.games),
  ).toBe(1);
  await page.getByRole("button", { name: "もういちど！" }).click();
  await expect(page.locator("#hud")).toBeVisible();
  expect(errors).toEqual([]);
});

test("touch joystick, help action, automatic rescue, visibility pause, save and wardrobe", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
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
    expect(
      Math.abs((await page.evaluate(() => window.__game.actors.find((a) => a.player).y)) - before),
    ).toBeGreaterThan(0.4);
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
    await expect
      .poll(() => page.evaluate(() => window.__game.actors.find((a) => a.player).helpT))
      .toBeGreaterThan(0);
    await page.evaluate(() => {
      const g = window.__game;
      const p = g.actors.find((a) => a.player);
      const helper = g.actors.find((a) => a.role === "runner" && !a.player);
      Object.assign(helper, { x: p.x + 0.5, y: p.y, ai: false, item: "hammer" });
    });
    await expect
      .poll(() => page.evaluate(() => window.__game.actors.find((a) => a.player).state))
      .not.toBe("caged");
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
    expect(
      await page.evaluate(() => JSON.parse(localStorage.getItem("kids-game-lab:tousouchuu2:v1")).stars),
    ).toBe(75);
    await page.reload();
    await expect(page.locator('[data-cosmetic="hat:knit"]')).toHaveClass(/selected/);
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1280, height: 720 },
    ]) {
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
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("blocked");
      },
    });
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
  await page.getByRole("radio", { name: "じぶんで", exact: true }).check();
  await page.getByRole("button", { name: "1ふん へらす" }).click();
  await page.getByRole("button", { name: "1ふん へらす" }).click();
  await page.getByRole("radio", { name: "☁ なし", exact: true }).check();
  await page.getByRole("button", { name: "スタート！" }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  expect(await page.evaluate(() => window.__game.config.durationSec)).toBe(60);
  await page.reload();
  await expect(page.getByRole("radio", { name: "じぶんで", exact: true })).toBeChecked();
  await expect(page.getByLabel("じぶんで きめる（1〜15ふん）")).toHaveValue("1");
  await expect(page.getByRole("radio", { name: "☁ なし", exact: true })).toBeChecked();
  await page.goto("/games/tousouchuu2/?debug=1&screen=settings");
  await page.getByLabel("ボタンの おおきさ", { exact: true }).selectOption("1.4");
  await page.getByLabel("イベントを はじめから ON", { exact: true }).uncheck();
  await page.reload();
  await expect(page.getByLabel("ボタンの おおきさ", { exact: true })).toHaveValue("1.4");
  await page.goto("/games/tousouchuu2/?debug=1&screen=modes");
  await page.locator('[data-mode="party"]').click();
  await page.getByRole("radio", { name: "😎 ハンター", exact: true }).check();
  await expect(page.locator("#selected-preview img")).toHaveAttribute("alt", "ぐらさん");
  await expect(
    page.getByRole("group", { name: "にげる なかま", exact: true }).getByRole("radio", { name: "6にん" }),
  ).toBeChecked();
  await page.getByRole("button", { name: "スタート！" }).click();
  await expect(page.locator(".countdown")).toBeVisible();
  expect(await page.evaluate(() => window.__game.config.mode)).toBe("party");
  expect(await page.evaluate(() => window.__game.config.role)).toBe("hunter");
  expect(await page.evaluate(() => window.__game.config.runnerCount)).toBe(6);
  await page.goto("/games/tousouchuu2/?debug=1&screen=modes");
  await page.locator('[data-mode="free"]').click();
  await expect(
    page.getByRole("group", { name: "ハンター", exact: true }).getByRole("radio", { name: "0にん" }),
  ).toBeChecked();
  expect(errors).toEqual([]);
});

test("quality UI fits target screens; danger, rescuer, observed badges and mission banners are readable", async ({
  page,
}) => {
  const errors = watchErrors(page);
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 844, height: 390 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/games/tousouchuu2/?debug=1&screen=setup");
    await expect(page.locator("#setup-form select")).toHaveCount(0);
    const bounds = await page.locator(".chip span, .sheet-footer .primary").evaluateAll((elements) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return { height: rect.height, top: rect.top, bottom: rect.bottom, right: rect.right };
      }),
    );
    expect(bounds.every((b) => b.height >= 44 && b.top >= 0 && b.bottom <= viewport.height)).toBe(true);
    expect(bounds.every((b) => b.right <= viewport.width)).toBe(true);
    await page.getByRole("radio", { name: "じぶんで", exact: true }).check();
    await expect(page.getByRole("button", { name: "1ふん ふやす" })).toBeInViewport();
    await expect(page.getByRole("button", { name: "スタート！" })).toBeInViewport();
    await page.goto("/games/tousouchuu2/?debug=1&start=runner&view=danger");
    await expect(page.locator("#danger")).toBeVisible();
    const fontSize = await page
      .locator(".mission b")
      .evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
    expect(fontSize).toBeGreaterThanOrEqual(viewport.width === 1280 ? 20 : 16);
    await page.goto("/games/tousouchuu2/?debug=1&view=cage");
    await expect(page.locator("#rescue-help")).toContainText("たすけに きてるよ！");
    await expect(page.getByRole("button", { name: "たすけて！", exact: true })).toBeVisible();
  }
  await page.goto("/games/tousouchuu2/?debug=1&start=runner&view=mission");
  await expect(page.locator("#moment-banner")).toContainText("ミッション スタート！");
  await page.evaluate(() => {
    window.__game.presentationFrozen = false;
  });
  await expect(page.locator("#moment-banner")).toBeHidden({ timeout: 4000 });
  await page.evaluate(() => {
    const game = window.__game;
    game.presentationFrozen = true;
    const player = game.actors.find((actor) => actor.player);
    for (const actor of game.actors) {
      Object.assign(actor, { x: 18, y: 17, facing: 0, state: "free" });
      if (actor.role === "hunter") Object.assign(actor, { x: 44, y: 4 });
    }
    const hunter = game.actors.find((actor) => actor.role === "hunter");
    const ally = game.actors.find((actor) => actor.role === "runner" && !actor.player);
    Object.assign(hunter, { x: player.x + 12, y: player.y });
    Object.assign(ally, { x: player.x + 10, y: player.y });
  });
  await expect(page.locator(".edge-arrow.hunter")).toHaveCount(1);
  await page.evaluate(() => {
    const game = window.__game;
    for (const actor of game.actors.filter((a) => a.role === "hunter")) {
      Object.assign(actor, { x: 46, y: 32 });
    }
  });
  await expect(page.locator(".edge-arrow.hunter")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("result dancers stay inside the canvas and reduced motion holds a still pose", async ({ page }) => {
  for (const viewport of [
    { width: 1280, height: 720 },
    { width: 844, height: 390 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/games/tousouchuu2/?debug=1&result=runner");
    for (let sample = 0; sample < 4; sample++) {
      await page.waitForTimeout(180);
      const clipped = await page.locator("#result-canvas").evaluate((canvas) => {
        const { width, height } = canvas;
        const pixels = canvas.getContext("2d").getImageData(0, 0, width, height).data;
        const visible = (x, y) => pixels[(y * width + x) * 4 + 3] > 0;
        for (let x = 0; x < width; x++) {
          if (visible(x, 0) || visible(x, height - 1)) return true;
        }
        for (let y = 0; y < height; y++) {
          if (visible(0, y) || visible(width - 1, y)) return true;
        }
        return false;
      });
      if (clipped) {
        await page
          .locator("#result-canvas")
          .screenshot({ path: `test-results/t2-result-clip-${viewport.width}.png` });
      }
      expect(clipped, `${viewport.width}x${viewport.height}, sample ${sample}`).toBe(false);
    }
  }
  const canvas = page.locator("#result-canvas");
  const moving = await canvas.evaluate((element) => element.toDataURL());
  await page.waitForTimeout(350);
  expect((await canvas.evaluate((element) => element.toDataURL())) === moving).toBe(false);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  const still = await canvas.evaluate((element) => element.toDataURL());
  await page.waitForTimeout(350);
  expect((await canvas.evaluate((element) => element.toDataURL())) === still).toBe(true);
});

test("nickname stays plain text across Enter and reload", async ({ page }) => {
  await page.goto("/games/tousouchuu2/?debug=1&screen=setup");
  await page.locator('[data-character="muuchan"]').click();
  const input = page.getByLabel("なまえ", { exact: true });
  await input.fill("<b>むー");
  await input.press("Enter");
  await expect(input).not.toBeFocused();
  await expect(page.locator("#setup-form")).toBeVisible();
  await page.reload();
  await expect(input).toHaveValue("<b>むー");
  await expect(page.locator("[data-current-name]")).toHaveText("<b>むー");
  await expect(page.locator("[data-current-name] b")).toHaveCount(0);
});
