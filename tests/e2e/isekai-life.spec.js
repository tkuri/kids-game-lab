import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { createLife, transact, suggestLand } from '../../games/isekai-life/src/sim/life.js';

test('新しい配達の仕事を道順選択で遊び、完了報酬と惑星図鑑を保存する', async ({ page }) => {
  test.setTimeout(60000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/games/isekai-life/?debug=1&seed=42&duration=15');
  await page.clock.install();
  await page.locator('[data-action="new"]').click();
  await page.locator('[data-action="tab"][data-id="work"]').click();
  await expect(page.locator('[data-action="jobStart"][data-id="excavation"]')).toBeDisabled();
  await page.locator('[data-action="jobStart"][data-id="delivery"]').click();
  await expect(page.locator('#toast')).toContainText('はじめての地球');
  await page.locator('[data-action="jobDestination"][data-id="1"]').click();
  await page.clock.runFor(6500);
  const delivered = await page.evaluate(() => window.__isekai.job);
  expect(delivered.success).toBeGreaterThan(0);
  expect(delivered.steps).toBeGreaterThan(0);
  await page.keyboard.down('ArrowRight');
  await page.clock.runFor(800);
  await page.keyboard.up('ArrowRight');
  await page.clock.runFor(16000);
  await expect(page.getByRole('heading', { name: 'お仕事、おつかれさま！' })).toBeVisible();
  await page.locator('#close-modal').click();
  const before = await page.evaluate(() => window.__isekai.state);
  expect(before.money).toBe(250000);
  expect(before.jobs).toBe(1);
  expect(before.collection).toContain('planet:earth');
  await page.reload();
  await page.locator('[data-action="continue"]').click();
  expect(await page.evaluate(() => window.__isekai.state)).toEqual(before);
  await page.locator('[data-action="collection"]').click();
  await expect(page.locator('#modal-content')).toContainText('発見した星：地球');
  expect(errors).toEqual([]);
});

test('解放した星で発掘・修理をタッチし、素材を宝箱へ持ち帰る', async ({ page }) => {
  test.setTimeout(90000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const town = { ...createLife(42), money: 1000000, earned: 5000000 };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript((state) => localStorage.setItem('kids-game-lab:isekai-life:v1', JSON.stringify(state)), town);
  await page.goto('/games/isekai-life/?debug=1&duration=15');
  await page.clock.install();
  await page.locator('[data-action="continue"]').click();
  await page.locator('[data-action="tab"][data-id="work"]').click();
  await page.locator('[data-action="jobStart"][data-id="excavation"]').click();
  const gem = await page.evaluate(() => window.__isekai.job.rocks.findIndex((r) => r.gem));
  await page.locator(`#rock-${gem}`).click();
  await expect(page.locator(`#rock-${gem}`)).toContainText('光3');
  await page.clock.runFor(500);
  await page.locator('[data-action="jobTool"][data-id="dig"]').click();
  await page.locator(`#rock-${gem}`).click();
  await expect(page.locator(`#rock-${gem}`)).toContainText('◆');
  await page.clock.runFor(15500);
  await page.locator('#close-modal').click();
  expect(await page.evaluate(() => window.__isekai.state.chest.crystal)).toBe(1);
  await page.locator('[data-action="jobStart"][data-id="repair"]').click();
  // Solve through the public controls; simulation state and rewards are never assigned in-page.
  const job = await page.evaluate(() => window.__isekai.job);
  for (let i = 0; i < 12; i++) {
    if (!job.solution[i]) continue;
    let mask = job.pipes[i];
    for (let turn = 0; mask !== job.solution[i] && turn < 4; turn++) {
      await page.locator(`#pipe-${i}`).click();
      mask = ((mask << 1) & 15) | (mask >> 3);
    }
  }
  await page.locator('[data-action="jobPower"]').click();
  expect(await page.evaluate(() => window.__isekai.job.success)).toBe(1);
  await page.clock.runFor(15500);
  await page.locator('#close-modal').click();
  const state = await page.evaluate(() => window.__isekai.state);
  expect(state.chest.space).toBe(1);
  expect(state.collection).toContain('planet:crystal');
  expect(state.collection).toContain('planet:robot');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});

test('仕事 → 土地 → 宝箱 → 家 → 相棒 → 冒険と売却 → 火星 → リロード', async ({ page }) => {
  test.setTimeout(240000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/games/isekai-life/?debug=1&seed=42&duration=20');
  await page.clock.install();
  const action = (name) => page.locator(`[data-action="${name}"]`);
  const tab = async (id) => {
    await page.locator(`[data-action="tab"][data-id="${id}"]`).click();
  };
  const snapshot = () => page.evaluate(() => window.__isekai);
  async function flowerJob() {
    await tab('work');
    await page.locator('[data-action="jobStart"][data-id="flowers"]').click();
    for (let round = 0; round < 6; round++) {
      const job = (await snapshot()).job;
      for (let color = 0; color < 3; color++) {
        for (let i = 0; i < job.order[color]; i++) await page.locator(`[data-action="jobChoose"][data-id="${color}"]`).click();
      }
      await action('jobServe').click();
    }
    await page.clock.runFor(20500);
    await expect(page.getByRole('heading', { name: 'お仕事、おつかれさま！' })).toBeVisible();
    await page.locator('#close-modal').click();
  }

  await action('new').click();
  await flowerJob();
  expect((await snapshot()).state.money).toBe(400000);
  await tab('land');
  await action('buyLand').click();
  expect((await snapshot()).state.land).toHaveLength(20);
  expect((await snapshot()).state.money).toBe(0);

  // Play the second job through its distinct order-and-baking controls.
  await tab('work');
  await page.locator('[data-action="jobStart"][data-id="bakery"]').click();
  for (let round = 0; round < 7; round++) {
    const job = (await snapshot()).job;
    for (const bread of job.order) await page.locator(`[data-action="jobChoose"][data-id="${bread}"]`).click();
    await page.clock.runFor(1100);
    await action('jobServe').click();
  }
  await page.clock.runFor(20500);
  await page.locator('#close-modal').click();
  expect((await snapshot()).state.money).toBe(400000);

  await tab('shops');
  await page.locator('#qty-wood').fill('44');
  await page.locator('[data-action="buyMaterial"][data-id="wood"]').click();
  await page.locator('[data-action="buyMaterial"][data-id="stone"]').click();
  expect((await snapshot()).state.pending).toHaveLength(2);
  expect((await snapshot()).state.money).toBe(0);
  await tab('chest');
  await action('deposit').click();
  expect((await snapshot()).state.chest.wood).toBe(44);
  await tab('build');
  await action('preview').click();
  await action('place').click();
  expect((await snapshot()).state.buildings).toHaveLength(1);
  await flowerJob();
  await tab('pets');
  await action('gacha').click();
  const petId = (await snapshot()).state.pets[0].id;
  await page.locator(`#pet-name-${petId}`).fill('ほしもち');
  await action('rename').click();
  await flowerJob();
  expect((await snapshot()).state.pets[0].xp).toBeGreaterThan(0);

  // The dungeon is driven with movement and attack keys, without changing simulation state.
  await tab('dungeon');
  await action('dungeonStart').click();
  await page.keyboard.down('KeyD');
  await page.keyboard.down('Space');
  await page.clock.runFor(1700);
  await page.keyboard.up('KeyD');
  for (let i = 0; i < 90; i++) {
    const run = (await snapshot()).dungeon;
    if (run.ended || run.rooms[0].enemies.every((e) => e.hp <= 0)) break;
    const target = run.rooms[0].enemies.find((e) => e.hp > 0);
    const dx = target.x - run.player.x;
    const dy = target.y - run.player.y;
    const codes = [];
    if (Math.abs(dx) > .4) codes.push(dx > 0 ? 'KeyD' : 'KeyA');
    if (Math.abs(dy) > .4) codes.push(dy > 0 ? 'KeyS' : 'KeyW');
    for (const code of codes) await page.keyboard.down(code);
    await page.clock.runFor(150);
    for (const code of codes) await page.keyboard.up(code);
  }
  await page.keyboard.up('Space');
  expect((await snapshot()).scene).toBe('dungeon');
  const run = (await snapshot()).dungeon;
  const chest = run.rooms[0].chests.find((c) => !c.open);
  expect(chest).toBeTruthy();
  for (let i = 0; i < 50; i++) {
    const player = (await snapshot()).dungeon.player;
    const dx = chest.x - player.x;
    const dy = chest.y - player.y;
    if (Math.hypot(dx, dy) < 1.5) break;
    const codes = [];
    if (Math.abs(dx) > .4) codes.push(dx > 0 ? 'KeyD' : 'KeyA');
    if (Math.abs(dy) > .4) codes.push(dy > 0 ? 'KeyS' : 'KeyW');
    for (const code of codes) await page.keyboard.down(code);
    await page.clock.runFor(100);
    for (const code of codes) await page.keyboard.up(code);
  }
  await page.keyboard.press('KeyE');
  await page.clock.runFor(100);
  expect((await snapshot()).dungeon.loot.length).toBeGreaterThan(0);
  await action('dungeonReturn').click();
  await page.clock.runFor(100);
  await page.locator('#close-modal').click();
  await tab('shops');
  await page.locator('#shop-select').selectOption('treasure');
  const earnedBefore = (await snapshot()).state.earned;
  await action('sellTreasure').first().click();
  expect((await snapshot()).state.earned).toBeGreaterThan(earnedBefore);

  while ((await snapshot()).state.earned < 2000000) await flowerJob();
  await tab('land');
  await action('buyLand').click();
  expect((await snapshot()).state.land).toHaveLength(40);
  await tab('shops');
  await page.locator('#shop-select').selectOption('garden');
  await page.locator('#qty-plant').fill('3');
  await action('buyMaterial').click();
  await tab('chest');
  await action('deposit').click();
  await tab('build');
  await page.locator('#recipe-select').selectOption('tree');
  await page.locator('#build-x').fill('0');
  await page.locator('#build-y').fill('1');
  await action('preview').click();
  await action('place').click();
  expect((await snapshot()).state.buildings).toHaveLength(2);
  await tab('work');
  await page.locator('[data-action="jobStart"][data-id="farm"]').click();
  for (const i of [0, 1, 2, 3, 4, 5]) await page.locator(`[data-action="jobPlot"][data-id="${i}"]`).click();
  await page.clock.runFor(2200);
  for (const i of [0, 1, 2, 3, 4, 5]) await page.locator(`[data-action="jobPlot"][data-id="${i}"]`).click();
  await page.clock.runFor(5700);
  for (const i of [0, 1, 2, 3, 4, 5]) await page.locator(`[data-action="jobPlot"][data-id="${i}"]`).click();
  await page.clock.runFor(20500);
  await page.locator('#close-modal').click();
  expect((await snapshot()).state.chest.space).toBe(1);
  const before = (await snapshot()).state;
  // A paid, unconfirmed purchase is refunded on restart while the entire town survives.
  await tab('shops');
  await page.locator('#shop-select').selectOption('basic');
  await page.locator('#qty-wood').fill('2');
  await page.locator('[data-action="buyMaterial"][data-id="wood"]').click();
  expect((await snapshot()).state.money).toBe(before.money - 10000);
  await page.reload();
  await action('continue').click();
  expect((await snapshot()).state).toEqual(before);
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('バックアップ・ファイル復元で進行中の冒険や仕事を破棄し、読込後の街だけを続ける', async ({ page }) => {
  test.setTimeout(60000);
  let town = createLife(42);
  for (let i = 0; i < 6; i++) town = transact(town, { type: 'job', job: 'flowers', quality: 1 });
  town = transact(town, { type: 'land', cells: suggestLand(town, 20) });
  town = transact(town, { type: 'gacha' });
  const pending = transact(town, { type: 'buyMaterial', item: 'wood', count: 2 });
  await page.addInitScript((save) => {
    localStorage.setItem('kids-game-lab:isekai-life:v1', JSON.stringify(save));
    localStorage.setItem('kids-game-lab:isekai-life:v1:backup', JSON.stringify(save));
  }, pending);
  await page.goto('/games/isekai-life/?debug=1&duration=5');
  await page.clock.install();
  await page.locator('[data-action="continue"]').click();
  for (const mode of ['work', 'dungeon']) {
    await page.locator(`[data-action="tab"][data-id="${mode}"]`).click();
    await page.locator(mode === 'work' ? '[data-action="jobStart"][data-id="flowers"]' : '[data-action="dungeonStart"]').click();
    await page.locator('#settings').click();
    await page.locator('[data-action="backup"]').click();
    await page.locator('[data-action="restore"]').click();
    await page.clock.runFor(6000);
    const restored = await page.evaluate(() => window.__isekai);
    expect(restored.scene).toBe('town');
    expect(restored.job).toBeNull();
    expect(restored.dungeon).toBeNull();
    expect(restored.state).toEqual(town);
    await expect(page.locator('#wallet')).toContainText('ブロンズ');
  }
  await page.locator('[data-action="tab"][data-id="dungeon"]').click();
  await page.locator('[data-action="dungeonStart"]').click();
  await page.locator('#settings').click();
  await page.locator('#import-file').setInputFiles({ name: 'town.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(pending)) });
  await page.locator('#confirm-import').click();
  await page.clock.runFor(6000);
  expect(await page.evaluate(() => window.__isekai.state)).toEqual(town);
  expect(await page.evaluate(() => window.__isekai.scene)).toBe('town');
});

test('タッチ移動・横向きのメニュー・保存不能でも遊べる・壊れた読込を拒否', async ({ page }) => {
  test.setTimeout(45000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install();
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () { throw new DOMException('Test quota', 'QuotaExceededError'); };
  });
  await page.goto('/games/isekai-life/?debug=1&duration=5');
  await page.locator('[data-action="new"]').click();
  const before = await page.evaluate(() => window.__isekai.player);
  const stick = await page.locator('#stick').boundingBox();
  await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height / 2);
  await page.mouse.down();
  await page.mouse.move(stick.x + stick.width * .85, stick.y + stick.height / 2);
  await page.clock.runFor(500);
  await page.mouse.up();
  const after = await page.evaluate(() => window.__isekai.player);
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(.3);
  await page.locator('[data-action="tab"][data-id="work"]').click();
  await page.locator('[data-action="jobStart"][data-id="flowers"]').click();
  await page.clock.runFor(5500);
  await page.locator('#close-modal').click();
  expect(await page.evaluate(() => window.__isekai.state.money)).toBe(200000);
  await page.locator('#settings').click();
  await expect(page.locator('#modal-content')).toContainText('端末への保存ができていません');
  const downloading = page.waitForEvent('download');
  await page.locator('[data-action="export"]').click();
  const download = await downloading;
  const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
  expect(exported.money).toBe(200000);
  await page.locator('#import-file').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{"version":999}') });
  await expect(page.locator('#toast')).toContainText('今の街は変えていません');
  expect(await page.evaluate(() => window.__isekai.state.money)).toBe(200000);
  await page.locator('#close-modal').click();
  await page.locator('[data-action="tab"][data-id="dungeon"]').click();
  await page.locator('[data-action="dungeonStart"]').click();
  await expect(page.locator('#escape-run')).toBeInViewport();
  await page.locator('#escape-run').click();
  await page.clock.runFor(100);
  await page.locator('#close-modal').click();
  expect(await page.evaluate(() => window.__isekai.state.adventures)).toBe(1);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.locator('[data-action="tab"][data-id="build"]').click();
  await expect(page.locator('#nav')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
