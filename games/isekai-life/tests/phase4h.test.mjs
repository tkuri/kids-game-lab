import test from 'node:test';
import assert from 'node:assert/strict';
import { createLife, transact, customRecipe, buildingEdit, buildingCells, evaluation } from '../src/sim/life.js';
import { STYLES, floorsOf, styleUnlocked, architectureBonus } from '../src/sim/architecture.js';
import { MATERIALS } from '../src/data/content.js';
import { achievements } from '../src/sim/collections.js';
import { validateSave, importSave } from '../src/sim/save.js';
import { roomSize } from '../src/sim/interior.js';
import { townObstacles } from '../src/sim/town-paths.js';

const floor = (wall = 'wood', windows = 2) => ({ wall, windows });
function town() {
  const state = { ...createLife(42), money: 10000000, earned: 5000000 };
  state.land = Array.from({ length: 120 }, (_, i) => `${i % 12},${Math.floor(i / 12)}`);
  state.chest = Object.fromEntries(Object.keys(MATERIALS).map((id) => [id, 1000]));
  return state;
}
const build = (s, options = {}) => transact(s, { type: 'build', recipe: 'custom', x: 1, y: 1, options });
const edit = (s, data) => transact(s, { type: 'editBuilding', id: s.buildings[0].id, ...data });

test('1〜3階の材料は既存の式の合計。全素材と外形、ガラス壁の窓材も合算する', () => {
  for (const wall of Object.keys(MATERIALS)) {
    for (const w of [1, 2, 3]) {
      for (const h of [1, 2, 3]) {
        for (const count of [1, 2, 3]) {
          const one = customRecipe({ w, h, wall, windows: 3 }).cost;
          assert.deepEqual(customRecipe({ w, h, floors: Array.from({ length: count }, () => floor(wall, 3)) }).cost,
            Object.fromEntries(Object.entries(one).map(([id, n]) => [id, n * count])));
        }
      }
    }
  }
  assert.deepEqual(customRecipe({ w: 2, h: 2, floors: [floor('brick', 1), floor('wood', 2), floor('glass', 4)] }).cost, { brick: 32, wood: 32, glass: 39 });
});

test('4様式の軽い解放条件は実際の完了記録とランク境界で判定する', () => {
  const s = town();
  s.earned = 0;
  assert(styleUnlocked(s, 'normal'));
  assert(styleUnlocked(s, 'japanese'));
  assert(!styleUnlocked(s, 'castle'));
  s.earned = 4999999;
  assert(!styleUnlocked(s, 'castle'));
  s.earned++;
  assert(styleUnlocked(s, 'castle'));
  s.collection.push('planet:mars');
  assert(!styleUnlocked(s, 'space'));
  assert.throws(() => build(s, { style: 'space' }));
  const completed = transact(s, { type: 'job', job: 'farm', quality: 1 });
  assert(styleUnlocked(completed, 'space'));
  for (const style of Object.keys(STYLES)) assert.doesNotThrow(() => validateSave(build(completed, { style })));
  assert(!styleUnlocked(s, '__proto__'));
});

test('無料の窓・様式変更は材料もお金も変えず、再保存・撤去で窓材が増えない', () => {
  const base = town();
  let s = build(base, { floors: [floor('wood', 1), floor('brick', 0)] });
  const before = structuredClone(s);
  for (let i = 0; i < 8; i++) {
    s = edit(s, { floors: [floor('wood', i % 5), floor('brick', 4)], style: 'japanese', roof: 'dome', door: 'square' });
    s = importSave(JSON.stringify(s));
    assert.deepEqual(s.chest, before.chest);
    assert.equal(s.money, before.money);
    assert.equal(s.earned, before.earned);
  }
  assert.deepEqual(transact(s, { type: 'remove', id: s.buildings[0].id }).chest, base.chest);
});

test('壁・階数の差分を正確に出し入れし、不足や不正操作では原状を保持する', () => {
  const base = town();
  const s = build(base, { floors: [floor('wood', 1)] });
  const snapshot = structuredClone(s);
  const floors = [floor('brick', 4), floor('glass', 2), floor('crystal', 3)];
  const { building, delta } = buildingEdit(s.buildings[0], { floors });
  assert.deepEqual(delta, { wood: -32, glass: 37, brick: 32, crystal: 4 });
  const expanded = edit(s, { floors });
  for (const [id, n] of Object.entries(delta)) assert.equal(expanded.chest[id], s.chest[id] - n);
  assert.deepEqual(expanded.buildings[0], building);
  assert.deepEqual(validateSave(expanded), expanded);
  const reduced = edit(expanded, { floors: [floor('wood', 0)] });
  assert.deepEqual(reduced.chest, s.chest);
  const poor = { ...s, chest: { ...s.chest, brick: 31 } };
  const poorBefore = structuredClone(poor);
  assert.throws(() => edit(poor, { floors }), /1こたりない/);
  assert.deepEqual(poor, poorBefore);
  for (const data of [{ floors: [] }, { floors: null }, { style: null }, { style: 'invalid' }, { x: 0, y: 0, floors }]) assert.throws(() => edit(s, data));
  // Discarding this detached draft is the same cancel operation as the UI.
  building.floors[0].windows = 0;
  assert.deepEqual(s, snapshot);
});

test('増築・減築は1部屋と家具を維持。撤去では全家具と全階の材料を返す', () => {
  const base = town();
  let s = build(base, { w: 3, floors: [floor()] });
  s.furniture = { bed: 1 };
  const id = s.buildings[0].id;
  s = transact(s, { type: 'interior', buildingId: id, operation: 'place', item: 'bed', x: 6, y: 5, rotation: 0 });
  const room = structuredClone(s.buildings[0].interior);
  for (const floors of [[floor(), floor('brick'), floor('glass')], [floor()]]) {
    s = edit(s, { floors });
    assert.equal(roomSize(s.buildings[0]), 7);
    assert.deepEqual(s.buildings[0].interior, room);
    assert.deepEqual(validateSave(s), s);
  }
  s = transact(s, { type: 'remove', id });
  assert.equal(s.furniture.bed, 1);
  assert.deepEqual(s.chest, base.chest);
});

test('高さは占有・経路を変えず、回転も既存と同じ地上の外形を使う', () => {
  const s = build(town(), { w: 1, h: 3 });
  const tall = edit(s, { floors: [floor(), floor(), floor()] });
  assert.deepEqual(buildingCells(tall.buildings[0]), buildingCells(s.buildings[0]));
  assert.deepEqual(townObstacles(tall), townObstacles(s));
  const rotated = edit(tall, { rotation: 1 });
  assert.deepEqual(buildingCells(rotated.buildings[0]), ['1,1', '2,1', '3,1']);
  assert.deepEqual(validateSave(rotated), rotated);
});

test('多様さの個性追加は最大6、既存評価の各軸100を越えない', () => {
  const s = build(town());
  assert.equal(architectureBonus(s), 0);
  const homes = Object.keys(STYLES).map((style, i) => ({ ...s.buildings[0], id: i + 1, style, floors: Array.from({ length: i % 3 + 1 }, () => floor()) }));
  const varied = { ...s, buildings: homes };
  assert.equal(architectureBonus(varied), 6);
  const plain = { ...varied, buildings: homes.map((b) => ({ ...b, style: 'normal', floors: [floor()] })) };
  assert.equal(evaluation(varied).values[4] - evaluation(plain).values[4], 6);
  const crowded = { ...s, buildings: Array.from({ length: 80 }, (_, i) => ({ ...homes[i % 4], id: i + 1 })) };
  assert(evaluation(crowded).values.every((n) => n <= 100));
});

test('3様式の建築・模様替えでけんちくか。撤去・再読込でも称号を保持する', () => {
  let s = build(town());
  s = edit(s, { style: 'japanese' });
  assert(!achievements(s).find((a) => a.id === 'architect').earned);
  s = edit(s, { style: 'castle' });
  assert(achievements(s).find((a) => a.id === 'architect').earned);
  s = transact(s, { type: 'chooseTitle', id: 'architect' });
  s = transact(s, { type: 'remove', id: s.buildings[0].id });
  assert(importSave(JSON.stringify(s)).collection.includes('title:architect'));
});

test('旧v1/v2自由設計は無変更で1階・ふつうとして読み、無料編集もできる', () => {
  const s = build(town(), { wall: 'stone', windows: 3 });
  assert.equal(s.buildings[0].floors, undefined);
  assert.equal(s.buildings[0].style, undefined);
  assert.deepEqual(validateSave(s), s);
  assert.equal(validateSave({ ...s, version: 1 }).version, 2);
  assert.deepEqual(floorsOf(s.buildings[0]), [floor('stone', 3)]);
  const edited = edit(s, { floors: [floor('stone', 0)], style: 'normal' });
  assert.deepEqual(edited.chest, s.chest);
  assert.deepEqual(validateSave(edited), edited);
});

test('不正な階・窓・素材・様式・費用・別レシピへの追加を読み込みで拒否する', () => {
  const s = build(town(), { floors: [floor(), floor('brick')] });
  const corruptions = [
    (b) => { b.floors = []; },
    (b) => { b.floors = null; },
    (b) => { b.floors = Array.from({ length: 4 }, () => floor()); },
    (b) => { b.floors[1] = null; },
    (b) => { b.floors[1].wall = '__proto__'; },
    (b) => { b.floors[1].windows = 5; },
    (b) => { b.floors[1].windows = 1.5; },
    (b) => { b.floors[1].windowCost = -1; },
    (b) => { b.floors[1].windowCost = 5; },
    (b) => { b.style = '__proto__'; },
    (b) => { b.wall = 'stone'; },
    (b) => { b.windows = 0; },
    (b) => { b.cost.wood++; },
    (b) => { b.recipe = 'house'; },
  ];
  for (const change of corruptions) {
    const bad = structuredClone(s);
    change(bad.buildings[0]);
    assert.throws(() => importSave(JSON.stringify(bad)));
  }
  assert.deepEqual(validateSave(s), s);
});
