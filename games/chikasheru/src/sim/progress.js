// Money, shopping, finds, jobs, days, friends, missions. Rules only; the UI shows the results.
import { carById, DRIVE_GOAL } from '../data/cars.js';
import { FURNITURE, WALLS, FLOORS, LIGHTS, CONNECTORS, TOOLS, SECRET_DOOR, ROOM_COST } from '../data/catalog.js';
import {
  TREASURES, JOBS, RESIDENTS, SHOPS, OUTFITS, ACCESSORIES, SHOES, PETS, MAX_PETS, RECIPES, DISHES, MISSIONS,
} from '../data/world.js';
import { addToCollection } from './state.js';
import { baseLevel, roomStats, roomPurpose, roomCount, baseStats, gadgetCount } from './score.js';
import { roomIds, deepestFloor, makeRoom, roomSpan } from './base.js';
import { allBases, baseOfItem } from './sky.js';
import { rngFor, pick } from './rng.js';

const creator = (s) => s.mode === 'creator';
export const MAX_HEARTS = 5;
export const POINTS_PER_HEART = 20;

// ---------- money ----------

export function canAfford(state, price) {
  return creator(state) || state.money >= price;
}

export function pay(state, price) {
  if (creator(state)) return true;
  if (state.money < price) return false;
  state.money -= price;
  return true;
}

export function earn(state, amount) {
  if (creator(state)) return 0;
  const v = Math.max(0, Math.round(amount));
  state.money += v;
  return v;
}

const fail = (reason) => ({ ok: false, reason });

export function levelOk(state, lv = 1) {
  return creator(state) || baseLevel(state).lv >= lv;
}

export function shopOpen(state, shopId) {
  const shop = SHOPS.find((s) => s.id === shopId);
  return !shop?.lv || levelOk(state, shop.lv);
}

// ---------- shopping ----------

export function buyCar(state, id) {
  const car = carById(id);
  if (!car) return fail('この くるまは ないよ');
  const garage = state.garage;
  if (garage.cars.some((c) => c.id === id)) return fail('もう もっているよ');
  if (!pay(state, car.price)) return fail('おかねが たりないよ');
  garage.cars.push({ id, color: car.color });
  garage.current ??= id;
  return { ok: true };
}

export function buyFurniture(state, id, count = 1) {
  const def = FURNITURE[id];
  if (!def || !def.price) return fail('これは かえないよ');
  if (!levelOk(state, def.lv)) return fail(`きちレベル${def.lv}で かえるよ`);
  if (!pay(state, def.price * count)) return fail('おかねが たりないよ');
  state.inv.furniture[id] = (state.inv.furniture[id] || 0) + count;
  addToCollection(state, 'furniture', id);
  return { ok: true };
}

const STYLE_TABLES = { walls: WALLS, floors: FLOORS, lights: LIGHTS };

export function buyStyle(state, kind, id) {
  const def = STYLE_TABLES[kind]?.[id];
  if (!def || def.found) return fail('これは かえないよ');
  if (state.inv[kind].includes(id)) return fail('もう もってるよ');
  if (!pay(state, def.price)) return fail('おかねが たりないよ');
  state.inv[kind].push(id);
  return { ok: true };
}

export function buyConnector(state, type) {
  const def = CONNECTORS[type];
  if (!def) return fail('？');
  if (!levelOk(state, def.lv)) return fail(`きちレベル${def.lv}で かえるよ`);
  if (!pay(state, def.price)) return fail('おかねが たりないよ');
  state.inv.connectors[type] = (state.inv.connectors[type] || 0) + 1;
  return { ok: true };
}

export function buySecretDoor(state) {
  if (!levelOk(state, 3)) return fail('きちレベル3で かえるよ');
  if (!pay(state, SECRET_DOOR.price)) return fail('おかねが たりないよ');
  state.inv.secretDoors += 1;
  return { ok: true };
}

export function toolMissing(state, tool) {
  return Object.entries(tool.need || {}).filter(([id, n]) => (state.inv.treasures[id] || 0) < n);
}

export function buyTool(state, id) {
  const tool = TOOLS.find((t) => t.id === id);
  if (!tool) return fail('？');
  if (state.inv.tools.includes(id)) return fail('もう もってるよ');
  const prev = TOOLS[tool.tier - 1];
  if (prev && !state.inv.tools.includes(prev.id)) return fail(`さきに ${prev.name}を かってね`);
  const missing = toolMissing(state, tool);
  if (missing.length && !creator(state)) return fail(`${missing.map(([m, n]) => `${TREASURES[m].name}×${n}`).join('、')}が いるよ`);
  if (!pay(state, tool.price)) return fail('おかねが たりないよ');
  for (const [m, n] of Object.entries(tool.need || {})) if (!creator(state)) state.inv.treasures[m] -= n;
  state.inv.tools.push(id);
  return { ok: true };
}

export function buyOutfit(state, id) {
  const def = OUTFITS[id];
  if (!def || !def.price) return fail('これは かえないよ');
  if (state.inv.outfits.includes(id)) return fail('もう もってるよ');
  if (!pay(state, def.price)) return fail('おかねが たりないよ');
  state.inv.outfits.push(id);
  addToCollection(state, 'outfits', id);
  return { ok: true };
}

export function buyAccessory(state, id) {
  const def = ACCESSORIES[id];
  if (!def || !def.price) return fail('？');
  if (state.inv.accs.includes(id)) return fail('もう もってるよ');
  if (id === 'crown' && !levelOk(state, 4)) return fail('きちレベル4で かえるよ');
  if (!pay(state, def.price)) return fail('おかねが たりないよ');
  state.inv.accs.push(id);
  return { ok: true };
}

export function buyShoes(state, id) {
  const def = SHOES[id];
  if (!def || !def.price) return fail('これは かえないよ');
  if (state.inv.shoes.includes(id)) return fail('もう もってるよ');
  if (!pay(state, def.price)) return fail('おかねが たりないよ');
  state.inv.shoes.push(id);
  return { ok: true };
}

// Puts on a garment in its own colour, or in the colour it was last worn in.
export function wearOutfit(state, id) {
  const look = state.player.look;
  if (!OUTFITS[id] || !(creator(state) || state.inv.outfits.includes(id))) return fail('もってないよ');
  look.outfitColors = { ...look.outfitColors, [look.outfit]: look.outfitColor };
  look.outfit = id;
  look.outfitColor = outfitColorFor(look, id);
  return { ok: true };
}

export function outfitColorFor(look, id) {
  return look.outfitColors?.[id] || OUTFITS[id].color;
}

export function adoptPet(state, kind, name) {
  const def = PETS[kind];
  if (!def) return fail('？');
  if (state.pets.length >= MAX_PETS) return fail(`ペットは ${MAX_PETS}ひきまでだよ`);
  if (!def.found && !pay(state, def.price)) return fail('おかねが たりないよ');
  const pet = { uid: state.base.nextUid++, kind, name: name || def.name, follow: false, f: 0, x: 15, hearts: 0, home: null, egg: kind === 'dragon' ? state.day : null };
  state.pets.push(pet);
  addToCollection(state, 'pets', kind);
  return { ok: true, pet };
}

export function buySeeds(state, n = 3) {
  if (!pay(state, TREASURES.flower_seed.price * n)) return fail('おかねが たりないよ');
  state.inv.seeds += n;
  return { ok: true };
}

export function sellTreasure(state, id, n = 1) {
  const have = state.inv.treasures[id] || 0;
  if (have < n || !TREASURES[id]) return fail('もってないよ');
  state.inv.treasures[id] = have - n;
  const got = earn(state, TREASURES[id].price * n);
  return { ok: true, money: got };
}

export function sellFurniture(state, id) {
  const have = state.inv.furniture[id] || 0;
  const def = FURNITURE[id];
  if (!have || !def) return fail('もってないよ');
  state.inv.furniture[id] = have - 1;
  const value = def.price ? Math.floor(def.price / 2) : 300;
  return { ok: true, money: earn(state, value) };
}

export function buildRoom(state, f, b) {
  if (state.base.grid[f]?.[b] !== -1) return fail('トンネルを へやに できるよ');
  if (!canAfford(state, ROOM_COST)) return fail(`へやにするには ${ROOM_COST}えん いるよ`);
  const result = makeRoom(state.base, f, b);
  if (result.ok) pay(state, ROOM_COST);
  return result;
}

// ---------- underground finds ----------

export function giveFind(state, f, content) {
  const lines = [];
  state.dig.count += 1;
  switch (content.type) {
    case 'treasure': {
      state.inv.treasures[content.id] = (state.inv.treasures[content.id] || 0) + 1;
      state.dig.found[content.id] = (state.dig.found[content.id] || 0) + 1;
      const isNew = addToCollection(state, 'treasures', content.id);
      lines.push({ icon: 'treasure', id: content.id, text: `${TREASURES[content.id].name}を みつけた！${isNew ? '（はじめて！）' : ''}` });
      break;
    }
    case 'chest':
      state.stats.chests = (state.stats.chests || 0) + 1;
      if (content.money) {
        earn(state, content.money);
        lines.push({ icon: 'chest', text: `たからばこ！ ${content.money}えん はいってた！` });
      } else {
        state.inv.furniture[content.item] = (state.inv.furniture[content.item] || 0) + 1;
        addToCollection(state, 'furniture', content.item);
        lines.push({ icon: 'chest', item: content.item, text: `たからばこ！ ${FURNITURE[content.item].name}が はいってた！` });
      }
      break;
    case 'blueprint':
      if (!state.inv.blueprints.includes(content.id)) state.inv.blueprints.push(content.id);
      lines.push({ icon: 'blueprint', item: content.id, text: `せっけいずを みつけた！「${FURNITURE[content.id].name}」が つくれるよ（こうさくだい）` });
      break;
    case 'coins':
      earn(state, content.money);
      lines.push({ icon: 'coin', text: `ちいさな コイン！ ${content.money}えん` });
      break;
    case 'cave':
      lines.push(...caveRewards(state, content.cave));
      break;
    default:
      lines.push({ icon: 'dirt', text: 'ふかふかの つち。ひろく なった！' });
  }
  return lines;
}

function caveRewards(state, caveId) {
  const room = Object.values(state.base.rooms).find((r) => r.cave === caveId);
  const lines = [{ icon: 'cave', text: `${room?.name || 'どうくつ'}を はっけん！ そのまま へやに なったよ！` }];
  const roomId = Number(Object.keys(state.base.rooms).find((k) => state.base.rooms[k].cave === caveId));
  if (caveId === 'moss') {
    state.inv.map = { found: state.day, done: false };
    lines.push({ icon: 'map', text: 'ふるい たからのちずを みつけた！ まちの こうえんに ×じるし…？' });
  }
  if (caveId === 'ruins') state.inv.treasures.tiny_crown = (state.inv.treasures.tiny_crown || 0) + 1;
  const creature = { moss: 'mole', garden: 'fuwamoko', stars: 'dragon' }[caveId];
  if (creature && state.pets.length < MAX_PETS) {
    const got = adoptPet(state, creature);
    if (got.ok) {
      got.pet.home = roomId;
      const span = roomSpan(state.base, roomId);
      if (span) Object.assign(got.pet, { f: span.f, x: span.x0 + 1.5 });
      lines.push({ icon: 'pet', pet: creature, text: creature === 'dragon' ? 'ふしぎな たまごを みつけた！ ねむると…？' : `ねむっていた ${PETS[creature].name}が なかまに なった！` });
    }
  }
  return lines;
}

// ---------- jobs ----------

export function jobLevel(state, jobId) {
  return state.jobs[jobId]?.level || 1;
}

export function jobPay(base, level, stars) {
  const mult = [0.7, 1, 1.25, 1.5][Math.max(0, Math.min(3, stars))];
  return Math.round((base * (1 + 0.1 * (level - 1)) * mult) / 10) * 10;
}

export function finishJob(state, jobId, stars, score = 0) {
  const job = JOBS[jobId];
  const rec = (state.jobs[jobId] ||= { count: 0, best: 0, level: 1 });
  const first = rec.count === 0;
  const payAmount = jobPay(job.base, rec.level, stars);
  rec.count += 1;
  rec.best = Math.max(rec.best, score);
  const before = rec.level;
  rec.level = Math.min(5, 1 + Math.floor(rec.count / 3));
  const unlocked = [];
  if (rec.level >= 2 && OUTFITS[`uniform_${jobId}`] && !state.inv.outfits.includes(`uniform_${jobId}`)) {
    state.inv.outfits.push(`uniform_${jobId}`);
    addToCollection(state, 'outfits', `uniform_${jobId}`);
    unlocked.push(`${OUTFITS[`uniform_${jobId}`].name}を もらった！`);
  }
  const bonus = first ? 500 : 0;
  earn(state, payAmount + bonus);
  state.stats.jobs += 1;
  advanceTime(state, 2);
  const keeper = SHOPS.find((s) => s.job === jobId);
  if (keeper) addFriend(state, keeper.id, 6);
  return { pay: payAmount, bonus, first, level: rec.level, levelUp: rec.level > before, unlocked };
}

// ---------- time ----------

export function advanceTime(state, hours) {
  state.hour = Math.min(22, state.hour + hours);
}

export function isNight(state) {
  return state.hour >= 18;
}

export function sleep(state) {
  state.day += 1;
  state.hour = 8;
  state.stats.sleeps += 1;
  for (const shop of state.ownShops) shop.today = { sold: 0, money: 0, gifts: 0 };
  state.daily = { day: state.day, park: [], islands: [], puffs: [], puffOrigin: state.sky.arrived ? state.sky.x : null, heist: false, radar: false, visitors: [], talked: [] };
  const news = [];
  // Garden: planted seeds grow one stage per night.
  for (const [uid, g] of Object.entries(state.garden)) {
    if (!baseOfItem(state, Number(uid))) {
      delete state.garden[uid];
      continue;
    }
    if (g.stage < 3) {
      g.stage += 1;
      if (g.stage === 3) news.push('はなが さいたよ！');
    }
  }
  for (const pet of state.pets) {
    if (pet.egg !== null && pet.egg !== undefined && state.day > pet.egg) {
      pet.egg = null;
      news.push('たまごから こドラゴンが うまれた！');
    }
  }
  return news;
}

// ---------- friends ----------

export function person(state, id) {
  return (state.people[id] ||= { points: 0, talkDay: 0, reqDone: 0, gifts: 0 });
}

export function hearts(state, id) {
  return Math.min(MAX_HEARTS, Math.floor(person(state, id).points / POINTS_PER_HEART));
}

export function addFriend(state, id, points) {
  const p = person(state, id);
  const before = hearts(state, id);
  p.points = Math.max(0, Math.min(MAX_HEARTS * POINTS_PER_HEART, p.points + points));
  const after = hearts(state, id);
  return { before, after, up: after > before };
}

const LIKE_GIFTS = {
  cute: ['plush_big', 'ribbon', 'heart_mirror', 'candy_lamp', 'plush_bunny'],
  cool: ['neon', 'robot_deco', 'gaming_chair', 'holo_globe', 'speaker'],
  fun: ['pet_toy', 'trampoline', 'game_console', 'poster'],
  chic: ['teaset', 'vase', 'cafe_table', 'curtain', 'clock'],
  cozy: ['plant', 'cushion', 'rug_long', 'plant_big', 'lamp_floor'],
};

export function talk(state, id) {
  const p = person(state, id);
  if (p.talkDay === state.day) return { first: false };
  p.talkDay = state.day;
  const r = addFriend(state, id, 4);
  return { first: true, ...r, gift: r.up ? friendGift(state, id) : null };
}

export function friendGift(state, id) {
  const res = RESIDENTS.find((r) => r.id === id);
  if (!res) return null;
  const p = person(state, id);
  const list = LIKE_GIFTS[res.likes];
  const gift = list[p.gifts % list.length];
  p.gifts += 1;
  state.inv.furniture[gift] = (state.inv.furniture[gift] || 0) + 1;
  addToCollection(state, 'furniture', gift);
  return gift;
}

// One gentle request per resident per day. Deterministic from seed and day.
export function requestFor(state, id) {
  const idx = RESIDENTS.findIndex((r) => r.id === id);
  if (idx < 0) return null;
  const p = person(state, id);
  if (p.reqDone === state.day) return null;
  const rng = rngFor(state.seed, state.day, idx, 5);
  const kinds = ['gem', 'fossil', 'plant', 'dish', 'lost', 'visit'];
  const kind = pick(rng, kinds);
  if (kind === 'lost') return { kind, x: 500 + Math.floor(rng() * 2600), text: 'おとしものを しちゃった… まちの どこかで キラッと ひかってるかも' };
  if (kind === 'visit') return { kind, text: 'きみの ひみつきちに あそびに いきたいな！' };
  if (kind === 'dish') return { kind, text: 'てづくりの りょうりを たべてみたいな（キッチンで つくれるよ）' };
  const name = { gem: 'ほうせき', fossil: 'かせき', plant: 'ふしぎな しょくぶつ' }[kind];
  return { kind, text: `ちかで みつけた ${name}を 1こ みせてほしいな` };
}

export function requestItems(state, req) {
  if (!req) return [];
  if (req.kind === 'dish') return Object.entries(state.inv.dishes).filter(([, n]) => n > 0).map(([d]) => ({ type: 'dish', id: d }));
  if (['gem', 'fossil', 'plant'].includes(req.kind)) {
    return Object.entries(state.inv.treasures).filter(([t, n]) => n > 0 && TREASURES[t]?.kind === req.kind && t !== 'flower_seed').map(([t]) => ({ type: 'treasure', id: t }));
  }
  return [];
}

export function completeRequest(state, id, give = null) {
  const req = requestFor(state, id);
  if (!req) return fail('いまは おねがいが ないよ');
  if (give?.type === 'treasure') {
    if (!(state.inv.treasures[give.id] > 0)) return fail('もってないよ');
    state.inv.treasures[give.id] -= 1;
  }
  if (give?.type === 'dish') {
    if (!(state.inv.dishes[give.id] > 0)) return fail('もってないよ');
    state.inv.dishes[give.id] -= 1;
  }
  person(state, id).reqDone = state.day;
  const money = earn(state, 300 + hearts(state, id) * 100);
  const r = addFriend(state, id, 15);
  const gift = r.up ? friendGift(state, id) : null;
  return { ok: true, money, gift, ...r };
}

export function inviteFriend(state, id) {
  if (hearts(state, id) < 1 && !creator(state)) return fail('もうすこし なかよく なってからね');
  if (state.daily.visitors.includes(id)) return fail('もう よんでるよ');
  if (state.daily.visitors.length >= 3) return fail('いちどに 3にんまでだよ');
  state.daily.visitors.push(id);
  state.stats.invites += 1;
  return { ok: true };
}

// What a visitor says about a room: always kind, about what the room is best at.
export function visitorComment(state, visitorId, roomId) {
  const res = RESIDENTS.find((r) => r.id === visitorId);
  const { stats, bonuses } = roomStats(state, roomId);
  const purpose = roomPurpose(state, roomId);
  const like = res?.likes || 'cozy';
  const lines = {
    cute: ['かわいい〜！ ずっと いたい！', 'ふわふわで ときめく〜♪', 'このいろ、だいすき！'],
    cool: ['かっこいい…！ ひみつきち みたい！', 'このそうち、うごくの!?', 'ひかってて クール！'],
    fun: ['ここで あそびたい！', 'わくわくが とまらない！', 'すごい！ あそべる へやだ！'],
    chic: ['おしゃれ〜。センス いいね。', 'まるで おみせ みたい！', 'くみあわせが すてき。'],
    cozy: ['ほっと するのう。', 'ねむく なっちゃうね…', 'おちつく へやだね。'],
  };
  const top = Object.entries(stats).filter(([k]) => k !== 'rare').sort((a, b) => b[1] - a[1])[0]?.[0] || like;
  const key = stats[like] >= 4 ? like : top;
  const rng = rngFor(state.seed, state.day, roomId, visitorId.length);
  let text = pick(rng, lines[key] || lines.cozy);
  if (bonuses.includes('かわいい＋かっこいい ミックス')) text = 'かわいいのに かっこいい！ こんな へや はじめて！';
  if (purpose.id === 'cave') text = 'ほんものの どうくつだ…！ すごい！';
  return { text, likes: stats[like] >= 4, key };
}

// ---------- cooking, crafting, garden ----------

export function cook(state, a, b) {
  const key = [a, b].sort().join('+');
  const dish = DISHES[key] || 'ふしぎな りょうり';
  state.inv.dishes[dish] = (state.inv.dishes[dish] || 0) + 1;
  const isNew = addToCollection(state, 'dishes', dish);
  return { dish, isNew };
}

export function craftMissing(state, recipeId) {
  return Object.entries(RECIPES[recipeId].need).filter(([id, n]) => (state.inv.treasures[id] || 0) < n);
}

export function craft(state, recipeId) {
  if (!RECIPES[recipeId]) return fail('？');
  if (!state.inv.blueprints.includes(recipeId)) return fail('せっけいずが ないよ');
  const missing = craftMissing(state, recipeId);
  if (missing.length && !creator(state)) return fail('そざいが たりないよ');
  if (!creator(state)) for (const [id, n] of Object.entries(RECIPES[recipeId].need)) state.inv.treasures[id] -= n;
  state.inv.furniture[recipeId] = (state.inv.furniture[recipeId] || 0) + 1;
  addToCollection(state, 'furniture', recipeId);
  state.stats.crafted += 1;
  return { ok: true };
}

export const FLOWERS = ['チューリップ', 'ひまわり', 'あさがお', 'バラ', 'すずらん', 'コスモス'];

export function plant(state, uid, kind) {
  const it = baseOfItem(state, uid)?.items.find((o) => o.uid === uid);
  if (!it || FURNITURE[it.id].play !== 'grow') return fail('？');
  if (state.garden[uid]) return fail('もう うえてあるよ');
  if (kind === 'star') {
    if (!(state.inv.treasures.star_seed > 0) && !creator(state)) return fail('ほしのはなの たねが ないよ');
    if (!creator(state)) state.inv.treasures.star_seed -= 1;
  } else {
    if (state.inv.seeds <= 0 && !creator(state)) return fail('たねが ないよ（おはなやで かえるよ）');
    if (!creator(state)) state.inv.seeds -= 1;
  }
  const rng = rngFor(state.seed, state.day, uid);
  state.garden[uid] = { kind, flower: kind === 'star' ? 'ほしのはな' : pick(rng, FLOWERS), stage: creator(state) ? 3 : 0, day: state.day };
  return { ok: true };
}

export function harvest(state, uid) {
  const g = state.garden[uid];
  if (!baseOfItem(state, uid) || !g || g.stage < 3) return fail('まだ さいてないよ');
  delete state.garden[uid];
  const isNew = addToCollection(state, 'flowers', g.flower);
  if (g.kind === 'star') earn(state, 400);
  return { ok: true, flower: g.flower, isNew };
}

// ---------- missions and achievements ----------

function anyRoom(state, test) {
  return allBases(state).flatMap(roomIds).some((id) => test(roomStats(state, id).stats, roomPurpose(state, id).id));
}

const MISSION_CHECKS = {
  buy_car: (s) => s.garage.cars.length > 0,
  drive_car: (s) => s.stats.driveDistance >= DRIVE_GOAL,
  first_job: (s) => s.stats.jobs >= 1,
  buy_plush: (s) => ['plush_bear', 'plush_bunny', 'plush_big'].some((id) => s.collection.furniture.includes(id)),
  place_3: (s) => (s.stats.placed || 0) >= 3,
  wallpaper: (s) => (s.stats.styled || 0) >= 1,
  dig_first: (s) => s.dig.count >= 1,
  new_room: (s) => roomCount(s) >= 2,
  sky_visit: (s) => s.stats.skyVisits >= 1,
  sky_fly: (s) => s.stats.flights >= 1,
  sky_expand: (s) => s.stats.skyExpanded >= 1,
  cute_room: (s) => anyRoom(s, (st, p) => st.cute >= 10 && p === 'bed'),
  floor2: (s) => (s.stats.deepestVisit || 0) >= 1,
  chest: (s) => (s.stats.chests || 0) >= 1,
  play_room: (s) => s.stats.played >= 1,
  jobs_3: (s) => Object.values(s.jobs).filter((j) => j.count > 0).length >= 3,
  cave: (s) => s.base.caves.length >= 1,
  pet: (s) => s.pets.length >= 1,
  dress: (s) => (s.stats.dressed || 0) >= 1,
  game_room: (s) => anyRoom(s, (st, p) => p === 'game'),
  invite: (s) => s.stats.invites >= 1,
  photo: (s) => s.stats.photos >= 1,
  cool_room: (s) => anyRoom(s, (st, p) => st.cool >= 12 && p === 'command'),
  floor4: (s) => deepestFloor(s.base) >= 3,
  shard: (s) => s.collection.treasures.includes('rainbow_shard'),
  own_shop: (s) => s.ownShops.length > 0,
  own_goods: (s) => s.stats.goodsMade >= 3,
  own_staff: (s) => s.stats.staffHired > 0,
  jobs_all: (s) => Object.keys(JOBS).every((j) => s.jobs[j]?.count > 0),
  gadget: (s) => gadgetCount(s) >= 1,
  rooms_8: (s) => roomCount(s) >= 8,
  fun_big: (s) => baseStats(s).fun >= 40,
  deepest: (s) => deepestFloor(s.base) >= 7,
};

export function missionStatus(state) {
  return MISSIONS.map((m) => ({ ...m, done: state.missions.done.includes(m.id) }));
}

// Completes any newly satisfied missions and grants their rewards.
export function checkMissions(state) {
  const done = [];
  for (const m of MISSIONS) {
    if (state.missions.done.includes(m.id)) continue;
    if (!MISSION_CHECKS[m.id]?.(state)) continue;
    state.missions.done.push(m.id);
    const r = m.reward;
    if (r.money) earn(state, r.money);
    if (r.item) {
      state.inv.furniture[r.item] = (state.inv.furniture[r.item] || 0) + 1;
      addToCollection(state, 'furniture', r.item);
    }
    if (r.treasure) {
      state.inv.treasures[r.treasure] = (state.inv.treasures[r.treasure] || 0) + 1;
      addToCollection(state, 'treasures', r.treasure);
    }
    if (r.connector) state.inv.connectors[r.connector] = (state.inv.connectors[r.connector] || 0) + 1;
    done.push(m);
  }
  return done;
}

export const ACHIEVEMENTS = [
  { id: 'caves_all', text: 'どうくつ はかせ（どうくつを 7つ はっけん）', check: (s) => s.base.caves.length >= 7 },
  { id: 'treasure_10', text: 'おたから コレクター（10しゅるい）', check: (s) => s.collection.treasures.length >= 10 },
  { id: 'job_master', text: 'おしごと めいじん（どこかで レベル5）', check: (s) => Object.values(s.jobs).some((j) => j.level >= 5) },
  { id: 'pets_3', text: 'どうぶつ なかよし（ペット 3びき）', check: (s) => s.pets.length >= 3 },
  { id: 'dishes_5', text: 'りょうりにん（りょうり 5しゅるい）', check: (s) => s.collection.dishes.length >= 5 },
  { id: 'flowers_4', text: 'おはな はかせ（はな 4しゅるい）', check: (s) => s.collection.flowers.length >= 4 },
  { id: 'photos_10', text: 'しゃしんか（しゃしん 10まい）', check: (s) => s.stats.photos >= 10 },
  { id: 'heist', text: 'おもちゃロボに かった！', check: (s) => s.stats.heists >= 1 },
  { id: 'secret', text: 'ひみつの とびらの もちぬし', check: (s) => s.base.secretDoors.length >= 1 },
  { id: 'friends', text: 'まちの にんきもの（だれかと ハート5）', check: (s) => Object.keys(s.people).some((id) => hearts(s, id) >= 5) },
  { id: 'mix', text: 'かわいい＋かっこいい（ミックスの へや）', check: (s) => allBases(s).flatMap(roomIds).some((id) => roomStats(s, id).bonuses.includes('かわいい＋かっこいい ミックス')) },
  { id: 'lv8', text: 'ゆめの ちかワールド（きちレベル8）', check: (s) => s.mode === 'normal' && baseLevel(s).lv >= 8 },
];

export function checkAchievements(state) {
  const got = [];
  for (const a of ACHIEVEMENTS) {
    if (!state.achievements.includes(a.id) && a.check(state)) {
      state.achievements.push(a.id);
      got.push(a);
    }
  }
  return got;
}
