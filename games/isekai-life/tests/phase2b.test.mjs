import test from 'node:test';
import assert from 'node:assert/strict';
import { createDungeon, generateFloor, stepDungeon, treasureFor, DUNGEON_LEVELS, dungeonUnlock } from '../src/sim/dungeon.js';
import { createLife, transact, suggestLand, treasureMaterial } from '../src/sim/life.js';
import { achievements } from '../src/sim/collections.js';
import { petReaction, petScene } from '../src/sim/pets.js';
import { residentScene, residentLand, RESIDENTS, residentComment } from '../src/sim/residents.js';
import { TREASURES, RANKS, MATERIALS } from '../src/data/content.js';
import { validateSave } from '../src/sim/save.js';

const value = (id) => TREASURES.find((t) => t.id === id).value;

test('all ten difficulties have monotone strength, enemy counts, rarity and treasure value within proposal bands', () => {
  const bands = [[100000, 300000], [300000, 600000], [500000, 1000000], [800000, 1500000], [1000000, 2500000], [2000000, 5000000], [2000000, 5000000], [2000000, 5000000], [2000000, 5000000], [5000000, Infinity]];
  for (let floor = 1; floor <= 5; floor++) {
    for (let roll = 0; roll <= 100; roll++) {
      let previous = 0;
      for (let level = 1; level <= 10; level++) {
        const reward = value(treasureFor(level, floor, roll / 100));
        assert.ok(reward >= previous);
        assert.ok(reward >= bands[level - 1][0] && reward <= bands[level - 1][1]);
        assert.ok(reward >= value(treasureFor(level, 1, roll / 100)));
        previous = reward;
      }
    }
  }
  for (let level = 2; level <= 10; level++) {
    assert.ok(DUNGEON_LEVELS[level - 1].hp > DUNGEON_LEVELS[level - 2].hp);
    assert.ok(DUNGEON_LEVELS[level - 1].damage > DUNGEON_LEVELS[level - 2].damage);
    assert.ok(generateFloor(42, level, 1)[0].enemies.length >= generateFloor(42, level - 1, 1)[0].enemies.length);
  }
  for (const kind of ['cave', 'forest']) {
    for (let seed = 1; seed <= 50; seed++) {
      for (let level = 2; level <= 10; level++) {
        const easier = generateFloor(seed, level - 1, 1, kind);
        const harder = generateFloor(seed, level, 1, kind);
        for (let room = 0; room < 4; room++) {
          assert.ok(value(harder[room].reward) >= value(easier[room].reward));
          harder[room].chests.forEach((c, i) => assert.ok(value(c.loot) >= value(easier[room].chests[i].loot)));
        }
      }
    }
  }
  assert.deepEqual(Array.from({ length: 10 }, (_, i) => dungeonUnlock(i + 1)), [0, 0, 0, 0, 0, 3, 3, 4, 4, 5]);
  for (const level of [0, 11, 1.5, NaN]) assert.throws(() => createDungeon(42, level));
});

test('forest seeds replay, mud slows walking but not dodges, and high-level visible enemies approach', () => {
  const forest = createDungeon(42, 6, 'stick', 100, 0, 'forest');
  assert.deepEqual(forest, createDungeon(42, 6, 'stick', 100, 0, 'forest'));
  assert.notDeepEqual(forest.rooms, createDungeon(42, 6).rooms);
  forest.player = { ...forest.player, x: 6, y: 5 };
  forest.rooms[0].enemies = [];
  const muddy = stepDungeon(forest, .1, { x: 1 });
  const dry = structuredClone(forest);
  dry.rooms[0].mud = [];
  assert.ok(muddy.player.x < stepDungeon(dry, .1, { x: 1 }).player.x);
  assert.equal(stepDungeon(forest, .1, { x: 1, dodge: true }).player.x, stepDungeon(dry, .1, { x: 1, dodge: true }).player.x);
  const smart = createDungeon(42, 6);
  smart.rooms[0].pillars = [];
  smart.rooms[0].enemies = [{ ...smart.rooms[0].enemies[0], x: 7, y: 6, timer: 1 }];
  assert.ok(stepDungeon(smart, .1).rooms[0].enemies[0].x < 7);
});

test('switch unlocks a noncombat chest exactly once; only visible monsters are recorded and return is safe', () => {
  let game = createDungeon(42, 1, 'stick', 100, 0, 'forest');
  const hp = game.rooms[0].enemies.map((e) => e.hp);
  game.player.x = 3;
  game.player.y = 2;
  game = stepDungeon(game, 0, { action: true });
  assert.equal(game.loot.length, 0);
  game.player.y = 9;
  game = stepDungeon(game, 0, { action: true });
  assert.equal(game.rooms[0].chests[0].locked, false);
  game.player.y = 2;
  game = stepDungeon(game, 0, { action: true });
  game = stepDungeon(game, 0, { action: true });
  assert.deepEqual(game.loot, ['sapphire']);
  assert.deepEqual(game.rooms[0].enemies.map((e) => e.hp), hp);
  const state = transact(createLife(), { type: 'adventure', loot: game.loot, floor: 1, hp: 100, kind: game.kind, seen: game.seen, cacheFound: game.cacheFound });
  assert.ok(state.collection.includes('treasure:sapphire'));
  assert.ok(state.collection.includes('cache:forest'));
  assert.equal(createDungeon(99, 10, 'stick', 100, 0, 'forest', false).rooms[0].chests.length, 0);
  const unseen = createDungeon(42);
  unseen.rooms[0].enemies.forEach((e) => { e.x = 14; e.y = 10; });
  assert.deepEqual(stepDungeon(unseen, 0).seen, []);
});

test('ordinary drops stay small; clearing the third room creates exactly one difficulty-scaled great chest', () => {
  for (const level of [1, 5, 10]) {
    let game = createDungeon(42, level, 'sword');
    game.room = 2;
    game.rooms[2].pillars = [];
    game.rooms[2].enemies.forEach((e) => { e.x = 4; e.y = 6; e.hp = 2; });
    game = stepDungeon(game, 0, { attack: true });
    const boxes = game.rooms[2].chests;
    assert.equal(boxes.length, game.rooms[2].enemies.length + 1);
    assert.ok(boxes.slice(0, -1).every((c) => value(c.loot) <= 80000));
    assert.equal(boxes.at(-1).loot, game.rooms[2].reward);
    assert.equal(stepDungeon(game, 1, { attack: true }).rooms[2].chests.length, boxes.length);
    assert.deepEqual(game.seen, ['mote']);
  }
});

test('treasures sell or turn into remembered materials, build decorations, refund on removal and survive saves', () => {
  for (const treasure of TREASURES) {
    const initial = transact(createLife(), { type: 'adventure', loot: [treasure.id], floor: 1, hp: 100, seen: ['slime'] });
    const sold = transact(initial, { type: 'sellTreasure', item: treasure.id });
    const crafted = transact(initial, { type: 'sellTreasure', item: treasure.id, craft: true });
    assert.equal(sold.money, treasure.value);
    assert.equal(crafted.money, 0);
    assert.equal(crafted.treasures.length, 0);
    const material = treasureMaterial(treasure.value, treasure.id);
    assert.ok(crafted.chest[material.id] * MATERIALS[material.id].price * .4 <= treasure.value);
    assert.ok(crafted.collection.includes(`material:${material.id}`));
    assert.deepEqual(validateSave(crafted), crafted);
    assert.throws(() => transact(crafted, { type: 'sellTreasure', item: treasure.id }));
  }
  let state = createLife();
  state.land = suggestLand(state, 20);
  state.treasures = ['ruby'];
  state = transact(state, { type: 'sellTreasure', item: 'ruby', craft: true });
  state = transact(state, { type: 'build', recipe: 'gem', x: 1, y: 0 });
  state = transact(state, { type: 'remove', id: state.buildings[0].id });
  assert.equal(state.chest.crystal, 1);
  state.chest = { wood: 8, plant: 2 };
  state = transact(state, { type: 'build', recipe: 'petHouse', x: 1, y: 0 });
  assert.deepEqual(validateSave(state), state);
  state = transact(state, { type: 'remove', id: state.buildings[0].id });
  assert.deepEqual(state.chest, { wood: 8, plant: 2 });
});

test('duplicate pets cap friendship, reactions grow, and caring never silently switches the companion', () => {
  let state = { ...createLife(42), money: 1000000 };
  state = transact(state, { type: 'gacha' });
  const first = { ...state.pets[0] };
  state.seed = 42;
  state.pets[0].xp = 299;
  state = transact(state, { type: 'gacha' });
  assert.equal(state.pets.length, 1);
  assert.equal(state.pets[0].xp, 300);
  assert.notEqual(petReaction(first, 'toy'), petReaction(state.pets[0], 'toy'));
  state.pets.push({ id: state.nextId++, species: 'rabbit', xp: 0, name: 'もち' });
  const other = state.pets[1].id;
  state.food.bread = 1;
  state = transact(state, { type: 'petCare', id: other, care: 'feed', item: 'bread' });
  assert.equal(state.activePet, first.id);
  assert.equal(state.pets[1].xp, 1);
  assert.equal(state.food.bread, 0);
  assert.throws(() => transact(state, { type: 'petCare', id: other, care: 'feed', item: 'bread' }));
  state = transact(state, { type: 'pet', id: other, name: 'おもち' });
  assert.equal(state.activePet, first.id);
  state = transact(state, { type: 'pet', id: other });
  assert.equal(state.activePet, other);
});

test('pets use player parks and houses when resting, and follow when moving', () => {
  const state = { ...createLife(), pets: [{ id: 1, species: 'dog', name: 'ぽち', xp: 12 }], activePet: 1 };
  state.buildings = [{ recipe: 'petHouse', x: 2, y: 2 }];
  const resting = petScene(state, 15, { x: 12, y: 8 });
  assert.equal(resting[0].activity, 'おうちでのんびり');
  assert.ok(Math.abs(resting[0].y - 12.5) < 1);
  assert.equal(petScene(state, 15, { x: 12, y: 8 }, true)[0].activity, 'いっしょにおさんぽ');
});

test('residents prefer facilities matching their personality, grow their own parcels, and never buy reservation', () => {
  const state = { ...createLife(42), jobs: 24 };
  state.buildings = [{ id: 1, recipe: 'flower', name: '花畑', x: 0, y: 1, w: 1, h: 1 }, { id: 2, recipe: 'cafe', name: 'カフェ', x: 2, y: 1, w: 2, h: 2 }, { id: 3, recipe: 'park', name: '公園', x: 5, y: 1, w: 3, h: 3 }];
  const visits = new Set();
  const activities = new Set();
  for (let time = 0; time < 120; time++) {
    for (const resident of residentScene(state, time)) {
      if (resident.visiting) visits.add(`${resident.id}:${resident.visiting}`);
      activities.add(resident.activity);
    }
  }
  assert.ok(visits.has('lila:1') && visits.has('sora:2') && visits.has('moka:3'));
  assert.ok(activities.has('ゲートから星へお仕事'));
  assert.match(residentComment(RESIDENTS[0], state), /花畑/);
  for (const progress of [0, 3, 12, 10000]) {
    for (let i = 0; i < 3; i++) {
      assert.ok(residentLand(i, progress).length <= 6);
      for (const [x, y] of residentLand(i, progress)) assert.ok(!(x >= 8 && x < 20 && y >= 10 && y < 20));
    }
  }
  assert.deepEqual(state.land, []);
});

test('achievements respect boundaries, cannot unlock titles early, and persist after removing a home', () => {
  const initial = createLife();
  assert.ok(achievements(initial).every((a) => !a.earned));
  assert.throws(() => transact(initial, { type: 'chooseTitle', id: 'home' }));
  let state = transact(initial, { type: 'job', job: 'bakery', quality: 1 });
  assert.equal(achievements(state).find((a) => a.id === 'earn40').earned, true);
  state = transact(state, { type: 'chooseTitle', id: 'earn40' });
  state.land = suggestLand(state, 20);
  state.chest = { wood: 44, stone: 6 };
  state = transact(state, { type: 'build', recipe: 'house', x: 1, y: 1 });
  state = transact(state, { type: 'remove', id: state.buildings[0].id });
  assert.equal(achievements(state).find((a) => a.id === 'home').earned, true);
  assert.deepEqual(validateSave(state), state);
  assert.equal(achievements({ ...initial, earned: 399999 }).find((a) => a.id === 'earn40').earned, false);
  assert.equal(achievements({ ...initial, deepest: 5 }).find((a) => a.id === 'dungeon').earned, false);
  const cleared = transact(initial, { type: 'adventure', loot: [], floor: 5, hp: 50, kind: 'forest', level: 10, completed: true });
  assert.equal(achievements(cleared).find((a) => a.id === 'dungeon').earned, true);
  const failed = transact(initial, { type: 'adventure', loot: [], floor: 5, hp: 0, kind: 'forest', level: 10, completed: true, failed: true });
  assert.equal(achievements(failed).find((a) => a.id === 'dungeon').earned, false);
  for (const threshold of [RANKS[3][1] - 1, RANKS[3][1]]) assert.equal(threshold >= RANKS[dungeonUnlock(6)][1], threshold === RANKS[3][1]);
});
