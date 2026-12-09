import test from 'node:test';
import assert from 'node:assert/strict';
import { createLife, transact, suggestLand, landSign, canPlace, evaluation, chestProgress } from '../src/sim/life.js';
import { stressTown } from '../src/debug-town.js';
import { DISTRICTS, districtCells, riverBlocked } from '../src/sim/land.js';
import { validateSave } from '../src/sim/save.js';
import { townRoute, routePosition } from '../src/sim/town-paths.js';
import { RESIDENTS, residentScene } from '../src/sim/residents.js';
import { petScene } from '../src/sim/pets.js';
import { initialWalkGuide, facilityLabel } from '../src/sim/town-guidance.js';

function goldTown() {
  return { ...createLife(42), money: 20000000, earned: 10000000, jobs: 20, chest: { wood: 1000, stone: 100, plant: 100 } };
}

test('south requires gold, starts at the bridge and keeps every purchase attached within its district', () => {
  const town = goldTown();
  assert.throws(() => transact({ ...town, earned: 9999999 }, { type: 'land', cells: ['5,18'] }), /ゴールド/);
  assert.throws(() => transact(town, { type: 'land', cells: ['0,18'] }), /橋/);
  const first = transact(town, { type: 'land', cells: ['5,18'] });
  const next = transact(first, { type: 'land', cells: ['6,18', '6,19'] });
  assert.equal(next.money, town.money - 60000);
  assert.equal(next.earned, town.earned);
  assert.throws(() => transact(next, { type: 'land', cells: ['0,18'] }), /となり/);
  assert.throws(() => transact(next, { type: 'land', cells: ['5,18'] }));
  assert.throws(() => transact(next, { type: 'land', cells: ['0,0', '7,18'] }), /同じ地区/);
  assert.throws(() => transact(town, { type: 'land', cells: suggestLand(town, 21, 'south') }), /数/);
});

test('suggestLand fills each district to 120, total 240, with independent signs and no extra land', () => {
  let town = goldTown();
  for (const district of DISTRICTS) {
    while (districtCells(town, district).length < 120) {
      const cells = suggestLand(town, 20, district.id);
      assert.ok(cells.length > 0 && cells.length <= 20);
      town = transact(town, { type: 'land', cells });
    }
    assert.equal(districtCells(town, district).length, 120);
    assert.deepEqual(suggestLand(town, 20, district.id), []);
    assert.equal(landSign(town, [], district.id).remaining, 0);
  }
  assert.equal(town.land.length, 240);
  assert.equal(town.money, 15200000);
  assert.deepEqual(validateSave(town), town);
  assert.deepEqual(suggestLand({ ...createLife(), earned: 9999999 }, 20, 'south'), []);
  assert.equal(suggestLand(goldTown(), 20, 'south')[0], '5,18');
  assert.match(landSign(goldTown(), [], 'south').directions, /橋/);
});

test('south buildings place, rotate, move, rate and save; footprints cannot cross district edges or river', () => {
  let town = goldTown();
  town = transact(town, { type: 'land', cells: suggestLand(town, 20, 'south') });
  town = transact(town, { type: 'build', recipe: 'house', x: 5, y: 19 });
  const building = town.buildings[0];
  town = transact(town, { type: 'editBuilding', id: building.id, rotation: 1 });
  assert.equal(town.buildings[0].rotation, 1);
  assert.equal(evaluation(town).stage, '小さな家');
  assert.deepEqual(validateSave(town), town);
  assert.equal(canPlace(town, { ...building, y: 9 }), false);
  assert.equal(canPlace(town, { ...building, y: 17 }), false);
  assert.equal(canPlace(town, { ...building, y: 27 }), false);
  assert.throws(() => transact(town, { type: 'editBuilding', id: building.id, y: 9 }));
  const before = town.chest.wood;
  const removed = transact(town, { type: 'remove', id: building.id });
  assert.equal(removed.chest.wood, before + building.cost.wood);
});

test('old v2 data keeps identical land and coordinates; malformed, gap, duplicate and disconnected keys are rejected', () => {
  let old = goldTown();
  old = transact(old, { type: 'land', cells: suggestLand(old) });
  old = transact(old, { type: 'build', recipe: 'house', x: 1, y: 1 });
  assert.deepEqual(validateSave(old), old);
  for (const cells of [['12,18'], ['-1,18'], ['5,10'], ['5,17'], ['5,28'], ['05,18'], ['5,18,0'], ['5.5,18'], ['NaN,18'], ['5,18', '5,18'], ['5,18', '0,27'], ['0,18']]) {
    assert.throws(() => validateSave({ ...goldTown(), land: cells }));
  }
  assert.throws(() => validateSave({ ...goldTown(), earned: 9999999, land: ['5,18'] }));
});

test('combined area feeds town rating, chest growth and delivery without requiring north-south land connectivity', () => {
  const town = stressTown();
  assert.equal(landSign(town, [], 'south').owned, 120);
  assert.equal(evaluation(town).stage, '異世界の楽園');
  assert.equal(chestProgress(town).level, 4);
  assert.equal(chestProgress(town).delivery, true);
  const shifted = { ...town, buildings: town.buildings.map((building) => building.y >= 18 ? { ...building, y: building.y + 100 } : building) };
  // Separate neighborhoods keep the same combinations regardless of the river gap.
  assert.deepEqual(evaluation(shifted), evaluation(town));
  const delivered = transact(town, { type: 'buyMaterial', item: 'wood', count: 1, delivery: true });
  assert.equal(delivered.chest.wood, town.chest.wood + 1);
  assert.deepEqual(validateSave(delivered), delivered);
});

test('north and south paths use the bridge and residents and pets can reach the hill', () => {
  let town = goldTown();
  town = transact(town, { type: 'land', cells: suggestLand(town, 20, 'south') });
  town = transact(town, { type: 'build', recipe: 'flower', x: 6, y: 19 });
  const route = townRoute(town, RESIDENTS.map((resident) => resident.home), [12.5, 8.5], [14.5, 30.5]);
  assert.ok(route.some(([x, y]) => y >= 26 && y < 28 && x >= 13 && x < 15));
  assert.ok(route.at(-1)[1] >= 28);
  for (let i = 0; i <= 1000; i++) {
    const point = routePosition(route, i / 1000);
    assert.equal(riverBlocked(point.x, point.y), false);
  }
  assert.ok(Array.from({ length: 100 }, (_, time) => residentScene(town, time)).flat().some((resident) => resident.y >= 28));
  town.pets = [{ id: 10, species: 'dog', name: 'ぽち', xp: 0 }];
  town.activePet = 10;
  for (let time = 0; time < 24; time += .1) {
    const pet = petScene(town, time, { x: 12.5, y: 25.5 })[0];
    assert.equal(riverBlocked(pet.x, pet.y), false);
  }
  assert.ok(petScene(town, 12, { x: 12.5, y: 25.5 })[0].y >= 28);
});

test('guidance skips experienced or already welcomed players, labels keep actionable and focused facilities', () => {
  assert.equal(initialWalkGuide(createLife()), true);
  assert.equal(initialWalkGuide({ ...createLife(), jobs: 2, adventures: 1 }), false);
  assert.equal(initialWalkGuide(transact(createLife(), { type: 'guideSeen' })), false);
  const place = { id: 'shop', x: 4, y: 4 };
  assert.equal(facilityLabel(place, { x: 5, y: 8.9 }), true);
  assert.equal(facilityLabel(place, { x: 20, y: 20 }), false);
  assert.equal(facilityLabel(place, { x: 20, y: 20 }, 1, 'shop'), true);
});
