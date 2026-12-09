import test from 'node:test';
import assert from 'node:assert/strict';
import { createLife } from '../src/sim/life.js';
import { residentScene, RESIDENTS } from '../src/sim/residents.js';
import { townObstacles, gridRoute, routePosition } from '../src/sim/town-paths.js';
import { createJob, stepJob, jobQuality } from '../src/sim/jobs.js';
import { transact, suggestLand } from '../src/sim/life.js';
import { validateSave } from '../src/sim/save.js';
import { stressTown } from '../src/debug-town.js';

test('town routes avoid rotated buildings, shops, resident houses and water along every segment', () => {
  const state = createLife(42);
  state.buildings = [
    { id: 1, recipe: 'cafe', kind: 'shop', name: 'カフェ', x: 2, y: 2, w: 2, h: 2, rotation: 0 },
    { id: 2, recipe: 'pond', kind: 'nature', name: '池', x: 4, y: 2, w: 2, h: 1, rotation: 1 },
  ];
  const blocked = townObstacles(state, RESIDENTS.map((r) => r.home));
  assert.ok(blocked.has('12,13'));
  assert.ok(!blocked.has('13,12'));
  const before = structuredClone(state);
  let previous = residentScene(state, 0);
  for (let tick = 0; tick < 1920; tick++) {
    const current = residentScene(state, tick / 20);
    for (const [index, resident] of current.entries()) {
      for (const point of [resident, resident.companion]) assert.ok(!blocked.has(`${Math.floor(point.x)},${Math.floor(point.y)}`));
      assert.ok(Math.hypot(resident.x - previous[index].x, resident.y - previous[index].y) < .7);
    }
    previous = current;
  }
  assert.deepEqual(state, before);
  assert.deepEqual(residentScene(state, 12), residentScene(state, 12));
});

test('ocean swimming is seeded, bounded, cannot record distant or wrong species or repeat a record', () => {
  let game = createJob('ocean', 42);
  assert.deepEqual(game, createJob('ocean', 42));
  const initial = structuredClone(game);
  game = stepJob(game, 0, { type: 'record' });
  assert.equal(game.success, 0);
  const wrong = game.creatures.find((c) => c.species !== game.targetSpecies);
  game = stepJob(game, 2, { type: 'swimTo', value: wrong });
  game = stepJob(game, .7, { type: 'record' });
  assert.equal(game.success, 0);
  assert.match(game.message, /いまは/);
  const target = game.creatures.find((c) => c.species === game.targetSpecies);
  game = stepJob(game, 3, { type: 'swimTo', value: target });
  game = stepJob(game, 0, { type: 'record' });
  assert.equal(game.success, 1);
  assert.ok(game.creatures.some((c) => c.recorded));
  assert.equal(stepJob(game, 0, { type: 'record' }).success, 1);
  assert.equal(stepJob(game, .7, { type: 'record' }).success, 1);
  const boundary = stepJob(game, 5, { type: 'swim', value: { x: -100, y: -100 } });
  assert.ok(boundary.diver.x >= .3 && boundary.diver.y >= .3);
  const invalid = stepJob(game, 0, { type: 'swimTo', value: { x: NaN, y: Infinity } });
  assert.deepEqual(invalid.diver, game.diver);
  assert.deepEqual(initial, createJob('ocean', 42));
});

test('ocean records repopulate, finish at the time limit and marine rewards build and survive reload', () => {
  let game = createJob('ocean', 7);
  for (let i = 0; i < 8; i++) {
    const target = game.creatures.find((c) => !c.recorded && c.species === game.targetSpecies);
    game = stepJob(game, 3, { type: 'swimTo', value: target });
    game = stepJob(game, .7, { type: 'record' });
  }
  assert.equal(game.success, 8);
  assert.equal(jobQuality(game), 1);
  const ended = stepJob(game, 1000);
  assert.equal(ended.remaining, 0);
  assert.deepEqual(stepJob(ended, 1, { type: 'record' }), ended);
  assert.equal(jobQuality(stepJob(createJob('ocean', 2), 1000)), .5);
  assert.throws(() => transact(createLife(), { type: 'job', job: 'ocean', quality: 1 }));
  let state = { ...createLife(), earned: 5000000 };
  state = transact(state, { type: 'job', job: 'ocean', quality: jobQuality(game) });
  assert.equal(state.chest.seaGlass, 1);
  assert.equal(state.money, 750000);
  assert.equal(state.pending.length, 0);
  state = transact(state, { type: 'land', cells: suggestLand(state, 5) });
  state = transact(state, { type: 'build', recipe: 'seaLight', x: 1, y: 0 });
  assert.deepEqual(validateSave(state), state);
  state = transact(state, { type: 'remove', id: state.buildings[0].id });
  assert.equal(state.chest.seaGlass, 1);
});

test('stress fixture is a valid disposable pair of parcels with 80 buildings and five pets', () => {
  const state = stressTown();
  assert.equal(state.land.length, 240);
  assert.equal(state.buildings.length, 80);
  assert.equal(state.pets.length, 5);
  assert.deepEqual(validateSave(state), state);
  assert.equal(residentScene(state, 12, null, 10).length, 10);
});

test('enclosed destinations stay on the reachable side and rebuilt towns invalidate routes', () => {
  const blocked = new Set(Array.from({ length: 40 }, (_, y) => `14,${y}`));
  const route = gridRoute(blocked, [10.5, 10.5], [18.5, 10.5]);
  assert.ok(route.every(([x]) => x < 14));
  assert.equal(route.at(-1)[0], 13.5);
  for (let i = 0; i < route.length * 20; i++) {
    const p = routePosition(route, i / (route.length * 20));
    assert.ok(!blocked.has(`${Math.floor(p.x)},${Math.floor(p.y)}`));
  }
  const state = createLife(42);
  const old = residentScene(state, 33);
  const changed = { ...state, buildings: [{ id: 1, recipe: 'house', x: 0, y: 0, w: 8, h: 8, rotation: 0 }] };
  const obstacles = townObstacles(changed, RESIDENTS.map((r) => r.home));
  assert.ok(residentScene(changed, 33).every((r) => !obstacles.has(`${Math.floor(r.x)},${Math.floor(r.y)}`)));
  assert.deepEqual(residentScene(state, 33), old);
});
