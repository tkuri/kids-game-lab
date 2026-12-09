import test from 'node:test';
import assert from 'node:assert/strict';
import { landmarkTown } from './phase4c-fixture.mjs';
import { transact } from '../src/sim/life.js';
import { FESTIVALS, festivalStatus } from '../src/sim/festivals.js';
import { residentRequests } from '../src/sim/resident-social.js';
import { importSave } from '../src/sim/save.js';
import { writeSave, loadSave, restoreBackup } from '../src/storage.js';

test('南地区だけの施設でも全7祭りを開催でき、報酬・履歴・新施設の好みが保存される', () => {
  const fixture = landmarkTown();
  fixture.land = fixture.land.filter((cell) => Number(cell.split(',')[1]) >= 18);
  fixture.buildings.forEach((building) => { building.y += 18; });
  let state = importSave(JSON.stringify(fixture));
  const before = structuredClone(state);
  for (const id of Object.keys(FESTIVALS)) {
    assert(festivalStatus(state, id).ready, id);
    state = transact(state, { type: 'festival', festival: id });
    assert(festivalStatus(state, id).celebrated, id);
  }
  assert.equal(state.money, before.money);
  assert.equal(state.earned, before.earned);
  assert(state.collection.includes('achievement:events'));
  assert.deepEqual(importSave(JSON.stringify(state)), state);
  const landmarks = landmarkTown(true);
  assert(landmarks.community.friends.sora.likes.includes('station'));
  assert(landmarks.community.friends.moka.likes.includes('aquarium'));
  assert(landmarks.community.friends.lila.likes.includes('mansion'));
});

test('南の3階建て・家具・遺跡のお宝によるおねがいは保存・減築・撤去・バックアップで消失しない', () => {
  let state = landmarkTown(true);
  state = transact(state, { type: 'build', recipe: 'custom', x: 9, y: 21, options: {
    w: 2, h: 2, style: 'japanese', floors: ['wood', 'brick', 'glass'].map((wall) => ({ wall, windows: 2 })),
  } });
  const home = state.buildings.at(-1);
  for (const item of ['bed', 'flowers']) state = transact(state, { type: 'buyFurniture', item, count: 1 });
  state = transact(state, { type: 'deposit' });
  for (const [item, x] of [['bed', 0], ['flowers', 3]]) {
    state = transact(state, { type: 'interior', buildingId: home.id, operation: 'place', item, x, y: 0, rotation: 0 });
  }
  // A tiny gem is the actual path/secret reward in the ruins; valuable relics are not this request.
  state = transact(state, { type: 'adventure', loot: ['smallGem', 'skyFeather'], floor: 1, hp: 100 });
  state.community.requests = { cycle: Math.floor((state.jobs + state.adventures) / 4), items: [
    { resident: 'lila', kind: 'room', claimed: false },
    { resident: 'sora', kind: 'treasure', claimed: false },
  ] };
  assert(residentRequests(state).every((request) => request.ready));
  const memory = new Map();
  const storage = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
  assert(writeSave(storage, state).ok);
  const furnished = structuredClone(state);
  state = loadSave(storage).state;
  assert.deepEqual(state, furnished);
  state = transact(state, { type: 'editBuilding', id: home.id, floors: [{ wall: 'wood', windows: 2 }] });
  assert.deepEqual(state.buildings.at(-1).interior, furnished.buildings.at(-1).interior);
  const reduced = structuredClone(state);
  assert(writeSave(storage, state).ok);
  state = transact(state, { type: 'remove', id: home.id });
  assert.equal(state.furniture.bed, 1);
  assert.equal(state.furniture.flowers, 1);
  assert.deepEqual(state.buildings, landmarkTown(true).buildings);
  assert(writeSave(storage, state).ok);
  assert.deepEqual(loadSave(storage).state, state);
  assert.deepEqual(restoreBackup(storage), reduced);
  assert.deepEqual(loadSave(storage).state, reduced);
  assert.deepEqual(importSave(JSON.stringify(reduced)), reduced);
});
