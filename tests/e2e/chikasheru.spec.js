import { test, expect } from "@playwright/test";

function watchErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

const app = (page, fn, arg) => page.evaluate(fn, arg);

test("ちかしぇる: portal → base → town job → pay → dig → new room → place furniture → reload keeps it", async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.goto("/");
  const card = page.locator('.game-card[data-game="chikasheru"]');
  await expect(card).toBeVisible();
  await card.getByRole("link", { name: "あそぶ！" }).click();
  await expect(page).toHaveURL(/games\/chikasheru\//);

  // New game from the title.
  await page.goto("/games/chikasheru/?seed=11&mute=1&reduced=1");
  await page.locator('[data-action="はじめから"]').click();
  await expect(page.locator("#money")).toHaveText(/1,000えん/);
  expect(await app(page, () => window.__chika.scene === window.__chika.scenes.base)).toBe(true);

  // Walk up the ladder to town.
  await page.locator('[data-action="town"]').click();
  await expect.poll(() => app(page, () => window.__chika.scene === window.__chika.scenes.town), { timeout: 15_000 }).toBe(true);

  // Work at the bakery: fill orders through the real buttons.
  await app(page, () => {
    const t = window.__chika.scenes.town.debug;
    t.enterPlace(t.places.find((p) => p.kind === "shop" && p.shop.id === "pan"));
  });
  await page.locator('[data-start-job="pan"]').click();
  await expect.poll(() => app(page, () => window.__chika.scenes.game.debug.phase)).toBe("intro");
  await page.locator("#world").click({ position: { x: 640, y: 360 } });
  for (let round = 0; round < 3; round++) {
    const order = await app(page, () => {
      // Read the current order from the drawn bubble's data via the game's HUD-independent state.
      const g = window.__chika.scenes.game.debug.game;
      return g.hud();
    });
    expect(order).toMatch(/おきゃくさん/);
    // Press keys 1..6 enough times to complete any order; wrong breads are harmless.
    for (let k = 0; k < 12; k++) await page.keyboard.press(String((k % 6) + 1));
    await page.waitForTimeout(950);
  }
  await page.locator('[data-action="quit"]').click();
  await expect(page.locator("#panel-title")).toBeVisible();
  const money = await app(page, () => window.__chika.state.money);
  expect(money).toBeGreaterThan(1000);
  await page.locator('[data-action="back"]').click();
  await expect.poll(() => app(page, () => window.__chika.scene === window.__chika.scenes.town)).toBe(true);

  // Buy a plush at the general store.
  await app(page, () => {
    const t = window.__chika.scenes.town.debug;
    t.enterPlace(t.places.find((p) => p.kind === "shop" && p.shop.id === "zakka"));
  });
  await page.locator('[data-tab="buy"]').click();
  const goods = page.locator(".card[data-goods] button").first();
  await goods.click();
  const bought = await app(page, () => Object.entries(window.__chika.state.inv.furniture).filter(([, n]) => n > 0).map(([id]) => id));
  expect(bought.length).toBeGreaterThan(0);
  await page.locator("#panel-close").click();

  // Home, dig the block left of the start room, turn it into a room.
  await page.locator('[data-action="home"]').click();
  await expect.poll(() => app(page, () => window.__chika.scene === window.__chika.scenes.base), { timeout: 15_000 }).toBe(true);
  await app(page, () => window.__chika.scenes.base.debug.startDig(0, 3));
  await expect.poll(() => app(page, () => window.__chika.scenes.game.debug.phase)).toBe("play");
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Space");
    await page.waitForTimeout(60);
  }
  await expect.poll(() => app(page, () => window.__chika.state.base.grid[0][3])).toBe(-1);
  await page.waitForTimeout(700);
  await page.keyboard.press("Space");
  await expect.poll(() => app(page, () => window.__chika.scene === window.__chika.scenes.base), { timeout: 15_000 }).toBe(true);
  await app(page, () => window.__chika.scenes.base.debug.tapBuild({ x: 3 * 3 * 48 + 72, y: 210 + 36 + 100 }));
  await page.getByRole("button", { name: "へやにする！" }).click();
  await expect.poll(() => app(page, () => window.__chika.state.base.grid[0][3])).toBeGreaterThan(0);

  // Place the bought item through the edit tray (tap item, then tap the floor).
  await page.locator('[data-action="done"]').click();
  await page.locator('[data-action="edit"]').click();
  const before = await app(page, () => window.__chika.state.base.items.length);
  await page.locator("#tray .thing[data-item]").first().click();
  await app(page, () => {
    const d = window.__chika.scenes.base.debug;
    d.tapEdit({ x: 3 * 3 * 48 + 40, y: 210 + 36 + 144 - 10 });
  });
  await expect.poll(() => app(page, () => window.__chika.state.base.items.length)).toBe(before + 1);

  // Progress survives a reload.
  await app(page, () => window.__chika.save(true));
  await page.reload();
  await page.locator('[data-action="つづきから"]').click();
  await expect.poll(() => app(page, () => window.__chika.state?.base.items.length)).toBe(before + 1);
  expect(await app(page, () => window.__chika.state.base.grid[0][3])).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test("ちかしぇる: phone portrait layout and creator mode keep a separate save", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/games/chikasheru/?seed=3&mute=1&reduced=1");
  await page.locator('[data-action="じゆうに つくる"]').click();
  await expect(page.locator("#money")).toHaveText("じゆう");
  // Every HUD button stays on screen.
  for (const id of ["#menu-btn", "#missions-btn", "#to-portal"]) {
    const box = await page.locator(id).boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.locator('[data-action="edit"]').click();
  await expect(page.locator("#tray .thing[data-item]").first()).toBeVisible();
  const normal = await page.evaluate(() => localStorage.getItem("kids-game-lab:chikasheru:normal:v1"));
  expect(normal).toBeNull();
  expect(errors).toEqual([]);
});
