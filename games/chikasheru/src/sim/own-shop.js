import {
  LOTS, GOODS_KINDS, STAFF_TRAITS, SHOP_NAMES, STAFF_NAMES, OPEN_COSTS,
  MAX_SHOPS, MAX_GOODS, MAX_STAFF, SHOP_WIDTH, SHOP_HEIGHT, GOODS_PRICE, GOODS_SIZE,
} from '../data/own-shop.js';
import { HAIR_STYLES, HAIR_COLORS, OUTFIT_COLORS } from '../data/world.js';
import { FURNITURE } from '../data/catalog.js';
import { cleanArt } from './art.js';
import { advanceTime, earn, pay } from './progress.js';
import { addToCollection } from './state.js';
import { pick, randInt, rngFor } from './rng.js';

const lotOf = shop => LOTS.find(lot => lot.id === shop.lot);
const has = (shop, trait) => shop.staff.some(person => person.trait === trait);
const smallItems = Object.keys(FURNITURE).filter(id => {
  const item = FURNITURE[id];
  return item.kind === 'small' && item.price > 0 && item.price <= 600;
});
const looks = {
  hair: Object.keys(HAIR_STYLES),
  hairColor: HAIR_COLORS,
  outfit: ['hoodie', 'dress', 'overall', 'jacket', 'tee', 'border', 'jersey', 'sailor', 'frill', 'strawberry'],
  outfitColor: OUTFIT_COLORS,
  skin: ['#ffe0c8', '#f6d2b4', '#fde3d0', '#e9bf9b', '#c98d68'],
};

function bounded(n, [min, max], fallback) {
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

function nameOf(value, fallback) {
  return typeof value === 'string' ? Array.from(value.trim()).slice(0, 20).join('') || fallback : fallback;
}

function counter(n) {
  return Number.isSafeInteger(n) && n >= 0 && n < Number.MAX_SAFE_INTEGER ? n : 0;
}

function records(raw) {
  return { sold: counter(raw?.sold), money: counter(raw?.money), gifts: counter(raw?.gifts) };
}

export function openCost(state) {
  if (state.ownShops.length >= MAX_SHOPS) return null;
  return state.mode === 'creator' ? 0 : OPEN_COSTS[state.ownShops.length];
}

export function freeLots(state) {
  return LOTS.filter(lot => !state.ownShops.some(shop => shop.lot === lot.id));
}

export function editOwnShop(shop, changes) {
  const { name, w, h, art } = { ...shop, ...changes };
  shop.name = nameOf(name, SHOP_NAMES[0]);
  shop.w = Math.round(bounded(w, SHOP_WIDTH, 280));
  shop.h = Math.round(bounded(h, SHOP_HEIGHT, 230));
  // 大きさや名前だけの変更で、同じ絵を描き直さない。
  if (shop.art !== art || !art) shop.art = cleanArt(art, 'shop');
  return shop;
}

function makeShop(id, lot, raw) {
  const shop = {
    id, lot, goods: [], staff: [], applicant: null,
    serial: counter(raw.serial), stands: counter(raw.stands),
    elapsed: bounded(raw.elapsed, [0, 24], 0),
    total: records(raw.total), today: records(raw.today),
  };
  return editOwnShop(shop, raw);
}

export function openOwnShop(state, lot, options = {}) {
  const cost = openCost(state);
  if (cost === null || !freeLots(state).some(item => item.id === lot) || !pay(state, cost)) return null;
  const shop = makeShop(uniqueId(state.ownShops, state.ownShops.length + 1), lot, {});
  state.ownShops.push(editOwnShop(shop, options));
  return shop;
}

export function moveOwnShop(state, shop, lot) {
  if (!state.ownShops.includes(shop) || !freeLots(state).some(item => item.id === lot)) return false;
  shop.lot = lot;
  return true;
}

export function fairPrice(goods) {
  return Math.round(4 + 6 * goods.size) * 10;
}

export function editGoods(goods, changes) {
  const { name, kind, size, price, art } = { ...goods, ...changes };
  goods.name = nameOf(name, 'おたのしみ');
  goods.kind = Object.keys(GOODS_KINDS).includes(kind) ? kind : 'food';
  goods.size = bounded(size, GOODS_SIZE, 1);
  goods.price = Math.round(bounded(price, GOODS_PRICE, fairPrice(goods)));
  if (goods.art !== art || !art) goods.art = cleanArt(art, 'goods');
  return goods;
}

export function addGoods(state, shop, options = {}) {
  if (!state.ownShops.includes(shop) || shop.goods.length >= MAX_GOODS) return null;
  const goods = editGoods({ id: ++state.stats.goodsMade }, options);
  shop.goods.push(goods);
  return goods;
}

function remove(list, id) {
  const i = list.findIndex(item => item.id === id);
  if (i < 0) return false;
  list.splice(i, 1);
  return true;
}

export const removeGoods = (shop, id) => remove(shop.goods, id);
export const dismissStaff = (shop, id) => remove(shop.staff, id);

export function buyChance(shop, goods) {
  const popular = lotOf(shop).likes.includes(goods.kind);
  const peak = Math.min(1, 0.9 + (popular ? 0.06 : 0) + (has(shop, 'smile') ? 0.06 : 0));
  const excess = Math.max(0, goods.price / fairPrice(goods) - 1);
  return peak * Math.max(0.02, 1 - excess / 1.5);
}

export function priceMood(shop, goods) {
  const chance = buyChance(shop, goods);
  return chance >= 0.8 ? 'good' : chance >= 0.45 ? 'ok' : 'high';
}

function chooseGift(shop, rng) {
  const id = pick(rng, lotOf(shop).gifts);
  if (id === 'seeds') return { kind: 'seeds', id: 'flower_seed', n: 1 };
  if (id === 'furniture') return { kind: 'furniture', id: pick(rng, smallItems), n: 1 };
  return { kind: 'treasure', id, n: 1 };
}

function shopRng(state, shop) {
  return rngFor(state.seed, 160, shop.id, ++shop.serial);
}

export function nextCustomer(state, shop, rng) {
  if (!shop.goods.length) return null;
  rng ??= shopRng(state, shop);
  const goods = pick(rng, shop.goods);
  const count = randInt(rng, 1, goods.size < 0.8 ? 3 : goods.size < 1.5 ? 2 : 1);
  const buys = rng() < buyChance(shop, goods);
  const money = buys ? count * goods.price : 0;
  const gift = buys && rng() < (has(shop, 'lucky') ? 0.25 : 0.15) ? chooseGift(shop, rng) : null;
  return { goods, count, buys, money, gift, lookSeed: randInt(rng, 0, 0xffffffff) };
}

function applySale(state, shop, { money, gift, count }) {
  earn(state, money);
  if (gift?.kind === 'seeds') state.inv.seeds += gift.n;
  else if (gift) {
    const key = gift.kind === 'treasure' ? 'treasures' : 'furniture';
    const bag = state.inv[key];
    bag[gift.id] = (bag[gift.id] || 0) + gift.n;
    addToCollection(state, key, gift.id);
  }
  for (const record of [shop.today, shop.total]) {
    record.sold += count;
    record.money += money;
    record.gifts += gift ? 1 : 0;
  }
}

function person(id, raw, rng) {
  const look = { shoes: 'sneakers', acc: 'none' };
  for (const [key, choices] of Object.entries(looks)) {
    const value = raw.look?.[key];
    look[key] = choices.includes(value) ? value : pick(rng, choices);
  }
  const traits = Object.keys(STAFF_TRAITS);
  const trait = traits.includes(raw.trait) ? raw.trait : pick(rng, traits);
  return { id, name: nameOf(raw.name, pick(rng, STAFF_NAMES)), look, trait };
}

function invite(shop, chance, rng) {
  if (shop.applicant || shop.staff.length >= MAX_STAFF || rng() >= chance) return null;
  shop.applicant = person(shop.serial, {}, rng);
  return shop.applicant;
}

export function hireApplicant(state, shop) {
  if (!shop.applicant || shop.staff.length >= MAX_STAFF) return false;
  shop.staff.push(shop.applicant);
  shop.applicant = null;
  state.stats.staffHired++;
  return true;
}

export function declineApplicant(shop) {
  if (!shop.applicant) return false;
  shop.applicant = null;
  return true;
}

// sales はミニゲームで接客した nextCustomer の結果。見送りは数えない。
export function finishStand(state, shop, sales) {
  const result = { sold: 0, money: 0, gifts: [], applicant: null };
  for (const sale of sales) {
    if (!sale?.buys) continue;
    applySale(state, shop, sale);
    result.sold += sale.count;
    result.money += sale.money;
    if (sale.gift) result.gifts.push(sale.gift);
  }
  result.applicant = invite(shop, shop.stands++ === 0 ? 1 : 0.4, shopRng(state, shop));
  advanceTime(state, 2);
  return result;
}

export function tickOwnShops(state, dt) {
  const events = [];
  if (!Number.isFinite(dt) || dt <= 0) return events;
  for (const shop of state.ownShops) {
    if (!shop.staff.length || !shop.goods.length) continue;
    const interval = (shop.staff.length === 1 ? 24 : 16) * (has(shop, 'quick') ? 0.875 : 1);
    // プレー中の秒数だけを受け取り、異常な長さは10分で打ち切る。
    shop.elapsed += Math.min(dt, 600);
    while (shop.elapsed >= interval) {
      shop.elapsed -= interval;
      const rng = shopRng(state, shop);
      const sale = nextCustomer(state, shop, rng);
      if (!sale.buys) continue;
      applySale(state, shop, sale);
      const applicant = invite(shop, 0.03, rng);
      const { money, gift, goods, count } = sale;
      events.push({ shopId: shop.id, money, gift, goods, count, applicant });
    }
  }
  return events;
}

const isRecord = item => item && typeof item === 'object' && !Array.isArray(item);

function objects(value, limit, keys) {
  if (!Array.isArray(value)) return [];
  const items = [];
  for (const item of value) {
    if (isRecord(item) && keys.some(key => Object.hasOwn(item, key))) items.push(item);
    if (items.length === limit) break;
  }
  return items;
}

function uniqueId(list, value) {
  let id = Number.isSafeInteger(value) && value > 0 && value <= 0xffffffff ? value : 1;
  while (list.some(item => item.id === id)) id++;
  return id;
}

export function repairOwnShops(state) {
  const shops = objects(state.ownShops, MAX_SHOPS, ['lot', 'name', 'art', 'goods', 'staff']);
  state.ownShops = [];
  const goods = [];
  let hired = 0;
  for (const raw of shops) {
    const free = freeLots(state);
    // 重複した店を空き地に移す際は、後続の正しい住所を避ける。
    const lot = free.find(item => item.id === raw.lot) ?? free.find(item => !shops.some(s => s.lot === item.id));
    const shop = makeShop(uniqueId(state.ownShops, raw.id), lot.id, raw);
    state.ownShops.push(shop);
    for (const item of objects(raw.goods, MAX_GOODS, ['name', 'art', 'kind', 'price', 'size'])) {
      const product = editGoods({ id: uniqueId(goods, item.id) }, item);
      shop.goods.push(product);
      goods.push(product);
    }
    function restorePerson(item) {
      const id = uniqueId(shop.staff, item.id);
      shop.serial = Math.max(shop.serial, id);
      return person(id, item, rngFor(state.seed, shop.id, id));
    }
    const fields = ['name', 'trait', 'look'];
    for (const item of objects(raw.staff, MAX_STAFF, fields)) shop.staff.push(restorePerson(item));
    if (shop.staff.length < MAX_STAFF && objects([raw.applicant], 1, fields).length) {
      shop.applicant = restorePerson(raw.applicant);
    }
    hired += shop.staff.length;
  }
  state.stats.goodsMade = Math.max(counter(state.stats.goodsMade), ...goods.map(item => item.id));
  state.stats.staffHired = Math.max(counter(state.stats.staffHired), hired);
}
