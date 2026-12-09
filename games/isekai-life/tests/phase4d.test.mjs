import test from 'node:test';
import assert from 'node:assert/strict';
import { createLife, transact, suggestLand, evaluation, settlePending } from '../src/sim/life.js';
import { FURNITURE } from '../src/data/furniture.js';
import { MATERIALS, RECIPES, RANKS, PLACES } from '../src/data/content.js';
import { roomOf, roomSize, furnitureCells, canPlaceFurniture, roomStyle, interiorBonus } from '../src/sim/interior.js';
import { importSave, validateSave } from '../src/sim/save.js';
import { achievements } from '../src/sim/collections.js';
import { writeSave, loadSave } from '../src/storage.js';
import { townObstacles, gridRoute } from '../src/sim/town-paths.js';
import { RESIDENTS } from '../src/sim/residents.js';

function town() {
  let state = { ...createLife(42), money: 10000000, earned: 30000000 };
  state.land = suggestLand(state, 80);
  state.chest = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 100]));
  return transact(state, { type: 'build', recipe: 'house', x: 1, y: 1 });
}

const buy = (s, item, count = 1) => transact(s, { type: 'buyFurniture', item, count });
const deposit = (s) => transact(s, { type: 'deposit' });
const edit = (s, operation, data = {}) => transact(s, { type: 'interior', buildingId: s.buildings[0].id, operation, ...data });
const place = (s, item, x = 0, y = 0, rotation = 0) => edit(s, 'place', { item, x, y, rotation });
const storage = () => {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
};

test('家具の購入→未確定→宝箱で確定。材料と同時に保存し、売却は累計を増やさない', () => {
  const before = town();
  let s = buy(before, 'bed', 2);
  assert.equal(s.money, before.money - 60000);
  assert.equal(s.furniture, undefined);
  assert.equal(s.collection.includes('furniture:bed'), false);
  assert.throws(() => place(s, 'bed'));
  s = transact(s, { type: 'buyMaterial', item: 'wood', count: 2 });
  s = deposit(s);
  assert.equal(s.furniture.bed, 2);
  assert.equal(s.chest.wood, before.chest.wood + 2);
  assert.equal(s.pending.length, 0);
  assert(s.collection.includes('furniture:bed'));
  assert.equal(s.earned, before.earned);
  assert.equal(deposit(s).furniture.bed, 2);
  s = transact(s, { type: 'sellFurniture', item: 'bed', count: 1 });
  assert.equal(s.money, before.money - 60000 - 10000 + 12000);
  assert.equal(s.earned, before.earned);
  assert.throws(() => transact(s, { type: 'sellFurniture', item: 'bed', count: 2 }));
});

test('未確定家具の返金保護は保存・再開・再保存でも一度だけ。宝箱がなくても返金', () => {
  const before = town();
  const s = buy(buy(before, 'bed'), 'chandelier');
  assert.equal(settlePending(s).refund, 530000);
  const memory = storage();
  assert(writeSave(memory, s).ok);
  const resumed = loadSave(memory).state;
  assert.deepEqual(resumed, before);
  assert(writeSave(memory, resumed).ok);
  assert.deepEqual(loadSave(memory).state, before);
  const empty = { ...createLife(), money: 10000 };
  const pending = buy(empty, 'chair');
  assert.throws(() => deposit(pending));
  assert.deepEqual(settlePending(pending).state, empty);
});

test('全15種の価格・ランク解放境界。購入不正は元の資産を変えない', () => {
  assert.equal(Object.keys(FURNITURE).length, 15);
  for (const [id, item] of Object.entries(FURNITURE)) {
    let s = town();
    s.earned = RANKS[item.rank || 0][1];
    assert.equal(deposit(buy(s, id)).furniture[id], 1);
    if (item.rank) {
      s.earned--;
      assert.throws(() => buy(s, id));
    }
    assert(item.price >= (item.rank ? 100000 : 5000));
    assert(item.price <= (item.rank ? 500000 : 50000));
    for (let rotation = 0; rotation < 4; rotation++) {
      const w = rotation % 2 ? item.h : item.w;
      const h = rotation % 2 ? item.w : item.h;
      const home = town().buildings[0];
      assert(canPlaceFurniture(home, { item: id, x: 5 - w, y: 5 - h, rotation }));
      assert.equal(canPlaceFurniture(home, { item: id, x: 6 - w, y: 5 - h, rotation }), false);
    }
  }
  const s = town();
  const original = structuredClone(s);
  for (const [id, count] of [['missing', 1], ['chair', 0], ['chair', 1.5], ['chair', 1000]]) assert.throws(() => buy(s, id, count));
  assert.throws(() => buy({ ...s, money: 0 }, 'bed'));
  assert.deepEqual(s, original);
});

test('配置・4方向の回転・移動・重なり拒否・無料収納。失敗時は元のまま', () => {
  let s = deposit(buy(buy(town(), 'bed', 2), 'chair'));
  s = place(s, 'bed', 0, 0);
  const id = roomOf(s.buildings[0]).furniture[0].id;
  const before = structuredClone(s);
  assert.throws(() => place(s, 'chair', 0, 1));
  assert.throws(() => place(s, 'bed', 4, 4));
  assert.throws(() => place(s, 'chair', -1, 0));
  assert.throws(() => place(s, 'chair', .5, 0));
  assert.throws(() => place(s, 'chair', 0, 0, 4));
  assert.deepEqual(s, before);
  for (let rotation = 0; rotation < 4; rotation++) {
    s = edit(s, 'move', { id, x: 1, y: 1, rotation });
    const cells = furnitureCells(roomOf(s.buildings[0]).furniture[0]);
    assert.deepEqual(cells, rotation % 2 ? [[1, 1], [2, 1]] : [[1, 1], [1, 2]]);
    assert.equal(s.money, before.money);
    assert.equal(s.furniture.bed, 1);
    assert.deepEqual(validateSave(s), s);
  }
  s = edit(s, 'store', { id });
  assert.equal(roomOf(s.buildings[0]).furniture.length, 0);
  assert.equal(s.furniture.bed, 2);
  assert.throws(() => edit(s, 'store', { id }));
  assert.throws(() => edit(s, 'move', { id, x: 0, y: 0, rotation: 0 }));
});

test('部屋の大きさは住宅に応じる。壁紙・床は無料、空室のすてき度は0', () => {
  for (const [recipe, expected] of [['house', 5], ['manor', 7], ['mansion', 7], ['castle', 8]]) assert.equal(roomSize(RECIPES[recipe]), expected);
  assert.equal(roomSize({ kind: 'home', w: 1, h: 3 }), 7);
  assert.equal(roomSize(RECIPES.cafe), 0);
  let s = town();
  const money = s.money;
  s = edit(s, 'style', { wall: 'rose', floor: 'pearl' });
  assert.equal(s.money, money);
  assert.equal(roomStyle(s.buildings[0]), 0);
  assert.deepEqual(validateSave(s), s);
  assert.throws(() => edit(s, 'style', { wall: '#ffffff' }));
  assert.throws(() => edit(s, 'style', { floor: '__proto__' }));
});

test('撤去は中の全家具と材料を返す。建物の移動・回転・外観変更は室内を保持', () => {
  let s = place(place(deposit(buy(buy(town(), 'bed'), 'chair')), 'bed'), 'chair', 2, 1);
  const interior = structuredClone(s.buildings[0].interior);
  s = transact(s, { type: 'editBuilding', id: s.buildings[0].id, x: 3, y: 1, rotation: 1, color: '#bb6699' });
  assert.deepEqual(s.buildings[0].interior, interior);
  const chest = structuredClone(s.chest);
  s = transact(s, { type: 'remove', id: s.buildings[0].id });
  assert.equal(s.buildings.length, 0);
  assert.equal(s.furniture.bed, 1);
  assert.equal(s.furniture.chair, 1);
  for (const [id, n] of Object.entries(RECIPES.house.cost)) assert.equal(s.chest[id], chest[id] + n);
  assert.deepEqual(validateSave(s), s);
});

test('version 2保存と旧v1/v2互換。複数の家に同じ家具も保存できる', () => {
  const old = town();
  assert.deepEqual(importSave(JSON.stringify(old)), old);
  const v1 = structuredClone(old);
  v1.version = 1;
  delete v1.walk;
  delete v1.settings;
  assert.equal(validateSave(v1).version, 2);
  let s = place(deposit(buy(old, 'bed', 2)), 'bed', 1, 1, 3);
  s = transact(s, { type: 'build', recipe: 'house', x: 4, y: 1 });
  s = transact(s, { type: 'interior', buildingId: s.buildings[1].id, operation: 'place', item: 'bed', x: 0, y: 0, rotation: 0 });
  assert.equal(s.version, 2);
  assert.deepEqual(importSave(JSON.stringify(s)), s);
});

test('不正interior・家具在庫・未確定金額・重複IDを読込検証で拒否', () => {
  const base = place(place(deposit(buy(buy(town(), 'bed'), 'chair')), 'bed'), 'chair', 2, 1);
  const mutations = [
    (s) => { s.buildings[0].interior = null; },
    (s) => { s.buildings[0].interior.wall = 'missing'; },
    (s) => { s.buildings[0].interior.floor = 2; },
    (s) => { s.buildings[0].interior.furniture = {}; },
    (s) => { s.buildings[0].interior.furniture[0].item = 'missing'; },
    (s) => { s.buildings[0].interior.furniture[0].x = 5; },
    (s) => { s.buildings[0].interior.furniture[0].y = -1; },
    (s) => { s.buildings[0].interior.furniture[0].rotation = 4; },
    (s) => { s.buildings[0].interior.furniture[1].x = 0; s.buildings[0].interior.furniture[1].y = 0; },
    (s) => { s.buildings[0].interior.furniture[1].id = s.buildings[0].interior.furniture[0].id; },
    (s) => { s.buildings[0].interior.furniture[0].id = s.buildings[0].id; },
    (s) => { s.buildings[0].interior.furniture[0].id = s.nextId; },
    (s) => { s.furniture.bed = -1; },
    (s) => { s.furniture.fake = 1; },
    (s) => { s.pending.push({ kind: 'furniture', item: 'bed', count: 1, paid: 1 }); },
    (s) => { s.pending.push({ kind: 'fake', item: 'wood', count: 1, paid: 5000 }); },
  ];
  for (const mutate of mutations) {
    const s = structuredClone(base);
    mutate(s);
    assert.throws(() => validateSave(s));
  }
  const shop = { ...base.buildings[0], ...RECIPES.cafe, recipe: 'cafe' };
  assert.throws(() => validateSave({ ...base, buildings: [shop] }));
  const memory = storage();
  writeSave(memory, base);
  const broken = structuredClone(base);
  broken.buildings[0].interior.wall = 'oops';
  assert.equal(writeSave(memory, broken).ok, false);
  assert.deepEqual(loadSave(memory).state, base);
});

test('すてき度の種類・特別な家具・配色と上限。街の評価加点は各4点まで', () => {
  let s = deposit(buy(town(), 'chair', 2));
  s = place(s, 'chair', 0, 0);
  const first = roomStyle(s.buildings[0]);
  s = place(s, 'chair', 1, 0);
  assert.equal(roomStyle(s.buildings[0]), first);
  s = edit(s, 'style', { wall: 'rose' });
  assert.equal(roomStyle(s.buildings[0]), first - 6);
  s = place(deposit(buy(s, 'starLamp')), 'starLamp', 2, 0);
  assert.equal(roomStyle(s.buildings[0]), first - 6 + 15);
  const pieces = Object.keys(FURNITURE).map((item, i) => ({ id: i + 100, item, x: 0, y: 0, rotation: 0 }));
  const decorated = { ...s.buildings[0], interior: { wall: 'cream', floor: 'oak', furniture: pieces } };
  // Rating is independent of room geometry, which is separately validated above.
  assert.equal(roomStyle(decorated), 100);
  const many = { ...s, buildings: Array.from({ length: 20 }, (_, i) => ({ ...decorated, id: i + 1, x: i * 3 })) };
  assert.equal(interiorBonus(many), 4);
  const baseline = evaluation({ ...many, buildings: many.buildings.map((b) => ({ ...b, interior: undefined })) });
  const rating = evaluation(many);
  assert(rating.values.every((value) => value <= 100));
  assert.deepEqual(rating.values.map((v, i) => v - baseline.values[i]), baseline.values.map((v, i) => [0, 4].includes(i) ? Math.min(4, 100 - v) : 0));
  const single = { ...s, buildings: [decorated] };
  assert.deepEqual(evaluation(single).values.map((v, i) => v - evaluation({ ...single, buildings: [{ ...decorated, interior: undefined }] }).values[i]), [4, 0, 0, 0, 4]);
  assert(rating.score - baseline.score <= 2);
});

test('10種を置くとインテリア名人。未確定購入・同種の反復では解放せず、収納後も称号を保持', () => {
  let s = deposit(buy(town(), 'chair'));
  for (let i = 0; i < 10; i++) {
    s = place(s, 'chair');
    s = edit(s, 'store', { id: roomOf(s.buildings[0]).furniture[0].id });
  }
  assert.equal(achievements(s).find((a) => a.id === 'interior').earned, false);
  for (const id of Object.keys(FURNITURE).slice(0, 10)) s = buy(s, id);
  assert.equal(achievements(s).find((a) => a.id === 'interior').earned, false);
  s = deposit(s);
  for (const id of Object.keys(FURNITURE).slice(0, 10)) {
    s = place(s, id);
    s = edit(s, 'store', { id: roomOf(s.buildings[0]).furniture[0].id });
  }
  assert(achievements(s).find((a) => a.id === 'interior').earned);
  s = transact(s, { type: 'chooseTitle', id: 'interior' });
  assert(s.collection.includes('title:interior'));
  assert.deepEqual(validateSave(s), s);
});

test('家具ショップは他施設・住宅・土地・川と重ならず、広場から入口と南の橋へ歩ける', () => {
  const shop = PLACES.find((p) => p.id === 'furniture');
  const cells = (p) => [0, 1].flatMap((dx) => [0, 1].map((dy) => `${p.x + dx},${p.y + dy}`));
  const occupied = new Set(PLACES.filter((p) => p !== shop && !['gate', 'sign'].includes(p.type)).flatMap(cells));
  const state = { ...town(), jobs: 6 };
  const before = townObstacles(state, RESIDENTS.map((r) => r.home));
  for (const c of cells(shop)) {
    assert.equal(occupied.has(c), false);
    const [x, y] = c.split(',').map(Number);
    assert(!(x >= 8 && x < 20 && y >= 10 && y < 20));
    assert(y < 26);
  }
  for (const home of RESIDENTS.map((r) => ({ x: r.home[0], y: r.home[1] }))) assert(cells(shop).every((c) => !cells(home).includes(c)));
  const toShop = gridRoute(before, [12.5, 8.5], [20, 25.5]);
  assert(Math.hypot(toShop.at(-1)[0] - 20, toShop.at(-1)[1] - 25.5) < 1);
  const bridge = gridRoute(before, [12.5, 8.5], [13.5, 28.5]);
  assert.deepEqual(bridge.at(-1), [13.5, 28.5]);
  assert.equal(canPlaceFurniture(RECIPES.cafe, { item: 'chair', x: 0, y: 0, rotation: 0 }), false);
});
