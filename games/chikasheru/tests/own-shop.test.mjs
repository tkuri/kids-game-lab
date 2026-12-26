import test from 'node:test';
import assert from 'node:assert/strict';
import { LOTS, STAFF_TRAITS } from '../src/data/own-shop.js';
import { FURNITURE } from '../src/data/catalog.js';
import { SHOPS } from '../src/data/world.js';
import { createState } from '../src/sim/state.js';
import { exportText, importText, repairState } from '../src/sim/save.js';
import { checkMissions, sleep } from '../src/sim/progress.js';
import { rngFor } from '../src/sim/rng.js';
import { PLACES, placeAt, doorX } from '../src/sim/town.js';
import { encodePoints, decodePoints, thinPoints, isBlankArt, cleanArt, canAddOp } from '../src/sim/art.js';
import {
  openCost, freeLots, openOwnShop, moveOwnShop, editOwnShop, addGoods, editGoods, removeGoods,
  fairPrice, buyChance, priceMood, nextCustomer, finishStand, tickOwnShops,
  hireApplicant, declineApplicant, dismissStaff,
} from '../src/sim/own-shop.js';

const art = { v: 1, ops: [{ t: 'stamp', s: 'heart', x: 120, y: 120, w: 50, c: 6 }] };

function setup(seed = 123) {
  const state = createState('normal', seed);
  const shop = openOwnShop(state, 'kichi', { art });
  const goods = addGoods(state, shop, { kind: 'toy', art });
  return { state, shop, goods };
}

test('空き地の位置と店の順番', () => {
  assert.deepEqual(PLACES.filter(p => p.shop).map(p => p.shop), SHOPS);
  const order = PLACES.map(p => p.shop?.id ?? p.lot?.id ?? p.kind);
  for (const [a, b] of [['hatch', 'kichi'], ['park', 'kouen'], ['ichiba', 'fuku'], ['kira', 'game'], ['kuruma', 'machihazure']]) {
    assert.equal(order[order.indexOf(a) + 1], b);
  }
  for (const p of PLACES.filter(p => p.lot)) {
    assert.equal(p.w, 420);
    assert.equal(placeAt(doorX(p)), p);
  }
});

test('開店、引越し、商品数、じゆうモード', () => {
  const state = createState();
  state.money = 29000;
  for (const [i, cost] of [1000, 8000, 20000].entries()) {
    assert.equal(openCost(state), cost);
    assert.ok(openOwnShop(state, LOTS[i].id));
    assert.equal(openOwnShop(state, LOTS[i].id), null);
  }
  assert.equal(state.money, 0);
  state.money = 50000;
  assert.equal(openOwnShop(state, 'kira'), null);
  assert.equal(freeLots(state).length, 2);
  const shop = state.ownShops[0];
  assert.equal(moveOwnShop(state, shop, 'kouen'), false);
  assert.ok(moveOwnShop(state, shop, 'kira'));
  editOwnShop(shop, { name: 'もも', w: 400, h: 5 });
  assert.deepEqual([shop.name, shop.w, shop.h, state.money], ['もも', 390, 130, 50000]);
  for (let i = 0; i < 6; i++) assert.ok(addGoods(state, shop, { art }));
  assert.equal(addGoods(state, shop), null);
  assert.ok(removeGoods(shop, shop.goods[0].id));
  assert.ok(addGoods(state, shop));
  const creator = createState('creator');
  assert.equal(openCost(creator), 0);
  assert.ok(openOwnShop(creator, 'kichi'));
  assert.equal(openOwnShop(setup().state, 'kouen'), null);
});

test('価格、人気とまとめ買いの期待売上', () => {
  const { state, shop, goods } = setup();
  assert.equal(buyChance(shop, goods), 0.9);
  assert.equal(priceMood(shop, goods), 'good');
  editGoods(goods, { price: 150 });
  assert.equal(priceMood(shop, goods), 'ok');
  const chance = buyChance(shop, goods);
  moveOwnShop(state, shop, 'kouen');
  assert.ok(buyChance(shop, goods) > chance);
  editGoods(goods, { price: 250 });
  assert.ok(buyChance(shop, goods) < 0.03);
  assert.equal(priceMood(shop, goods), 'high');
  const averages = [0.4, 1, 2.5].map((size, i) => {
    const price = [60, 100, 190][i];
    editGoods(goods, { size, price });
    assert.equal(fairPrice(goods), price);
    const rng = rngFor(55);
    let sum = 0;
    for (let j = 0; j < 3000; j++) {
      const sale = nextCustomer(state, shop, rng);
      assert.ok(sale.count >= 1 && sale.count <= 3 - i);
      sum += sale.money;
    }
    return sum / 3000;
  });
  assert.ok(Math.max(...averages) <= 2 * Math.min(...averages));
});

test('初回応募、保留、辞退、雇用、ミッション、退職', () => {
  const { state, shop } = setup();
  assert.deepEqual(tickOwnShops(state, 600), []);
  assert.equal(shop.elapsed, 0);
  const first = finishStand(state, shop, []).applicant;
  assert.ok(first);
  assert.equal(state.hour, 10);
  finishStand(state, shop, []);
  assert.equal(shop.applicant, first);
  assert.ok(declineApplicant(shop));
  function hire() {
    for (let i = 0; i < 30 && !shop.applicant; i++) finishStand(state, shop, []);
    assert.ok(hireApplicant(state, shop));
  }
  hire();
  hire();
  for (let i = 0; i < 20; i++) assert.equal(finishStand(state, shop, []).applicant, null);
  addGoods(state, shop, { art });
  addGoods(state, shop, { art });
  const missions = checkMissions(state).filter(m => m.id.startsWith('own_'));
  assert.deepEqual(missions.map(m => m.reward.money), [500, 300, 1000]);
  assert.ok(dismissStaff(shop, shop.staff[0].id));
  for (const item of [...shop.goods]) removeGoods(shop, item.id);
  assert.deepEqual(tickOwnShops(state, 600), []);
});

test('同じシードで応募者と自動販売を再現し、てきぱきなら早く接客する', () => {
  function run() {
    const { state, shop } = setup(456);
    const { applicant } = finishStand(state, shop, []);
    hireApplicant(state, shop);
    return { applicant, events: tickOwnShops(state, 600), state };
  }
  const result = run();
  assert.deepEqual(result, run());
  const shop = result.state.ownShops[0];
  shop.staff[0].trait = 'quick';
  shop.elapsed = 0;
  const before = shop.serial;
  tickOwnShops(result.state, 23);
  assert.equal(shop.serial, before + 1);
});

test('10分間の自動販売、人数、再現性、保存と翌日', () => {
  const { state, shop } = setup();
  finishStand(state, shop, []);
  hireApplicant(state, shop);
  shop.staff[0].trait = 'smile';
  tickOwnShops(state, 8.5);
  const saved = importText(exportText(state));
  assert.deepEqual(saved.ownShops, state.ownShops);
  const pair = structuredClone(state);
  pair.ownShops[0].staff.push({ ...shop.staff[0], id: 999 });
  const events = tickOwnShops(state, 600);
  assert.deepEqual(events, tickOwnShops(saved, 600));
  assert.ok(tickOwnShops(pair, 600).length > events.length);
  assert.equal(shop.serial, 1 + Math.floor(608.5 / 24));
  assert.equal(pair.ownShops[0].serial, 1 + Math.floor(608.5 / 16));
  assert.ok(state.money / 10 >= 150 && state.money / 10 <= 500);
  assert.equal(shop.total.money, state.money);
  assert.deepEqual(shop.today, shop.total);
  sleep(state);
  assert.deepEqual(shop.today, { sold: 0, money: 0, gifts: 0 });
  assert.ok(shop.total.money > 0);
  assert.ok(tickOwnShops(state, 1e100).length <= 25);
});

test('土地ごとの贈り物が手持ちと図鑑に入る', () => {
  for (const lot of LOTS) {
    const { state, shop } = setup();
    if (shop.lot !== lot.id) moveOwnShop(state, shop, lot.id);
    const rng = rngFor(256);
    const sales = Array.from({ length: 400 }, () => nextCustomer(state, shop, rng));
    const result = finishStand(state, shop, sales);
    assert.equal(result.money, state.money);
    assert.ok(result.gifts.length > 30 && result.gifts.length < 85);
    for (const { kind, id } of result.gifts) {
      if (kind === 'seeds') {
        assert.ok(state.inv.seeds > 2);
        continue;
      }
      const bag = kind === 'treasure' ? 'treasures' : 'furniture';
      assert.ok(state.inv[bag][id] > 0 && state.collection[bag].includes(id));
      if (kind === 'furniture') {
        assert.equal(FURNITURE[id].kind, 'small');
        assert.ok(FURNITURE[id].price > 0 && FURNITURE[id].price <= 600);
      } else assert.ok(['glow_moss', 'rose_quartz', 'old_coin', 'amethyst', 'emerald', 'ammonite', 'fish_fossil'].includes(id));
    }
  }
});

test('点列と絵の修復、上限', () => {
  const points = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 511, y: 511 }];
  assert.equal(encodePoints(points).length, 9);
  assert.deepEqual(decodePoints(encodePoints(points)), points);
  assert.equal(thinPoints(points).length, 2);
  const pen = { t: 'pen', c: 0, w: 4, p: 'AAA' };
  const ops = [null, { ...pen, p: '!!?' }, { ...pen, c: -1 }, pen, { ...pen, w: 0 },
    { ...pen, p: encodePoints(points) }, { ...art.ops[0], s: 'bad' }, ...art.ops];
  assert.deepEqual(cleanArt({ v: 1, ops }, 'goods').ops, [pen, ...art.ops]);
  const full = { v: 1, ops: [{ ...pen, p: 'AAA'.repeat(4000) }] };
  assert.ok(!canAddOp(full, pen));
  assert.deepEqual(cleanArt({ v: 1, ops: [...full.ops, pen] }, 'shop'), full);
  assert.equal(cleanArt({ v: 1, ops: Array(401).fill(pen) }, 'shop').ops.length, 400);
});

test('古いセーブと壊れた店を修復する', () => {
  const { state, shop, goods } = setup();
  delete state.ownShops;
  delete state.stats.goodsMade;
  assert.deepEqual(repairState(state).ownShops, []);
  state.ownShops = [null, {}, shop, { ...shop }, { lot: 'kouen' }];
  shop.staff = [{ trait: 'bad', look: null }];
  Object.assign(goods, { size: 9, price: -5, kind: 'constructor', art: {} });
  const shops = repairState(state).ownShops;
  assert.equal(new Set(shops.map(item => item.lot)).size, 3);
  assert.equal(shops[2].lot, 'kouen');
  assert.ok(Object.hasOwn(STAFF_TRAITS, shops[0].staff[0].trait));
  const fixed = shops[0].goods[0];
  assert.deepEqual([fixed.size, fixed.price, fixed.kind], [2.5, 10, 'food']);
  assert.ok(isBlankArt(fixed.art));
  assert.deepEqual(shops[0].art, art);
});
