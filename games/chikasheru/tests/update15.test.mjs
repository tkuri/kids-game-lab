// Version 1.5: rainbow veins, several saves, and the bigger wardrobe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState } from '../src/sim/state.js';
import {
  placeVeins, veinSpots, nearestVein, isVein, dig, isOpen, contentAt, VEIN_COUNT, VEIN_FLOORS,
} from '../src/sim/base.js';
import { buyShoes, buyTool, giveFind, wearOutfit, outfitColorFor, checkMissions } from '../src/sim/progress.js';
import { visitIsland, ISLANDS } from '../src/sim/flight.js';
import {
  repairState, writeSlot, loadSlot, listSlots, freeSlot, deleteSlot, slotKey, backupKey, photoKey, MAX_SLOTS,
  addPhoto, loadPhotos, MAX_PHOTOS,
} from '../src/sim/save.js';
import { HAIR_STYLES, OUTFITS, ACCESSORIES, SHOES, SHOPS } from '../src/data/world.js';
import { GARMENTS } from '../src/render/outfits.js';
import { STYLES, BACKS } from '../src/render/hair.js';

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m };
}
const copy = (value) => JSON.parse(JSON.stringify(value));

test('にじのかけら: どの きちにも レインボードリルに たりる 鉱脈がある', () => {
  for (let seed = 1; seed <= 400; seed++) {
    const s = createState('normal', seed);
    const spots = veinSpots(s);
    assert.equal(spots.length, VEIN_COUNT, `seed ${seed}`);
    for (const { f, b } of spots) {
      assert.ok(VEIN_FLOORS.includes(f));
      assert.notEqual(contentAt(seed, f, b).type, 'cave');
    }
  }
});

test('にじのかけら: でんどうドリルで ほると 2こ そろい、レインボードリルが かえる', () => {
  const s = createState('normal', 5);
  s.inv.tools.push('pickaxe', 'drill');
  s.money = 50000;
  const digOut = (f, b) => {
    if (isOpen(s.base, f, b)) return;
    const result = dig(s, f, b);
    assert.ok(result.ok, result.reason);
    if (result.content.type === 'treasure') giveFind(s, f, result.content);
  };
  for (let i = 0; i < 2; i++) {
    const { f, b, from } = nearestVein(s);
    // The way the guide shows: straight down from the nearest open block, then sideways.
    for (let row = from.f; row <= f; row++) digOut(row, from.b);
    for (let col = from.b; col !== b; col += Math.sign(b - from.b)) digOut(f, col);
    digOut(f, b);
    assert.equal(isVein(s, f, b), false);
  }
  assert.ok(s.inv.treasures.rainbow_shard >= 2);
  assert.ok(checkMissions(s).some((m) => m.id === 'shard'));
  assert.ok(buyTool(s, 'rainbow_drill').ok);
});

test('にじのかけら: ふるい セーブにも 鉱脈が できて、ほりおわっても ふえない', () => {
  const old = copy(createState('normal', 9));
  delete old.dig.veins;
  // Half of the vein floors was already dug out before the update.
  for (const f of VEIN_FLOORS) for (let b = 0; b < 6; b++) old.base.grid[f][b] = -1;
  const s = repairState(old);
  assert.equal(veinSpots(s).length, VEIN_COUNT);
  const [{ f, b }] = veinSpots(s);
  s.base.grid[f][b] = -1;
  const again = repairState(copy(s));
  assert.deepEqual(again.dig.veins, s.dig.veins);
  assert.equal(veinSpots(again).length, VEIN_COUNT - 1);
  // Floors with nothing left to dig simply have no vein.
  for (const row of VEIN_FLOORS) s.base.grid[row].fill(-1);
  assert.deepEqual(placeVeins(9, s.base), []);
  assert.equal(nearestVein(s), null);
});

test('にじの しま: いちにち 1こ にじのかけらが もらえる', () => {
  const s = createState('normal', 3);
  const island = ISLANDS.find((i) => i.shards);
  assert.ok(visitIsland(s, island.x, island.y).first);
  assert.equal(s.inv.treasures.rainbow_shard, 1);
  assert.ok(s.collection.treasures.includes('rainbow_shard'));
  assert.equal(visitIsland(s, island.x, island.y), null);
  assert.equal(s.inv.treasures.rainbow_shard, 1);
});

test('セーブ: はじめから あそんでも まえの きちは そのまま のこる', () => {
  const storage = memoryStorage();
  // A save written before there were several slots.
  const first = createState('normal', 1);
  first.money = 7777;
  storage.setItem('kids-game-lab:chikasheru:normal:v1', JSON.stringify(first));
  const before = storage.getItem(slotKey('normal', 1));

  const slot = freeSlot(storage, 'normal');
  assert.equal(slot, 2);
  const second = createState('normal', 2);
  second.savedAt = 2000;
  assert.ok(writeSlot(storage, second, slot));
  assert.ok(writeSlot(storage, { ...second, money: 5 }, slot));
  assert.equal(storage.getItem(slotKey('normal', 1)), before);
  assert.equal(loadSlot(storage, 'normal', 1).state.money, 7777);
  assert.deepEqual(listSlots(storage, 'normal').map((entry) => entry.slot), [2, 1]);
  assert.deepEqual(listSlots(storage, 'creator'), []);
});

test('セーブ: よめない データも うえに かかず、いっぱいなら あきが ない', () => {
  const storage = memoryStorage();
  storage.setItem(slotKey('normal', 1), '{broken');
  storage.setItem(photoKey('normal', 2), '[]');
  storage.setItem(backupKey('normal', 3), '{}');
  assert.equal(freeSlot(storage, 'normal'), 4);
  assert.equal(listSlots(storage, 'normal')[0].status, 'broken');
  for (let slot = 4; slot <= MAX_SLOTS; slot++) writeSlot(storage, createState('normal', slot), slot);
  assert.equal(freeSlot(storage, 'normal'), null);
  assert.equal(freeSlot(storage, 'creator'), 1);
  assert.equal(listSlots(storage, 'normal').at(-1).status, 'broken');
  deleteSlot(storage, 'normal', 6);
  assert.equal(freeSlot(storage, 'normal'), 6);
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(freeSlot(blocked, 'normal'), 1);
  assert.deepEqual(listSlots(blocked, 'normal'), []);
});

test('しゃしん: ほぞんしても ほかの しゃしんは きえず、セーブの ばしょも のこす', () => {
  const storage = memoryStorage();
  for (let day = 1; day <= 3; day++) assert.ok(addPhoto(storage, 'normal', 1, { d: 'x', day }));
  assert.ok(addPhoto(storage, 'normal', 2, { d: 'x', day: 9 }));
  assert.deepEqual(loadPhotos(storage, 'normal', 1).map((p) => p.day), [1, 2, 3]);
  assert.deepEqual([...storage.map.keys()].sort(), [photoKey('normal', 1), photoKey('normal', 2)].sort());
  while (loadPhotos(storage, 'normal', 1).length < MAX_PHOTOS) addPhoto(storage, 'normal', 1, { d: 'x', day: 4 });
  assert.equal(addPhoto(storage, 'normal', 1, { d: 'x', day: 5 }), false);
  assert.equal(loadPhotos(storage, 'normal', 1)[0].day, 1);

  // A small storage: photos stop before the save has no room left.
  const small = memoryStorage();
  const { setItem } = small;
  small.setItem = (k, v) => {
    const others = [...small.map].reduce((sum, [key, value]) => sum + (key === k ? 0 : value.length), 0);
    if (others + v.length > 900_000) throw new Error('full');
    setItem(k, v);
  };
  let taken = 0;
  while (addPhoto(small, 'normal', 1, { d: 'x'.repeat(90_000), day: taken })) taken++;
  assert.ok(taken >= 4);
  assert.equal(loadPhotos(small, 'normal', 1).length, taken);
  assert.ok(writeSlot(small, createState('normal', 1), 1));
});

test('きせかえ: ふくごとに いろを おぼえ、くつも かえる', () => {
  const s = createState('normal', 1);
  const { look } = s.player;
  assert.equal(wearOutfit(s, 'ninja').ok, false);
  s.inv.outfits.push('ninja');
  look.outfitColor = '#8cc8f2';
  assert.ok(wearOutfit(s, 'ninja').ok);
  assert.equal(look.outfitColor, OUTFITS.ninja.color);
  wearOutfit(s, 'hoodie');
  assert.equal(look.outfitColor, '#8cc8f2');
  assert.equal(outfitColorFor(look, 'witch'), OUTFITS.witch.color);
  s.money = 10000;
  assert.ok(buyShoes(s, 'loafers').ok);
  assert.equal(buyShoes(s, 'loafers').ok, false);
  assert.ok(s.inv.shoes.includes('loafers'));
});

test('きせかえ: すべての かみがた・ふくに えが あり、うっている おみせが ある', () => {
  for (const id of Object.keys(HAIR_STYLES)) assert.ok(STYLES[id], `hair ${id}`);
  for (const id of Object.keys(BACKS)) assert.ok(HAIR_STYLES[id], `unused back hair ${id}`);
  for (const id of Object.keys(OUTFITS)) assert.ok(GARMENTS[id] || id.startsWith('uniform_'), `outfit ${id}`);
  const shops = SHOPS.map((shop) => shop.id);
  for (const table of [OUTFITS, ACCESSORIES, SHOES]) {
    for (const [id, def] of Object.entries(table)) if (def.price) assert.ok(shops.includes(def.shop), id);
  }
});
