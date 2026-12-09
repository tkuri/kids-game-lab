import test from 'node:test';
import assert from 'node:assert/strict';
import { createLife, transact, recipeUnlocked, calendar, evaluation } from '../src/sim/life.js';
import { FESTIVALS, festivalStatus, festivalHeld, festivalKey } from '../src/sim/festivals.js';
import { RECIPES } from '../src/data/content.js';
import { achievements } from '../src/sim/collections.js';
import { validateSave, importSave } from '../src/sim/save.js';
import { residentScene } from '../src/sim/residents.js';
import { festivalTown as town } from './festival-fixture.mjs';

for (const id of Object.keys(FESTIVALS)) {
  test(`${id}: missing conditions reject without changing the town`, () => {
    const state = town();
    const festival = FESTIVALS[id];
    for (const requirement of festival.requirements) {
      const missing = structuredClone(state);
      // For winter remove both alternatives, then restore only an insufficient bench.
      const removed = festival.any ? ['park', 'bench'] : requirement.recipes;
      missing.buildings = missing.buildings.filter((b) => !removed.includes(b.recipe));
      if (festival.any) missing.buildings.push(state.buildings.find((b) => b.recipe === 'bench'));
      else missing.buildings.push(...state.buildings.filter((b) => requirement.recipes.includes(b.recipe)).slice(0, requirement.required - 1));
      const before = structuredClone(missing);
      assert.equal(festivalStatus(missing, id).ready, false);
      assert.throws(() => transact(missing, { type: 'festival', festival: id }));
      assert.deepEqual(missing, before);
    }
  });

  test(`${id}: every season pays into the chest once per year and survives reload`, () => {
    for (const jobs of [0, 7, 14, 21]) {
      const state = { ...town(), jobs };
      const action = id === 'spring' ? { type: 'festival' } : { type: 'festival', festival: id };
      const next = transact(state, action);
      const expected = { ...state.chest };
      for (const [material, amount] of Object.entries(FESTIVALS[id].reward)) {
        expected[material] += amount;
        assert.ok(next.collection.includes(`material:${material}`));
        const sold = transact(next, { type: 'sellMaterial', item: material, count: amount });
        assert.equal(sold.earned, state.earned);
        assert.ok(sold.money > state.money);
      }
      assert.deepEqual(next.chest, expected);
      assert.deepEqual(next.pending, state.pending);
      assert.equal(next.money, state.money);
      assert.equal(next.earned, state.earned);
      assert.equal(next.collection.filter((entry) => entry === festivalKey(id, 1)).length, 1);
      const loaded = importSave(JSON.stringify(next));
      assert.equal(loaded.version, 2);
      assert.equal(festivalStatus(loaded, id).celebrated, true);
      assert.throws(() => transact(loaded, action));
      const again = transact({ ...loaded, jobs: jobs + 28 }, action);
      for (const [material, amount] of Object.entries(FESTIVALS[id].reward)) assert.equal(again.chest[material], expected[material] + amount);
      assert.ok(again.collection.includes(festivalKey(id, 2)));
    }
  });
}

test('alternative facilities count by building, and winter accepts either park or two benches', () => {
  const state = town();
  for (const [from, to, id] of [['pond', 'waterfall', 'summer'], ['cafe', 'bakery', 'autumn']]) {
    const alternative = structuredClone(state);
    alternative.buildings.find((b) => b.recipe === from).recipe = to;
    assert.equal(festivalStatus(alternative, id).ready, true);
  }
  let park = { ...state, buildings: state.buildings.filter((b) => b.recipe !== 'bench') };
  park = transact(park, { type: 'build', recipe: 'park', x: 7, y: 5 });
  assert.equal(festivalStatus(park, 'winter').ready, true);
  assert.doesNotThrow(() => transact(park, { type: 'festival', festival: 'winter' }));
  assert.equal(festivalStatus(state, 'summer').conditions[0].count, 1);
  assert.throws(() => transact(state, { type: 'festival', festival: 'unknown' }));
});

test('each souvenir unlocks only from its festival; building, reload and removal return exact materials', () => {
  for (const [recipe, definition] of Object.entries(RECIPES).filter(([, r]) => r.festival)) {
    const state = town();
    assert.equal(recipeUnlocked(state, definition), false);
    assert.throws(() => transact(state, { type: 'build', recipe, x: 0, y: 1 }));
    const celebrated = transact(state, { type: 'festival', festival: definition.festival });
    assert.equal(recipeUnlocked(celebrated, definition), true);
    for (const other of Object.values(RECIPES).filter((r) => r.festival && r !== definition)) assert.equal(recipeUnlocked(celebrated, other), false);
    const built = validateSave(transact(celebrated, { type: 'build', recipe, x: 0, y: 1 }));
    assert.equal(built.buildings.at(-1).kind, 'decor');
    assert.equal(built.buildings.at(-1).w * built.buildings.at(-1).h, 1);
    assert.ok(evaluation(built).score - evaluation(celebrated).score <= 3);
    const removed = transact(built, { type: 'remove', id: built.buildings.at(-1).id });
    assert.deepEqual(removed.chest, celebrated.chest);
    assert.equal(recipeUnlocked(removed, definition), true);
  }
});

test('old spring ledgers unlock the flower arch without new fields or schema changes', () => {
  const old = town();
  old.collection.push('festival:3');
  delete old.chestStyle;
  const loaded = validateSave(old);
  assert.equal(loaded.version, 2);
  assert.equal(recipeUnlocked(loaded, RECIPES.flowerArch), true);
  assert.equal(recipeUnlocked(loaded, RECIPES.lantern), false);
  for (const entry of ['festival:summer:1', 'festival:0', 'festival:1:extra']) {
    assert.equal(festivalHeld({ ...loaded, collection: [entry] }, 'spring'), false);
  }
});

test('four festivals across different years award a persistent selectable title', () => {
  let state = town();
  let year = 0;
  for (const id of Object.keys(FESTIVALS)) {
    assert.equal(achievements(state).find((a) => a.id === 'festivals').earned, false);
    state.jobs = year++ * 28;
    state = transact(state, { type: 'festival', festival: id });
  }
  assert.ok(state.collection.includes('achievement:festivals'));
  state = transact(state, { type: 'chooseTitle', id: 'festivals' });
  assert.ok(validateSave(state).collection.includes('title:festivals'));
  assert.equal(achievements({ ...state, buildings: [] }).find((a) => a.id === 'festivals').title, '四季のまつり名人');
});

test('calendar seasons use the sum of work and adventures, including year boundaries', () => {
  for (const [elapsed, year, day, season] of [[0, 1, 1, 'spring'], [6, 1, 7, 'spring'], [7, 1, 8, 'summer'], [13, 1, 14, 'summer'], [14, 1, 15, 'autumn'], [20, 1, 21, 'autumn'], [21, 1, 22, 'winter'], [27, 1, 28, 'winter'], [28, 2, 1, 'spring'], [55, 2, 28, 'winter']]) {
    const state = { ...createLife(), jobs: Math.floor(elapsed / 2), adventures: Math.ceil(elapsed / 2) };
    const today = calendar(state);
    assert.deepEqual([today.year, today.day, today.seasonId, today.season], [year, day, season, FESTIVALS[season].season]);
    assert.equal(festivalStatus(state, season).current, true);
  }
});

test('residents gather reproducibly at seasonal facilities with the correct celebration', () => {
  const state = town();
  for (const id of Object.keys(FESTIVALS)) {
    const residents = residentScene(state, 15, 7, 3, id);
    assert.ok(residents.every((r) => r.visiting && r.use === `${FESTIVALS[id].name} ♪`));
    assert.deepEqual(residents, residentScene(state, 15, 7, 3, id));
  }
});
