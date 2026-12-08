import test from 'node:test';
import assert from 'node:assert/strict';
import { createJob, stepJob, jobQuality } from '../src/sim/jobs.js';
import { DELIVERY_MAP, DIRECTIONS, deliveryRoute, rockGlow, poweredPipes, rotatePipe } from '../src/sim/planet-jobs.js';
import { createLife, transact, jobReward, petBonus, suggestLand } from '../src/sim/life.js';
import { validateSave } from '../src/sim/save.js';
import { JOBS, PLANETS } from '../src/data/content.js';

test('delivery paths reach every house through roads; destination choice changes route length', () => {
  let game = createJob('delivery', 42);
  const original = structuredClone(game);
  for (const destination of game.parcels) {
    let point = { ...game.courier };
    const route = deliveryRoute(point, destination);
    assert.ok(route.length > 0);
    for (const direction of route) {
      point.x += DIRECTIONS[direction][0];
      point.y += DIRECTIONS[direction][1];
      assert.equal(DELIVERY_MAP[point.y][point.x], '.');
    }
    assert.deepEqual(point, { x: destination.x, y: destination.y });
  }
  game = stepJob(game, 0, { type: 'destination', value: 1 });
  assert.deepEqual(original, createJob('delivery', 42));
  const position = structuredClone(game.courier);
  game = stepJob(game, 0, { type: 'move', value: 0 });
  assert.deepEqual(game.courier, position, 'rapid clicks cannot bypass travel time');
  game = stepJob(game, 0, { type: 'destination', value: 1 });
  for (let i = 0; i < 20; i++) game = stepJob(game, .65);
  assert.equal(game.success, 1);
  assert.equal(game.parcels[1].delivered, true);
  assert.ok(deliveryRoute({ x: 0, y: 0 }, { x: 8, y: 6 }).length > deliveryRoute({ x: 0, y: 0 }, { x: 4, y: 0 }).length);
});

test('delivery walls, manual control, full rounds and faster pet travel remain deterministic', () => {
  let game = createJob('delivery', 7, 0, 90);
  const start = structuredClone(game);
  game = stepJob(game, 0, { type: 'move', value: 2 });
  assert.deepEqual(game.courier, start.courier, 'south is a blocked park');
  for (let index = 0; index < 8; index++) {
    game = stepJob(game, .65, { type: 'destination', value: index });
    while (game.route.length) game = stepJob(game, .65);
  }
  assert.equal(game.success, 8);
  assert.equal(game.parcels.filter((p) => p.delivered).length, 0);
  for (let round = 0; round < 3; round++) {
    game = { ...game, remaining: 90, ended: false };
    for (const parcel of game.parcels) {
      assert.equal(DELIVERY_MAP[parcel.y][parcel.x], '.');
      if (!parcel.delivered) assert.ok(deliveryRoute(game.courier, parcel).length > 0);
    }
    for (let index = 0; index < 8; index++) {
      game = stepJob(game, .65, { type: 'destination', value: index });
      while (game.route.length) game = stepJob(game, .65);
    }
  }
  const fast = stepJob(createJob('delivery', 7, .15), 0, { type: 'move', value: 1 });
  const slow = stepJob(createJob('delivery', 7), 0, { type: 'move', value: 1 });
  assert.ok(fast.cooldown < slow.cooldown);
});

test('excavation has stable seeds, useful changing light, fragile costs and skill-based progress', () => {
  let game = createJob('excavation', 42);
  assert.deepEqual(game, createJob('excavation', 42));
  assert.notDeepEqual(game.rocks, createJob('excavation', 43).rocks);
  assert.equal(game.rocks.filter((r) => r.gem).length, 5);
  assert.equal(game.rocks.filter((r) => r.fragile).length, 6);
  const gemIndex = game.rocks.findIndex((r) => r.gem);
  assert.equal(rockGlow(game, gemIndex), 3);
  game = stepJob(game, 0, { type: 'rock', value: gemIndex });
  assert.equal(game.success, 0);
  assert.equal(game.rocks[gemIndex].scanned, true);
  game = stepJob(game, .5, { type: 'tool', value: 'dig' });
  game = stepJob(game, 0, { type: 'rock', value: gemIndex });
  assert.equal(game.success, 1);
  game = stepJob(game, 0, { type: 'rock', value: gemIndex });
  assert.equal(game.success, 1, 'a gem cannot be collected twice');
  const fragileIndex = game.rocks.findIndex((r) => r.fragile);
  const before = game.remaining;
  game = stepJob(game, 1, { type: 'rock', value: fragileIndex });
  assert.equal(game.remaining, before - 4);
  assert.equal(game.mistakes, 1);
  game = stepJob(game, 15, {});
  const help = stepJob(createJob('excavation', 42, .15), 15);
  assert.ok(help.rocks.some((r) => r.gem && r.scanned));
});

test('every circuit is solvable by rotation and power crosses only reciprocal connections', () => {
  assert.equal(rotatePipe(8), 1);
  for (let seed = 1; seed <= 100; seed++) {
    let game = createJob('repair', seed);
    const initial = structuredClone(game);
    for (let i = 0; i < 12; i++) {
      if (!game.solution[i]) continue;
      for (let turn = 0; game.pipes[i] !== game.solution[i] && turn < 4; turn++) {
        game = stepJob(game, 0, { type: 'pipe', value: i });
      }
      assert.equal(game.pipes[i], game.solution[i]);
    }
    assert.ok(poweredPipes(game).includes(7));
    assert.ok(game.pipes[7] & 2);
    game = stepJob(game, 0, { type: 'power' });
    assert.equal(game.success, 1);
    assert.deepEqual(initial, createJob('repair', seed));
  }
  const disconnected = createJob('repair', 1);
  disconnected.pipes = Array(12).fill(1);
  assert.deepEqual(poweredPipes(disconnected), []);
  assert.equal(stepJob(disconnected, 0, { type: 'power' }).success, 0);
  const helped = stepJob(createJob('repair', 3, .15), 15);
  assert.ok(helped.fixed >= 0);
  assert.equal(helped.pipes[helped.fixed], helped.solution[helped.fixed]);
});

test('all new jobs stop at the limit, ignore further input, and waiting earns only minimum quality', () => {
  for (const id of ['delivery', 'excavation', 'repair']) {
    const ended = stepJob(createJob(id, 42), 1000);
    assert.equal(ended.remaining, 0);
    assert.equal(ended.time, JOBS[id].seconds);
    assert.equal(ended.ended, true);
    assert.equal(jobQuality(ended), .5);
    assert.deepEqual(stepJob(ended, 5, { type: 'power' }), ended);
  }
});

test('planet rank gates use lifetime earnings, visits are idempotent and old v2 saves still work', () => {
  const original = createLife();
  assert.throws(() => transact(original, { type: 'visit', planet: 'crystal' }));
  assert.throws(() => transact(original, { type: 'job', job: 'repair', quality: 1 }));
  const unlocked = { ...original, earned: 5000000, money: 0 };
  let visited = transact(unlocked, { type: 'visit', planet: 'robot' });
  visited = transact(visited, { type: 'visit', planet: 'robot' });
  assert.equal(visited.collection.filter((id) => id === 'planet:robot').length, 1);
  assert.deepEqual(validateSave(original), original);
  assert.deepEqual(validateSave(visited), visited);
  for (const [id, planet] of Object.entries(PLANETS)) assert.ok(planet.unlock >= 0 && id);
});

test('planet materials are saved, build a visible special decoration and return on removal', () => {
  let state = { ...createLife(), earned: 5000000, money: 1000000 };
  state = transact(state, { type: 'job', job: 'excavation', quality: 1 });
  state = transact(state, { type: 'job', job: 'repair', quality: 1 });
  assert.equal(state.chest.crystal, 1);
  assert.equal(state.chest.space, 1);
  assert.equal(state.pending.length, 0);
  state = transact(state, { type: 'land', cells: suggestLand(state, 10) });
  state = transact(state, { type: 'build', recipe: 'beacon', x: 1, y: 0 });
  assert.equal(state.chest.crystal, 0);
  state = validateSave(state);
  state = transact(state, { type: 'remove', id: state.buildings[0].id });
  assert.equal(state.chest.crystal, 1);
  assert.equal(state.chest.space, 1);
  assert.deepEqual(validateSave(state), state);
});

test('cash per minute is equal at matching quality and new pet specialties improve assistance', () => {
  const state = { ...createLife(), earned: 5000000 };
  for (const quality of [.5, 1, 1.2]) {
    for (const id of Object.keys(JOBS)) assert.equal(jobReward(state, id, quality) * 60 / JOBS[id].seconds, 600000 * quality);
  }
  for (const [species, job] of [['dog', 'delivery'], ['rabbit', 'excavation'], ['cat', 'repair']]) {
    const companion = { ...state, activePet: 1, pets: [{ id: 1, species, name: 'ともだち', xp: 0 }] };
    assert.equal(petBonus(companion, job), .08);
    assert.equal(petBonus(companion, 'unrelated'), .03);
  }
});
