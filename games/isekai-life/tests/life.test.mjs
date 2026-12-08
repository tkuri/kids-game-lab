import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createLife, transact, suggestLand, landSign, settlePending, rank, rankIndex, evaluation, customRecipe, petBonus } from '../src/sim/life.js';
import { validateSave, importSave } from '../src/sim/save.js';
import { loadSave, writeSave, restoreBackup, replaceSave, SAVE_KEY, BACKUP_KEY } from '../src/storage.js';
import { PETS, MATERIALS, FOODS, RANKS } from '../src/data/content.js';
import { residentLand } from '../src/sim/residents.js';
import { generateFloor, createDungeon, stepDungeon } from '../src/sim/dungeon.js';
import { createJob, stepJob, jobQuality } from '../src/sim/jobs.js';

function rich() {
  const state = createLife(42);
  state.money = 10000000;
  return state;
}

function memoryStorage() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}

test('land purchases enforce adjacency, connected selections, uniqueness and 20㎡ limit; signs reserve 120㎡', () => {
  const initial = rich();
  assert.throws(() => transact(initial, { type: 'land', cells: suggestLand(initial, 21) }));
  assert.throws(() => transact(initial, { type: 'land', cells: ['0,0', '2,0'] }));
  assert.throws(() => transact(initial, { type: 'land', cells: ['0,0', '0,0'] }));
  let state = transact(initial, { type: 'land', cells: suggestLand(initial, 20) });
  assert.equal(state.money, initial.money - 400000);
  assert.equal(initial.land.length, 0);
  assert.equal(landSign(state).remaining, 100);
  assert.equal(landSign(state).maximum, 120);
  assert.throws(() => transact(state, { type: 'land', cells: ['11,9'] }));
  for (let i = 0; i < 5; i++) state = transact(state, { type: 'land', cells: suggestLand(state, 20) });
  assert.equal(state.land.length, 120);
  assert.equal(suggestLand(state).length, 0);
  assert.equal(landSign(state).remaining, 0);
});

test('pending purchases settle to either materials OR exactly the paid refund, once, without changing earned', () => {
  let state = transact(rich(), { type: 'land', cells: ['0,0'] });
  const initialMoney = state.money;
  state = transact(state, { type: 'buyMaterial', item: 'wood', count: 40 });
  state = transact(state, { type: 'buyMaterial', item: 'stone', count: 6 });
  assert.equal(state.money, initialMoney - 380000);
  const refunded = settlePending(state);
  assert.equal(refunded.state.money, initialMoney);
  assert.deepEqual(refunded.state.chest, {});
  assert.equal(settlePending(refunded.state).refund, 0);
  const deposited = transact(state, { type: 'deposit' });
  assert.deepEqual(deposited.chest, { wood: 40, stone: 6 });
  assert.equal(settlePending(deposited).refund, 0);
  assert.equal(deposited.earned, 0);
});

test('house construction uses exact materials; move/rotation cost nothing; removal refunds everything once', () => {
  let state = rich();
  state.land = suggestLand(state, 40);
  state.chest = { wood: 44, stone: 6 };
  const before = state.money;
  state = transact(state, { type: 'build', recipe: 'house', x: 1, y: 1 });
  assert.deepEqual(state.chest, { wood: 0, stone: 0 });
  assert.throws(() => transact(state, { type: 'build', recipe: 'house', x: 1, y: 1 }));
  const id = state.buildings[0].id;
  state = transact(state, { type: 'editBuilding', id, x: 3, y: 1, rotation: 1, color: '#bd88aa' });
  assert.equal(state.money, before);
  state = transact(state, { type: 'remove', id });
  assert.deepEqual(state.chest, { wood: 44, stone: 6 });
  assert.throws(() => transact(state, { type: 'remove', id }));
  assert.throws(() => transact(state, { type: 'build', recipe: 'house', x: 0, y: 0 }));
  assert.throws(() => transact(state, { type: 'build', recipe: 'house', x: .5, y: 2 }));
});

test('all nine ranks use lifetime earnings; purchases, refunds and material resale cannot advance rank', () => {
  for (let i = 0; i < RANKS.length; i++) {
    assert.equal(rankIndex(RANKS[i][1]), i);
    if (i) assert.equal(rankIndex(RANKS[i][1] - 1), i - 1);
  }
  let state = createLife();
  for (let i = 0; i < 5; i++) state = transact(state, { type: 'job', job: 'bakery', quality: 1 });
  assert.equal(state.earned, 2000000);
  assert.equal(rank(state)[0], 'ブロンズ');
  state = transact(state, { type: 'land', cells: ['0,0'] });
  assert.equal(state.earned, 2000000);
  state = transact(state, { type: 'adventure', loot: ['diamond'], floor: 1, hp: 90 });
  state = transact(state, { type: 'sellTreasure', item: 'diamond' });
  assert.equal(state.earned, 2500000);
  assert.throws(() => transact(state, { type: 'sellTreasure', item: 'diamond' }));
});

test('gacha deterministic frequencies match advertised odds and duplicates increase friendship', () => {
  const counts = Object.fromEntries(PETS.map((p) => [p.id, 0]));
  for (let seed = 1; seed <= 20000; seed++) {
    const state = createLife(seed * 731);
    state.money = 100000;
    const next = transact(state, { type: 'gacha' });
    counts[next.pets[0].species]++;
    assert.equal(next.money, 0);
  }
  for (const pet of PETS) assert.ok(Math.abs(counts[pet.id] / 200 - pet.chance) < 1, `${pet.id}: ${counts[pet.id]}`);
  let state = rich();
  state = transact(state, { type: 'gacha' });
  const pet = state.pets[0];
  const deterministic = { ...state, seed: 42 };
  const duplicate = transact(deterministic, { type: 'gacha' });
  assert.equal(duplicate.pets.length, 1);
  assert.equal(duplicate.pets[0].xp, 3);
  assert.equal(duplicate.pets[0].id, pet.id);
  for (let i = 0; i < 100; i++) state = transact(state, { type: 'job', job: 'bakery', quality: 1.2 });
  assert.ok(petBonus(state, 'bakery') <= .15);
  assert.ok(state.pets[0].xp > 0);
});

test('every material loses money on a buy/deposit/resell loop; food specialists are cheaper', () => {
  for (const [id, item] of Object.entries(MATERIALS)) {
    let state = rich();
    state.land = ['0,0'];
    state.earned = 5000000;
    const initial = state.money;
    state = transact(state, { type: 'buyMaterial', item: id, count: 1 });
    state = transact(state, { type: 'deposit' });
    state = transact(state, { type: 'sellMaterial', item: id, count: 1 });
    assert.equal(state.money, initial - item.price + Math.floor(item.price * .4));
    assert.equal(state.earned, 5000000);
    assert.throws(() => transact(state, { type: 'sellMaterial', item: id, count: 1 }));
  }
  for (const item of Object.values(FOODS)) assert.ok(item.price < item.market);
});

test('save migration, asset validation, and failed imports leave existing data untouched', () => {
  const current = rich();
  const old = structuredClone(current);
  old.version = 1;
  delete old.walk;
  delete old.collection;
  delete old.settings;
  assert.equal(validateSave(old).version, 2);
  for (const corrupt of [{ version: 999 }, { ...current, money: -1 }, { ...current, seed: Infinity }, { ...current, pending: [{ item: 'wood', count: 1, paid: 9999999 }] }, { ...current, activePet: 99 }, { ...current, land: ['0,0', '2,2'] }]) assert.throws(() => validateSave(corrupt));
  assert.throws(() => importSave('{bad json'));
  assert.equal(current.money, 10000000);
  const store = memoryStorage();
  writeSave(store, current);
  const before = store.getItem(SAVE_KEY);
  assert.throws(() => importSave('{bad'));
  assert.equal(store.getItem(SAVE_KEY), before);
});

test('reload refunds exactly once, backup restores previous transaction, disk failures preserve valid save', () => {
  const store = memoryStorage();
  let state = rich();
  writeSave(store, state);
  state = transact(state, { type: 'buyMaterial', item: 'wood', count: 2 });
  writeSave(store, state);
  const restored = loadSave(store);
  assert.equal(restored.state.money, 10000000);
  assert.equal(loadSave(store).state.money, 10000000);
  assert.equal(loadSave(store).state.pending.length, 0);
  state = transact(restored.state, { type: 'land', cells: ['0,0'] });
  writeSave(store, state);
  assert.equal(restoreBackup(store).land.length, 0);
  const before = store.getItem(SAVE_KEY);
  const failing = { getItem: store.getItem, setItem() { throw new Error('Quota'); } };
  assert.equal(writeSave(failing, state).ok, false);
  assert.equal(store.getItem(SAVE_KEY), before);
  store.setItem(SAVE_KEY, 'broken');
  assert.equal(loadSave(store).protect, true);
  assert.equal(writeSave(store, createLife(), { protect: true }).ok, false);
  assert.equal(store.getItem(SAVE_KEY), 'broken');
  assert.ok(store.getItem(BACKUP_KEY));
});

function developedTown() {
  let state = createLife(42);
  for (let i = 0; i < 8; i++) state = transact(state, { type: 'job', job: 'flowers', quality: 1 });
  state = transact(state, { type: 'land', cells: suggestLand(state, 20) });
  state = transact(state, { type: 'buyMaterial', item: 'wood', count: 48 });
  state = transact(state, { type: 'buyMaterial', item: 'stone', count: 8 });
  state = transact(state, { type: 'deposit' });
  state = transact(state, { type: 'build', recipe: 'house', x: 1, y: 1, color: '#5588aa', rotation: 1 });
  state = transact(state, { type: 'gacha' });
  state = transact(state, { type: 'pet', id: state.activePet, name: 'ほしもち' });
  state = transact(state, { type: 'equipment', item: 'wand' });
  state = transact(state, { type: 'buyFood', item: 'potion', count: 2 });
  state = transact(state, { type: 'job', job: 'farm', quality: 1 });
  state = transact(state, { type: 'adventure', loot: ['ruby', 'diamond'], floor: 3, hp: 61 });
  state = transact(state, { type: 'settings', settings: { muted: true, reduced: true } });
  return state;
}

test('reload, backup and file restoration preserve all town assets and derived unlocks', () => {
  const original = developedTown();
  const pending = transact(transact(original, { type: 'buyMaterial', item: 'glass', count: 2 }), { type: 'buyMaterial', item: 'wood', count: 3 });
  const expected = { ...structuredClone(pending), money: original.money, pending: [] };
  const store = memoryStorage();
  assert.equal(writeSave(store, pending).ok, true);
  const loaded = loadSave(store);
  assert.equal(loaded.saved, true);
  assert.deepEqual(loaded.state, expected);
  assert.deepEqual(loadSave(store).state, expected);
  assert.equal(rank(loaded.state)[0], 'ブロンズ');
  assert.deepEqual(evaluation(loaded.state), evaluation(original));
  assert.doesNotThrow(() => transact(loaded.state, { type: 'job', job: 'farm', quality: 1 }));
  store.setItem(BACKUP_KEY, JSON.stringify(pending));
  store.setItem(SAVE_KEY, 'broken');
  assert.deepEqual(restoreBackup(store), expected);
  assert.deepEqual(loadSave(store).state, expected);
  assert.equal(store.getItem(BACKUP_KEY), JSON.stringify(pending));
  const file = settlePending(importSave(JSON.stringify(pending))).state;
  replaceSave(store, file);
  assert.deepEqual(loadSave(store).state, expected);
  assert.equal(expected.chest.glass, undefined);
  assert.equal(expected.chest.wood, 4);
  assert.equal(expected.earned, original.earned);
});

test('failed refund writes never duplicate refunds or lose confirmed assets on retry', () => {
  const original = developedTown();
  const pending = transact(original, { type: 'buyMaterial', item: 'glass', count: 2 });
  for (const failedKey of [BACKUP_KEY, SAVE_KEY]) {
    const store = memoryStorage();
    writeSave(store, pending);
    const failing = {
      getItem: store.getItem,
      setItem(key, value) {
        if (key === failedKey) throw new Error('Quota');
        store.setItem(key, value);
      },
    };
    for (let retry = 0; retry < 2; retry++) {
      const loaded = loadSave(failing);
      assert.equal(loaded.saved, false);
      assert.deepEqual(loaded.state, { ...pending, money: original.money, pending: [] });
      assert.deepEqual(importSave(store.getItem(SAVE_KEY)), pending);
    }
    assert.deepEqual(loadSave(store).state, { ...pending, money: original.money, pending: [] });
    assert.deepEqual(loadSave(store).state, { ...pending, money: original.money, pending: [] });
  }
});

test('AI resident parcels never intersect the player reservation, at every growth stage', () => {
  for (let progress = 0; progress < 100; progress++) {
    for (let i = 0; i < 3; i++) {
      for (const [x, y] of residentLand(i, progress)) assert.ok(!(x >= 8 && x < 20 && y >= 10 && y < 20));
    }
  }
});

test('small harmonious towns score for density and nature; custom materials change recipe cost', () => {
  let state = rich();
  state.land = suggestLand(state, 20);
  state.chest = { wood: 100, stone: 100, plant: 100 };
  state = transact(state, { type: 'build', recipe: 'house', x: 1, y: 1 });
  state = transact(state, { type: 'build', recipe: 'flower', x: 0, y: 1 });
  assert.ok(evaluation(state).values[2] > 0);
  const compact = evaluation(state).score;
  assert.ok(compact >= evaluation({ ...state, land: suggestLand({ ...state, land: [] }, 120) }).score);
  assert.deepEqual(customRecipe({ w: 1, h: 1, wall: 'crystal', windows: 0 }).cost, { crystal: 2 });
});

test('dungeon seed replay, telegraph, dodging, chests and safe failure preserve permanent assets', () => {
  assert.deepEqual(generateFloor(42, 2, 1), generateFloor(42, 2, 1));
  assert.notDeepEqual(generateFloor(42, 2, 1), generateFloor(43, 2, 1));
  let game = createDungeon(42, 1);
  const enemy = game.rooms[0].enemies[0];
  enemy.x = 4;
  enemy.y = 6;
  enemy.timer = 0;
  game = stepDungeon(game, .05);
  assert.equal(game.rooms[0].enemies[0].phase, 'warn');
  game = stepDungeon(game, .05, { attack: true, dodge: true });
  assert.ok(game.invulnerable > 0);
  for (let i = 0; i < 11; i++) game = stepDungeon(game, .05);
  game = stepDungeon(game, .05, { attack: true });
  assert.ok(game.rooms[0].chests.length > 0);
  game = stepDungeon(game, .05, { action: true });
  assert.ok(game.loot.length > 0);
  let state = rich();
  const before = structuredClone(state);
  state = transact(state, { type: 'adventure', loot: ['ruby', 'sapphire', 'diamond'], floor: 2, hp: 0, failed: true });
  assert.equal(state.treasures.length, 2);
  assert.equal(state.money, before.money);
  assert.deepEqual(state.land, before.land);
});

test('three jobs reward skill through distinct ordering, composition and timing; no waiting yields full reward', () => {
  let bakery = createJob('bakery', 42);
  for (const value of [...bakery.order]) bakery = stepJob(bakery, 0, { type: 'choose', value });
  bakery = stepJob(bakery, 1);
  bakery = stepJob(bakery, 0, { type: 'serve' });
  assert.equal(bakery.success, 1);
  let flowers = createJob('flowers', 42);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < flowers.order[i]; j++) flowers = stepJob(flowers, 0, { type: 'choose', value: i });
  }
  flowers = stepJob(flowers, 0, { type: 'serve' });
  assert.equal(flowers.success, 1);
  let farm = createJob('farm', 42);
  farm = stepJob(farm, 0, { type: 'plot', value: 0 });
  farm = stepJob(farm, 2.1);
  assert.equal(farm.plots[0].phase, 'thirsty');
  farm = stepJob(farm, 0, { type: 'plot', value: 0 });
  farm = stepJob(farm, 4.1);
  farm = stepJob(farm, 0, { type: 'plot', value: 0 });
  assert.equal(farm.success, 1);
  assert.equal(jobQuality(stepJob(createJob('flowers', 42), 60)), .5);
});

test('secret wall, room exit and deep stairs require proximity; carried loot survives advancing a floor', () => {
  let game = createDungeon(22, 2);
  game.room = 1;
  game.player.x = 8;
  game.player.y = 2;
  game = stepDungeon(game, 0, { action: true });
  assert.equal(game.room, 3);
  assert.equal(game.rooms[3].opened, true);
  game.player.x = 9;
  game.player.y = 5;
  game = stepDungeon(game, 0, { action: true });
  assert.equal(game.loot.length, 1);
  game = stepDungeon(game, 0, { action: true });
  assert.equal(game.loot.length, 1);
  game.room = 2;
  game.player.x = 14;
  game.player.y = 6;
  game = stepDungeon(game, 0, { action: true });
  assert.equal(game.floor, 1);
  game.rooms[2].enemies.forEach((enemy) => { enemy.hp = 0; });
  game = stepDungeon(game, 0, { action: true });
  assert.equal(game.floor, 2);
  assert.equal(game.room, 0);
  assert.equal(game.loot.length, 1);
});

test('simulation modules never depend on DOM, wall clocks, global random or other games', async () => {
  const directory = new URL('../src/sim/', import.meta.url);
  for (const name of await readdir(directory)) {
    const source = await readFile(new URL(name, directory), 'utf8');
    assert.doesNotMatch(source, /\b(?:document|window|Canvas)\b|Math\.random\s*\(|\b(?:Date|performance)\s*[.(]/);
  }
});
