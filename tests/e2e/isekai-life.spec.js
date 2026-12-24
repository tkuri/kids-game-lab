import { test, expect } from '@playwright/test';
import { readFile, mkdir } from 'node:fs/promises';
import { createLife, transact, suggestLand, jobReward } from '../../games/isekai-life/src/sim/life.js';
import { residentRequests } from '../../games/isekai-life/src/sim/resident-social.js';
import { MATERIALS } from '../../games/isekai-life/src/data/content.js';
import { festivalTown } from '../../games/isekai-life/tests/festival-fixture.mjs';
import { landmarkTown } from '../../games/isekai-life/tests/phase4c-fixture.mjs';
import { socialTown } from '../../games/isekai-life/tests/phase4f-fixture.mjs';
import { ruinsIntent, walkToward } from '../../games/isekai-life/tests/ruins-pilot.mjs';

test('フェーズ4h：3階のわふうを設計→2階の壁を再編集→再読込で保持', async ({ browser }) => {
  test.setTimeout(120000);
  const directory = 'artifacts/isekai-phase4h';
  await mkdir(directory, { recursive: true });
  let town = { ...createLife(42), money: 10000000, earned: 5000000 };
  town.land = Array.from({ length: 120 }, (_, i) => `${i % 12},${Math.floor(i / 12)}`);
  town.chest = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 1000]));
  town.chest.marble = 0;
  town.collection.push('job:farm');
  town.settings = { muted: true, reduced: true };
  for (const [style, count, x, y, roof] of [['normal', 1, 1, 7, 'triangle'], ['japanese', 3, 4, 5, 'triangle'], ['castle', 2, 7, 3, 'flat'], ['space', 3, 10, 1, 'dome']]) {
    town = transact(town, { type: 'build', recipe: 'custom', x, y, options: { style, roof, floors: Array.from({ length: count }, (_, i) => ({ wall: ['brick', 'wood', 'glass'][i], windows: 2 })) } });
  }
  for (const [device, viewport] of [['pc', { width: 1280, height: 800 }], ['mobile', { width: 390, height: 844 }]]) {
    const context = await browser.newContext({ viewport, hasTouch: true, reducedMotion: 'reduce', baseURL: test.info().project.use.baseURL });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.addInitScript((save) => {
        const key = 'kids-game-lab:isekai-life:v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
      }, town);
      await page.goto('/games/isekai-life/?debug=1');
      await page.clock.install();
      const activate = async (locator) => device === 'mobile' ? locator.tap() : locator.click();
      const action = (name) => page.locator(`[data-action="${name}"]`);
      const snapshot = () => page.evaluate(() => window.__isekai.state);
      await activate(action('continue'));
      await activate(page.locator('[data-action="tab"][data-id="build"]'));
      await page.clock.runFor(500);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `${directory}/${device}-four-styles-town.png` });
      await page.locator('#recipe-select').selectOption('custom');
      await page.locator('#custom-style').selectOption('japanese');
      await page.locator('#custom-levels').selectOption('3');
      await page.locator('#custom-wall').selectOption('brick');
      await page.locator('#custom-wall-2').selectOption('glass');
      await page.locator('#build-x').fill('9');
      await page.locator('#build-y').fill('6');
      await activate(action('preview'));
      await page.clock.runFor(60);
      await page.locator('.architecture-editor').evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await page.screenshot({ path: `${directory}/${device}-design.png` });
      await activate(action('place'));
      const built = await snapshot();
      const house = built.buildings.at(-1);
      expect(house.style).toBe('japanese');
      expect(house.floors.map((f) => f.wall)).toEqual(['brick', 'wood', 'glass']);
      const select = () => page.locator(`[data-action="editBuilding"][data-id="${house.id}"]`);
      await activate(select());
      await page.locator('#custom-wall-1').selectOption('marble');
      await expect(action('place')).toBeDisabled();
      await expect(page.locator('#panel')).toContainText('32こたりない');
      expect(await snapshot()).toEqual(built);
      await activate(action('cancelBuild'));
      expect(await snapshot()).toEqual(built);
      await activate(select());
      await page.locator('#custom-wall-1').selectOption('stone');
      await page.locator('#custom-windows-1').selectOption('4');
      await page.clock.runFor(60);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: `${directory}/${device}-edit-preview-town.png` });
      await page.locator('.architecture-editor').evaluate((el) => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await page.screenshot({ path: `${directory}/${device}-edit-preview.png` });
      expect(await snapshot()).toEqual(built);
      await expect(page.locator('#panel')).toContainText('宝箱へもどる');
      await activate(action('place'));
      const saved = await snapshot();
      expect(saved.buildings.at(-1).floors[1]).toMatchObject({ wall: 'stone', windows: 4, windowCost: 2 });
      expect(saved.chest.stone).toBe(built.chest.stone - 32);
      expect(saved.chest.wood).toBe(built.chest.wood + 32);
      expect(saved.chest.glass).toBe(built.chest.glass);
      await page.reload();
      await activate(action('continue'));
      expect(await snapshot()).toEqual(saved);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

test('フェーズ4g：そらの遺跡のかぎ・光の床・ひみつ・ばんにんから帰還して保存', async ({ browser }) => {
  test.setTimeout(240000);
  const directory = 'artifacts/isekai-phase4g';
  await mkdir(directory, { recursive: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, reducedMotion: 'reduce', baseURL: test.info().project.use.baseURL });
  try {
    const errors = [];
    const town = { ...createLife(8), money: 10000000, earned: 9999999, equipment: 'wand', food: { super: 80 } };
    town.pets = [{ id: town.nextId++, species: 'dog', name: 'くももち', xp: 12 }];
    town.activePet = town.pets[0].id;
    town.settings = { muted: true, reduced: true };
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript((save) => {
      const key = 'kids-game-lab:isekai-life:v1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    }, town);
    await page.goto('/games/isekai-life/?debug=1&duration=5');
    await page.clock.install();
    await page.locator('[data-action="continue"]').click();
    await page.locator('[data-action="tab"][data-id="dungeon"]').click();
    await page.locator('#dungeon-kind').selectOption('ruins');
    await expect(page.locator('#panel')).toContainText('累計1000万円');
    await expect(page.locator('[data-action="dungeonStart"]')).toBeDisabled();
    await page.screenshot({ path: `${directory}/pc-locked-entry.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#panel').evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await page.screenshot({ path: `${directory}/mobile-locked-entry.png` });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.locator('[data-action="tab"][data-id="work"]').click();
    await page.locator('[data-action="jobStart"][data-id="flowers"]').click();
    await page.clock.runFor(5200);
    await page.locator('#close-modal').click();
    await page.locator('[data-action="tab"][data-id="dungeon"]').click();
    await expect(page.locator('#dungeon-level option[value="8"]')).toBeDisabled();
    await page.locator('#dungeon-level').selectOption('6');
    await expect(page.locator('.reward-range')).toContainText('200万円〜300万円');

    const snapshot = () => page.evaluate(() => window.__isekai);
    const capture = async (name) => {
      for (const [device, viewport] of [['pc', { width: 1280, height: 800 }], ['mobile', { width: 390, height: 844 }]]) {
        await page.setViewportSize(viewport);
        await page.clock.runFor(50);
        if (name === 'entry' && device === 'mobile') await page.locator('#panel').evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
        else await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: `${directory}/${device}-${name}.png` });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
      await page.setViewportSize({ width: 1280, height: 800 });
    };
    await capture('entry');
    await page.locator('[data-action="dungeonStart"]').click();
    await page.clock.runFor(80);
    expect((await snapshot()).dungeon.keyHint).toBeTruthy();
    await capture('key-door');

    // Exercise the real touch joystick and action button before the keyboard route.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.clock.runFor(50);
    const beforeTouch = (await snapshot()).dungeon.player.x;
    const stick = await page.locator('#stick').boundingBox();
    await page.mouse.move(stick.x + stick.width / 2, stick.y + stick.height / 2);
    await page.mouse.down();
    await page.mouse.move(stick.x + stick.width * .9, stick.y + stick.height / 2);
    await page.clock.runFor(160);
    await page.mouse.up();
    expect((await snapshot()).dungeon.player.x).toBeGreaterThan(beforeTouch);
    await page.locator('#interact').tap();
    await page.setViewportSize({ width: 1280, height: 800 });

    let held = new Set();
    const drive = async (intent, milliseconds = 100) => {
      const next = new Set();
      if (intent.x > .12) next.add('KeyD');
      if (intent.x < -.12) next.add('KeyA');
      if (intent.y > .12) next.add('KeyS');
      if (intent.y < -.12) next.add('KeyW');
      // Small facing motions also update aim through the normal movement keys.
      if (intent.attack) {
        next.add('Space');
        if (intent.x > .005) next.add('KeyD');
        if (intent.x < -.005) next.add('KeyA');
        if (intent.y > .005) next.add('KeyS');
        if (intent.y < -.005) next.add('KeyW');
      }
      for (const key of held) if (!next.has(key)) await page.keyboard.up(key);
      for (const key of next) if (!held.has(key)) await page.keyboard.down(key);
      held = next;
      if (intent.action) await page.keyboard.press('KeyE');
      if (intent.attack && Math.hypot(intent.x || 0, intent.y || 0) < .1) {
        await page.clock.runFor(16);
        for (const key of [...held]) {
          if (key === 'Space') continue;
          await page.keyboard.up(key);
          held.delete(key);
        }
        milliseconds -= 16;
      }
      await page.clock.runFor(milliseconds);
    };
    const seen = new Set();
    let fallingChecked = false;
    for (let step = 0; step < 4500; step++) {
      const state = await snapshot();
      const game = state.dungeon;
      if (state.scene !== 'dungeon') break;
      const room = game.rooms[game.room];
      if (step % 300 === 0) console.log(`ruins step ${step}: floor ${game.floor}, room ${game.room}, at ${game.player.x.toFixed(1)},${game.player.y.toFixed(1)}`);
      if (game.player.hp < 60) await page.locator('[data-action="dungeonHeal"][data-id="super"]').click();
      let checkpoint;
      if (game.floor === 1 && game.room === 1 && !seen.has('light-floor')) checkpoint = 'light-floor';
      if (game.room === 3 && !seen.has('secret')) checkpoint = 'secret';
      if (room.enemies.some((enemy) => enemy.species === 'guardian') && !seen.has('guardian')) checkpoint = 'guardian';
      if (room.enemies.some((enemy) => enemy.species === 'guardian' && enemy.phase === 'warn') && !seen.has('guardian-shield')) checkpoint = 'guardian-shield';
      if (checkpoint) {
        await drive({}, 20);
        seen.add(checkpoint);
        await capture(checkpoint);
      }
      if (game.floor === 1 && game.room === 1 && !fallingChecked) {
        await drive({}, 20);
        let current = (await snapshot()).dungeon;
        // Wait for the disappearing part, then deliberately walk onto the floor.
        for (let i = 0; i < 80 && Math.hypot(current.player.x - 6.4, current.player.y - 6) > .35; i++) {
          await drive(walkToward(current, { x: 6.4, y: 6 }));
          current = (await snapshot()).dungeon;
        }
        await drive({}, 20);
        while (((current.time + room.lightFloor.offset) % 4) < 2.7) {
          await page.clock.runFor(100);
          current = (await snapshot()).dungeon;
        }
        const hp = current.player.hp;
        const loot = [...current.loot];
        await drive({ x: 1 }, 250);
        await drive({}, 20);
        current = (await snapshot()).dungeon;
        expect(current.falls).toBe(1);
        expect(current.player.x).toBeGreaterThanOrEqual(2);
        expect(current.player.x).toBeLessThan(2.5);
        expect(current.player.hp).toBe(hp);
        expect(current.loot).toEqual(loot);
        await capture('cloud-return');
        fallingChecked = true;
      }
      await drive(ruinsIntent((await snapshot()).dungeon), 100);
    }
    await drive({}, 20);
    const final = await snapshot();
    expect(final.scene).toBe('town');
    expect(final.dungeon.completed).toBe(true);
    expect(final.dungeon.failed).toBe(false);
    expect(seen).toEqual(new Set(['light-floor', 'secret', 'guardian', 'guardian-shield']));
    expect(final.state.adventures).toBe(1);
    expect(final.state.collection).toContain('clear:ruins:6');
    expect(final.state.collection).toContain('monster:guardian');
    expect(final.state.treasures.some((id) => ['skyFeather', 'windBell'].includes(id))).toBe(true);
    await capture('result');
    await page.locator('#close-modal').click();
    await page.reload();
    await page.locator('[data-action="continue"]').click();
    expect((await snapshot()).state).toEqual(final.state);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});

test('フェーズ4f：8人の街でおねがいを達成→おはなしでお礼→再読込で保持', async ({ browser }) => {
  test.setTimeout(60000);
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const mobile = viewport.width === 390;
    const context = await browser.newContext({ viewport, baseURL: test.info().project.use.baseURL, hasTouch: mobile, reducedMotion: 'reduce' });
    try {
      const town = socialTown(1);
      town.settings.muted = true;
      await context.addInitScript((save) => {
        const key = 'kids-game-lab:isekai-life:v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
      }, town);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const press = async (locator) => mobile ? locator.tap() : locator.click();
      const action = (name) => page.locator(`#panel [data-action="${name}"]`);
      const modalAction = (name) => page.locator(`#modal-content [data-action="${name}"]`);
      const tab = (id) => press(page.locator(`[data-action="tab"][data-id="${id}"]`));
      const snapshot = () => page.evaluate(() => window.__isekai.state);
      const shot = async (name) => {
        await page.clock.runFor(100);
        await page.screenshot({ path: `artifacts/isekai-phase4f/${mobile ? 'mobile' : 'pc'}-${name}.png` });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      };
      await page.goto('/games/isekai-life/?debug=1');
      await page.clock.install();
      await press(action('continue'));
      expect((await snapshot()).community.count).toBe(8);
      await press(page.getByRole('button', { name: '街を中心に', exact: true }));
      await shot('town');
      await press(action('talk'));
      await expect(page.locator('#modal-content')).toContainText('街のなかまたち · 8人');
      await shot('neighbors');
      await press(modalAction('residentRequests').first());
      await expect(page.locator('.request-card')).toHaveCount(3);
      await expect(page.locator('.request-card').filter({ hasText: 'ベンチ' })).toContainText('じゅんびちゅう');
      await shot('requests-before');
      await press(page.locator('#close-modal'));
      await tab('build');
      await page.locator('#recipe-select').selectOption('bench');
      await page.locator('#build-x').fill('8');
      await page.locator('#build-y').fill('6');
      await press(action('preview'));
      await press(action('place'));
      const built = await snapshot();
      expect(built.community.requests.items.find((item) => item.resident === 'lila').claimed).toBe(false);
      await tab('hub');
      await press(action('residentRequests'));
      await expect(page.locator('.request-card').filter({ hasText: 'ベンチ' })).toContainText('できた！');
      await shot('requests-ready');
      await press(page.locator('[data-action="talkResident"][data-id="lila"]'));
      await expect(page.locator('.request-reward')).toContainText('おねがい、ありがとう！');
      const rewarded = await snapshot();
      expect(rewarded.chest.wood).toBe(built.chest.wood + 1);
      expect(rewarded.money).toBe(built.money);
      expect(rewarded.earned).toBe(built.earned);
      expect(rewarded.community.friends.lila.points).toBe(built.community.friends.lila.points + 4);
      await shot('reward');
      await press(modalAction('residentRequests'));
      await expect(page.locator('.request-card').filter({ hasText: 'ベンチ' })).toContainText('うけとったよ');
      await press(page.locator('#close-modal'));
      await press(action('collection'));
      await press(page.locator('[data-action="collectionTab"][data-id="residents"]'));
      await expect(page.locator('#modal-content')).toContainText('くちぐせ');
      await expect(page.locator('#modal-content')).toContainText('ルリ');
      await shot('collection');
      await page.locator('#modal').evaluate((element) => { element.scrollTop = element.scrollHeight; });
      await shot('collection-last');
      await page.reload();
      await press(action('continue'));
      expect(await snapshot()).toEqual(rewarded);
      await press(action('talk'));
      await press(page.locator('[data-action="talkResident"][data-id="lila"]'));
      await expect(page.locator('.request-reward')).toHaveCount(0);
      expect(await snapshot()).toEqual(rewarded);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

test('フェーズ4e：にじの星で色を集める→完成→宝箱→宇宙港から出発', async ({ browser }) => {
  test.setTimeout(120000);
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const mobile = viewport.width === 390;
    const context = await browser.newContext({ viewport, baseURL: test.info().project.use.baseURL, hasTouch: mobile, reducedMotion: 'reduce' });
    try {
      const town = landmarkTown();
      town.settings.muted = true;
      await context.addInitScript((save) => {
        const key = 'kids-game-lab:isekai-life:v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
        const Audio = window.AudioContext;
        window.audioStarts = 0;
        window.AudioContext = class extends Audio {
          constructor(...args) { super(...args); window.audioStarts++; }
        };
      }, town);
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/games/isekai-life/?debug=1&duration=30');
      await page.clock.install();
      const action = (name, id) => page.locator(`[data-action="${name}"]${id === undefined ? '' : `[data-id="${id}"]`}`).first();
      const press = async (name, id) => mobile ? action(name, id).tap() : action(name, id).click();
      const snapshot = () => page.evaluate(() => {
        const game = window.__isekai;
        return { state: game.state, job: game.job, scene: game.scene };
      });
      const photo = async (name) => {
        await page.locator('#panel').evaluate((element) => { element.scrollTop = 0; });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.clock.runFor(100);
        await page.screenshot({ path: `artifacts/isekai-phase4e/${name}-${viewport.width}.png` });
      };
      const island = async (index) => {
        await page.locator('#world').scrollIntoViewIfNeeded();
        const [x, y] = await page.evaluate((i) => window.__isekai.rainbowScreen(i), index);
        if (mobile) await page.locator('#world').tap({ position: { x, y } });
        else await page.locator('#world').click({ position: { x, y } });
        for (let i = 0; i < 30; i++) {
          await page.clock.runFor(100);
          const job = (await snapshot()).job;
          if (!job.rainbowRoute.length && job.hopRemaining === 0) return;
        }
        throw new Error('Island route did not finish');
      };
      await press('continue');
      await press('tab', 'work');
      await expect(action('spaceportStart')).toHaveCount(0);
      await expect(action('jobStart', 'rainbow')).toBeEnabled();
      // Unlocked planets name the souvenir instead of the unlock rule.
      await expect(page.locator('.planet.rainbow')).toContainText('おみやげ：にじのクリスタル');
      await press('jobStart', 'rainbow');
      await page.clock.runFor(100);
      await photo('job');
      let game = (await snapshot()).job;
      const wrong = [1, 3, 5, 7].find((i) => game.fragments[i] !== null && game.fragments[i] !== game.colorOrder[0]);
      await island(wrong);
      await expect(page.locator('#job-message')).toContainText('ちがう色だよ');
      expect((await snapshot()).job.success).toBe(0);
      expect((await snapshot()).job.mistakes).toBe(0);
      // Native direction buttons and both keyboard mappings move on the same safe grid.
      await press('jobHop', wrong === 1 ? 2 : wrong === 7 ? 0 : wrong === 3 ? 1 : 3);
      await page.clock.runFor(500);
      expect((await snapshot()).job.island).toBe(4);
      if (!mobile) {
        for (const code of ['ArrowLeft', 'KeyD']) {
          await page.keyboard.down(code);
          await page.clock.runFor(100);
          await page.keyboard.up(code);
          await page.clock.runFor(500);
        }
        expect((await snapshot()).job.island).toBe(4);
      }
      for (let i = 0; i < 7; i++) {
        game = (await snapshot()).job;
        if (game.rainbows > 0) break;
        await island(game.fragments.indexOf(game.colorOrder[game.collected]));
      }
      game = (await snapshot()).job;
      expect(game.rainbows).toBe(1);
      expect(game.success).toBe(7);
      await expect(page.locator('#rainbow-next')).toContainText('にじが かんせい');
      await photo('rainbow-complete');
      await page.clock.runFor(2100);
      expect((await snapshot()).job.collected).toBe(0);
      const before = (await snapshot()).state;
      const quality = Math.max(.5, game.success / 21);
      await page.clock.runFor(((await snapshot()).job.remaining + .2) * 1000);
      await expect(page.getByRole('heading', { name: 'お仕事、おつかれさま！' })).toBeVisible();
      const paid = (await snapshot()).state;
      expect(paid.chest.rainbow).toBe(before.chest.rainbow + 1);
      expect(paid.money).toBe(before.money + jobReward(before, 'rainbow', quality));
      expect(paid.earned - before.earned).toBe(paid.money - before.money);
      expect(paid.pending).toEqual([]);
      await photo('result');
      await page.clock.runFor(2000);
      expect((await snapshot()).state).toEqual(paid);
      await page.locator('#close-modal').click();
      await press('tab', 'hub');
      await press('collection');
      await press('collectionTab', 'planets');
      await expect(page.locator('#modal-content')).toContainText('発見した星：にじの星');
      await expect(page.locator('#modal-content')).toContainText('雲のむこうに');
      await page.locator('.collection-card').last().scrollIntoViewIfNeeded();
      await page.screenshot({ path: `artifacts/isekai-phase4e/planet-collection-${viewport.width}.png` });
      await page.locator('#close-modal').click();
      await press('tab', 'build');
      await page.locator('#district-select').selectOption('south');
      await page.locator('#recipe-select').selectOption('spaceport');
      await page.locator('#build-x').fill('1');
      await page.locator('#build-y').fill('20');
      await press('preview');
      await press('place');
      expect((await snapshot()).state.buildings.some((b) => b.recipe === 'spaceport')).toBe(true);
      await press('tab', 'hub');
      await press('spaceportStart');
      await page.clock.runFor(100);
      await expect(page.locator('#toast')).toBeEmpty();
      await expect(page.locator('#scene-label')).toContainText('宇宙港から しゅっぱつ');
      await photo('spaceport-arrival');
      const staticCanvas = await page.locator('#world').evaluate((canvas) => canvas.toDataURL());
      await page.clock.runFor(500);
      expect(await page.locator('#world').evaluate((canvas) => canvas.toDataURL())).toBe(staticCanvas);
      await press('jobEnd');
      const aborted = (await snapshot()).state;
      expect(aborted.jobs).toBe(paid.jobs);
      expect(aborted.chest.rainbow).toBe(paid.chest.rainbow);
      await page.reload();
      await press('continue');
      expect((await snapshot()).state).toEqual(aborted);
      expect(await page.evaluate(() => window.audioStarts)).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

test('フェーズ4d：家具を買う→宝箱→へやで置く・回す→再読込で保持', async ({ browser }) => {
  test.setTimeout(120000);
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, baseURL: test.info().project.use.baseURL, hasTouch: viewport.width === 390, reducedMotion: 'reduce' });
    try {
      let town = { ...createLife(42), money: 3000000, earned: 30000000 };
      town.land = suggestLand(town, 40);
      town.chest = { wood: 44, stone: 6 };
      town = transact(town, { type: 'build', recipe: 'house', x: 1, y: 1 });
      await context.addInitScript((save) => {
        const key = 'kids-game-lab:isekai-life:v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
      }, town);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/games/isekai-life/?debug=1');
      await page.clock.install();
      const action = (name, id) => page.locator(`[data-action="${name}"]${id === undefined ? '' : `[data-id="${id}"]`}`);
      const press = async (name, id) => {
        const element = action(name, id).first();
        if (viewport.width === 390) await element.tap();
        else await element.click();
      };
      const state = () => page.evaluate(() => window.__isekai.state);
      const photo = async (name) => {
        await page.locator('#panel').evaluate((element) => { element.scrollTop = 0; });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.clock.runFor(100);
        await page.screenshot({ path: `artifacts/isekai-phase4d/${name}-${viewport.width}.png` });
      };
      await press('continue');
      await press('tab', 'shops');
      await page.locator('#shop-select').selectOption('furniture');
      await photo('shop');
      await page.locator('.furniture-ware').first().scrollIntoViewIfNeeded();
      await page.screenshot({ path: `artifacts/isekai-phase4d/shop-catalog-${viewport.width}.png` });
      await press('locateFurniture');
      await photo('town-shop');
      await press('tab', 'shops');
      const items = ['bed', 'sofa', 'plant', 'rug', 'chair', 'chandelier'];
      for (const item of items) await press('buyFurniture', item);
      expect((await state()).pending).toHaveLength(items.length);
      expect((await state()).furniture).toBeUndefined();
      await press('tab', 'chest');
      await expect(page.locator('#panel')).toContainText('にじのシャンデリア');
      await press('deposit');
      expect((await state()).furniture.bed).toBe(1);
      expect((await state()).pending).toEqual([]);
      await press('tab', 'build');
      // Select the actual house on the map, then use its room entry action.
      await page.clock.runFor(100);
      const point = await page.evaluate(() => window.__isekai.project(9.5, 11.5));
      const rect = await page.locator('#world').boundingBox();
      if (viewport.width === 390) await page.touchscreen.tap(rect.x + point[0], rect.y + point[1]);
      else await page.mouse.click(rect.x + point[0], rect.y + point[1]);
      await press('enterRoom', town.buildings[0].id);
      await photo('room-empty');
      await press('roomChoose', 'bed');
      await press('roomCell', '0,1');
      await photo('room-preview');
      expect((await state()).buildings[0].interior).toBeUndefined();
      await press('roomConfirm');
      let pieceId = (await state()).buildings[0].interior.furniture[0].id;
      await press('roomSelect', pieceId);
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('KeyR');
      await page.keyboard.press('Escape');
      expect((await state()).buildings[0].interior.furniture[0]).toMatchObject({ x: 0, y: 1, rotation: 0 });
      await press('roomSelect', pieceId);
      await page.locator('#room-x').fill('3');
      await page.locator('#room-x').press('Tab');
      await page.keyboard.press('Escape');
      expect((await state()).buildings[0].interior.furniture[0]).toMatchObject({ x: 0, y: 1, rotation: 0 });
      await press('roomSelect', pieceId);
      if (viewport.width === 390) {
        await press('roomRotate');
        await press('roomConfirm');
      } else {
        await page.keyboard.press('KeyR');
        await page.keyboard.press('Enter');
      }
      expect((await state()).buildings[0].interior.furniture[0].rotation).toBe(1);
      for (const [item, cell] of [['sofa', '2,0'], ['plant', '4,0'], ['rug', '2,2'], ['chair', '4,3']]) {
        await press('roomChoose', item);
        await press('roomCell', cell);
        await press('roomConfirm');
      }
      await photo('room-furnished');
      await press('roomChoose', 'chandelier');
      await press('roomCell', '0,3');
      await press('roomConfirm');
      await page.locator('.room-colors summary').click();
      await page.locator('#room-wall').selectOption('rose');
      await page.locator('#room-floor').selectOption('pearl');
      await press('roomConfirm');
      await press('roomVisit');
      await expect(page.locator('.room-comment')).toContainText('リラ');
      await photo('room-special');
      const saved = await state();
      await page.reload();
      await press('continue');
      expect(await state()).toEqual(saved);
      await press('tab', 'build');
      await press('enterRoom', town.buildings[0].id);
      await photo('room-reloaded');
      expect(await page.locator('.room-comment').count()).toBe(0);
      // Storage preview can be cancelled; confirmation returns exactly one piece.
      await press('roomStore', pieceId);
      await press('roomCancel');
      expect(await state()).toEqual(saved);
      await press('roomStore', pieceId);
      await press('roomConfirm');
      expect((await state()).furniture.bed).toBe(1);
      expect((await state()).earned).toBe(town.earned);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

test('フェーズ4c：駅とおしろを回転し、けんちくコンテストのけっかと街を保存する', async ({ browser }) => {
  test.setTimeout(60000);
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, baseURL: test.info().project.use.baseURL, hasTouch: viewport.width === 390 });
    try {
      const town = landmarkTown();
      await context.addInitScript((save) => {
        const key = 'kids-game-lab:isekai-life:v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
      }, town);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/games/isekai-life/?debug=1');
      await page.clock.install();
      const activate = (locator) => viewport.width === 390 ? locator.tap() : locator.click();
      const action = (name) => page.locator(`[data-action="${name}"]`);
      await activate(action('continue'));
      await activate(page.locator('#nav [data-id="build"]'));
      await page.locator('#district-select').selectOption('south');
      await page.locator('#recipe-select').selectOption('castle');
      await expect(page.locator('#recipe-select option[value="castle"]')).toContainText('4×3（評価50・プラチナ）');
      await page.locator('#build-x').fill('2');
      await page.locator('#build-y').fill('20');
      await activate(action('preview'));
      await activate(action('rotate'));
      await activate(action('place'));
      const built = await page.evaluate(() => window.__isekai.state);
      expect(built.buildings.at(-1)).toMatchObject({ recipe: 'castle', rotation: 1, x: 2, y: 20 });
      expect(built.chest.rainbow).toBe(town.chest.rainbow - 4);
      await page.locator('#world').scrollIntoViewIfNeeded();
      await page.clock.runFor(100);
      await page.screenshot({ path: `artifacts/isekai-phase4c/rotated-castle-${viewport.width}.png` });
      await page.locator('#recipe-select').selectOption('station');
      await page.locator('#build-x').fill('8');
      await page.locator('#build-y').fill('20');
      await activate(action('preview'));
      await expect(action('rotate')).toHaveText('回転 90°');
      await activate(action('place'));
      const station = await page.evaluate(() => window.__isekai.state.buildings.at(-1));
      expect(station).toMatchObject({ recipe: 'station', w: 3, h: 1, rotation: 1, x: 8, y: 20 });
      const stationChest = await page.evaluate(() => window.__isekai.state.chest);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      for (const rotation of [1, 3]) {
        if (rotation === 3) {
          await activate(page.locator(`[data-action="editBuilding"][data-id="${station.id}"]`));
          await activate(action('rotate'));
          await activate(action('rotate'));
          await activate(action('place'));
        }
        expect(await page.evaluate(() => window.__isekai.state.buildings.at(-1).rotation)).toBe(rotation);
        expect(await page.evaluate(() => window.__isekai.state.chest)).toEqual(stationChest);
        await page.locator('#world').scrollIntoViewIfNeeded();
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.clock.runFor(100);
        await page.screenshot({ path: `artifacts/isekai-phase4c/rotated-station-${rotation * 90}-${viewport.width}.png` });
      }
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await activate(page.locator('#nav [data-id="hub"]'));
      await activate(action('festivalInfo'));
      await expect(page.locator('[data-festival]')).toHaveCount(7);
      await activate(page.locator('[data-festival="contest"] button'));
      await expect(page.locator('.contest-result')).toHaveAttribute('data-ribbon', 'gold');
      await expect(page.locator('#modal-content')).toContainText('きんのリボン');
      await expect(page.locator('#modal-content')).toContainText('高級大理石3こ');
      await page.screenshot({ path: `artifacts/isekai-phase4c/contest-result-${viewport.width}.png` });
      const before = await page.evaluate(() => window.__isekai.state);
      expect(before.chest.marble).toBe(town.chest.marble - 16 + 3);
      expect(before.earned).toBe(town.earned);
      expect(before.collection).toContain('contest:ribbon:gold');
      expect(before.collection).toContain('festival:contest:1');
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('kids-game-lab:isekai-life:v1')))).toEqual(before);
      await page.locator('#close-modal').click();
      await activate(action('festivalInfo'));
      await expect(page.locator('[data-festival="contest"] button')).toBeDisabled();
      await page.reload();
      await activate(action('continue'));
      expect(await page.evaluate(() => window.__isekai.state)).toEqual(before);
      await activate(action('collection'));
      await activate(page.locator('[data-action="collectionTab"][data-id="achievements"]'));
      await expect(page.locator('#modal-content')).toContainText('いままでのさいこう：きんのリボン');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

test('フェーズ4b：南地区を購入して建物を置き、再読込で保持する', async ({ browser }) => {
  test.setTimeout(120000);
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, baseURL: test.info().project.use.baseURL, hasTouch: viewport.width === 390 });
    try {
      const town = { ...createLife(42), money: 3000000, earned: 10000000, jobs: 20, chest: { wood: 100, stone: 20 } };
      town.land = suggestLand(town, 20);
      await context.addInitScript((save) => {
        const key = 'kids-game-lab:isekai-life:v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
      }, town);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/games/isekai-life/?debug=1');
      const activate = (locator) => viewport.width === 390 ? locator.tap() : locator.click();
      await activate(page.locator('[data-action="continue"]'));
      await expect(page.locator('#guide')).toBeEmpty();
      await activate(page.locator('#nav [data-id="land"]'));
      await page.locator('#district-select').selectOption('south');
      await expect(page.locator('#panel')).toContainText('ほしぞらの丘');
      await expect(page.locator('#land-area')).toHaveText('20㎡');
      await page.locator('#world').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `artifacts/isekai-phase4b/south-selected-${viewport.width}.png` });
      await activate(page.locator('[data-action="buyLand"]'));
      await expect(page.locator('#panel')).toContainText('所有 20 / 120㎡');
      await page.locator('#world').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `artifacts/isekai-phase4b/south-purchased-${viewport.width}.png` });
      await activate(page.locator('#nav [data-id="build"]'));
      await page.locator('#build-x').fill('6');
      await page.locator('#build-y').fill('19');
      await activate(page.locator('[data-action="preview"]'));
      await activate(page.locator('[data-action="place"]'));
      const before = await page.evaluate(() => window.__isekai.state);
      expect(before.land).toContain('5,18');
      expect(before.land.length).toBe(40);
      expect(before.buildings.at(-1)).toMatchObject({ x: 6, y: 19, recipe: 'house' });
      expect(before.money).toBe(town.money - 400000);
      expect(before.earned).toBe(town.earned);
      await page.locator('#world').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `artifacts/isekai-phase4b/south-built-${viewport.width}.png` });
      await activate(page.getByRole('button', { name: '街を中心に', exact: true }));
      await page.screenshot({ path: `artifacts/isekai-phase4b/south-overall-${viewport.width}.png` });
      await page.reload();
      await activate(page.locator('[data-action="continue"]'));
      expect(await page.evaluate(() => window.__isekai.state)).toEqual(before);
      await page.clock.install();
      await activate(page.getByRole('button', { name: '街を中心に', exact: true }));
      await page.clock.runFor(50);
      async function walkTo(x, y, seconds) {
        const point = await page.evaluate(([x, y]) => {
          const [px, py] = window.__isekai.project(x, y);
          return { x: px, y: py };
        }, [x, y]);
        if (viewport.width === 390) await page.locator('#world').tap({ position: point });
        else await page.locator('#world').click({ position: point });
        for (let i = 0; i < seconds; i++) {
          await page.clock.runFor(1000);
          const player = await page.evaluate(() => window.__isekai.player);
          expect(Number.isFinite(player.x) && Number.isFinite(player.y)).toBe(true);
          if (player.y >= 26 && player.y < 28) expect(player.x >= 13 && player.x < 15).toBe(true);
        }
      }
      await walkTo(13.5, 29.5, 8);
      expect((await page.evaluate(() => window.__isekai.player)).y).toBeGreaterThanOrEqual(28);
      await walkTo(14.5, 24.5, 3);
      expect((await page.evaluate(() => window.__isekai.player)).y).toBeLessThan(26);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

test('フェーズ4b：初回の歩きかたが移動と8秒で消え、キーとタッチで再表示できる', async ({ browser }) => {
  test.setTimeout(60000);
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, baseURL: test.info().project.use.baseURL, hasTouch: viewport.width === 390 });
    try {
      const page = await context.newPage();
      await page.goto('/games/isekai-life/?debug=1');
      await page.clock.install();
      const activate = (locator) => viewport.width === 390 ? locator.tap() : locator.click();
      await activate(page.locator('[data-action="new"]'));
      await expect(page.locator('#guide')).toContainText('WASD');
      if (viewport.width === 390) {
        const rect = await page.locator('#world').boundingBox();
        await page.locator('#world').tap({ position: { x: rect.width / 2 + 35, y: rect.height / 2 } });
      } else {
        await page.locator('#world').focus();
        await page.keyboard.down('ArrowRight');
      }
      await page.clock.runFor(200);
      await page.keyboard.up('ArrowRight');
      await expect(page.locator('#guide')).toBeEmpty();
      await activate(page.getByRole('button', { name: '街の歩きかたを表示' }));
      await expect(page.locator('#guide')).toContainText('WASD');
      // Finish the short touch walk before checking the help timeout.
      await page.clock.runFor(1500);
      await activate(page.getByRole('button', { name: '街の歩きかたを表示' }));
      await page.clock.runFor(8200);
      await expect(page.locator('#guide')).toBeEmpty();
      await page.reload();
      await activate(page.locator('[data-action="continue"]'));
      await expect(page.locator('#guide')).toBeEmpty();
      await expect(page.locator('#world')).toHaveAttribute('aria-describedby', 'town-description');
      await expect(page.locator('#town-description')).toContainText('Space');
    } finally {
      await context.close();
    }
  }
});

test('季節のおまつり：花火大会をひらき、宝箱とちょうちんを保存する', async ({ browser }) => {
  test.setTimeout(60000);
  for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
    const context = await browser.newContext({ viewport, baseURL: test.info().project.use.baseURL, hasTouch: viewport.width === 390 });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const town = festivalTown();
      await page.addInitScript((save) => {
        const key = 'kids-game-lab:isekai-life:v1';
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
      }, town);
      await page.goto('/games/isekai-life/?debug=1');
      await page.clock.install();
      const action = (name) => page.locator(`[data-action="${name}"]`);
      const tab = (id) => page.locator(`[data-action="tab"][data-id="${id}"]`).click();
      await action('continue').click();
      await tab('build');
      await expect(page.locator('#recipe-select option[value="lantern"]')).toBeDisabled();
      await expect(page.locator('#recipe-select option[value="lantern"]')).toContainText('花火大会をひらくと作れる');
      await tab('hub');
      await action('festivalInfo').click();
      const summer = page.locator('[data-festival="summer"]');
      await expect(summer).toContainText('いまの季節');
      await expect(summer).toContainText('池・滝 1/1');
      await expect(summer).toContainText('街灯 1/1');
      await summer.getByRole('button').click();
      await expect(page.locator('#modal-content')).toContainText('宝箱に保存したよ');
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-game-lab:isekai-life:v1')));
      expect(saved.chest.crystal).toBe(town.chest.crystal + 1);
      expect(saved.collection).toContain('festival:summer:1');
      expect(saved.earned).toBe(town.earned);
      await page.locator('#close-modal').click();
      await action('festivalInfo').click();
      await expect(summer.getByRole('button')).toBeDisabled();
      await page.locator('#close-modal').click();
      await tab('chest');
      await expect(page.locator('#panel')).toContainText('光るクリスタル');
      await tab('build');
      await expect(page.locator('#recipe-select option[value="lantern"]')).toBeEnabled();
      await page.locator('#recipe-select').selectOption('lantern');
      await page.locator('#build-x').fill('0');
      await page.locator('#build-y').fill('1');
      await action('preview').click();
      await action('place').click();
      const before = await page.evaluate(() => window.__isekai.state);
      expect(before.buildings.at(-1).recipe).toBe('lantern');
      expect(before.chest.wood).toBe(town.chest.wood - 2);
      expect(before.chest.glass).toBe(town.chest.glass - 1);
      await page.reload();
      await action('continue').click();
      expect(await page.evaluate(() => window.__isekai.state)).toEqual(before);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

test('海底星：タップとキーで泳ぎ、生き物を記録し、海の素材を持ち帰って保存する', async ({ browser }) => {
  test.setTimeout(180000);
  for (const [device, viewport] of [['pc', { width: 1280, height: 800 }], ['mobile', { width: 390, height: 844 }]]) {
    const context = await browser.newContext({ viewport, hasTouch: device === 'mobile' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript((save) => {
      const key = 'kids-game-lab:isekai-life:v1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
    }, { ...createLife(42), earned: 5000000 });
    await page.goto('/games/isekai-life/?debug=1&duration=45');
    await page.clock.install();
    const activate = async (locator) => device === 'mobile' ? locator.tap() : locator.click();
    await activate(page.locator('[data-action="continue"]'));
    await activate(page.locator('#nav [data-id="work"]'));
    await activate(page.locator('[data-action="jobStart"][data-id="ocean"]'));
    await page.clock.runFor(100);
    await activate(page.locator('[data-action="jobRecord"]'));
    expect(await page.evaluate(() => window.__isekai.job.success)).toBe(0);
    if (device === 'pc') {
      const x = await page.evaluate(() => window.__isekai.job.diver.x);
      await page.keyboard.down('KeyD');
      await page.clock.runFor(200);
      await page.keyboard.up('KeyD');
      expect(await page.evaluate(() => window.__isekai.job.diver.x)).toBeGreaterThan(x);
    }
    for (let i = 0; i < 8; i++) {
      const job = await page.evaluate(() => window.__isekai.job);
      const target = job.creatures.find((c) => !c.recorded && c.species === job.targetSpecies);
      await page.locator('#world').scrollIntoViewIfNeeded();
      const rect = await page.locator('#world').boundingBox();
      const size = Math.min((rect.width - 36) / 10, (rect.height - 110) / 6);
      const position = { x: (rect.width - size * 10) / 2 + target.x * size, y: 85 + target.y * size };
      if (device === 'mobile') await page.locator('#world').tap({ position });
      else await page.locator('#world').click({ position });
      await page.clock.runFor(3600);
      await activate(page.locator('[data-action="jobRecord"]'));
      expect(await page.evaluate(() => window.__isekai.job.success)).toBe(i + 1);
      if (i === 1) {
        await page.locator('#world').scrollIntoViewIfNeeded();
        await page.screenshot({ path: `test-results/isekai-phase3/${device}-ocean.png` });
      }
    }
    const remaining = await page.evaluate(() => window.__isekai.job.remaining);
    await page.clock.runFor(Math.ceil(remaining * 1000) + 200);
    await expect(page.locator('#modal-content')).toContainText('海のガラス');
    await page.locator('#close-modal').click();
    const before = await page.evaluate(() => window.__isekai.state);
    expect(before.chest.seaGlass).toBe(1);
    expect(before.money).toBe(750000);
    await page.reload();
    await page.locator('[data-action="continue"]').click();
    expect(await page.evaluate(() => window.__isekai.state)).toEqual(before);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
    await context.close();
  }
});

test('街づくり2c：3サイズで無料編集・宝箱配送・祭り・保存の確認', async ({ browser }) => {
  test.setTimeout(150000);
  let town = createLife(42);
  town.money = 10000000;
  town.earned = 5000000;
  // The hub shows the calendar shortcut only after the first job.
  town.jobs = 1;
  town.land = Array.from({ length: 120 }, (_, i) => `${i % 12},${Math.floor(i / 12)}`);
  town.chest = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 200]));
  for (const [recipe, x, y] of [['house', 1, 1], ['cafe', 3, 1], ['flower', 1, 3], ['pond', 2, 3], ['flower', 5, 4], ['tree', 5, 3], ['bookstore', 6, 1], ['bus', 5, 1], ['waterfall', 6, 3]]) {
    town = transact(town, { type: 'build', recipe, x, y });
  }
  for (const [name, width, height] of [['pc', 1280, 800], ['mobile', 390, 844], ['tablet', 820, 1180]]) {
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, viewport: { width, height }, hasTouch: name !== 'pc', isMobile: name !== 'pc', reducedMotion: 'reduce' });
    try {
      await context.addInitScript((save) => {
        if (!localStorage.getItem('kids-game-lab:isekai-life:v1')) localStorage.setItem('kids-game-lab:isekai-life:v1', JSON.stringify(save));
      }, town);
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/games/isekai-life/?debug=1');
      await page.clock.install();
      const action = (id) => page.locator(`[data-action="${id}"]`);
      const tab = (id) => page.locator(`[data-action="tab"][data-id="${id}"]`).click();
      const snapshot = () => page.evaluate(() => window.__isekai.state);
      await action('continue').click();
      await tab('build');
      async function ground(x, y) {
        await page.locator('#world').scrollIntoViewIfNeeded();
        const point = await page.evaluate(([x, y]) => {
          const [px, py] = window.__isekai.project(x, y);
          const rect = document.querySelector('#world').getBoundingClientRect();
          return { x: rect.left + px, y: rect.top + py };
        }, [x, y]);
        if (name === 'pc') await page.mouse.click(point.x, point.y);
        else await page.touchscreen.tap(point.x, point.y);
      }
      await ground(9.5, 11.5);
      await expect(page.locator('#panel h2')).toHaveText('小さな家を編集');
      await action('rotate').click();
      await page.locator('#edit-roof').selectOption('dome');
      await page.locator('#edit-door').selectOption('square');
      if (name === 'pc') await page.getByRole('button', { name: 'ピンクにする' }).click();
      else await page.getByRole('button', { name: 'ピンクにする' }).tap();
      await action('cancelBuild').click();
      expect((await snapshot()).buildings[0]).toEqual(town.buildings[0]);
      await page.locator('[data-action="moveBuilding"]').first().click();
      await ground(15.5, 15.5);
      await action('rotate').click();
      await page.locator('#edit-roof').selectOption('dome');
      if (name === 'pc') await page.getByRole('button', { name: 'ピンクにする' }).click();
      else await page.getByRole('button', { name: 'ピンクにする' }).tap();
      await page.locator('#world').scrollIntoViewIfNeeded();
      await page.clock.runFor(100);
      await page.screenshot({ path: `test-results/isekai-phase2c/${name}-edit.png` });
      await action('place').scrollIntoViewIfNeeded();
      await page.screenshot({ path: `test-results/isekai-phase2c/${name}-confirm.png` });
      await action('place').click();
      const edited = await snapshot();
      expect(edited.buildings[0]).toMatchObject({ x: 7, y: 5, rotation: 1, roof: 'dome', color: '#bb6699' });
      expect(edited.chest).toEqual(town.chest);
      expect(edited.money).toBe(town.money);
      await tab('chest');
      await page.locator('#chest-filter').selectOption('magic');
      await page.locator('#chest-search').fill('にじ');
      await page.locator('#chest-search').press('Tab');
      await expect(page.locator('#panel')).toContainText('にじのクリスタル');
      await expect(page.locator('#panel')).not.toContainText('ふつうの木材');
      await page.screenshot({ path: `test-results/isekai-phase2c/${name}-chest.png` });
      await tab('shops');
      await page.locator('#direct-delivery').check();
      await page.locator('#qty-wood').fill('3');
      await page.locator('[data-action="buyMaterial"][data-id="wood"]').click();
      expect((await snapshot()).pending).toEqual([]);
      expect((await snapshot()).chest.wood).toBe(town.chest.wood + 3);
      await page.locator('#shop-select').selectOption('market');
      await page.locator('#qty-bread').fill('7');
      await page.locator('[data-action="buyFood"][data-id="bread"]').click();
      expect((await snapshot()).food.bread).toBe(7);
      await tab('hub');
      await action('festivalInfo').click();
      await action('festival').click();
      await expect(page.locator('#modal-content')).toContainText('花いっぱい');
      expect((await snapshot()).chest.rainbow).toBe(town.chest.rainbow + 2);
      await page.screenshot({ path: `test-results/isekai-phase2c/${name}-festival.png` });
      await page.locator('#close-modal').click();
      await page.locator('#world').scrollIntoViewIfNeeded();
      await page.clock.runFor(6500);
      await page.screenshot({ path: `test-results/isekai-phase2c/${name}-festival-town.png` });
      await page.locator('#settings').click();
      const beforeSave = await snapshot();
      await action('save').click();
      const downloading = page.waitForEvent('download');
      await action('export').click();
      const download = await downloading;
      const exported = await readFile(await download.path(), 'utf8');
      expect(JSON.parse(exported)).toEqual(beforeSave);
      const diskBefore = await page.evaluate(() => localStorage.getItem('kids-game-lab:isekai-life:v1'));
      await page.locator('#import-file').setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{broken') });
      await expect(page.locator('#toast')).toContainText('今の街は変えていません');
      expect(await page.evaluate(() => localStorage.getItem('kids-game-lab:isekai-life:v1'))).toBe(diskBefore);
      await page.locator('#import-file').setInputFiles({ name: 'town.json', mimeType: 'application/json', buffer: Buffer.from(exported) });
      await expect(page.locator('#confirm-import')).toBeVisible();
      expect(await snapshot()).toEqual(beforeSave);
      await page.locator('#close-modal').click();
      await page.locator('#settings').click();
      await action('backup').click();
      await expect(action('restore')).toBeVisible();
      await action('restore').click();
      expect(await snapshot()).toEqual(beforeSave);
      await page.reload();
      await action('continue').click();
      expect(await snapshot()).toEqual(beforeSave);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await context.close();
    }
  }
});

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

for (const [device, viewport] of [['pc', { width: 1280, height: 800 }], ['mobile', { width: 390, height: 844 }]]) {
test(`${device}: 仕事 → 土地 → 宝箱 → 家 → 相棒 → 冒険と売却 → おねがい → おまつり → 家具 → シルバー → リロード`, async ({ browser }) => {
  test.setTimeout(240000);
  const context = await browser.newContext({ viewport, hasTouch: device === 'mobile', reducedMotion: 'reduce', baseURL: test.info().project.use.baseURL });
  try {
    const page = await context.newPage();
    const activate = (locator) => device === 'mobile' ? locator.tap() : locator.click();
    await mkdir('artifacts/isekai-phase4-qa', { recursive: true });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
    await page.goto('/games/isekai-life/?debug=1&seed=42&duration=20');
    await page.clock.install();
    const action = (name) => page.locator(`[data-action="${name}"]`);
    const tab = async (id) => {
      await activate(page.locator(`[data-action="tab"][data-id="${id}"]`));
      await expect(page.locator('#panel > h2')).toBeInViewport();
    };
    const snapshot = () => page.evaluate(() => window.__isekai);
    async function flowerJob() {
      await tab('work');
      await activate(page.locator('[data-action="jobStart"][data-id="flowers"]'));
      for (let round = 0; round < 6; round++) {
        const job = (await snapshot()).job;
        for (let color = 0; color < 3; color++) {
          for (let i = 0; i < job.order[color]; i++) await activate(page.locator(`[data-action="jobChoose"][data-id="${color}"]`));
        }
        await activate(action('jobServe'));
      }
      await page.clock.runFor(20500);
      await expect(page.getByRole('heading', { name: 'お仕事、おつかれさま！' })).toBeVisible();
      await activate(page.locator('#close-modal'));
    }

    await activate(action('new'));
    await activate(page.locator('#settings'));
    if (!(await snapshot()).state.settings.muted) await activate(action('mute'));
    if (!(await snapshot()).state.settings.reduced) await activate(action('motion'));
    await activate(page.locator('#close-modal'));
    await expect(page.locator('#panel [data-action="nextTab"][data-id="work"]')).toBeVisible();
    await page.clock.runFor(100);
    await page.screenshot({ path: `artifacts/isekai-phase4-qa/${device}-new.png` });
    await flowerJob();
    expect((await snapshot()).state.money).toBe(400000);
    await tab('land');
    await activate(action('buyLand'));
    expect((await snapshot()).state.land).toHaveLength(20);
    expect((await snapshot()).state.money).toBe(0);
    await expect(page.locator('#panel')).toContainText('おしごとは無料');
    await page.clock.runFor(100);
    await page.screenshot({ path: `artifacts/isekai-phase4-qa/${device}-land-zero.png` });

    // Play the second job through its distinct order-and-baking controls.
    await tab('work');
    await activate(page.locator('[data-action="jobStart"][data-id="bakery"]'));
    for (let round = 0; round < 7; round++) {
      const job = (await snapshot()).job;
      for (const bread of job.order) await activate(page.locator(`[data-action="jobChoose"][data-id="${bread}"]`));
      await page.clock.runFor(1100);
      await activate(action('jobServe'));
    }
    await page.clock.runFor(20500);
    await activate(page.locator('#close-modal'));
    expect((await snapshot()).state.money).toBe(400000);

    await tab('shops');
    await page.locator('#qty-wood').fill('44');
    await activate(page.locator('[data-action="buyMaterial"][data-id="wood"]'));
    await activate(page.locator('[data-action="buyMaterial"][data-id="stone"]'));
    expect((await snapshot()).state.pending).toHaveLength(2);
    expect((await snapshot()).state.money).toBe(0);
    await tab('chest');
    await activate(action('deposit'));
    expect((await snapshot()).state.chest.wood).toBe(44);
    await tab('build');
    await activate(action('preview'));
    await activate(action('place'));
    expect((await snapshot()).state.buildings).toHaveLength(1);
    await page.clock.runFor(100);
    await page.screenshot({ path: `artifacts/isekai-phase4-qa/${device}-house.png` });
    await flowerJob();
    await tab('pets');
    await activate(action('gacha'));
    const petId = (await snapshot()).state.pets[0].id;
    // Renaming sits in the pet card's fold.
    await activate(page.locator(`[data-fold="pet-name-${petId}"] summary`));
    await page.locator(`#pet-name-${petId}`).fill('ほしもち');
    await activate(action('rename'));
    await flowerJob();
    expect((await snapshot()).state.pets[0].xp).toBeGreaterThan(0);
    await page.clock.runFor(100);
    await page.screenshot({ path: `artifacts/isekai-phase4-qa/${device}-pet-work.png` });

    // The dungeon is driven with movement and attack keys, without changing simulation state.
    await tab('dungeon');
    await activate(action('dungeonStart'));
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
    const chest = run.rooms[0].chests.find((c) => !c.open && !c.locked);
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
    await page.clock.runFor(100);
    await page.screenshot({ path: `artifacts/isekai-phase4-qa/${device}-dungeon-loot.png` });
    await activate(action('dungeonReturn'));
    await page.clock.runFor(100);
    await activate(page.locator('#close-modal'));
    await tab('shops');
    await page.locator('#shop-select').selectOption('treasure');
    const earnedBefore = (await snapshot()).state.earned;
    await activate(action('sellTreasure').first());
    expect((await snapshot()).state.earned).toBeGreaterThan(earnedBefore);

    while ((await snapshot()).state.earned < 2000000) await flowerJob();
    await tab('land');
    await activate(action('buyLand'));
    expect((await snapshot()).state.land).toHaveLength(40);
    await tab('shops');
    await page.locator('#shop-select').selectOption('garden');
    await page.locator('#qty-plant').fill('3');
    await activate(action('buyMaterial'));
    await tab('chest');
    await activate(action('deposit'));
    await tab('build');
    await page.locator('#recipe-select').selectOption('tree');
    await page.locator('#build-x').fill('0');
    await page.locator('#build-y').fill('1');
    await activate(action('preview'));
    await activate(action('place'));
    expect((await snapshot()).state.buildings).toHaveLength(2);
    await page.clock.runFor(100);
    await page.screenshot({ path: `artifacts/isekai-phase4-qa/${device}-expanded.png` });
    await tab('work');
    await activate(page.locator('[data-action="jobStart"][data-id="farm"]'));
    for (const i of [0, 1, 2, 3, 4, 5]) await activate(page.locator(`[data-action="jobPlot"][data-id="${i}"]`));
    await page.clock.runFor(2200);
    for (const i of [0, 1, 2, 3, 4, 5]) await activate(page.locator(`[data-action="jobPlot"][data-id="${i}"]`));
    await page.clock.runFor(5700);
    for (const i of [0, 1, 2, 3, 4, 5]) await activate(page.locator(`[data-action="jobPlot"][data-id="${i}"]`));
    await page.clock.runFor(20500);
    await activate(page.locator('#close-modal'));
    expect((await snapshot()).state.chest.space).toBe(1);
    await page.clock.runFor(100);
    await page.screenshot({ path: `artifacts/isekai-phase4-qa/${device}-mars.png` });

    // Carry the same new town through the phase 4 loop, using only UI transactions.
    const photo = async (name) => {
      await page.clock.runFor(100);
      await page.screenshot({ path: `artifacts/isekai-phase4-qa/${device}-${name}.png` });
    };
    const build = async (recipe, x, y) => {
      await tab('build');
      await page.locator('#recipe-select').selectOption(recipe);
      await page.locator('#build-x').fill(String(x));
      await page.locator('#build-y').fill(String(y));
      await activate(action('preview'));
      await activate(action('place'));
    };
    await tab('hub');
    await activate(action('residentRequests'));
    await photo('requests-before');
    await activate(page.locator('#close-modal'));
    await tab('shops');
    await page.locator('#shop-select').selectOption('garden');
    await page.locator('#qty-plant').fill('12');
    await activate(action('buyMaterial'));
    await tab('shops');
    await page.locator('#shop-select').selectOption('basic');
    await page.locator('#qty-wood').fill('4');
    await activate(page.locator('[data-action="buyMaterial"][data-id="wood"]'));
    await tab('chest');
    await activate(action('deposit'));
    await build('bench', 3, 0);
    await build('flower', 4, 0);
    await build('flower', 5, 0);
    await build('flower', 6, 0);
    await build('tree', 7, 0);
    await tab('hub');
    await activate(action('festivalInfo'));
    await expect(page.locator('[data-festival]')).toHaveCount(7);
    await expect(page.locator('#close-modal')).toBeInViewport();
    await photo('calendar');
    await activate(action('festival'));
    await expect(page.locator('#modal-content')).toContainText('花いっぱい');
    expect((await snapshot()).state.chest.rainbow).toBe(2);
    await photo('festival');
    await activate(page.locator('#close-modal'));
    await tab('shops');
    await page.locator('#shop-select').selectOption('furniture');
    await photo('furniture-shop');
    await activate(page.locator('[data-action="buyFurniture"][data-id="chair"]'));
    await activate(page.locator('[data-action="buyFurniture"][data-id="plant"]'));
    await activate(page.locator('[data-action="nextTab"][data-id="chest"]'));
    await activate(action('deposit'));
    await tab('build');
    const houseId = (await snapshot()).state.buildings[0].id;
    await activate(page.locator(`[data-action="enterRoom"][data-id="${houseId}"]`));
    for (const [item, cell] of [['chair', '0,0'], ['plant', '1,0']]) {
      await activate(page.locator(`[data-action="roomChoose"][data-id="${item}"]`));
      await activate(page.locator(`[data-action="roomCell"][data-id="${cell}"]`));
      await activate(action('roomConfirm'));
    }
    await page.evaluate(() => window.scrollTo(0, 0));
    await photo('furnished-home');
    await activate(action('exitRoom'));
    const ready = residentRequests((await snapshot()).state).find((item) => item.ready);
    expect(ready).toBeTruthy();
    await tab('hub');
    await activate(action('residentRequests'));
    await activate(page.locator(`[data-action="talkResident"][data-id="${ready.resident}"]`));
    await expect(page.locator('.request-reward')).toBeVisible();
    await photo('request-reward');
    await activate(page.locator('#close-modal'));
    while ((await snapshot()).state.earned < 5000000) await flowerJob();
    await tab('hub');
    await page.evaluate(() => window.scrollTo(0, 0));
    await photo('silver-town');
    await page.locator('.hub-shortcuts').scrollIntoViewIfNeeded();
    await photo('hub-shortcuts');
    await tab('work');
    await expect(page.locator('[data-action="jobStart"][data-id="ocean"]')).toBeEnabled();
    const before = (await snapshot()).state;
    // A paid, unconfirmed purchase is refunded on restart while the entire town survives.
    await tab('shops');
    await page.locator('#shop-select').selectOption('basic');
    await page.locator('#qty-wood').fill('2');
    await activate(page.locator('[data-action="buyMaterial"][data-id="wood"]'));
    expect((await snapshot()).state.money).toBe(before.money - 10000);
    await page.reload();
    await activate(action('continue'));
    expect((await snapshot()).state).toEqual(before);
    await page.clock.runFor(100);
    await page.screenshot({ path: `artifacts/isekai-phase4-qa/${device}-reload.png` });
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally {
    await context.close();
  }
});
}

test('森のスイッチ・図鑑・ペットの反応・住民・称号をPCとスマホで遊ぶ', async ({ page }) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let town = { ...createLife(42), money: 1000000, earned: 10000000 };
  town = transact(town, { type: 'gacha' });
  town = transact(town, { type: 'buyFood', item: 'bread', count: 2 });
  town.land = suggestLand(town, 40);
  town.chest = { wood: 50, plant: 8, glass: 3 };
  town = transact(town, { type: 'build', recipe: 'petHouse', x: 1, y: 1 });
  town = transact(town, { type: 'build', recipe: 'cafe', x: 3, y: 1 });
  town = transact(town, { type: 'build', recipe: 'flower', x: 1, y: 3 });
  town.pets[0].xp = 12;
  await page.addInitScript((save) => {
    const key = 'kids-game-lab:isekai-life:v1';
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(save));
  }, town);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/games/isekai-life/?debug=1&seed=42');
  await page.clock.install();
  await page.locator('[data-action="continue"]').click();
  const tab = (id) => page.locator(`[data-action="tab"][data-id="${id}"]`).click();
  await tab('dungeon');
  await expect(page.locator('#dungeon-level option[value="6"]')).toBeEnabled();
  await expect(page.locator('#dungeon-level option[value="8"]')).toBeDisabled();
  await page.locator('#dungeon-kind').selectOption('forest');
  await page.locator('#dungeon-level').selectOption('6');
  await expect(page.locator('.reward-range')).toContainText('200万円〜300万円');
  await page.screenshot({ path: 'test-results/isekai-phase2b/pc-entry.png' });
  await page.locator('#dungeon-level').selectOption('1');
  await page.locator('[data-action="dungeonStart"]').click();
  await page.clock.runFor(100);
  await page.screenshot({ path: 'test-results/isekai-phase2b/pc-forest.png' });
  // Follow the safe left edge using only actual movement and action controls.
  await page.keyboard.down('KeyS');
  await page.clock.runFor(700);
  await page.keyboard.up('KeyS');
  await page.keyboard.press('KeyE');
  await page.clock.runFor(50);
  expect(await page.evaluate(() => window.__isekai.dungeon.rooms[0].switch.on)).toBe(true);
  await page.keyboard.down('KeyW');
  await page.clock.runFor(1600);
  await page.keyboard.up('KeyW');
  await page.keyboard.press('KeyE');
  await page.clock.runFor(50);
  expect(await page.evaluate(() => window.__isekai.dungeon.loot)).toContain('sapphire');
  await page.locator('[data-action="dungeonReturn"]').click();
  await page.clock.runFor(100);
  await page.locator('#close-modal').click();
  await tab('shops');
  await page.locator('#shop-select').selectOption('treasure');
  await page.locator('[data-action="craftTreasure"][data-id="sapphire"]').click();
  await tab('build');
  await page.locator('#recipe-select').selectOption('gem');
  await page.locator('#build-x').fill('0');
  await page.locator('#build-y').fill('1');
  await page.locator('[data-action="preview"]').click();
  await page.locator('[data-action="place"]').click();
  expect(await page.evaluate(() => window.__isekai.state.buildings.some((b) => b.recipe === 'gem'))).toBe(true);
  await tab('pets');
  await page.locator('[data-action="toyPet"]').click();
  await expect(page.locator('.pet-reaction')).toContainText('キャッチ');
  await page.locator('[data-action="feedPet"]').click();
  await expect(page.locator('.pet-reaction')).toContainText('半分どうぞ');
  await page.screenshot({ path: 'test-results/isekai-phase2b/pc-pets.png' });
  await tab('hub');
  await page.locator('[data-action="talk"]').click();
  await page.locator('[data-action="talkResident"][data-id="lila"]').click();
  await expect(page.locator('#modal-content')).toContainText('花畑');
  await page.screenshot({ path: 'test-results/isekai-phase2b/pc-resident.png' });
  await page.locator('#close-modal').click();
  await page.locator('[data-action="collection"]').click();
  await page.locator('[data-action="collectionTab"][data-id="residents"]').click();
  await expect(page.locator('#modal-content')).toContainText('おだやかなお花好き');
  await page.locator('[data-action="collectionTab"][data-id="achievements"]').click();
  await page.locator('[data-action="chooseTitle"][data-id="earn40"]').click();
  await page.screenshot({ path: 'test-results/isekai-phase2b/pc-achievements.png' });
  await page.locator('[data-action="collectionTab"][data-id="pets"]').click();
  await expect(page.locator('#modal-content')).toContainText('出現率 55%');
  await page.screenshot({ path: 'test-results/isekai-phase2b/pc-collection.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/isekai-phase2b/mobile-collection.png' });
  await page.locator('[data-action="collectionTab"][data-id="treasures"]').click();
  await expect(page.locator('#modal-content')).toContainText('サファイア');
  await page.locator('[data-action="collectionTab"][data-id="monsters"]').click();
  await page.screenshot({ path: 'test-results/isekai-phase2b/mobile-monsters.png' });
  await page.locator('[data-action="collectionTab"][data-id="residents"]').click();
  await page.screenshot({ path: 'test-results/isekai-phase2b/mobile-residents.png' });
  await page.locator('#close-modal').click();
  await tab('pets');
  await page.locator('[data-action="strokePet"]').click();
  await page.locator('[data-action="strokePet"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/isekai-phase2b/mobile-pets.png' });
  await tab('dungeon');
  await page.clock.runFor(5000);
  await page.locator('[data-action="dungeonStart"]').click();
  await page.clock.runFor(100);
  await page.screenshot({ path: 'test-results/isekai-phase2b/mobile-forest.png' });
  await page.locator('#escape-run').click();
  await page.clock.runFor(100);
  await page.locator('#close-modal').click();
  const before = await page.evaluate(() => window.__isekai.state);
  expect(before.collection).toContain('title:earn40');
  expect(before.collection).toContain('resident:lila');
  expect(before.collection).toContain('cache:forest');
  await page.reload();
  await page.locator('[data-action="continue"]').click();
  expect(await page.evaluate(() => window.__isekai.state)).toEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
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
