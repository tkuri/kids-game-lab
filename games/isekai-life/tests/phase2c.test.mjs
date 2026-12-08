import test from 'node:test';
import assert from 'node:assert/strict';
import { createLife, transact, evaluation, townBonuses, chestProgress, recipeUnlocked, calendar, customRecipe, buildingCells } from '../src/sim/life.js';
import { MATERIALS, RECIPES, FOODS } from '../src/data/content.js';
import { importSave, validateSave } from '../src/sim/save.js';
import { loadSave, writeSave, restoreBackup, SAVE_KEY } from '../src/storage.js';
import { residentScene } from '../src/sim/residents.js';
import { petScene } from '../src/sim/pets.js';

function town() {
  const state = createLife(42);
  state.money = 100000000;
  state.earned = 10000000;
  state.land = Array.from({ length: 120 }, (_, i) => `${i % 12},${Math.floor(i / 12)}`);
  state.chest = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 500]));
  return state;
}

function build(state, recipe, x, y, extra = {}) {
  return transact(state, { type: 'build', recipe, x, y, ...extra });
}

function village() {
  let state = build(town(), 'house', 1, 1);
  state = build(state, 'cafe', 3, 1);
  state = build(state, 'flower', 1, 3);
  state = build(state, 'pond', 2, 3);
  state = build(state, 'tree', 5, 3);
  return state;
}

test('shared edges, rotated footprints and separated roads change town combination ratings', () => {
  let state = village();
  assert.deepEqual(townBonuses(state), { neighborhood: 1, roads: 0, waterside: 1, village: 1 });
  const before = evaluation(state);
  state = transact(state, { type: 'editBuilding', id: state.buildings[1].id, x: 7, y: 1 });
  assert.equal(townBonuses(state).neighborhood, 0);
  assert.ok(evaluation(state).values[0] < before.values[0]);
  state = build(state, 'path', 3, 2);
  state = build(state, 'bridge', 4, 2);
  state = build(state, 'path', 6, 2);
  assert.equal(townBonuses(state).roads, 1);
  const bridge = state.buildings.find((b) => b.recipe === 'bridge');
  state = transact(state, { type: 'editBuilding', id: bridge.id, rotation: 1 });
  assert.deepEqual(buildingCells(state.buildings.find((b) => b.id === bridge.id)), ['4,2', '4,3']);
  assert.equal(townBonuses(state).roads, 0);
});

test('a small nature village develops without requiring a house or a large parcel', () => {
  let state = town();
  state = build(state, 'flower', 1, 1);
  state = build(state, 'tree', 2, 1);
  state = build(state, 'pond', 1, 2);
  assert.equal(evaluation(state).stage, '小さな村');
  assert.ok(evaluation(state).values[2] >= 80);
});

test('every new facility can be built, saved and removed with exact material return; rank gates hold', () => {
  let state = village();
  const lowRank = { ...state, earned: 0 };
  assert.equal(recipeUnlocked(lowRank, RECIPES.manor), false);
  assert.throws(() => build(lowRank, 'manor', 6, 5));
  for (const recipe of ['manor', 'bookstore', 'school', 'museum', 'cinema', 'bus', 'bridge', 'waterfall', 'petLand', 'observatory', 'spaceport', 'rainbowGate']) {
    const before = structuredClone(state.chest);
    const built = build(state, recipe, 6, 5);
    assert.deepEqual(validateSave(built), built);
    const removed = transact(built, { type: 'remove', id: built.buildings.at(-1).id });
    assert.deepEqual(removed.chest, before);
  }
});

test('free edits are atomic, invalid moves preserve original assets and appearance survives reload', () => {
  const state = village();
  const id = state.buildings[0].id;
  const edited = transact(state, { type: 'editBuilding', id, x: 7, y: 5, rotation: 3, color: '#bb6699', roof: 'dome', door: 'square' });
  assert.equal(edited.money, state.money);
  assert.equal(edited.earned, state.earned);
  assert.deepEqual(edited.chest, state.chest);
  assert.deepEqual(importSave(JSON.stringify(edited)), edited);
  assert.throws(() => transact(state, { type: 'editBuilding', id, x: 0, y: 0 }));
  assert.throws(() => transact(state, { type: 'editBuilding', id, roof: 'unknown' }));
  assert.deepEqual(state.buildings[0], { ...state.buildings[0], x: 1, y: 1 });
});

test('all custom wall materials and roof edits retain exact construction cost and refund', () => {
  for (const wall of Object.keys(MATERIALS)) {
    const state = town();
    const options = { w: 1, h: 2, wall, windows: 1, roof: 'flat', door: 'square' };
    const built = build(state, 'custom', 1, 1, { options });
    assert.deepEqual(built.buildings[0].cost, customRecipe(options).cost);
    const edited = transact(built, { type: 'editBuilding', id: built.buildings[0].id, roof: 'dome' });
    assert.deepEqual(validateSave(edited), edited);
    assert.deepEqual(transact(edited, { type: 'remove', id: edited.buildings[0].id }).chest, state.chest);
  }
});

test('chest grows through five appearances, manual style remains safe when the town shrinks', () => {
  const base = town();
  assert.equal(chestProgress(base).level, 0);
  let state = village();
  for (let i = 0; i < 5; i++) {
    state = build(state, 'flower', 6 + i, 0);
    state = build(state, 'bus', 6 + i, 1);
  }
  assert.equal(chestProgress(state).level, 4);
  for (const [area, level] of [[20, 1], [40, 2], [60, 3], [80, 4]]) {
    assert.equal(chestProgress({ ...state, land: state.land.slice(0, area) }).level, level);
  }
  const chosen = transact(state, { type: 'chestStyle', style: 3 });
  assert.equal(chestProgress(chosen).style, 3);
  assert.deepEqual(importSave(JSON.stringify(chosen)), chosen);
  assert.equal(chestProgress({ ...chosen, buildings: [] }).style, 0);
  assert.throws(() => transact(base, { type: 'chestStyle', style: 1 }));
});

test('direct delivery charges once, skips pending, survives reload and cannot be used before unlock', () => {
  const state = village();
  const delivered = transact(state, { type: 'buyMaterial', item: 'wood', count: 44, delivery: true });
  assert.equal(delivered.money, state.money - 220000);
  assert.equal(delivered.chest.wood, state.chest.wood + 44);
  assert.deepEqual(delivered.pending, []);
  const disk = new Map();
  const storage = { getItem: (key) => disk.get(key) || null, setItem: (key, value) => disk.set(key, value) };
  assert.ok(writeSave(storage, state).ok);
  assert.ok(writeSave(storage, delivered).ok);
  assert.deepEqual(loadSave(storage).state, delivered);
  assert.deepEqual(restoreBackup(storage), state);
  assert.throws(() => transact(town(), { type: 'buyMaterial', item: 'wood', count: 1, delivery: true }));
  const before = storage.getItem(SAVE_KEY);
  assert.throws(() => importSave('{"version":2,"money":999}'));
  assert.equal(storage.getItem(SAVE_KEY), before);
});

test('legacy v2 saves default to automatic chest style and reject invalid new fields', () => {
  const old = town();
  delete old.chestStyle;
  assert.equal(validateSave(old).chestStyle, null);
  assert.throws(() => validateSave({ ...old, chestStyle: 99 }));
  assert.throws(() => transact({ ...old, earned: 0 }, { type: 'buyMaterial', item: 'rainbow', count: 1 }));
});

test('market bulk and specialist prices exactly match proposal 15, with no rank gain', () => {
  const prices = [[2000, 1000], [3000, 2000], [10000, 7000], [20000, 15000], [60000, 45000]];
  Object.entries(FOODS).forEach(([id, item], i) => {
    assert.deepEqual([item.market, item.price], prices[i]);
    for (const market of [true, false]) {
      const state = town();
      const next = transact(state, { type: 'buyFood', item: id, count: 7, market });
      assert.equal(next.money, state.money - prices[i][market ? 0 : 1] * 7);
      assert.equal(next.food[id], 7);
      assert.equal(next.earned, state.earned);
    }
  });
});

test('flower festival is available in every season, once per game year, and can be held next year', () => {
  let state = build(village(), 'flower', 6, 4);
  for (const jobs of [0, 7, 14, 21]) {
    const seasonal = { ...state, jobs };
    assert.equal(calendar(seasonal).celebrated, false);
    const celebrated = transact(seasonal, { type: 'festival' });
    assert.equal(celebrated.chest.rainbow, seasonal.chest.rainbow + 2);
    assert.throws(() => transact(celebrated, { type: 'festival' }));
    assert.equal(calendar(validateSave(celebrated)).celebrated, true);
    const nextYear = { ...celebrated, jobs: 28 };
    assert.equal(calendar(nextYear).year, 2);
    assert.doesNotThrow(() => transact(nextYear, { type: 'festival' }));
  }
  assert.throws(() => transact(village(), { type: 'festival' }));
});

test('new facilities attract residents and pets with specific use feedback', () => {
  const state = build(village(), 'petLand', 6, 5);
  state.pets = [{ id: state.nextId++, species: 'dog', name: 'ぽち', xp: 0 }];
  const visitors = Array.from({ length: 100 }, (_, t) => residentScene(state, t)).flat();
  assert.ok(visitors.some((r) => r.visiting === state.buildings.at(-1).id && r.use.includes('ペット')));
  const pet = petScene({ ...state, buildings: [state.buildings.at(-1)] }, 12, { x: 1, y: 1 })[0];
  assert.equal(pet.visiting, state.buildings.at(-1).id);
  const festival = residentScene(state, 15, 7);
  assert.ok(festival.every((r) => r.visiting && r.use === '花祭り ♪'));
  assert.deepEqual(festival, residentScene(state, 15, 7));
});
