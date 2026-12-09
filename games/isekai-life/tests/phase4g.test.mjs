import test from 'node:test';
import assert from 'node:assert/strict';
import { createDungeon, generateFloor, stepDungeon, dungeonUnlock, dungeonVisible, lightFloorState, treasureFor } from '../src/sim/dungeon.js';
import { TREASURES, MATERIALS } from '../src/data/content.js';
import { createLife, transact, rankIndex, treasureMaterial } from '../src/sim/life.js';
import { validateSave } from '../src/sim/save.js';
import { achievements } from '../src/sim/collections.js';

const value = (id) => TREASURES.find((treasure) => treasure.id === id).value;
const ruins = (seed = 42, level = 6, help = 0) => createDungeon(seed, level, 'sword', 100, help, 'ruins');
const at = (game, x, y) => ({ ...game, player: { ...game.player, x, y } });
const actAt = (game, x, y) => stepDungeon(at(game, x, y), 0, { action: true });

test('ruins unlock at exactly gold, retain difficulty rank limits, and have no farmable entry cache', () => {
  for (const earned of [0, 9999999, 10000000, 29999999, 30000000, 100000000]) {
    assert.equal(rankIndex(earned) >= dungeonUnlock(1, 'ruins'), earned >= 10000000);
    assert.equal(rankIndex(earned) >= dungeonUnlock(8, 'ruins'), earned >= 30000000);
    assert.equal(rankIndex(earned) >= dungeonUnlock(10, 'ruins'), earned >= 100000000);
  }
  for (const entry of [false, true]) {
    const game = createDungeon(42, 6, 'stick', 100, 0, 'ruins', entry);
    assert.equal(game.rooms[0].chests.length, 0);
    assert.ok(game.rooms[0].switch);
    assert.ok(game.rooms[0].key);
  }
});

test('matching switch and key both required at door; walking and dodging cannot pass closed wall', () => {
  let game = ruins();
  const original = structuredClone(game);
  assert.equal(actAt(game, 7, 6).rooms[0].door.open, false);
  const key = game.rooms[0].key;
  const keyOnly = actAt(game, key.x, key.y);
  assert.equal(keyOnly.rooms[0].key.taken, true);
  assert.equal(actAt(keyOnly, 7, 6).rooms[0].door.open, false);
  game = actAt(game, 3, 9);
  assert.equal(game.rooms[0].switch.on, true);
  assert.equal(actAt(game, 7, 6).rooms[0].door.open, false);
  game = actAt(game, key.x, key.y);
  game = actAt(game, 7, 6);
  assert.equal(game.rooms[0].door.open, true);
  assert.deepEqual(original, ruins());
  for (const y of [1, 4, 6, 9, 11]) {
    const blocked = stepDungeon(at(original, 6.8, y), .5, { x: 1, dodge: true });
    assert.ok(blocked.player.x < 7.5);
  }
  assert.ok(stepDungeon(at(game, 6.8, 6), .5, { x: 1, dodge: true }).player.x > 8.6);
  assert.ok(stepDungeon(at(game, 6.8, 2), .5, { x: 1 }).player.x < 7.5);
  assert.equal(actAt(game, 7, 6).rooms[0].door.open, true);
});

test('light rhythm is deterministic; crossing, waiting on disappearing floor and dodges safely return to room entry', () => {
  let game = ruins();
  game.room = 1;
  game.rooms[1].enemies = [];
  game.rooms[1].lightFloor.offset = 0;
  game.loot = ['skyFeather'];
  assert.equal(lightFloorState(game).solid, true);
  assert.equal(lightFloorState({ ...game, time: 2.6 }).solid, false);
  assert.equal(lightFloorState({ ...game, time: 4 }).solid, true);
  const crossed = stepDungeon(at(game, 6.5, 6), .7, { x: 1 });
  assert.ok(crossed.player.x > 9);
  assert.equal(crossed.falls, undefined);
  for (const [time, x, dt, input] of [[2.7, 6.8, .2, { x: 1 }], [2.5, 8, .2, {}], [2.7, 6, .4, { x: 1, dodge: true }]]) {
    const fallen = stepDungeon({ ...at(game, x, 6), time }, dt, input);
    assert.deepEqual([fallen.room, fallen.player.x, fallen.player.y], [1, 2, 6]);
    assert.equal(fallen.player.hp, 100);
    assert.deepEqual(fallen.loot, ['skyFeather']);
    assert.equal(fallen.falls, 1);
    assert.equal(fallen.failed, false);
    assert.match(fallen.message, /くも/);
  }
});

test('each floor has at most one rare secret; only its wall opens it and chest cannot be duplicated', () => {
  let secrets = 0;
  for (let seed = 1; seed <= 100; seed++) {
    for (let floor = 1; floor <= 5; floor++) {
      const rooms = generateFloor(seed, 6, floor, 'ruins');
      const game = { ...ruins(seed), rooms, floor, room: 1, time: 0 };
      rooms[1].lightFloor.offset = 0;
      const opened = actAt(game, 8, 2);
      assert.equal(opened.room, rooms[3].exists ? 3 : 1);
      assert.equal(rooms.filter((room) => room.secret && room.exists).length, rooms[3].exists ? 1 : 0);
      assert.equal(actAt(game, 3, 2).room, 1);
      if (rooms[3].exists) {
        secrets++;
        assert.equal(actAt(opened, 14, 6).floor, floor);
        assert.equal(actAt(opened, 14, 6).room, 3);
        opened.player.hp = 21;
        let found = actAt(opened, 9, 5);
        assert.equal(found.loot.length, 1);
        assert.equal(found.player.hp, 100);
        found.player.hp = 80;
        found = actAt(found, 9, 5);
        assert.equal(found.loot.length, 1);
        assert.equal(found.player.hp, 80);
        found = actAt(found, 8, 10);
        assert.deepEqual([found.room, found.player.x, found.player.y], [1, 6, 3]);
      } else assert.equal(rooms[3].chests.length, 0);
    }
  }
  assert.ok(secrets > 70 && secrets < 150, `secret count ${secrets}/500`);
});

test('guardian warns before fixed-direction dash, must be calmed, gives exactly one big chest and permits completion', () => {
  let game = ruins(42, 1);
  game.floor = 5;
  game.rooms = generateFloor(42, 1, 5, 'ruins');
  game.room = 2;
  assert.equal(game.rooms[2].enemies.length, 1);
  assert.equal(game.rooms[2].enemies[0].species, 'guardian');
  assert.equal(actAt(game, 14, 6).ended, false);
  game = at(game, 6, 6);
  game.rooms[2].enemies[0].timer = 0;
  game = stepDungeon(game, .05);
  assert.equal(game.rooms[2].enemies[0].phase, 'warn');
  assert.equal(game.rooms[2].enemies[0].timer, 1.1);
  const direction = game.rooms[2].enemies[0].dx;
  game = stepDungeon(at(game, 3, 9), .5);
  assert.equal(game.rooms[2].enemies[0].dx, direction);
  assert.equal(game.rooms[2].enemies[0].phase, 'warn');
  const hp = game.rooms[2].enemies[0].hp;
  const guarded = at(game, game.rooms[2].enemies[0].x - 1, game.rooms[2].enemies[0].y);
  guarded.invulnerable = 100;
  assert.equal(stepDungeon(guarded, 0, { attack: true }).rooms[2].enemies[0].hp, hp);
  game.invulnerable = 100;
  for (let i = 0; i < 200 && game.rooms[2].enemies[0].hp > 0; i++) {
    const enemy = game.rooms[2].enemies[0];
    const side = enemy.x > 3 ? -1 : 1;
    game = at(game, enemy.x + side, enemy.y);
    game.player.facingX = -side;
    game.player.facingY = 0;
    game = stepDungeon(game, .36, { attack: true, dodge: true });
  }
  assert.ok(game.rooms[2].enemies[0].hp <= 0);
  assert.match(game.message, /おとなしく/);
  assert.equal(game.rooms[2].chests.length, 2);
  game = actAt(game, 12, 3);
  const count = game.loot.length;
  game = actAt(game, 12, 3);
  assert.equal(game.loot.length, count);
  assert.equal(stepDungeon(game, 1, { attack: true }).rooms[2].chests.length, 2);
  game = actAt(game, 14, 6);
  assert.equal(game.completed, true);
  assert.deepEqual(stepDungeon(game, 1, { action: true }), game);
});

test('ruins great chest is reserved for guardian, while earlier floors only give small creature tokens', () => {
  for (let floor = 1; floor <= 4; floor++) {
    let game = ruins();
    game.floor = floor;
    game.rooms = generateFloor(game.seed, game.level, floor, 'ruins');
    game.room = 2;
    game.rooms[2].pillars = [];
    game.rooms[2].enemies.forEach((enemy) => {
      enemy.x = 4;
      enemy.y = 6;
      enemy.hp = 2;
    });
    game = stepDungeon(game, 0, { attack: true });
    assert.equal(game.rooms[2].chests.length, game.rooms[2].enemies.length);
    assert.ok(game.rooms[2].chests.every((chest) => chest.loot === 'smallGem'));
    assert.equal(game.rooms[2].rewardSpawned, undefined);
  }
});

test('all difficulties and floors preserve price bands and monotone seeded big rewards regardless of enemy count', () => {
  const bands = [[100000, 300000], [300000, 600000], [500000, 1000000], [800000, 1500000], [1000000, 2500000], [2000000, 5000000], [2000000, 5000000], [2000000, 5000000], [2000000, 5000000], [5000000, Infinity]];
  const found = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    for (let floor = 1; floor <= 5; floor++) {
      let previous;
      let previousPayout = 0;
      for (let level = 1; level <= 10; level++) {
        const rooms = generateFloor(seed, level, floor, 'ruins');
        assert.deepEqual(rooms, generateFloor(seed, level, floor, 'ruins'));
        const payout = rooms.reduce((sum, room) => sum + room.enemies.length * value('smallGem') + room.chests.reduce((total, chest) => total + value(chest.loot), 0), 0) + (floor === 5 ? value(rooms[2].reward) : 0);
        assert.ok(payout >= previousPayout);
        previousPayout = payout;
        for (const [index, room] of rooms.entries()) {
          for (const reward of [room.reward]) {
            found.add(reward);
            assert.ok(value(reward) >= bands[level - 1][0] && value(reward) <= bands[level - 1][1]);
          }
          if (previous) {
            assert.ok(value(room.reward) >= value(previous[index].reward));
            assert.deepEqual(room.key, previous[index].key);
            assert.deepEqual(room.lightFloor, previous[index].lightFloor);
            assert.equal(room.exists, previous[index].exists);
            room.chests.forEach((chest, j) => assert.ok(value(chest.loot) >= value(previous[index].chests[j].loot)));
          }
        }
        previous = rooms;
      }
    }
  }
  for (const id of ['skyFeather', 'windBell', 'skyHeart']) assert.ok(found.has(id));
  for (let level = 1; level <= 10; level++) {
    for (let roll = 0; roll <= 100; roll++) {
      for (let floor = 2; floor <= 5; floor++) {
        assert.ok(value(treasureFor(level, floor, roll / 100, 'ruins')) >= value(treasureFor(level, floor - 1, roll / 100, 'ruins')));
      }
    }
  }
});

test('ruins treasures register, sell or craft exclusively, and new observations and clears survive v2 saves', () => {
  for (const id of ['skyFeather', 'windBell', 'skyHeart']) {
    const before = transact(createLife(), { type: 'adventure', loot: [id], floor: 5, hp: 100, seen: ['pebble', 'windling', 'guardian'], completed: true, kind: 'ruins', level: 10 });
    assert.ok(before.collection.includes(`treasure:${id}`));
    for (const species of ['pebble', 'windling', 'guardian']) assert.ok(before.collection.includes(`monster:${species}`));
    assert.ok(achievements(before).find((item) => item.id === 'dungeon').earned);
    const sold = transact(before, { type: 'sellTreasure', item: id });
    assert.equal(sold.money, value(id));
    assert.equal(sold.earned, value(id));
    const crafted = transact(before, { type: 'sellTreasure', item: id, craft: true });
    const material = treasureMaterial(value(id), id);
    assert.equal(crafted.chest[material.id], material.count);
    assert.ok(material.count * MATERIALS[material.id].price * .4 < value(id));
    assert.equal(crafted.earned, 0);
    assert.equal(crafted.money, 0);
    assert.throws(() => transact(crafted, { type: 'sellTreasure', item: id }));
    assert.throws(() => transact(sold, { type: 'sellTreasure', item: id, craft: true }));
    for (const state of [before, sold, crafted]) assert.deepEqual(validateSave(state), state);
  }
  const old = createLife(71);
  old.collection = ['cache:forest', 'clear:cave:10', 'treasure:ruby'];
  assert.equal(old.version, 2);
  assert.deepEqual(validateSave(old), old);
  const result = { type: 'adventure', expectedAdventures: 0, loot: ['skyHeart'], floor: 5, hp: 100 };
  const received = transact(old, result);
  assert.throws(() => transact(received, result));
  const v1 = { ...old, version: 1 };
  delete v1.walk;
  delete v1.settings;
  assert.equal(validateSave(v1).version, 2);
});

test('companion hints nearby visible keys, fights only visible enemies, and cannot see behind doors or pillars', () => {
  const alone = ruins();
  assert.equal(stepDungeon(alone, .01).keyHint, null);
  let game = ruins(42, 6, .05);
  const key = game.rooms[0].key;
  assert.deepEqual(stepDungeon(game, .01).keyHint, { x: key.x, y: key.y });
  assert.equal(stepDungeon(at(game, 6, 10), .01).keyHint, null);
  assert.equal(stepDungeon(actAt(game, key.x, key.y), .01).keyHint, null);
  const room = game.rooms[0];
  const keyHidden = structuredClone(game);
  keyHidden.rooms[0].pillars = [{ x: 3, y: 4.5 }];
  assert.equal(stepDungeon(at(keyHidden, 3, 6), .01).keyHint, null);
  room.enemies = [{ ...room.enemies[0], x: 9, y: 6, timer: 0 }];
  game = at(game, 6, 6);
  const hidden = stepDungeon(game, .1, { attack: true });
  assert.equal(hidden.rooms[0].enemies[0].hp, room.enemies[0].hp);
  assert.equal(hidden.rooms[0].enemies[0].phase, 'wander');
  assert.deepEqual(hidden.seen, []);
  room.door.open = true;
  const seen = stepDungeon(game, .1);
  assert.ok(seen.rooms[0].enemies[0].hp < room.enemies[0].hp);
  assert.equal(dungeonVisible({ ...room, pillars: [{ x: 7.5, y: 6 }] }, game.player, room.enemies[0]), false);
});

test('unobserved player changes cannot alter AI movement, other rooms stay frozen, and input replay is exact', () => {
  let game = ruins(73, 8);
  const first = at(game, 2, 2);
  const second = at(game, 2, 10);
  for (const phase of ['wander', 'warn', 'dash', 'rest']) {
    for (const version of [first, second]) {
      version.rooms[0].enemies[0].phase = phase;
      version.rooms[0].enemies[0].timer = 0;
      version.rooms[0].enemies[0].dx = 0;
      version.rooms[0].enemies[0].dy = 1;
    }
    assert.deepEqual(stepDungeon(first, .05).rooms, stepDungeon(second, .05).rooms);
  }
  let replay = structuredClone(game);
  const dormant = structuredClone(game.rooms.slice(1));
  for (let i = 0; i < 100; i++) {
    const input = { x: i % 3 - 1, y: i % 5 === 0 ? 1 : 0, attack: true, action: i % 11 === 0, dodge: i % 23 === 0 };
    game = stepDungeon(game, .05, input);
    replay = stepDungeon(replay, .05, input);
  }
  assert.deepEqual(game, replay);
  assert.deepEqual(game.rooms.slice(1), dormant);
});

test('every seeded ruin spawn is on stone outside pillars, locked partitions and light floors', () => {
  for (let seed = 1; seed <= 30; seed++) {
    for (let floor = 1; floor <= 5; floor++) {
      for (const room of generateFloor(seed, 10, floor, 'ruins')) {
        for (const enemy of room.enemies) {
          assert.ok(room.pillars.every((pillar) => Math.hypot(pillar.x - enemy.x, pillar.y - enemy.y) > .8));
          assert.ok(enemy.x > 9.6);
        }
      }
    }
  }
});
