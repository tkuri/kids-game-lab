import test from 'node:test';
import assert from 'node:assert/strict';
import { createLife, transact, recipeUnlocked, evaluation, buildingCells, jobReward } from '../src/sim/life.js';
import { RESIDENTS, townResidents, residentScene, residentLand, residentComment } from '../src/sim/residents.js';
import { syncResidents, arrivalGoal, residentRequests, residentFriendship, requestComplete, REQUESTS } from '../src/sim/resident-social.js';
import { townObstacles, townRoute } from '../src/sim/town-paths.js';
import { validateSave } from '../src/sim/save.js';
import { achievements } from '../src/sim/collections.js';
import { RECIPES, PLACES, MATERIALS, RANKS } from '../src/data/content.js';
import { FURNITURE } from '../src/data/furniture.js';
import { socialTown } from './phase4f-fixture.mjs';

const nextDay = (state) => transact(state, { type: 'job', job: 'flowers', quality: 1 });

test('residents arrive in order only when every home, score and rank threshold is met; they stay and cap at eight', () => {
  for (let index = 3; index < RESIDENTS.length; index++) {
    const resident = RESIDENTS[index];
    for (const missing of ['homes', 'score', 'rank', null]) {
      if (missing === 'rank' && resident.arrival.rank === 0) continue;
      const state = createLife();
      state.community = { count: index, friends: {}, requests: null };
      state.buildings = Array.from({ length: resident.arrival.homes - (missing === 'homes' ? 1 : 0) }, () => ({ kind: 'home', recipe: 'house' }));
      state.earned = RANKS[resident.arrival.rank][1] - (missing === 'rank' ? 1 : 0);
      const score = resident.arrival.score - (missing === 'score' ? 1 : 0);
      assert.equal(arrivalGoal(state, score).resident.id, resident.id);
      syncResidents(state, score);
      assert.equal(townResidents(state).length, missing ? index : index + 1, `${resident.id}: ${missing}`);
    }
  }
  const state = socialTown();
  assert.equal(townResidents(state).length, 8);
  assert.deepEqual(townResidents(state).slice(0, 3).map((r) => r.id), ['lila', 'sora', 'moka']);
  state.buildings = [];
  state.earned = 0;
  for (let i = 0; i < 12; i++) syncResidents(state, 0);
  assert.equal(townResidents(state).length, 8);
  assert.equal(arrivalGoal(state, 0), null);
  assert.ok(RESIDENTS.every((r) => r.phrase && FURNITURE[r.furniture] && RECIPES[r.gift]));
});

test('seeded requests have unique residents, a three-slot cap, stable claimed slots and do not consume the lottery seed', () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 50; seed++) {
    const a = socialTown(seed);
    const b = socialTown(seed);
    assert.deepEqual(residentRequests(a), residentRequests(b));
    for (let cycle = 0; cycle < 5; cycle++) {
      a.jobs += 4;
      syncResidents(a, evaluation(a).score);
      const items = residentRequests(a);
      assert.equal(items.length, 3);
      assert.equal(new Set(items.map((item) => item.resident)).size, 3);
      for (const item of items) kinds.add(item.kind);
      const before = structuredClone(a);
      assert.deepEqual(residentRequests(a), residentRequests(a));
      assert.deepEqual(a, before);
      assert.equal(a.seed, seed);
    }
  }
  assert.equal(kinds.size, Object.keys(REQUESTS).length);
});

test('completion follows placed facilities, flowers, interior furniture and a currently held treasure, without consuming them', () => {
  const state = createLife();
  for (const [kind, request] of Object.entries(REQUESTS)) {
    assert.equal(requestComplete(state, kind), false);
    const enough = structuredClone(state);
    if (request.recipe) enough.buildings = Array.from({ length: request.count }, () => ({ recipe: request.recipe }));
    if (request.furniture) enough.buildings = [{ interior: { furniture: [{}, {}] } }];
    if (request.treasure) enough.treasures = [request.treasure];
    const before = structuredClone(enough);
    assert.equal(requestComplete(enough, kind), true, kind);
    assert.deepEqual(enough, before);
    if (request.recipe) enough.buildings.pop();
    if (request.furniture) enough.buildings[0].interior.furniture.pop();
    if (request.treasure) enough.treasures = [];
    assert.equal(requestComplete(enough, kind), false, kind);
  }
  state.collection.push('treasure:smallGem');
  assert.equal(requestComplete(state, 'treasure'), false);
});

test('a completed request rewards only on talking, exactly once across reload; rewards never change money, earnings or pending', () => {
  let state = socialTown();
  const request = residentRequests(state).find((item) => item.ready);
  assert.ok(request);
  const before = structuredClone(state);
  state = transact(state, { type: 'talk', id: request.resident });
  assert.equal(residentRequests(state).find((item) => item.resident === request.resident).claimed, true);
  assert.equal(Object.values(state.chest).reduce((sum, n) => sum + n, 0), Object.values(before.chest).reduce((sum, n) => sum + n, 0) + 1);
  assert.equal(state.money, before.money);
  assert.equal(state.earned, before.earned);
  assert.deepEqual(state.pending, before.pending);
  assert.equal(residentFriendship(state, request.resident).points - residentFriendship(before, request.resident).points, 4);
  assert.deepEqual(transact(validateSave(state), { type: 'talk', id: request.resident }), state);
  assert.equal(residentRequests(state).length, 3);
  assert.ok(3 * MATERIALS.wood.price * .4 < jobReward(createLife(), 'flowers', .5) * 4 * .01);
});

test('requests rotate only after four completed jobs or adventures, including the year boundary, with no penalty or refill exploits', () => {
  let state = socialTown();
  const initial = structuredClone(state.community.requests);
  state = transact(state, { type: 'talk', id: initial.items[0].resident });
  const points = Object.fromEntries(townResidents(state).map((r) => [r.id, residentFriendship(state, r.id).points]));
  for (let i = 0; i < 3; i++) state = nextDay(state);
  assert.equal(state.community.requests.cycle, initial.cycle);
  assert.deepEqual(state.community.requests.items.map((item) => item.kind), initial.items.map((item) => item.kind));
  state = transact(state, { type: 'adventure', loot: [], floor: 1, hp: 100 });
  assert.equal(state.community.requests.cycle, initial.cycle + 1);
  assert.ok(state.community.requests.items.every((item) => !item.claimed));
  for (const r of townResidents(state)) assert.equal(residentFriendship(state, r.id).points, points[r.id]);
  state.jobs = 27;
  state.adventures = 0;
  state = nextDay(state);
  assert.equal(state.community.requests.cycle, 7);
  assert.equal(residentRequests(state)[0].remaining, 4);
});

test('talking once per day and each new favorite kind increase friendship; moving, storing, repeating and expiring never lower it', () => {
  let state = createLife();
  state.land = ['0,0', '1,0', '2,0', '3,0', '4,0', '5,0'];
  state.chest = { plant: 10 };
  state = transact(state, { type: 'talk', id: 'lila' });
  assert.equal(residentFriendship(state, 'lila').points, 1);
  assert.deepEqual(transact(state, { type: 'talk', id: 'lila' }), state);
  state = nextDay(state);
  state = transact(state, { type: 'talk', id: 'lila' });
  assert.equal(residentFriendship(state, 'lila').points, 2);
  state = transact(state, { type: 'build', recipe: 'flower', x: 1, y: 0 });
  assert.equal(residentFriendship(state, 'lila').points, 3);
  state = transact(state, { type: 'remove', id: state.buildings[0].id });
  state = transact(state, { type: 'build', recipe: 'flower', x: 2, y: 0 });
  state = transact(state, { type: 'editBuilding', id: state.buildings[0].id, x: 3 });
  assert.equal(residentFriendship(state, 'lila').points, 3);
  assert.throws(() => transact(state, { type: 'talk', id: 'ruri' }));
  assert.deepEqual(validateSave(state), state);
});

test('favorite interior furniture earns one point per kind, even after storing and placing it again', () => {
  let state = socialTown();
  const home = state.buildings.find((b) => b.kind === 'home');
  state.furniture = { flowers: 1 };
  const before = residentFriendship(state, 'lila').points;
  state = transact(state, { type: 'interior', buildingId: home.id, operation: 'place', item: 'flowers', x: 0, y: 0, rotation: 0 });
  assert.equal(residentFriendship(state, 'lila').points, before + 1);
  const piece = state.buildings.find((b) => b.id === home.id).interior.furniture[0];
  state = transact(state, { type: 'interior', buildingId: home.id, operation: 'store', id: piece.id });
  state = transact(state, { type: 'interior', buildingId: home.id, operation: 'place', item: 'flowers', x: 0, y: 0, rotation: 0 });
  assert.equal(residentFriendship(state, 'lila').points, before + 1);
  assert.deepEqual(validateSave(state), state);
});

test('friendship caps at five hearts, expands dialogue, unlocks one buildable souvenir per resident and keeps it after reload', () => {
  let state = socialTown();
  const hello = residentComment(RESIDENTS[0], state);
  for (const resident of RESIDENTS) assert.equal(recipeUnlocked(state, RECIPES[resident.gift]), false);
  for (let day = 0; day < 25; day++) {
    for (const resident of RESIDENTS) state = transact(state, { type: 'talk', id: resident.id });
    state = nextDay(state);
  }
  assert.notEqual(residentComment(RESIDENTS[0], state), hello);
  for (const resident of RESIDENTS) {
    assert.equal(residentFriendship(state, resident.id).points, 20);
    assert.equal(residentFriendship(state, resident.id).hearts, 5);
    assert.equal(state.collection.filter((id) => id === `residentGift:${resident.id}`).length, 1);
    assert.equal(recipeUnlocked(state, RECIPES[resident.gift]), true);
    state = transact(state, { type: 'build', recipe: resident.gift, x: RESIDENTS.indexOf(resident), y: 9 });
  }
  assert.deepEqual(validateSave(state), state);
});

test('resident count and friendship earn lasting, selectable titles', () => {
  let state = socialTown();
  assert.ok(achievements(state).find((item) => item.id === 'neighbors').earned);
  assert.equal(achievements(state).find((item) => item.id === 'popular').earned, false);
  for (let i = 0; i < 5; i++) state.community.friends[RESIDENTS[i].id].points = 12;
  state = transact(state, { type: 'rest' });
  assert.ok(achievements(state).find((item) => item.id === 'popular').earned);
  state = transact(state, { type: 'chooseTitle', id: 'popular' });
  assert.ok(validateSave(state).collection.includes('title:popular'));
});

test('v1 and v2 without social data preserve the original residents and ledger; malformed social saves are rejected', () => {
  const old = createLife(9);
  old.collection = ['resident:lila', 'resident:sora', 'resident:moka', 'achievement:town'];
  assert.deepEqual(validateSave(old), old);
  assert.equal(validateSave({ ...old, version: 1 }).version, 2);
  const next = transact(old, { type: 'talk', id: 'lila' });
  assert.deepEqual(old.collection, ['resident:lila', 'resident:sora', 'resident:moka', 'achievement:town']);
  assert.ok(old.collection.every((id) => next.collection.includes(id)));
  assert.equal(next.version, 2);
  assert.equal(townResidents(next).length, 3);
  for (const corrupt of [
    (s) => s.community.count = 9,
    (s) => s.community.count = 2,
    (s) => s.community.friends.lila.points = 21,
    (s) => s.community.friends.lila.points = -1,
    (s) => s.community.friends.lila.talked = 100,
    (s) => s.community.friends.lila.likes = ['fake'],
    (s) => s.community.requests.items.push(s.community.requests.items[0]),
    (s) => s.community.requests.items[0].kind = 'fake',
    (s) => s.community.requests.items[0].resident = 'ruri',
    (s) => s.community.requests.cycle = 100,
  ]) {
    const broken = structuredClone(next);
    corrupt(broken);
    assert.throws(() => validateSave(broken));
    assert.deepEqual(validateSave(next), next);
  }
});

test('all eight resident homes and expanded gardens avoid shops, player land and each other; cached paths refresh on arrival', () => {
  const state = socialTown();
  const occupied = new Set();
  const publicPlaces = PLACES.filter((p) => !['gate', 'sign'].includes(p.type)).flatMap((p) => buildingCells({ ...p, w: 2, h: 2, rotation: 0 }));
  const playerLand = new Set([0, 18].flatMap((offset) => Array.from({ length: 120 }, (_, i) => `${8 + i % 12},${10 + offset + Math.floor(i / 12)}`)));
  for (const [index] of RESIDENTS.entries()) {
    for (const cell of residentLand(index, 100).map(([x, y]) => `${x},${y}`)) {
      assert.equal(occupied.has(cell), false);
      assert.equal(playerLand.has(cell), false);
      assert.equal(publicPlaces.includes(cell), false);
      occupied.add(cell);
    }
  }
  const blocked = townObstacles(state, RESIDENTS.map((r) => r.home));
  for (let tick = 0; tick < 400; tick++) {
    for (const resident of residentScene(state, tick / 4)) {
      for (const point of [resident, resident.companion]) assert.equal(blocked.has(`${Math.floor(point.x)},${Math.floor(point.y)}`), false);
    }
  }
  const small = createLife();
  const before = townRoute(small, RESIDENTS.slice(0, 3).map((r) => r.home), [0.5, 11.5], [4.5, 11.5]);
  const after = townRoute(small, RESIDENTS.map((r) => r.home), [0.5, 11.5], [4.5, 11.5]);
  const obstacles = townObstacles(small, RESIDENTS.map((r) => r.home));
  assert.notDeepEqual(after, before);
  assert.ok(after.every(([x, y]) => !obstacles.has(`${Math.floor(x)},${Math.floor(y)}`)));
});
