import test from 'node:test';
import assert from 'node:assert/strict';
import { RANKS, RECIPES, MATERIALS } from '../src/data/content.js';
import { createLife, transact, evaluation, recipeUnlocked, buildingCells, canPlace, customRecipe } from '../src/sim/life.js';
import { FESTIVALS, SEASONS, festivalStatus, festivalKey, contestRibbon, bestRibbon } from '../src/sim/festivals.js';
import { achievements } from '../src/sim/collections.js';
import { validateSave, importSave } from '../src/sim/save.js';
import { townObstacles, townRoute } from '../src/sim/town-paths.js';
import { RESIDENTS, residentScene } from '../src/sim/residents.js';
import { petScene } from '../src/sim/pets.js';
import { landmarkTown } from './phase4c-fixture.mjs';
import { festivalTown } from './festival-fixture.mjs';

const facilities = ['station', 'mansion', 'aquarium', 'amusementPark', 'castle'];
const events = ['meteor', 'pets', 'contest'];

for (const id of facilities) {
  test(`${id}: exact rank and evaluation gates, rotated footprints, move, removal and refunds`, () => {
    const recipe = RECIPES[id];
    const expected = { station: [3, 1, 1, 15, 'transport'], mansion: [3, 3, 2, 30, 'home'], aquarium: [3, 2, 2, 30, 'leisure'], amusementPark: [3, 3, 3, 40, 'leisure'], castle: [4, 3, 4, 50, 'home'] };
    assert.deepEqual([recipe.w, recipe.h, recipe.rank, recipe.unlock, recipe.kind], expected[id]);
    const town = landmarkTown();
    const threshold = RANKS[recipe.rank][1];
    for (const [earned, score, unlocked] of [[threshold - 1, recipe.unlock, false], [threshold, recipe.unlock - 1, false], [threshold, recipe.unlock, true]]) {
      assert.equal(recipeUnlocked({ ...town, earned }, recipe, { score }), unlocked);
    }
    assert.throws(() => transact({ ...town, earned: threshold - 1 }, { type: 'build', recipe: id, x: 1, y: 20 }));
    const sparse = { ...town, buildings: [] };
    assert.throws(() => transact(sparse, { type: 'build', recipe: id, x: 1, y: 20 }));
    for (let rotation = 0; rotation < 4; rotation++) {
      const built = transact(town, { type: 'build', recipe: id, x: 1, y: 20, rotation });
      const b = built.buildings.at(-1);
      const cells = buildingCells(b);
      const w = rotation % 2 ? recipe.h : recipe.w;
      const h = rotation % 2 ? recipe.w : recipe.h;
      assert.equal(cells.length, recipe.w * recipe.h);
      assert.ok(cells.includes(`${w},${19 + h}`));
      assert.equal(canPlace(built, { ...b, x: 1, y: 20 }), false);
      assert.equal(canPlace(built, { ...b, x: 11, y: 27 }, b.id), false);
      const changed = transact(built, { type: 'editBuilding', id: b.id, x: 5, y: 21, rotation: (rotation + 1) % 4 });
      assert.deepEqual(changed.chest, built.chest);
      assert.deepEqual(importSave(JSON.stringify(changed)), changed);
      const removed = transact(changed, { type: 'remove', id: b.id });
      assert.deepEqual(removed.chest, town.chest);
      assert.deepEqual(removed.buildings, town.buildings);
      assert.equal(removed.earned, town.earned);
      assert.equal(removed.money, town.money);
      assert.ok(RESIDENTS.some((resident) => resident.likes.includes(id)));
      assert.ok(residentScene({ ...built, buildings: [b] }, 100).some((r) => r.use !== 'のんびり ♪'));
    }
    assert.ok(Object.keys(recipe.cost).every((material) => Object.hasOwn(MATERIALS, material)));
  });
}

test('castle is a 4×3 template; custom design stays 1–3 and routes avoid every rotated landmark', () => {
  assert.deepEqual([RECIPES.castle.w, RECIPES.castle.h, RECIPES.castle.kind], [4, 3, 'home']);
  assert.throws(() => customRecipe({ w: 4, h: 3 }));
  for (const id of facilities) {
    for (let rotation = 0; rotation < 4; rotation++) {
      const town = transact(landmarkTown(), { type: 'build', recipe: id, x: 4, y: 20, rotation });
      const b = town.buildings.at(-1);
      const blocked = townObstacles(town);
      for (const cell of buildingCells(b)) {
        const [x, y] = cell.split(',').map(Number);
        assert.ok(blocked.has(`${x + 8},${y + 10}`));
      }
      const route = townRoute(town, [], [10.5, 31.5], [19.5, 33.5]);
      assert.ok(route.length > 5);
      for (const [x, y] of route) assert.equal(blocked.has(`${Math.floor(x)},${Math.floor(y)}`), false);
    }
  }
});

test('residents visit every new facility in a town with older favorites too', () => {
  const town = landmarkTown(true);
  const visits = new Set();
  for (let time = 0; time < 1200; time += 4) {
    for (const resident of residentScene(town, time)) {
      if (resident.visiting) visits.add(resident.visiting);
    }
  }
  for (const recipe of facilities) assert.ok(visits.has(town.buildings.find((b) => b.recipe === recipe).id), recipe);
});

for (const id of events) {
  test(`${id}: missing conditions reject, rewards once per year in any season, decorations persist`, () => {
    for (const jobs of [0, 7, 14, 21]) {
      const town = { ...landmarkTown(), jobs };
      const missing = structuredClone(town);
      if (id === 'meteor') missing.buildings = missing.buildings.filter((b) => b.recipe !== 'observatory');
      if (id === 'pets') missing.pets = missing.pets.slice(0, 1);
      if (id === 'contest') missing.buildings = missing.buildings.slice(0, 9);
      const before = structuredClone(missing);
      assert.equal(festivalStatus(missing, id).ready, false);
      assert.throws(() => transact(missing, { type: 'festival', festival: id }));
      assert.deepEqual(missing, before);
      const action = { type: 'festival', festival: id };
      const next = transact(town, action);
      const reward = id === 'contest' ? { marble: contestRibbon(evaluation(town).score).marble } : FESTIVALS[id].reward;
      for (const [material, count] of Object.entries(reward)) assert.equal(next.chest[material], town.chest[material] + count);
      assert.equal(next.money, town.money);
      assert.equal(next.earned, town.earned);
      assert.deepEqual(next.pending, town.pending);
      assert.ok(next.collection.includes(festivalKey(id, 1)));
      const loaded = importSave(JSON.stringify(next));
      assert.throws(() => transact(loaded, action));
      const again = transact({ ...loaded, jobs: jobs + 28 }, action);
      for (const [material, count] of Object.entries(reward)) assert.equal(again.chest[material], town.chest[material] + 2 * count);
      assert.ok(again.collection.includes(festivalKey(id, 2)));
      const [recipe, definition] = Object.entries(RECIPES).find(([, r]) => r.festival === id);
      assert.equal(recipeUnlocked(town, definition), false);
      assert.throws(() => transact(town, { type: 'build', recipe, x: 0, y: 1 }));
      assert.equal(recipeUnlocked(next, definition), true);
      const built = validateSave(transact(next, { type: 'build', recipe, x: 0, y: 1 }));
      assert.equal(built.buildings.at(-1).w * built.buildings.at(-1).h, 1);
      assert.equal(built.buildings.at(-1).kind, 'decor');
      assert.deepEqual(transact(built, { type: 'remove', id: built.buildings.at(-1).id }).chest, next.chest);
    }
  });
}

test('meteor alternatives and both pet conditions, all-pet friendship capped at 300', () => {
  const town = landmarkTown();
  for (const recipe of ['observatory', 'rocket']) {
    const alternative = { ...town, buildings: [{ recipe }] };
    assert.equal(festivalStatus(alternative, 'meteor').ready, true);
  }
  for (const recipe of ['petHouse', 'petLand']) {
    assert.equal(festivalStatus({ ...town, buildings: [{ recipe }] }, 'pets').ready, true);
  }
  const missing = { ...town, buildings: town.buildings.filter((b) => b.recipe !== 'petHouse') };
  assert.throws(() => transact(missing, { type: 'festival', festival: 'pets' }));
  town.pets[0].xp = 299;
  const next = transact(town, { type: 'festival', festival: 'pets' });
  assert.deepEqual(next.pets.map((pet) => pet.xp), [300, 15, 15]);
  assert.deepEqual(petScene(next, 7, { x: 12, y: 8 }, false, 7), petScene(next, 7, { x: 12, y: 8 }, false, 7));
  assert.ok(petScene(next, 7, { x: 12, y: 8 }, false, 7).every((pet) => pet.celebrating && pet.x > 15 && pet.x < 19));
});

test('contest thresholds use evaluation, all receive marble and highest ribbon never regresses', () => {
  for (const [score, expected] of [[0, 'bronze'], [49, 'bronze'], [50, 'silver'], [74, 'silver'], [75, 'gold'], [100, 'gold']]) assert.equal(contestRibbon(score).id, expected);
  const low = landmarkTown();
  low.buildings = low.buildings.filter((b) => b.recipe === 'bench');
  for (let i = 0; i < 8; i++) low.buildings.push({ ...RECIPES.fence, id: low.nextId++, recipe: 'fence', x: i, y: 20, rotation: 0, color: '#548eae' });
  const silver = festivalTown();
  const gold = landmarkTown(true);
  // These real layouts straddle both evaluation boundaries.
  assert.ok(evaluation(low).score < 50);
  assert.ok(evaluation(silver).score >= 50 && evaluation(silver).score < 75);
  assert.ok(evaluation(gold).score >= 75);
  for (const town of [low, silver, gold]) {
    const next = transact(town, { type: 'festival', festival: 'contest' });
    const ribbon = contestRibbon(evaluation(town).score);
    assert.equal(next.chest.marble - town.chest.marble, ribbon.marble);
    assert.equal(bestRibbon(validateSave(next)).id, ribbon.id);
  }
  const winner = transact(gold, { type: 'festival', festival: 'contest' });
  const later = transact({ ...low, jobs: 28, collection: winner.collection }, { type: 'festival', festival: 'contest' });
  assert.equal(bestRibbon(importSave(JSON.stringify(later))).id, 'gold');
  assert.equal(later.chest.marble, low.chest.marble + 1);
});

test('all seven events across years grant the new title while four-season title stays compatible', () => {
  let town = landmarkTown();
  for (const id of Object.keys(FESTIVALS)) {
    assert.equal(achievements(town).find((a) => a.id === 'events').earned, false);
    town = transact(town, { type: 'festival', festival: id });
    town.jobs += 28;
  }
  town = transact(town, { type: 'chooseTitle', id: 'events' });
  assert.ok(validateSave(town).collection.includes('title:events'));
  assert.ok(town.collection.includes('achievement:festivals'));
  const old = festivalTown();
  old.collection = SEASONS.map((id) => festivalKey(id, 1));
  delete old.chestStyle;
  const loaded = validateSave(old);
  assert.equal(loaded.version, 2);
  assert.equal(bestRibbon(loaded), null);
  assert.equal(achievements(loaded).find((a) => a.id === 'festivals').earned, true);
  assert.equal(achievements(loaded).find((a) => a.id === 'events').earned, false);
  assert.deepEqual(validateSave(createLife()), createLife());
});
