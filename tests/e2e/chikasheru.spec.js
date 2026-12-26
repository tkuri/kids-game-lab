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

test("ちかしぇる: first cloud-house flight, landing and saved expansion", async ({ page }, testInfo) => {
  test.setTimeout(60_000);
  const errors = watchErrors(page);
  const action = (name) => page.locator('#bar [data-action="' + name + '"]');
  const screenshot = (name) => page.screenshot({ path: testInfo.outputPath(name + ".png") });
  const inScene = (name) => expect.poll(() => app(page, (id) => {
    const game = window.__chika;
    return game.scene === game.scenes[id];
  }, name)).toBe(true);
  const sky = () => app(page, () => {
    const { x, y, puffs } = window.__chika.state.sky;
    return { x, y, puffs };
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/games/chikasheru/?seed=11&mute=1");
  await expect(action("はじめから")).toBeVisible();
  await screenshot("title-portrait");
  await page.setViewportSize({ width: 1280, height: 720 });
  await action("はじめから").click();
  await action("town").click();
  await inScene("town");
  await expect(action("sky")).toHaveCount(0);
  await action("map").click();
  await page.getByRole("button", { name: /パンや.*おしごと/ }).click();
  await page.locator('[data-start-job="pan"]').click();
  await inScene("game");
  await page.locator("#world").click({ position: { x: 640, y: 360 } });
  for (let k = 0; k < 12; k++) await page.keyboard.press(String((k % 6) + 1));
  await expect.poll(() => app(page, () => window.__chika.scenes.game.debug.game.hud())).toMatch(/おきゃくさん/);
  await action("quit").click();
  await page.locator('[data-action="back"]').click();
  await inScene("town");
  await expect(page.locator("#toasts")).toContainText("くもの いえが やってきた");
  await action("sky").click();
  await inScene("sky");
  await expect.poll(() => app(page, () => window.__chika.state.sky.visited)).toBe(true);

  await action("fly").click();
  await inScene("flight");
  await expect(page.locator("#where")).toContainText("きょう あと 16こ");
  await screenshot("flight-desktop");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const id of ["land", "news", "inside"]) {
    await expect(action(id)).toBeInViewport({ ratio: 1 });
  }
  await screenshot("flight-portrait");
  await page.setViewportSize({ width: 844, height: 390 });
  await screenshot("flight-landscape");
  await page.setViewportSize({ width: 1280, height: 720 });

  const start = await sky();
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await sky()).x).toBeGreaterThan(start.x + 65);
  await expect.poll(async () => (await sky()).puffs).toBeGreaterThanOrEqual(3);
  await page.keyboard.up("ArrowRight");
  await expect.poll(() => app(page, () => window.__chika.state.stats.flights)).toBe(1);
  await expect(page.locator("#where")).toContainText("きょう あと 15こ");

  await action("news").press("Space");
  await expect(page.locator("#panel-title")).toHaveText("まちの ようす");
  await page.getByRole("button", { name: /パンや.*おしごと できるよ/ }).press("Enter");
  await expect.poll(() => app(page, () => window.__chika.scenes.flight.debug.craft.target)).toBeNull();
  const landed = await sky();
  expect(landed.x).toBe(950);
  expect(landed.y).toBe(30);
  await action("land").press("Space");
  await inScene("town");
  expect(await app(page, () => window.__chika.scenes.town.debug.player.x)).toBe(landed.x);

  await action("sky").click();
  await inScene("sky");
  await expect.poll(() => app(page, () => window.__chika.state.stats.skyVisits)).toBe(2);
  await action("fly").click();
  await inScene("flight");
  await action("inside").press("Enter");
  await inScene("sky");
  expect(await app(page, () => window.__chika.state.sky.f)).toBe(3);
  await page.setViewportSize({ width: 390, height: 844 });
  await screenshot("sky-walk");
  await action("overview").click();
  await screenshot("sky-overview-day");
  const hour = await app(page, () => {
    const state = window.__chika.state;
    const hour = state.hour;
    state.hour = 21;
    window.__chika.hud();
    return hour;
  });
  await screenshot("sky-overview-night");
  await app(page, (hour) => {
    window.__chika.state.hour = hour;
    window.__chika.hud();
  }, hour);
  await action("build").click();
  // Pan to the left wing now that build mode fits four floors at a tappable scale.
  await page.mouse.move(60, 360);
  await page.mouse.down();
  await page.mouse.move(330, 360, { steps: 5 });
  await page.mouse.up();
  const cloud = await app(page, () => window.__chika.scenes.sky.debug.toScreen(648, 670));
  await page.locator("#world").click({ position: cloud });
  const expanded = () => app(page, () => window.__chika.state.sky.base.grid[2][4]);
  await expect.poll(expanded).toBeGreaterThan(0);
  const room = await expanded();
  await expect.poll(async () => (await sky()).puffs).toBe(landed.puffs - 3);
  await expect.poll(() => app(page, () => {
    const saved = JSON.parse(localStorage.getItem("kids-game-lab:chikasheru:normal:v1"));
    return saved.sky.base.grid[2][4];
  })).toBe(room);
  await page.reload();
  await action("つづきから").click();
  await inScene("sky");
  expect(await expanded()).toBe(room);
  expect(await sky()).toEqual({ ...landed, puffs: landed.puffs - 3 });
  expect(await app(page, () => window.__chika.state.daily.puffs)).toContain("puff0");
  await action("fly").click();
  await inScene("flight");
  await action("news").click();
  await page.getByRole("button", { name: /？？？の しま.*ほしの そら/ }).click();
  await expect.poll(async () => (await sky()).y, { timeout: 9000 }).toBe(910);
  await expect.poll(() => app(page, () => window.__chika.state.sky.islands)).toContain("star");
  await screenshot("flight-stars");
  await action("land").click();
  await inScene("town");
  await screenshot("after-high-landing");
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

test("ちかしぇる: buy a car, drive faster than walking and keep it after dismounting", async ({ page }) => {
  const errors = watchErrors(page);
  const action = (name) => page.locator('#bar [data-action="' + name + '"]');
  await page.goto("/games/chikasheru/?seed=11&mute=1&reduced=1");
  await action("はじめから").click();
  await app(page, () => {
    window.__chika.state.money = 10000;
  });
  await action("town").click();
  await action("car").click();
  const wagon = page.locator('[data-car="wagon"]');
  await wagon.getByRole("button", { name: "かう" }).click();
  await wagon.getByRole("button", { name: "のってみる！" }).click();
  await expect(action("car")).toHaveText("おりる");
  const position = () => app(page, () => {
    const game = window.__chika;
    return { t: game.t, x: game.scenes.town.debug.player.x };
  });
  await page.keyboard.down("ArrowLeft");
  await expect.poll(() => app(page, () => window.__chika.scenes.town.debug.player.velocity)).toBe(-650);
  const start = await position();
  await expect.poll(async () => (await position()).x).toBeLessThan(start.x - 150);
  const end = await position();
  await page.keyboard.up("ArrowLeft");
  expect((start.x - end.x) / (end.t - start.t)).toBeGreaterThan(320);
  await action("car").click();
  await expect(action("car")).toHaveText("のる");
  await page.reload();
  await action("つづきから").click();
  await expect(action("car")).toHaveText("のる");
  expect(await app(page, () => window.__chika.state.garage.current)).toBe("wagon");
  expect(errors).toEqual([]);
});

test("ちかしぇる: name a room from its plate, change it while decorating, undo and keep it after reload", async ({ page }, testInfo) => {
  const errors = watchErrors(page);
  const action = (name) => page.locator('#bar [data-action="' + name + '"]');
  const screenshot = (name) => page.screenshot({ path: testInfo.outputPath(name + ".png") });
  const name = () => app(page, () => window.__chika.state.base.rooms[1].name);
  // The start room spans blocks 4-6; its plate sits just above the ceiling.
  const plate = () => app(page, () => window.__chika.scenes.base.debug.toScreen(5.5 * 144, 246 - 15));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/games/chikasheru/?seed=11&mute=1&reduced=1");
  await action("はじめから").click();
  await page.waitForTimeout(700);
  await screenshot("plate-default");

  await page.locator("#world").click({ position: await plate() });
  await expect(page.locator("#panel-title")).toHaveText("へやの なまえ");
  await screenshot("name-panel");
  await page.locator("#room-name").fill("ミミの おしろ");
  await page.locator("#room-name").press("Enter");
  await expect(page.locator("#panel")).toBeHidden();
  expect(await name()).toBe("ミミの おしろ");
  await screenshot("plate-named");

  await action("edit").click();
  await screenshot("edit-bar");
  await action("room-name").click();
  await page.getByRole("button", { name: "ないしょの へや" }).click();
  await expect(page.locator("#panel")).toBeHidden();
  expect(await name()).toBe("ないしょの へや");
  await action("undo").click();
  expect(await name()).toBe("ミミの おしろ");

  await app(page, () => window.__chika.save(true));
  await page.reload();
  await action("つづきから").click();
  await expect.poll(name).toBe("ミミの おしろ");
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.waitForTimeout(700);
  await screenshot("plate-desktop");
  await action("overview").click();
  await page.waitForTimeout(700);
  await screenshot("plate-overview");
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(500);
  await screenshot("plate-landscape");
  expect(errors).toEqual([]);
});

test("ちかしぇる: starting again keeps the old base, and both can be continued", async ({ page }) => {
  const errors = watchErrors(page);
  const action = (name) => page.locator('#bar [data-action="' + name + '"]');
  const money = () => app(page, () => window.__chika.state?.money);
  const menuItem = (name) => page.locator("#panel-body .tile").filter({ hasText: name });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/games/chikasheru/?mute=1&reduced=1");
  await action("はじめから").click();
  await app(page, () => {
    window.__chika.state.money = 4321;
    window.__chika.save(true);
  });
  const first = await page.evaluate(() => localStorage.getItem("kids-game-lab:chikasheru:normal:v1"));
  await action("photo").click();
  await action("photo").click();
  await page.locator("#menu-btn").click();
  await menuItem("アルバム").click();
  await expect(page.locator("#panel-body img")).toHaveCount(2);
  await page.locator("#panel-close").click();

  await page.locator("#menu-btn").click();
  await menuItem("タイトルへ").click();
  await action("はじめから").click();
  await expect(page.locator("#panel-body")).toContainText("きえないよ");
  await page.locator('[data-action="new-game"]').click();
  await expect.poll(money).toBe(1000);
  expect(JSON.parse(await page.evaluate(() => localStorage.getItem("kids-game-lab:chikasheru:normal:v1"))).seed).toBe(JSON.parse(first).seed);

  await page.reload();
  await action("つづきから").click();
  await expect(page.locator(".save-card")).toHaveCount(2);
  await page.locator('.save-card[data-slot="1"]').click();
  await expect.poll(money).toBeGreaterThanOrEqual(4321);

  // Loading a file adds a third save instead of replacing the one being played.
  await page.locator("#menu-btn").click();
  await menuItem("せってい").click();
  await page.locator('#panel-body input[type="file"]').setInputFiles({ name: "save.json", mimeType: "application/json", buffer: Buffer.from(first) });
  await expect.poll(money).toBe(4321);
  expect(await app(page, () => window.__chika.slot)).toBe(3);
  expect(errors).toEqual([]);
});

test("ちかしぇる: the shard guide points at a vein, and new clothes can be bought and worn", async ({ page }) => {
  const errors = watchErrors(page);
  const menuItem = (name) => page.locator("#panel-body .tile").filter({ hasText: name });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/games/chikasheru/?seed=5&mute=1&reduced=1");
  await page.locator('[data-action="はじめから"]').click();
  await page.locator("#menu-btn").click();
  await menuItem("にじのかけら").click();
  await page.locator('[data-action="show-shard"]').click();
  await expect(page.locator("#panel")).toBeHidden();
  // The vein named by the goal is on the screen, clear of the buttons.
  await expect.poll(() => app(page, () => {
    const [f, b] = window.__chika.shardGoal.split(",").map(Number);
    return window.__chika.scenes.base.debug.toScreen((b + 0.5) * 144, 210 + f * 180 + 108);
  }).then(({ x, y }) => x > 0 && x < 390 && y > 60 && y < 760)).toBe(true);

  await page.locator("#menu-btn").click();
  await menuItem("きがえ").click();
  await page.locator('[data-tab="hair"]').click();
  await expect(page.locator("[data-choice]")).toHaveCount(21);
  await page.locator('[data-choice="hime"]').click();
  expect(await app(page, () => window.__chika.state.player.look.hair)).toBe("hime");
  await page.locator("#panel-close").click();

  await page.locator('[data-action="town"]').click();
  await expect.poll(() => app(page, () => window.__chika.scene === window.__chika.scenes.town)).toBe(true);
  await app(page, () => {
    const t = window.__chika.scenes.town.debug;
    t.enterPlace(t.places.find((p) => p.shop?.id === "fuku"));
  });
  await page.locator('[data-tab="buy"]').click();
  const tee = page.locator('[data-goods="outfit:tee"]');
  await tee.getByRole("button", { name: "300えん" }).click();
  await tee.getByRole("button", { name: "きる" }).click();
  await expect(tee).toContainText("きてるよ");
  expect(await app(page, () => window.__chika.state.player.look.outfit)).toBe("tee");
  expect(errors).toEqual([]);
});

test("ちかしぇる: draw a shop and goods, sell them, hire staff and earn automatically", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  const shot = (name) => page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
  const own = (fn) => app(page, fn);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/games/chikasheru/?debug=1&scene=town&seed=21&mute=1&reduced=1&money=3000");
  await expect(page.locator("#bar")).toBeVisible();

  // Draws one line across part of the paper.
  const paper = page.locator(".paper");
  async function draw(...points) {
    const r = await paper.boundingBox();
    const at = ([x, y]) => [r.x + r.width * x, r.y + r.height * y];
    await page.mouse.move(...at(points[0]));
    await page.mouse.down();
    for (const point of points.slice(1)) await page.mouse.move(...at(point), { steps: 6 });
    await page.mouse.up();
  }

  // Choose a lot on the map, then a template, and add to it.
  await page.locator('[data-action="map"]').click();
  await page.locator('[data-lot="kouen"]').click();
  await expect(page.locator("#panel-title")).toHaveText(/こうえんの よこ/);
  await shot("lot");
  await page.locator('[data-template="house"]').click();
  await expect(paper).toBeVisible();
  await draw([0.1, 0.1], [0.3, 0.05], [0.5, 0.1]);
  await page.locator('[data-tool="fill"]').click();
  await page.locator('[data-color="7"]').click();
  await draw([0.45, 0.5]);
  await page.locator('[data-tool="stamp"]').click();
  await page.locator('[data-stamp="star"]').click();
  await page.locator('[data-color="9"]').click();
  await draw([0.5, 0.28]);
  await shot("artist-shop");
  await page.locator('[data-action="undo"]').click();
  await page.locator('[data-action="redo"]').click();
  await page.locator('#artist [data-action="done"]').click();

  // Paid once, and the size and name can be changed freely.
  expect(await own(() => window.__chika.state.money)).toBe(2500); // 3000 − 1000 + the mission's 500
  await page.locator("[data-own-name]").fill("ほしのや");
  await page.locator('[data-slider="width"]').fill("360");
  await page.locator('[data-slider="height"]').fill("180");
  await shot("shop-look");
  expect(await own(() => { const { name, w, h, art } = window.__chika.state.ownShops[0]; return [name, w, h, art.ops.map((op) => op.t)]; }))
    .toEqual(["ほしのや", 360, 180, ["base", "pen", "fill", "stamp"]]);

  // Draw something to sell. An empty paper is not accepted.
  await page.locator('[data-tab="goods"]').click();
  await page.locator('[data-action="new-goods"]').click();
  await page.locator('#artist [data-action="done"]').click();
  await expect(page.locator("#artist")).toBeVisible();
  await draw([0.3, 0.4], [0.7, 0.4], [0.6, 0.8], [0.4, 0.8], [0.3, 0.4]);
  await page.locator('[data-tool="fill"]').click();
  await page.locator('[data-color="13"]').click();
  await draw([0.5, 0.6]);
  await shot("artist-goods");
  await page.locator('#artist [data-action="done"]').click();
  await page.locator("[data-own-name]").fill("ほしのコップ");
  await page.locator('[data-slider="size"]').fill("1.6");
  await shot("goods");
  expect(await own(() => { const { size, price } = window.__chika.state.ownShops[0].goods[0]; return [size, price]; })).toEqual([1.6, 140]);
  await page.locator('[data-slider="price"]').fill("130");
  await page.locator('[data-action="goods-done"]').click();
  await shot("shop-panel");

  // Stand in the shop and hand the goods over.
  await page.locator("[data-start-stand]").click();
  await expect.poll(() => own(() => window.__chika.scenes.game.debug.phase)).toBe("intro");
  await page.locator("#world").click({ position: { x: 195, y: 420 } });
  const sales = () => own(() => window.__chika.scenes.game.debug.game.debug.sales.length);
  await expect.poll(() => own(() => window.__chika.scenes.game.debug.game.debug.customer?.age > 0.8)).toBe(true);
  await shot("stand");
  await expect.poll(async () => {
    const card = await own(() => window.__chika.scenes.game.debug.game.debug.layout().cards[0]);
    await page.mouse.click(card.x + card.w / 2, card.y + card.h / 2);
    return sales();
  }, { timeout: 30_000, intervals: [200] }).toBeGreaterThanOrEqual(3);
  await page.locator('[data-action="quit"]').click();
  await expect(page.locator("#panel-body")).toContainText("うりあげ");
  await expect(page.locator("#panel-body")).toContainText("はたらきたい");
  await shot("stand-result");
  await page.locator('[data-action="back"]').click();
  await expect.poll(() => own(() => window.__chika.scene === window.__chika.scenes.town)).toBe(true);
  await page.waitForTimeout(200);
  await shot("town-applicant");

  // The first time, someone always wants to work here. Hired, they sell without the player.
  await page.locator('[data-action="map"]').click();
  await page.locator('[data-lot="kouen"]').click();
  await page.locator('[data-action="hire"]').click();
  await shot("staff");
  await page.locator("#panel-close").click();
  const before = await own(() => window.__chika.state.money);
  await own(() => window.__chika.tickShops(100));
  expect(await own(() => window.__chika.state.money)).toBeGreaterThan(before);
  await page.waitForTimeout(2300);
  await shot("town-sale");

  // Everything is still there after a reload, including the drawings.
  const saved = await own(() => { window.__chika.save(true); return JSON.stringify(window.__chika.state.ownShops); });
  await page.reload();
  await expect.poll(() => own(() => Boolean(window.__chika.state))).toBe(true);
  expect(JSON.parse(await own(() => JSON.stringify(window.__chika.state.ownShops.map(({ elapsed, ...shop }) => shop)))))
    .toEqual(JSON.parse(saved).map(({ elapsed, ...shop }) => shop));

  // Moving is free.
  await page.locator('[data-action="map"]').click();
  await page.locator('[data-lot="kouen"]').click();
  await page.locator('[data-tab="look"]').click();
  await page.locator('[data-action="move"]').click();
  await page.locator('[data-move="machihazure"]').click();
  expect(await own(() => window.__chika.state.ownShops[0].lot)).toBe("machihazure");
  expect(errors).toEqual([]);
});
