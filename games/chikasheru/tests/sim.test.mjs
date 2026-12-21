import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/sim/state.js';
import {
  canDig, dig, contentAt, cavePlacements, makeRoom, renameRoom, splitRoom, mergeRooms, wallState, placeItem, moveItem,
  removeItem, canPlace, placeConnector, findPath, segments, roomIdAt, hintAt, digHits,
} from '../src/sim/base.js';
import {
  buyFurniture, giveFind, finishJob, jobPay, sleep, checkMissions, buildRoom, buyTool, talk, hearts,
  requestFor, completeRequest, cook, craft, plant, harvest, sellTreasure, inviteFriend,
} from '../src/sim/progress.js';
import { roomStats, baseLevel, roomName, roomPurpose } from '../src/sim/score.js';
import { repairState, exportText, importText, loadSlot, writeSlot, slotKey } from '../src/sim/save.js';
import { FURNITURE } from '../src/data/catalog.js';
import { START_BLOCKS, CAVES } from '../src/data/world.js';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m };
}

test('はじめの へや: 原案の家具が すべて おける場所にある', () => {
  const s = createState('normal', 42);
  assert.equal(s.money, 1000);
  const ids = s.base.items.map((it) => it.id);
  for (const id of ['bed_small', 'table', 'chair', 'lamp_table', 'chest']) assert.ok(ids.includes(id), id);
  const again = repairState(JSON.parse(JSON.stringify(s)));
  assert.equal(again.base.items.length, s.base.items.length, '保存しなおしても家具が減らない');
});

test('へやの なまえ: つける・おまかせに もどす・保存しても のこる', () => {
  const s = createState('normal', 42);
  assert.equal(roomName(s, 1), 'しんしつ', 'なまえが ないときは かぐから きまる');
  assert.equal(renameRoom(s.base, 1, '  ミミの   おしろ ').name, 'ミミの おしろ');
  assert.equal(roomName(s, 1), 'ミミの おしろ');
  assert.equal(roomName(repairState(JSON.parse(JSON.stringify(s))), 1), 'ミミの おしろ');
  assert.equal(renameRoom(s.base, 1, '🐰'.repeat(20)).name, '🐰'.repeat(12), '12もじで きれて 絵文字は こわれない');
  renameRoom(s.base, 1, '　');
  assert.equal(roomName(s, 1), 'しんしつ');
  assert.equal(renameRoom(s.base, 999, 'なし').ok, false);
  const broken = JSON.parse(JSON.stringify(s));
  broken.base.rooms[1].name = 123;
  assert.equal(roomName(repairState(broken), 1), 'しんしつ', 'こわれた なまえは おまかせに もどす');
});

test('へやの なまえ: つなげても きえず、どうくつを おまかせに しても からに ならない', () => {
  const s = createState('normal', 42);
  const wall = START_BLOCKS[1];
  const right = splitRoom(s.base, 0, wall).room;
  renameRoom(s.base, right, 'おやつべや');
  assert.ok(mergeRooms(s.base, 0, wall).ok);
  assert.equal(roomName(s, 1), 'おやつべや');
  s.base.items = [];
  s.base.rooms[1].cave = CAVES[0].id;
  renameRoom(s.base, 1, '');
  assert.equal(roomName(s, 1), CAVES[0].name);
});

test('ほる: となりからしか ほれず、道具の かたさが ある', () => {
  const s = createState('normal', 7);
  assert.equal(canDig(s, 0, 0).ok, false);
  const left = START_BLOCKS[0] - 1;
  assert.equal(canDig(s, 0, left).ok, true);
  const r = dig(s, 0, left);
  assert.ok(r.ok);
  assert.equal(r.content.type, 'treasure');
  const lines = giveFind(s, 0, r.content);
  assert.ok(lines[0].text.includes('みつけた'));
  // Down to floor 2 is stone: the shovel is not enough.
  dig(s, 1, START_BLOCKS[0]);
  const deep = canDig(s, 2, START_BLOCKS[0]);
  assert.equal(deep.ok, false);
  assert.equal(deep.needTool, 'pickaxe');
  s.money = 5000;
  assert.ok(buyTool(s, 'pickaxe').ok);
  assert.ok(canDig(s, 2, START_BLOCKS[0]).ok);
  assert.ok(digHits(s, 0) < digHits(s, 2) + 1);
});

test('なかみは シードで きまり、ヒントは となりだけ', () => {
  const a = createState('normal', 99);
  const b = createState('normal', 99);
  for (let f = 0; f < 8; f++) for (let x = 0; x < 12; x++) assert.deepEqual(contentAt(a.seed, f, x), contentAt(b.seed, f, x));
  assert.equal(hintAt(a, 5, 0), null, '見えない所のヒントは出さない');
});

test('どうくつ: 1ブロック ほると どうくつ全体が へやになる', () => {
  const s = createState('creator', 3);
  const cave = cavePlacements(s.seed).find((c) => c.id === 'moss');
  // Tunnel straight down to the cave floor, then across.
  const col = cave.b0;
  for (let b = START_BLOCKS[0] - 1; b >= col && b >= 0; b--) if (roomIdAt(s.base, 0, b) === null && canDig(s, 0, b).ok) dig(s, 0, b);
  for (let b = START_BLOCKS.at(-1) + 1; b <= col; b++) if (canDig(s, 0, b).ok) dig(s, 0, b);
  const r = dig(s, 1, col);
  assert.ok(r.ok);
  assert.equal(r.content.type, 'cave');
  const lines = giveFind(s, 1, r.content);
  for (let b = cave.b0; b <= cave.b1; b++) assert.ok(roomIdAt(s.base, 1, b));
  assert.ok(s.pets.some((p) => p.kind === 'mole'));
  assert.ok(lines.some((l) => l.icon === 'map'));
  assert.equal(CAVES.length, 7);
});

test('へや: トンネルを へやにし、かべで わけたり つなげたり', () => {
  const s = createState('normal', 5);
  const b = START_BLOCKS.at(-1) + 1;
  dig(s, 0, b);
  const before = s.money;
  const made = buildRoom(s, 0, b);
  assert.ok(made.ok && made.joined, 'となりの へやに つながる');
  assert.equal(s.money, before - 200);
  const split = splitRoom(s.base, 0, b);
  assert.ok(split.ok);
  assert.equal(wallState(s.base, 0, b), 'door');
  assert.ok(mergeRooms(s.base, 0, b).ok);
  assert.equal(wallState(s.base, 0, b), 'none');
  // A wall cannot cut through furniture: the bed spans tiles 19-20 (block 6 only) so try the table at 16-17.
  assert.equal(splitRoom(s.base, 0, START_BLOCKS[1] + 1).ok, true);
  assert.equal(splitRoom(s.base, 0, START_BLOCKS[0] + 1).ok, true, 'ちいさい へやも つくれる');
});

test('かぐ: おく・うごかす（うえの ものも いっしょ）・しまう', () => {
  const s = createState('creator', 1);
  const table = s.base.items.find((it) => it.id === 'table');
  const lamp = s.base.items.find((it) => it.id === 'lamp_table');
  assert.equal(canPlace(s.base, FURNITURE.bed_small, 0, table.x, 0).ok, false, 'かさならない');
  assert.equal(canPlace(s.base, FURNITURE.plush_bear, 0, table.x + 1, 1).ok, true, 'テーブルの うえに おける');
  assert.equal(canPlace(s.base, FURNITURE.sofa, 0, table.x, 1).ok, false, 'おおきい ものは うえに のらない');
  dig(s, 0, START_BLOCKS.at(-1) + 1);
  makeRoom(s.base, 0, START_BLOCKS.at(-1) + 1);
  const target = (START_BLOCKS.at(-1) + 1) * 3;
  const moved = moveItem(s.base, table.uid, 0, target, 0);
  assert.ok(moved.ok, moved.reason);
  assert.equal(lamp.x, target, 'ランプも いっしょに うごく');
  const gone = removeItem(s.base, table.uid);
  assert.deepEqual(gone.sort(), ['lamp_table', 'table']);
  const placed = placeItem(s.base, 'pool', 0, target, 0, 'pink');
  assert.equal(placed.ok, false, 'プールは へやに はいりきらない');
});

test('はしご・すべりだい: つないだ かいへ あるける、すべりだいは くだりだけ', () => {
  const s = createState('creator', 1);
  const b = START_BLOCKS[2];
  dig(s, 1, b);
  makeRoom(s.base, 1, b);
  const x = b * 3;
  const blockedByBed = placeConnector(s.base, 'ladder', x + 1, 0, 1);
  assert.equal(blockedByBed.ok, false);
  s.base.items = s.base.items.filter((it) => it.id !== 'bed_small');
  const slide = placeConnector(s.base, 'slide', x, 0, 1);
  assert.ok(slide.ok, slide.reason);
  const down = findPath(s.base, { f: 0, x: 14 }, { f: 1, x: b * 3 });
  assert.ok(down, 'したへ いける');
  assert.equal(findPath(s.base, { f: 1, x: b * 3 }, { f: 0, x: 14 }), null, 'すべりだいは のぼれない');
  placeConnector(s.base, 'ladder', x + 1, 0, 1);
  assert.ok(findPath(s.base, { f: 1, x: b * 3 }, { f: -1, x: 13 }), 'はしごで ちじょうまで');
  assert.equal(segments(s.base, 1).length, 1);
});

test('おかね: たりないと かえない、マイナスに ならない', () => {
  const s = createState('normal', 1);
  assert.equal(buyFurniture(s, 'pool').ok, false);
  assert.ok(buyFurniture(s, 'plush_bear').ok);
  assert.equal(s.money, 800);
  s.money = 10;
  assert.equal(buyFurniture(s, 'sofa').ok, false);
  assert.equal(s.money, 10);
  const creator = createState('creator', 1);
  assert.ok(buyFurniture(creator, 'sofa').ok);
  assert.equal(creator.money, 0);
});

test('おしごと: はじめてボーナス、レベルアップと せいふく', () => {
  const s = createState('normal', 1);
  const r = finishJob(s, 'pan', 3, 100);
  assert.equal(r.first, true);
  assert.equal(s.money, 1000 + jobPay(500, 1, 3) + 500);
  finishJob(s, 'pan', 1);
  const third = finishJob(s, 'pan', 2);
  assert.ok(third.levelUp);
  assert.ok(s.inv.outfits.includes('uniform_pan'));
  assert.ok(jobPay(500, 1, 0) > 0, 'しっぱいしても すこし もらえる');
});

test('ミッション: はじめの ながれで つぎつぎ たっせい', () => {
  const s = createState('normal', 1);
  finishJob(s, 'cafe', 2);
  buyFurniture(s, 'plush_bear');
  const done = checkMissions(s).map((m) => m.id);
  assert.ok(done.includes('first_job') && done.includes('buy_plush'));
  assert.ok(s.inv.furniture.cushion >= 1, 'ごほうびの かぐ');
});

test('へやの ひょうか: ミックスを ほめる、すくない へやでも 0にならない', () => {
  const s = createState('creator', 1);
  const room = roomIdAt(s.base, 0, START_BLOCKS[0]);
  const before = roomStats(s, room).stats;
  assert.ok(before.cozy > 0);
  for (const [id, x, y] of [['plush_bear', 16, 1], ['plush_bunny', 17, 1], ['neon', 12, 1], ['monitor_wall', 15, 2], ['ribbon', 19, 2], ['poster', 20, 1]]) placeItem(s.base, id, 0, x, y);
  const after = roomStats(s, room);
  assert.ok(after.stats.cute >= 6 && after.stats.cool >= 6, JSON.stringify(after.stats));
  assert.ok(after.bonuses.includes('かわいい＋かっこいい ミックス'));
  assert.ok(['bed', 'command'].includes(roomPurpose(s, room).id));
  assert.ok(baseLevel(createState('normal', 1)).lv === 1);
});

test('ともだち・おねがい・りょうり・こうさく・はなを そだてる', () => {
  const s = createState('normal', 2);
  const t = talk(s, 'mina');
  assert.ok(t.first);
  assert.equal(talk(s, 'mina').first, false, '1にち1かい');
  let req = null;
  for (let d = 0; d < 30 && !req; d++) {
    const r = requestFor(s, 'mina');
    if (r?.kind === 'dish') req = r;
    else sleep(s);
  }
  assert.ok(req);
  const dish = cook(s, 'egg', 'flour');
  assert.equal(dish.dish, 'パンケーキ');
  const done = completeRequest(s, 'mina', { type: 'dish', id: 'パンケーキ' });
  assert.ok(done.ok);
  assert.ok(hearts(s, 'mina') >= 0);
  assert.equal(inviteFriend(s, 'sora').ok, false, 'なかよく なってから');
  s.inv.blueprints.push('crystal_lamp');
  assert.equal(craft(s, 'crystal_lamp').ok, false);
  s.inv.treasures.crystal = 2;
  assert.ok(craft(s, 'crystal_lamp').ok);
  const planter = placeItem(s.base, 'planter', 0, 19, 0);
  assert.equal(planter.ok, false, 'ベッドが じゃま');
  s.base.items = s.base.items.filter((it) => it.id !== 'bed_small');
  const p = placeItem(s.base, 'planter', 0, 19, 0).item;
  assert.ok(plant(s, p.uid, 'flower').ok);
  assert.equal(harvest(s, p.uid).ok, false);
  sleep(s); sleep(s); sleep(s);
  assert.ok(harvest(s, p.uid).ok);
  s.inv.treasures.ruby = 1;
  const money = s.money;
  assert.ok(sellTreasure(s, 'ruby').ok);
  assert.equal(s.money, money + 600);
});

test('セーブ: かきだし→よみこみ、こわれたら バックアップ、モードは べつ', () => {
  const storage = memoryStorage();
  const normal = createState('normal', 11);
  normal.money = 4321;
  assert.ok(writeSlot(storage, normal));
  normal.money = 5000;
  assert.ok(writeSlot(storage, normal));
  const creator = createState('creator', 12);
  writeSlot(storage, creator);
  assert.notEqual(slotKey('normal'), slotKey('creator'));
  assert.equal(loadSlot(storage, 'normal').state.money, 5000);
  assert.equal(loadSlot(storage, 'creator').state.mode, 'creator');
  storage.setItem(slotKey('normal'), '{broken');
  const restored = loadSlot(storage, 'normal');
  assert.equal(restored.status, 'restored');
  assert.equal(restored.state.money, 4321);
  const round = importText(exportText(normal));
  assert.deepEqual(round.base.items, normal.base.items);
  assert.throws(() => importText('{"version":999}'));
  const throwing = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(loadSlot(throwing, 'normal').status, 'unavailable');
  assert.equal(writeSlot(throwing, normal), false);
});

test('セーブの しゅうふく: かさなった かぐは そうこへ、きえない', () => {
  const s = createState('normal', 1);
  const bed = s.base.items.find((it) => it.id === 'bed_small');
  s.base.items.push({ ...bed, uid: 999 });
  delete s.stats;
  const fixed = repairState(JSON.parse(JSON.stringify(s)));
  assert.equal(fixed.inv.furniture.bed_small, 1);
  assert.ok(fixed.stats.jobs === 0, 'たりない フィールドを おぎなう');
});

test('地下と空の右端で分割・結合できる', () => {
  const s = createState();
  for (const [base, width, height] of [[s.base, 12, 8], [s.sky.base, 18, 4]]) {
    assert.equal(base.grid.length, height);
    assert.equal(base.grid[0].length, width);
    const f = height - 1;
    base.grid[f].fill(Object.keys(base.rooms).map(Number)[0], width - 2);
    assert.ok(splitRoom(base, f, width - 1).ok);
    assert.ok(mergeRooms(base, f, width - 1).ok);
    assert.equal(segments(base, f).at(-1).x1, width * 3);
  }
});
