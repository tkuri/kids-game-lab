import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANETS, JOBS, MATERIALS } from '../src/data/content.js';
import { createLife, transact, rankIndex, jobReward, petBonus } from '../src/sim/life.js';
import { createJob, stepJob, jobQuality } from '../src/sim/jobs.js';
import { RAINBOW_COLORS, spaceportReady } from '../src/sim/rainbow.js';
import { ACHIEVEMENTS } from '../src/sim/collections.js';
import { validateSave } from '../src/sim/save.js';
import { loadSave, writeSave } from '../src/storage.js';

function travel(game, island) {
  game = stepJob(game, .5, { type: 'island', value: island });
  for (let i = 0; i < 5 && (game.rainbowRoute.length || game.hopRemaining > 0); i++) {
    game = stepJob(game, .5);
  }
  assert.equal(game.island, island);
  return game;
}

function completeRainbow(game) {
  while (game.collected < 7) {
    const island = game.fragments.indexOf(game.colorOrder[game.collected]);
    game = travel(game, island);
  }
  return game;
}

test('rainbow unlocks exactly at platinum and never requires a spaceport', () => {
  assert.equal(PLANETS.rainbow.unlock, 4);
  assert.equal(JOBS.rainbow.seconds, 75);
  for (const earned of [0, 10000000, 29999999]) {
    const state = { ...createLife(), earned };
    assert.ok(rankIndex(earned) < PLANETS.rainbow.unlock);
    assert.throws(() => transact(state, { type: 'visit', planet: 'rainbow' }));
    assert.throws(() => transact(state, { type: 'job', job: 'rainbow', quality: 1 }));
  }
  const state = { ...createLife(), earned: 30000000 };
  assert.equal(spaceportReady(state), false);
  assert.ok(transact(state, { type: 'visit', planet: 'rainbow' }).collection.includes('planet:rainbow'));
  assert.equal(transact(state, { type: 'job', job: 'rainbow', quality: 1 }).chest.rainbow, 1);
  assert.equal(spaceportReady({ ...state, buildings: [{ recipe: 'spaceport' }] }), true);
});

test('colors must be collected in order, wrong colors never subtract score or combo', () => {
  let game = createJob('rainbow', 42);
  const original = structuredClone(game);
  const wrong = [1, 3, 5, 7].find((island) => game.fragments[island] !== null && game.fragments[island] !== game.colorOrder[0]);
  game = travel(game, wrong);
  assert.match(game.message, /ちがう色だよ/);
  assert.equal(game.success, 0);
  assert.equal(game.mistakes, 0);
  assert.equal(game.collected, 0);
  assert.notEqual(game.fragments[wrong], null);
  game = travel(game, game.fragments.indexOf(game.colorOrder[0]));
  assert.equal(game.success, 1);
  assert.equal(game.combo, 1);
  const before = game.success;
  const anotherWrong = game.fragments.findIndex((color, island) => {
    const distance = Math.abs(island % 3 - game.island % 3) + Math.abs(Math.floor(island / 3) - Math.floor(game.island / 3));
    return distance === 1 && color !== null && color !== game.colorOrder[game.collected];
  });
  assert.ok(anotherWrong >= 0);
  game = travel(game, anotherWrong);
  assert.equal(game.success, before);
  assert.equal(game.combo, 1);
  assert.equal(game.mistakes, 0);
  assert.match(game.message, /ちがう色だよ/);
  assert.notEqual(game.fragments[anotherWrong], null);
  assert.deepEqual(original, createJob('rainbow', 42));
});

test('seven colors complete a rainbow, celebrate and produce a new seeded order', () => {
  let game = completeRainbow(createJob('rainbow', 9));
  assert.equal(game.rainbows, 1);
  assert.equal(game.success, 7);
  assert.equal(game.collected, 7);
  assert.match(game.message, /にじが かんせい/);
  assert.ok(game.celebration > 0);
  const seed = game.seed;
  game = stepJob(game, 2);
  assert.equal(game.collected, 0);
  assert.equal(game.rainbows, 1);
  assert.notEqual(game.seed, seed);
  assert.equal(game.fragments.filter((color) => color !== null).length, 7);
  assert.equal(game.fragments[game.island], null);
  assert.equal(new Set(game.colorOrder).size, RAINBOW_COLORS.length);
  game = completeRainbow(game);
  assert.equal(game.rainbows, 2);
  assert.equal(game.success, 14);
});

test('time expiry rejects further movement and collection including the exact final instant', () => {
  const game = createJob('rainbow', 42);
  const ended = stepJob(game, 75, { type: 'island', value: 0 });
  assert.equal(ended.remaining, 0);
  assert.equal(ended.ended, true);
  assert.equal(ended.success, 0);
  assert.equal(ended.island, game.island);
  assert.equal(jobQuality(ended), .5);
  assert.deepEqual(stepJob(ended, 1, { type: 'hop', value: 0 }), ended);
});

test('identical seeds and input reproduce multiple rainbows with reachable fragments', () => {
  for (let seed = 1; seed <= 25; seed++) {
    let first = createJob('rainbow', seed);
    let second = createJob('rainbow', seed);
    for (let round = 0; round < 3; round++) {
      first = stepJob(completeRainbow(first), 2);
      second = stepJob(completeRainbow(second), 2);
      assert.deepEqual(first, second);
      assert.equal(first.rainbows, round + 1);
    }
    assert.equal(jobQuality(first), 1);
  }
  assert.notDeepEqual(createJob('rainbow', 1).fragments, createJob('rainbow', 2).fragments);
});

test('direction movement is bounded, pet support shortens hops, invalid destinations are ignored', () => {
  const state = { ...createLife(), pets: [{ id: 1, species: 'dog', xp: 0 }], activePet: 1 };
  const help = petBonus(state, 'rainbow');
  assert.ok(help > 0);
  const solo = createJob('rainbow', 2);
  const pet = createJob('rainbow', 2, help);
  assert.ok(pet.hopDuration < solo.hopDuration);
  let game = stepJob(solo, 0, { type: 'hop', value: 0 });
  assert.equal(game.island, 1);
  assert.equal(stepJob(game, 0, { type: 'hop', value: 1 }).island, 1);
  game = stepJob(game, .5, { type: 'hop', value: 0 });
  assert.equal(game.island, 1);
  for (const value of [-1, 9, NaN, Infinity, '2', null]) {
    assert.equal(stepJob(game, .5, { type: 'island', value }).island, 1);
  }
  for (const value of [-1, 4, 'map', NaN]) {
    assert.equal(stepJob(game, .5, { type: 'hop', value }).island, 1);
  }
});

test('normal 75-second cash and one crystal are saved atomically and duplicate completion is rejected', () => {
  const state = { ...createLife(42), earned: 30000000 };
  for (const quality of [.5, 1, 1.2]) {
    assert.equal(jobReward(state, 'rainbow', quality), jobReward(state, 'ocean', quality));
    assert.equal(jobReward(state, 'rainbow', quality), 1250000 * quality);
  }
  const action = { type: 'job', job: 'rainbow', quality: 1, expectedJobs: state.jobs };
  const paid = transact(state, action);
  assert.equal(state.chest.rainbow, undefined);
  assert.equal(paid.money, 1250000);
  assert.equal(paid.earned, 31250000);
  assert.equal(paid.chest.rainbow, 1);
  assert.equal(paid.jobs, state.jobs + 1);
  assert.deepEqual(paid.pending, []);
  assert.ok(paid.collection.includes('material:rainbow'));
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  assert.ok(writeSave(storage, paid).ok);
  const loaded = loadSave(storage).state;
  assert.deepEqual(loaded, paid);
  assert.throws(() => transact(loaded, action), /受けとった/);
  assert.equal(loaded.chest.rainbow, 1);
  const sold = transact(loaded, { type: 'sellMaterial', item: 'rainbow', count: 1 });
  assert.equal(sold.money, paid.money + MATERIALS.rainbow.price * .4);
  assert.equal(sold.earned, paid.earned);
});

test('old version 1 and version 2 saves keep their assets without new required fields', () => {
  const old = createLife(42);
  old.chest.rainbow = 2;
  assert.equal(validateSave(old).version, 2);
  assert.deepEqual(validateSave(old), old);
  const v1 = { ...old, version: 1 };
  delete v1.collection;
  delete v1.settings;
  delete v1.walk;
  const migrated = validateSave(v1);
  assert.equal(migrated.version, 2);
  assert.equal(migrated.chest.rainbow, 2);
  assert.equal(migrated.money, old.money);
});

test('all-planets achievement now needs six planets, visiting alone does not count', () => {
  const achievement = ACHIEVEMENTS.find((item) => item.id === 'planets');
  const state = { ...createLife(), earned: 30000000 };
  assert.equal(Object.keys(PLANETS).length, 6);
  assert.match(achievement.hint, /6つ/);
  state.collection = Object.keys(JOBS).filter((id) => id !== 'rainbow').map((id) => `job:${id}`);
  state.collection.push('planet:rainbow');
  assert.equal(achievement.test(state), false);
  const paid = transact(state, { type: 'job', job: 'rainbow', quality: .5 });
  assert.equal(achievement.test(paid), true);
  assert.ok(paid.collection.includes('achievement:planets'));
});
