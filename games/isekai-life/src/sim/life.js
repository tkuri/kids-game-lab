import { RANKS, MATERIALS, RECIPES, PETS, FOODS, TREASURES, MONSTERS, STAGES, JOBS, PLANETS, CHESTS, jobPlanet } from '../data/content.js';
import { nextRandom } from './random.js';
import { STYLES, styleUnlocked, floorsOf, validFloors, constructionCost, materialDelta, architectureBonus } from './architecture.js';
import { FURNITURE } from '../data/furniture.js';
import { editInterior, interiorBonus, roomOf } from './interior.js';
import { achievements } from './collections.js';
import { syncResidents, talkToResident } from './resident-social.js';
import { calendar, festivalStatus, festivalKey, festivalHeld, contestRibbon } from './festivals.js';
import { LAND_W, LAND_H, DISTRICTS, key, inLand, districtForKey, districtCells } from './land.js';
export { LAND_W, LAND_H, key, inLand } from './land.js';

export { calendar } from './festivals.js';

export const VERSION = 2;
export const rankIndex = (earned) => RANKS.findLastIndex((rank) => earned >= rank[1]);
export const rank = (state) => RANKS[rankIndex(state.earned)];

export function treasureMaterial(value, treasureId) {
  const id = treasureId === 'rainbow' ? 'rainbow' : value < 30000 ? 'wood' : value < 100000 ? 'stone' : 'crystal';
  return { id, count: Math.max(1, Math.floor(value / MATERIALS[id].price)) };
}

export function createLife(seed = 123456) {
  return {
    version: VERSION,
    seed: seed >>> 0,
    money: 0,
    earned: 0,
    land: [],
    buildings: [],
    chest: {},
    chestStyle: null,
    pending: [],
    pets: [],
    activePet: null,
    food: {},
    treasures: [],
    collection: [],
    jobs: 0,
    adventures: 0,
    deepest: 0,
    equipment: 'stick',
    hp: 100,
    nextId: 1,
    walk: 0,
    settings: { muted: false, reduced: false },
  };
}

function requireRule(condition, message) {
  if (!condition) throw new Error(message);
}

function quantity(value, max = 9999) {
  requireRule(Number.isSafeInteger(value) && value > 0 && value <= max, '数をたしかめてね');
}

function pay(state, price) {
  requireRule(Number.isSafeInteger(price) && price >= 0 && state.money >= price, 'お金がたりないよ。仕事や冒険に行こう！');
  state.money -= price;
}

function remember(state, id) {
  if (!state.collection.includes(id)) state.collection.push(id);
}

export function connected(cells) {
  if (!cells.length) return false;
  const remaining = new Set(cells);
  const visit = [cells[0]];
  remaining.delete(cells[0]);
  for (let i = 0; i < visit.length; i++) {
    const [x, y] = visit[i].split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const neighbor = key(x + dx, y + dy);
      if (remaining.delete(neighbor)) visit.push(neighbor);
    }
  }
  return remaining.size === 0;
}

export function landSign(state, selection = [], districtId = districtForKey(selection[0])?.id || 'north') {
  const district = DISTRICTS.find((item) => item.id === districtId) || DISTRICTS[0];
  const owned = districtCells(state, district).length;
  return {
    district: district.id,
    name: district.name,
    unlocked: rankIndex(state.earned) >= district.rank,
    owned,
    area: selection.length,
    price: selection.length * 20000,
    owner: 'あなた専用の予約地（未購入）',
    surroundings: district.surroundings,
    directions: district.id === 'south' && !owned ? '最初は橋のたもとの金色のマスから' : '東西南北の空きマスへ',
    maximum: LAND_W * LAND_H,
    remaining: LAND_W * LAND_H - owned,
    totalMaximum: 240,
  };
}

export function suggestLand(state, amount = 20, districtId = 'north') {
  const district = DISTRICTS.find((item) => item.id === districtId);
  if (!district || rankIndex(state.earned) < district.rank) return [];
  const selected = [];
  const owned = new Set(state.land);
  const localOwned = districtCells(state, district);
  const frontier = localOwned.length ? [...localOwned] : [district.entrance[0]];
  const visited = new Set(frontier);
  for (let i = 0; i < frontier.length && selected.length < amount; i++) {
    const cell = frontier[i];
    if (!owned.has(cell)) selected.push(cell);
    const [x, y] = cell.split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const neighbor = key(x + dx, y + dy);
      if (districtForKey(neighbor) === district && !visited.has(neighbor)) {
        visited.add(neighbor);
        frontier.push(neighbor);
      }
    }
  }
  if (!selected.length || connected(selected)) return selected;
  selected.length = 0;
  const neighbors = (cell) => {
    const [x, y] = cell.split(',').map(Number);
    return [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([dx, dy]) => key(x + dx, y + dy)).filter((next) => districtForKey(next) === district && !owned.has(next));
  };
  // Grow one connected empty patch. A multi-source frontier can split a purchase.
  const starts = localOwned.length ? [...new Set(localOwned.flatMap(neighbors))] : [district.entrance[0]];
  for (const start of starts) {
    const queue = [start];
    const seen = new Set(queue);
    for (let i = 0; i < queue.length && i < amount; i++) {
      for (const neighbor of neighbors(queue[i])) {
        if (!seen.has(neighbor)) {
          seen.add(neighbor);
          queue.push(neighbor);
        }
      }
    }
    const candidate = queue.slice(0, amount);
    if (candidate.length > selected.length) selected.splice(0, selected.length, ...candidate);
    if (selected.length >= amount) break;
  }
  return selected;
}

export function buildingCells(building) {
  const w = building.rotation % 2 ? building.h : building.w;
  const h = building.rotation % 2 ? building.w : building.h;
  const cells = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) cells.push(key(building.x + x, building.y + y));
  }
  return cells;
}

export function customRecipe(options) {
  const { w = 2, h = 2, wall = 'wood', roof = 'triangle', windows = 2, door = 'round' } = options;
  requireRule([1, 2, 3].includes(w) && [1, 2, 3].includes(h), '大きさは1〜3マスだよ');
  requireRule(Object.hasOwn(MATERIALS, wall), '壁の材料が見つからないよ');
  requireRule(['triangle', 'flat', 'dome'].includes(roof) && ['round', 'square'].includes(door), '形を選んでね');
  requireRule(Number.isInteger(windows) && windows >= 0 && windows <= 4, '窓は0〜4こだよ');
  requireRule(options.style === undefined || Object.hasOwn(STYLES, options.style), 'たてもののふうをえらんでね');
  const floors = options.floors === undefined ? [{ wall, windows }] : options.floors;
  requireRule(validFloors(floors), '1〜3かいの壁と窓をたしかめてね');
  const cost = constructionCost(w, h, floors);
  const extra = {};
  if (options.floors !== undefined) extra.floors = structuredClone(floors);
  if (options.style !== undefined) extra.style = options.style;
  return { name: 'じぶんの家', kind: 'home', w, h, wall: floors[0].wall, roof, windows: floors[0].windows, door, cost, unlock: 0, ...extra };
}

// Pure preview and commit share normalization and paid-glazing accounting.
export function buildingEdit(building, action) {
  const edited = structuredClone(building);
  for (const field of ['x', 'y', 'rotation', 'color', 'roof', 'door']) {
    if (action[field] !== undefined) edited[field] = action[field];
  }
  if (building.recipe === 'custom' && (action.floors !== undefined || action.style !== undefined)) {
    const previous = floorsOf(building);
    requireRule(action.style === undefined || Object.hasOwn(STYLES, action.style), 'たてもののふうをえらんでね');
    const floors = action.floors === undefined ? previous : action.floors;
    requireRule(validFloors(floors), '1〜3かいの壁と窓をたしかめてね');
    edited.floors = floors.map((floor, index) => ({
      wall: floor.wall,
      windows: floor.windows,
      windowCost: previous[index] ? previous[index].windowCost ?? previous[index].windows : floor.windows,
    }));
    Object.assign(edited, customRecipe({ ...edited, style: action.style ?? edited.style ?? 'normal' }));
  } else requireRule(action.floors === undefined && action.style === undefined, 'じぶんで設計した家をえらんでね');
  return { building: edited, delta: materialDelta(building.cost, edited.cost) };
}

export function canPlace(state, building, ignoreId = null) {
  if (!Number.isInteger(building.x) || !Number.isInteger(building.y) || !Number.isInteger(building.rotation) || building.rotation < 0 || building.rotation > 3) return false;
  const occupied = new Set(state.buildings.filter((b) => b.id !== ignoreId).flatMap(buildingCells));
  const district = districtForKey(key(building.x, building.y));
  if (!district || !buildingCells(building).every((cell) => districtForKey(cell) === district)) return false;
  return buildingCells(building).every((cell) => state.land.includes(cell) && !occupied.has(cell) && cell !== state.land[0]);
}

export function recipeUnlocked(state, recipe, rating = evaluation(state)) {
  return rating.score >= recipe.unlock && rankIndex(state.earned) >= (recipe.rank || 0) && (!recipe.festival || festivalHeld(state, recipe.festival)) && (!recipe.resident || state.collection.includes(`residentGift:${recipe.resident}`));
}

export function chestProgress(state) {
  const score = evaluation(state).score;
  const level = CHESTS.findLastIndex((chest) => state.land.length >= chest.area && score >= chest.score);
  const style = state.chestStyle === null || state.chestStyle === undefined ? level : Math.min(level, state.chestStyle);
  return { level, style, ...CHESTS[style], delivery: state.land.length >= 40 && score >= 25 };
}

// Shared edges count, including the full footprint of rotated buildings.
export function adjacent(a, b) {
  const cells = new Set(buildingCells(b));
  return buildingCells(a).some((cell) => {
    const [x, y] = cell.split(',').map(Number);
    return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]].some(([nx, ny]) => cells.has(key(nx, ny)));
  });
}

export function townBonuses(state) {
  const homes = state.buildings.filter((b) => b.kind === 'home');
  const shops = state.buildings.filter((b) => b.kind === 'shop');
  const gardens = state.buildings.filter((b) => b.kind === 'nature');
  const roads = state.buildings.filter((b) => b.kind === 'path');
  const remaining = new Set(roads);
  const networks = [];
  while (remaining.size) {
    const group = [remaining.values().next().value];
    remaining.delete(group[0]);
    for (let i = 0; i < group.length; i++) {
      for (const road of remaining) {
        if (adjacent(group[i], road)) {
          remaining.delete(road);
          group.push(road);
        }
      }
    }
    networks.push(group);
  }
  return {
    neighborhood: homes.filter((home) => shops.some((shop) => adjacent(home, shop))).length,
    roads: homes.filter((home) => networks.some((network) => network.some((road) => adjacent(home, road)) && shops.some((shop) => network.some((road) => adjacent(shop, road))))).length,
    waterside: gardens.filter((b) => b.recipe === 'flower' && gardens.some((other) => ['pond', 'waterfall'].includes(other.recipe) && adjacent(b, other))).length,
    village: homes.filter((home) => gardens.some((garden) => adjacent(home, garden))).length,
  };
}

export function evaluation(state) {
  const buildings = state.buildings;
  const count = buildings.length;
  // Small souvenirs add a little beauty without replacing homes and facilities.
  const weight = (b) => RECIPES[b.recipe]?.festival || RECIPES[b.recipe]?.resident ? .25 : 1;
  const weightedCount = buildings.reduce((sum, b) => sum + weight(b), 0);
  const kinds = [...new Map(buildings.map((b) => [b.recipe, weight(b)])).values()].reduce((sum, value) => sum + value, 0);
  const nature = buildings.filter((b) => b.kind === 'nature').length;
  const homes = buildings.filter((b) => b.kind === 'home').length;
  const shops = buildings.filter((b) => b.kind === 'shop' || b.kind === 'public').length;
  const density = weightedCount / Math.max(1, state.land.length);
  const harmony = buildings.filter((b) => buildings.some((other) => other.id !== b.id && Math.hypot(other.x - b.x, other.y - b.y) <= 3)).reduce((sum, b) => sum + weight(b), 0);
  const bonuses = townBonuses(state);
  const roomBonus = interiorBonus(state);
  const values = [
    Math.min(100, homes * 18 + shops * 8 + harmony * 3 + bonuses.neighborhood * 10 + bonuses.roads * 12 + bonuses.village * 6),
    Math.min(100, kinds * 7 + harmony * 3 + density * 30 + bonuses.waterside * 12),
    Math.min(100, nature * 18 + nature / Math.max(1, count) * 20 + bonuses.waterside * 10 + bonuses.village * 8),
    Math.min(100, shops * 18 + weightedCount * 3 + bonuses.neighborhood * 8 + bonuses.roads * 10),
    Math.min(100, kinds * 9 + buildings.filter((b) => b.recipe === 'custom' || b.kind === 'special').length * 12 + architectureBonus(state)),
  ].map((value, index) => Math.round(Math.min(100, value + ([0, 4].includes(index) ? roomBonus : 0))));
  const score = Math.round(values.reduce((a, b) => a + b, 0) / 5);
  let stage = homes ? 1 : 0;
  if ((homes || nature >= 2 || shops >= 2) && count >= 3 && score >= 12) stage = 2;
  if (stage >= 2 && count >= 5 && shops + nature >= 2) stage = 3;
  if (stage >= 3 && count >= 8 && shops >= 2 && score >= 35) stage = 4;
  if (stage >= 4 && count >= 15 && score >= 50) stage = 5;
  if (stage >= 5 && count >= 25 && score >= 65) stage = 6;
  if (stage >= 6 && count >= 35 && score >= 80) stage = 7;
  return { values, score, stage: STAGES[stage], bonuses, roomBonus, visitors: Math.min(3, shops + nature) };
}

export function petBonus(state, job) {
  const pet = state.pets.find((p) => p.id === state.activePet);
  if (!pet) return 0;
  const species = PETS.find((p) => p.id === pet.species);
  const specialties = { dog: ['delivery'], rabbit: ['excavation'], cat: ['repair'] };
  const affinity = species.skill === job || species.skill === 'all' || specialties[species.id]?.includes(job);
  return Math.min(0.15, 0.03 + Math.floor(pet.xp / 3) * 0.01 + (affinity ? 0.05 : 0));
}

function bond(state, amount = 1) {
  const pet = state.pets.find((p) => p.id === state.activePet);
  if (pet) pet.xp = Math.min(300, pet.xp + amount);
}

export function settlePending(state) {
  const next = structuredClone(state);
  const refund = next.pending.reduce((sum, item) => sum + item.paid, 0);
  next.money += refund;
  next.pending = [];
  return { state: next, refund };
}

export function transact(state, action) {
  const next = structuredClone(state);
  switch (action.type) {
    case 'buyFurniture': {
      const item = FURNITURE[action.item];
      requireRule(Object.hasOwn(FURNITURE, action.item), '家具をえらんでね');
      requireRule(rankIndex(next.earned) >= (item.rank || 0), 'ランクを上げると買えるよ');
      quantity(action.count, 999);
      const paid = item.price * action.count;
      pay(next, paid);
      next.pending.push({ kind: 'furniture', item: action.item, count: action.count, paid });
      break;
    }
    case 'sellFurniture':
      quantity(action.count);
      requireRule(Object.hasOwn(FURNITURE, action.item) && next.furniture?.[action.item] >= action.count, '宝箱の家具をえらんでね');
      next.furniture[action.item] -= action.count;
      next.money += Math.floor(FURNITURE[action.item].price * .4) * action.count;
      break;
    case 'interior':
      editInterior(next, action);
      break;
    case 'land': {
      const cells = action.cells;
      quantity(cells.length, 20);
      requireRule(new Set(cells).size === cells.length && cells.every((cell) => {
        const [x, y] = cell.split(',').map(Number);
        return key(x, y) === cell && inLand(x, y) && !next.land.includes(cell);
      }), '空いているマスを選んでね');
      const district = districtForKey(cells[0]);
      requireRule(cells.every((cell) => districtForKey(cell) === district), '1回に買う土地は同じ地区で選んでね');
      requireRule(rankIndex(next.earned) >= district.rank, 'ほしぞらの丘はゴールド（累計1000万円）でひらくよ');
      const owned = districtCells(next, district);
      requireRule(connected(cells) && connected([...owned, ...cells]), '土地はとなり同士につなげよう');
      requireRule(district.id !== 'south' || owned.length || cells.some((cell) => district.entrance.includes(cell)), '最初は橋のたもとから買おう');
      pay(next, cells.length * 20000);
      next.land.push(...cells);
      remember(next, 'first-land');
      break;
    }
    case 'buyMaterial': {
      const item = MATERIALS[action.item];
      requireRule(item, '材料が見つからないよ');
      requireRule(rankIndex(next.earned) >= (item.rank || 0), 'ランクを上げると買えるよ');
      quantity(action.count, 999);
      const paid = item.price * action.count;
      pay(next, paid);
      if (action.delivery) {
        requireRule(chestProgress(next).delivery, '40㎡・評価25で宝箱へのお届けが使えるよ');
        next.chest[action.item] = (next.chest[action.item] || 0) + action.count;
        remember(next, `material:${action.item}`);
      } else next.pending.push({ item: action.item, count: action.count, paid });
      break;
    }
    case 'chestStyle':
      requireRule(action.style === null || (Number.isInteger(action.style) && action.style >= 0 && action.style <= chestProgress(next).level), 'まだ使えない宝箱だよ');
      next.chestStyle = action.style;
      break;
    case 'festival': {
      const id = action.festival ?? 'spring';
      const festival = festivalStatus(next, id);
      const today = calendar(next);
      requireRule(festival && !festival.celebrated && festival.ready, 'じゅんびと、今年のおまつりをたしかめてね');
      const ribbon = id === 'contest' ? contestRibbon(evaluation(next).score) : null;
      const reward = ribbon ? { marble: ribbon.marble } : festival.reward;
      for (const [material, count] of Object.entries(reward)) {
        next.chest[material] = (next.chest[material] || 0) + count;
        remember(next, `material:${material}`);
      }
      remember(next, festivalKey(id, today.year));
      if (ribbon) remember(next, `contest:ribbon:${ribbon.id}`);
      if (id === 'pets') {
        for (const pet of next.pets) pet.xp = Math.min(300, pet.xp + 3);
      } else bond(next);
      break;
    }
    case 'deposit':
      requireRule(next.land.length, 'まず土地を買うと宝箱がもらえるよ');
      for (const item of next.pending) {
        const furniture = item.kind === 'furniture';
        const chest = furniture ? (next.furniture ??= {}) : next.chest;
        chest[item.item] = (chest[item.item] || 0) + item.count;
        remember(next, `${furniture ? 'furniture' : 'material'}:${item.item}`);
      }
      next.pending = [];
      break;
    case 'sellMaterial':
      quantity(action.count);
      requireRule(MATERIALS[action.item] && (next.chest[action.item] || 0) >= action.count, '材料がたりないよ');
      next.chest[action.item] -= action.count;
      next.money += Math.floor(MATERIALS[action.item].price * 0.4) * action.count;
      break;
    case 'build': {
      const recipe = action.recipe === 'custom' ? customRecipe(action.options) : RECIPES[action.recipe];
      requireRule(action.recipe !== 'custom' || styleUnlocked(next, recipe.style), 'このふうはまだ使えないよ。解放じょうけんを見てね');
      // Only an existing floor can retain its paid fittings during free decoration edits.
      if (action.recipe === 'custom' && recipe.floors) {
        recipe.floors = recipe.floors.map(({ wall, windows }) => ({ wall, windows }));
        recipe.cost = constructionCost(recipe.w, recipe.h, recipe.floors);
      }
      requireRule(recipe && recipeUnlocked(next, recipe), '街の評価・ランクと、おまつりのじゅんびをたしかめてね');
      const building = { ...recipe, cost: { ...recipe.cost }, recipe: action.recipe, id: next.nextId++, x: action.x, y: action.y, rotation: action.rotation || 0, color: action.color || '#548eae' };
      requireRule(/^#[0-9a-f]{6}$/i.test(building.color), '色を選んでね');
      requireRule(canPlace(next, building), '宝箱以外の、自分の空き地に置こう');
      for (const [id, count] of Object.entries(recipe.cost)) {
        requireRule((next.chest[id] || 0) >= count, `${MATERIALS[id].name}がたりないよ。宝箱もたしかめてね`);
        next.chest[id] -= count;
      }
      next.buildings.push(building);
      remember(next, `build:${action.recipe}`);
      if (action.recipe === 'custom') remember(next, `architecture:${building.style ?? 'normal'}`);
      break;
    }
    case 'editBuilding': {
      const original = next.buildings.find((b) => b.id === action.id);
      requireRule(original, '建物を選んでね');
      const { building, delta } = buildingEdit(original, action);
      requireRule(building.recipe !== 'custom' || styleUnlocked(next, building.style), 'このふうはまだ使えないよ。解放じょうけんを見てね');
      requireRule(/^#[0-9a-f]{6}$/i.test(building.color), '色を選んでね');
      requireRule(building.roof === undefined || ['triangle', 'flat', 'dome'].includes(building.roof), '屋根の形を選んでね');
      requireRule(building.door === undefined || ['round', 'square'].includes(building.door), 'ドアの形を選んでね');
      requireRule(canPlace(next, building, building.id), 'その場所には置けないよ');
      for (const [id, count] of Object.entries(delta)) {
        requireRule((next.chest[id] || 0) >= count, `${MATERIALS[id].name}が${count - (next.chest[id] || 0)}こたりないよ。宝箱をたしかめてね`);
        next.chest[id] = (next.chest[id] || 0) - count;
      }
      next.buildings[next.buildings.indexOf(original)] = building;
      if (building.recipe === 'custom') remember(next, `architecture:${building.style ?? 'normal'}`);
      break;
    }
    case 'remove': {
      const building = next.buildings.find((b) => b.id === action.id);
      requireRule(building, '建物を選んでね');
      for (const [id, count] of Object.entries(building.cost)) next.chest[id] = (next.chest[id] || 0) + count;
      for (const piece of roomOf(building).furniture) {
        next.furniture ??= {};
        next.furniture[piece.item] = (next.furniture[piece.item] || 0) + 1;
      }
      next.buildings = next.buildings.filter((b) => b.id !== action.id);
      break;
    }
    case 'visit': {
      const planet = PLANETS[action.planet];
      requireRule(planet && rankIndex(next.earned) >= planet.unlock, 'ランクを上げると行けるよ');
      remember(next, `planet:${action.planet}`);
      break;
    }
    case 'job': {
      requireRule(Object.hasOwn(JOBS, action.job), '仕事を選んでね');
      // The optional completion guard uses the existing counter, preserving old callers/saves.
      requireRule(action.expectedJobs === undefined || action.expectedJobs === next.jobs, 'この仕事のおれいは受けとったよ');
      const planetId = jobPlanet(action.job);
      const planet = PLANETS[planetId];
      requireRule(rankIndex(next.earned) >= planet.unlock, `${planet.name}は${RANKS[planet.unlock][0]}で行けるよ`);
      requireRule(Number.isFinite(action.quality) && action.quality >= 0 && action.quality <= 1.2, '仕事の結果をたしかめてね');
      const reward = jobReward(next, action.job, action.quality);
      next.money += reward;
      next.earned += reward;
      next.jobs++;
      bond(next);
      if (planet.material) {
        next.chest[planet.material] = (next.chest[planet.material] || 0) + 1;
        remember(next, `material:${planet.material}`);
      }
      remember(next, `planet:${planetId}`);
      remember(next, `job:${action.job}`);
      break;
    }
    case 'gacha': {
      pay(next, 100000);
      const [seed, random] = nextRandom(next.seed);
      next.seed = seed;
      let cumulative = 0;
      const species = PETS.find((p) => (cumulative += p.chance) > random * 100) || PETS.at(-1);
      const duplicate = next.pets.find((p) => p.species === species.id);
      if (duplicate) duplicate.xp = Math.min(300, duplicate.xp + 3);
      else {
        const pet = { id: next.nextId++, species: species.id, name: species.name, xp: 0 };
        next.pets.push(pet);
        next.activePet ??= pet.id;
      }
      remember(next, `pet:${species.id}`);
      break;
    }
    case 'pet': {
      const pet = next.pets.find((p) => p.id === action.id);
      requireRule(pet, 'ペットを選んでね');
      if (action.name !== undefined) {
        requireRule(typeof action.name === 'string' && action.name.trim().length > 0 && action.name.length <= 16, '名前は1〜16文字だよ');
        pet.name = action.name.trim();
      }
      if (action.name === undefined) next.activePet = pet.id;
      break;
    }
    case 'petCare': {
      const pet = next.pets.find((p) => p.id === action.id);
      requireRule(pet && ['stroke', 'feed', 'toy'].includes(action.care), 'なかまとのあそびをえらんでね');
      if (action.care === 'feed') {
        requireRule(['bread', 'rice', 'juice'].includes(action.item) && next.food[action.item] > 0, '食べもの屋でパンなどを買ってきてね');
        next.food[action.item]--;
        pet.xp = Math.min(300, pet.xp + 1);
      }
      break;
    }
    case 'residentVisit':
      break;
    case 'talk':
      syncResidents(next, evaluation(next).score);
      talkToResident(next, action.id);
      break;
    case 'chooseTitle':
      requireRule(achievements(next).some((a) => a.id === action.id && a.earned), '見つけた称号をえらんでね');
      next.collection = next.collection.filter((id) => !id.startsWith('title:'));
      remember(next, `title:${action.id}`);
      break;
    case 'buyFood': {
      const item = FOODS[action.item];
      quantity(action.count, 99);
      requireRule(item, '食べものを選んでね');
      pay(next, (action.market ? item.market : item.price) * action.count);
      next.food[action.item] = (next.food[action.item] || 0) + action.count;
      remember(next, `food:${action.item}`);
      break;
    }
    case 'eat':
      requireRule(FOODS[action.item] && (next.food[action.item] || 0) > 0, 'もちものにないよ');
      next.food[action.item]--;
      next.hp = Math.min(100, next.hp + FOODS[action.item].heal);
      bond(next);
      break;
    case 'equipment':
      requireRule(['stick', 'wand', 'sword'].includes(action.item), 'そうびを選んでね');
      if (!next.collection.includes(`equip:${action.item}`) && action.item !== 'stick') pay(next, action.item === 'wand' ? 120000 : 80000);
      next.equipment = action.item;
      remember(next, `equip:${action.item}`);
      break;
    case 'adventure': {
      requireRule(action.expectedAdventures === undefined || action.expectedAdventures === next.adventures, 'この冒険のお宝は受け取りずみだよ');
      requireRule(Array.isArray(action.loot) && action.loot.every((l) => TREASURES.some((t) => t.id === l)), 'お宝をたしかめてね');
      const loot = action.failed ? action.loot.slice(0, Math.ceil(action.loot.length / 2)) : action.loot;
      next.treasures.push(...loot);
      for (const id of loot) remember(next, `treasure:${id}`);
      if (action.cacheFound && ['cave', 'forest'].includes(action.kind)) remember(next, `cache:${action.kind}`);
      for (const id of action.seen || []) {
        if (MONSTERS.some((monster) => monster.id === id)) remember(next, `monster:${id}`);
      }
      if (action.completed && !action.failed && action.floor === 5 && ['cave', 'forest', 'ruins'].includes(action.kind) && Number.isInteger(action.level) && action.level >= 1 && action.level <= 10) {
        remember(next, `clear:${action.kind}:${action.level}`);
      }
      next.adventures++;
      next.deepest = Math.max(next.deepest, action.floor);
      next.hp = action.failed ? 50 : Math.max(1, Math.round(action.hp));
      bond(next, 2);
      break;
    }
    case 'sellTreasure': {
      const index = next.treasures.indexOf(action.item);
      requireRule(index >= 0, 'お宝を選んでね');
      const value = TREASURES.find((t) => t.id === action.item).value;
      next.treasures.splice(index, 1);
      if (action.craft) {
        const material = treasureMaterial(value, action.item);
        next.chest[material.id] = (next.chest[material.id] || 0) + material.count;
        remember(next, `material:${material.id}`);
      }
      else {
        next.money += value;
        next.earned += value;
      }
      break;
    }
    case 'rest':
      next.hp = 100;
      break;
    case 'walk':
      next.walk++;
      bond(next);
      break;
    case 'guideSeen':
      remember(next, 'guide:walk');
      break;
    case 'settings':
      next.settings = { ...next.settings, ...action.settings };
      break;
    default:
      throw new Error('その操作はできないよ');
  }
  // Keep old saves byte-for-byte in unrelated purchase/refund flows until social play starts.
  if (next.community || ['job', 'adventure', 'build', 'editBuilding', 'remove', 'interior', 'sellTreasure', 'residentVisit'].includes(action.type)) {
    syncResidents(next, evaluation(next).score);
  }
  for (const item of achievements(next)) {
    if (item.earned) remember(next, `achievement:${item.id}`);
  }
  return next;
}

// Normalize money by the advertised duration; debug-shortened rounds keep the same reward.
export function jobReward(state, id, quality = 1) {
  return Math.round(rank(state)[2] * JOBS[id].seconds / 60 * Math.min(1.35, Math.max(.5, quality) + petBonus(state, id)));
}
