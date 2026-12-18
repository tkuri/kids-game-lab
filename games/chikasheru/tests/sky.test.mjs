import test from 'node:test';
import assert from 'node:assert/strict';
import { FURNITURE } from '../src/data/catalog.js';
import { createState } from '../src/sim/state.js';
import { createSkyBase, skyReady, expandSky, allBases, baseOfRoom, baseOfItem, placeBase } from '../src/sim/sky.js';
import { canDig, canPlace, canPlaceConnector, placeConnector, exitFloor, findPath, hintAt, placeItem, roomIds, roomSpan } from '../src/sim/base.js';
import { baseLevel, basePoints, baseStats, itemsInRoom, roomCount, roomName, roomPurpose } from '../src/sim/score.js';
import { checkMissions, harvest, plant, sleep } from '../src/sim/progress.js';
import { backupKey, loadSlot, repairState, exportText, importText } from '../src/sim/save.js';

test('そらの きち: 8へやの かぐが すべて おける', () => {
  const s = createState();
  const b = s.sky.base;
  assert.equal(b.kind, 'sky');
  assert.equal(b.grid.length, 4);
  assert.ok(b.grid.every((row) => row.length === 18));
  assert.deepEqual(roomIds(b), [1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008]);
  assert.equal(roomName(s, 1001), 'ごはんを たべる へや');
  assert.equal(roomName(s, 1008), 'そうじゅうしつ');
  assert.equal(roomPurpose(s, 1002).id, 'kitchen');
  assert.deepEqual(itemsInRoom(s, 1004).map((it) => it.id), ['window']);
  assert.equal(b.items.length, 14);
  for (const it of b.items) {
    assert.ok(canPlace(b, FURNITURE[it.id], it.f, it.x, it.y, [it.uid]).ok, it.id);
    assert.ok(b.connectors.every((c) => c.x < it.x || c.x >= it.x + FURNITURE[it.id].w), it.id);
    assert.equal(baseOfItem(s, it.uid), b);
  }
  assert.equal(baseOfRoom(s, 1008), b);
  assert.equal(baseOfRoom(s, 1), s.base);
  assert.equal(placeBase(s, 'sky'), b);
  assert.deepEqual(allBases(s), [s.base, b]);
  assert.ok(!s.inv.walls.includes('cloud'));
  const rooms = Object.values(repairState(s).sky.base.rooms);
  assert.deepEqual(rooms.map((room) => room.wall), [
    'brick', 'stripe_mint', 'dot_lavender', 'cloud', 'wood_panel', 'cream', 'candy', 'starry',
  ]);
});

test('そらの はしご: 3ぼんの どれからでも ぜんぶの へやと まちを いきき できる', () => {
  const b = createSkyBase();
  assert.equal(exitFloor(b), 4);
  assert.equal(b.connectors.length, 3);
  for (const c of b.connectors) {
    assert.deepEqual([c.type, c.fixed, c.top, c.bottom], ['ladder', true, 2, 4]);
    const exit = { f: 4, x: c.x + 0.5 };
    for (const id of roomIds(b)) {
      const span = roomSpan(b, id);
      const room = { f: span.f, x: span.x0 + 1.5 };
      assert.equal(findPath(b, exit, room)?.find((step) => step.ride)?.ride, c.uid);
      assert.equal(findPath(b, room, exit)?.at(-1)?.f, 4);
    }
    assert.equal(findPath(b, { f: 3, x: exit.x }, exit).find((step) => step.ride).ride, c.uid);
  }
  assert.equal(findPath(b, { f: -1, x: 6 }, { f: 1, x: 8 }), null);
  assert.doesNotMatch(canPlaceConnector(b, 'ladder', 3, 0, 1).reason, /ちか/);
  assert.equal(canPlaceConnector(b, 'ladder', 8, 1, 2).ok, false);
});

test('そらへ: しごと・2にちめ・じゆうで くもの いえが くる', () => {
  const s = createState();
  assert.equal(skyReady(s), false);
  s.stats.jobs = 1;
  assert.ok(skyReady(s));
  s.stats.jobs = 0;
  s.day = 2;
  assert.ok(skyReady(s));
  assert.ok(skyReady(createState('creator')));
  s.player.where = 'sky';
  assert.equal(canDig(s, 0, 3).ok, false);
  assert.equal(hintAt(s, 0, 3), null);
});

test('くもを ひろげる: となりだけ、かけら3つ、ひろげた ところは もう ひろげない', () => {
  const s = createState();
  s.sky.puffs = 2;
  assert.equal(expandSky(s, 2, 4).ok, false);
  s.sky.puffs = 6;
  assert.equal(expandSky(s, 2, 3).ok, false);
  assert.equal(expandSky(s, 4, 4).ok, false);
  assert.equal(s.sky.puffs, 6);
  assert.deepEqual(expandSky(s, 2, 4), { ok: true, room: 1001, joined: true });
  assert.equal(s.sky.puffs, 3);
  assert.equal(expandSky(s, 2, 4).ok, false);
  assert.deepEqual(expandSky(s, 3, 4), { ok: true, room: 1005, joined: true });
  assert.equal(s.sky.puffs, 0);
  assert.equal(s.stats.skyExpanded, 2);
  assert.equal(roomCount(s), 1);

  const free = createState('creator');
  assert.ok(expandSky(free, 2, 4).ok);
  assert.ok(expandSky(free, 2, 3).ok);
  assert.deepEqual(expandSky(free, 3, 3), { ok: true, room: 1009, joined: false });
  assert.equal(free.sky.puffs, 0);
});

test('むかしの セーブと そらだけ こわれた セーブ: ちかの データを まもる', () => {
  const s = createState();
  s.base.rooms[1].name = 'だいじな へや';
  const legacy = structuredClone(s);
  delete legacy.sky;
  delete legacy.stats.skyVisits;
  const migrated = repairState(legacy);
  assert.equal(migrated.version, 1);
  assert.deepEqual(migrated.sky.base, createSkyBase());
  assert.equal(migrated.stats.skyVisits, 0);
  assert.deepEqual(migrated.base, s.base);

  s.sky.base.grid = [[0]];
  s.sky.arrived = true;
  s.player.where = 'sky';
  const repaired = repairState(s);
  assert.deepEqual(repaired.base, s.base);
  assert.deepEqual(repaired.sky.base, createSkyBase());
  assert.equal(repaired.player.where, 'base');
});

test('ひょうか: そらの きちは ふやした ぶんだけ きちレベルに はいる', () => {
  const s = createState();
  const underground = { ...s, sky: undefined };
  assert.equal(basePoints(s), basePoints(underground));
  assert.equal(baseLevel(s).lv, baseLevel(underground).lv);
  assert.deepEqual(baseStats(s), baseStats(underground));
  s.sky.arrived = true;
  assert.equal(basePoints(s), basePoints(underground));
  s.sky.puffs = 3;
  assert.ok(expandSky(s, 2, 4).ok);
  assert.ok(placeItem(s.sky.base, 'star_lamp', 2, 12, 0).ok);
  assert.ok(basePoints(s) > basePoints(underground));
  assert.ok(Object.keys(baseStats(s)).some((k) => baseStats(s)[k] > baseStats(underground)[k]));
  s.sky.base.items.length = 0;
  assert.equal(basePoints(s), basePoints(underground));
});

test('そらの プランター: ねると そだって しゅうかく できる', () => {
  const s = createState();
  const p = placeItem(s.sky.base, 'planter', 2, 34, 0).item;
  assert.ok(plant(s, p.uid, 'normal').ok);
  for (let i = 0; i < 3; i++) sleep(s);
  assert.equal(s.garden[p.uid].stage, 3);
  assert.ok(harvest(s, p.uid).ok);
});

test('そらを ほぞん: かぐ・かけら・いちと ミッションを ふくげんする', () => {
  const s = createState();
  Object.assign(s.sky, { arrived: true, visited: true, x: 1234, puffs: 7, f: 2, playerX: 29.5 });
  s.player.where = 'sky';
  s.stats.skyVisits = 1;
  s.stats.flights = 1;
  assert.ok(expandSky(s, 2, 4).ok);
  assert.deepEqual(checkMissions(s).map((m) => m.id), ['sky_visit', 'sky_fly', 'sky_expand']);
  assert.equal(s.inv.furniture.star_lamp, 1);
  const restored = importText(exportText(s));
  assert.deepEqual(restored.sky, s.sky);
  assert.deepEqual(restored.player, s.player);
  assert.deepEqual(restored.stats, s.stats);
  assert.equal(checkMissions(restored).length, 0);

  const bad = structuredClone(s);
  bad.sky.base.items[0].x = -10;
  const repaired = repairState(bad);
  assert.equal(repaired.sky.base.items.length, s.sky.base.items.length - 1);
  assert.equal(repaired.inv.furniture.table, 1);
  assert.deepEqual(repaired.base, s.base);
});

test('旧12列の空を一度だけ移し、家具と庭、しかけ、ペットを保つ', () => {
  const s = createState();
  const b = s.sky.base;
  Object.assign(s.sky, { arrived: true, playerX: 8.5, f: 0, puffs: 7 });
  s.player.where = 'sky';
  b.grid = b.grid.slice(2).map((row) => row.slice(3, 15));
  b.grid[0][1] = 1001;
  b.grid[1][1] = 1005;
  b.rooms[1001].name = 'おかしの へや';
  for (const it of b.items) {
    it.f -= 2;
    it.x -= 9;
  }
  for (const c of b.connectors) {
    c.x -= 9;
    c.top -= 2;
    c.bottom -= 2;
  }
  b.secretDoors.push({ f: 1, b: 4 });
  const pot = placeItem(b, 'planter', 0, 25, 0).item;
  assert.ok(plant(s, pot.uid, 'normal').ok);
  const ladder = placeConnector(b, 'ladder', 3, 0, 1).connector;
  s.pets.push({ uid: 70, kind: 'cat', home: 1001, where: 'sky', f: 0, x: 7.5 });
  const loaded = importText(exportText(s));
  const storage = { getItem: (key) => key === backupKey(s.mode) ? JSON.stringify(s) : '{broken' };
  assert.deepEqual(loadSlot(storage, s.mode).state, loaded);
  const sky = loaded.sky;
  assert.deepEqual([sky.f, sky.playerX, sky.puffs], [2, 17.5, 7]);
  assert.equal(sky.base.rooms[1001].name, 'おかしの へや');
  assert.equal(sky.base.grid[2][4], 1001);
  assert.deepEqual(sky.base.secretDoors, [{ f: 3, b: 7 }]);
  assert.deepEqual(sky.base.items, b.items.map((it) => ({ ...it, f: it.f + 2, x: it.x + 9 })));
  assert.deepEqual(loaded.garden[pot.uid], s.garden[pot.uid]);
  assert.deepEqual(sky.base.connectors.at(-1), { ...ladder, x: 12, top: 2, bottom: 3 });
  assert.deepEqual(loaded.pets[0], { ...s.pets[0], f: 2, x: 16.5 });
  assert.deepEqual(repairState(loaded), loaded);
});

test('固定はしごが上までのび、保存後も4階の右端まで歩ける', () => {
  const s = createState('creator');
  const b = s.sky.base;
  assert.ok(expandSky(s, 1, 12).extended);
  assert.ok(expandSky(s, 0, 12).extended);
  for (let col = 13; col < 18; col++) assert.ok(expandSky(s, 0, col).ok);
  assert.equal(b.connectors[2].top, 0);
  b.connectors[2].top = 2;
  b.connectors[0].top = 0;
  const restored = repairState(s).sky.base;
  assert.deepEqual(restored.connectors.map((c) => c.top), [2, 2, 0]);
  const goal = { f: 0, x: 53.5 };
  assert.deepEqual(findPath(restored, { f: 3, x: 26.5 }, goal).at(-1), goal);
});

test('上の部屋の家具を残し、はしごはその下で止まる', () => {
  const s = createState('creator');
  const b = s.sky.base;
  for (const [f, col] of [[1, 6], [0, 6], [0, 5]]) assert.ok(expandSky(s, f, col).ok);
  const item = placeItem(b, 'chair', 0, 15, 0).item;
  assert.ok(item);
  assert.ok(expandSky(s, 1, 5).extended);
  assert.equal(b.connectors[0].top, 1);
  b.connectors[0].top = 0;
  const loaded = repairState(s).sky.base;
  assert.equal(loaded.connectors[0].top, 1);
  assert.deepEqual(loaded.items.at(-1), item);
});
