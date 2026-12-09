import { MATERIALS, PETS, FOODS, TREASURES, RECIPES } from '../data/content.js';
import { VERSION, createLife, inLand, key, connected, buildingCells, customRecipe } from './life.js';
import { DISTRICTS, districtCells, districtForKey } from './land.js';
import { FURNITURE } from '../data/furniture.js';
import { validInterior } from './interior.js';
import { validCommunity } from './resident-social.js';
import { STYLES, floorsOf, validFloors } from './architecture.js';

function check(condition) {
  if (!condition) throw new Error('セーブの内容を確認できませんでした。今のデータはそのままです。');
}

const integer = (n, max = 1e13) => Number.isSafeInteger(n) && n >= 0 && n <= max;
const plain = (value) => value && typeof value === 'object' && !Array.isArray(value);
const color = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

function counts(value, table) {
  check(plain(value));
  check(Object.entries(value).every(([id, count]) => Object.hasOwn(table, id) && integer(count, 10000000)));
}

export function migrate(raw) {
  check(plain(raw) && [1, VERSION].includes(raw.version));
  const state = structuredClone(raw);
  if (state.version === 1) {
    // v1 had the same asset model, before walking and the collection ledger.
    state.walk ??= 0;
    state.collection ??= [];
    state.settings ??= { muted: false, reduced: false };
    state.version = VERSION;
  }
  state.chestStyle ??= null;
  return state;
}

export function validateSave(raw) {
  const state = migrate(raw);
  const defaults = createLife();
  check(Object.keys(defaults).every((field) => Object.hasOwn(state, field)));
  for (const field of ['money', 'earned', 'jobs', 'adventures', 'deepest', 'nextId', 'walk', 'seed']) check(integer(state[field]));
  check(state.seed <= 4294967295 && state.nextId > 0 && integer(state.hp, 100));
  check(['stick', 'sword', 'wand'].includes(state.equipment));
  check(plain(state.settings) && typeof state.settings.muted === 'boolean' && typeof state.settings.reduced === 'boolean');
  check(Array.isArray(state.land) && state.land.length <= 240 && new Set(state.land).size === state.land.length);
  check(state.land.every((cell) => {
    if (typeof cell !== 'string') return false;
    const [x, y] = cell.split(',').map(Number);
    return inLand(x, y) && key(x, y) === cell;
  }));
  for (const district of DISTRICTS) {
    const cells = districtCells(state, district);
    check(!cells.length || connected(cells));
    if (district.id === 'south' && cells.length) {
      check(state.earned >= 10000000 && cells.some((cell) => district.entrance.includes(cell)));
    }
  }
  counts(state.chest, MATERIALS);
  if (state.furniture !== undefined) counts(state.furniture, FURNITURE);
  check(state.chestStyle === null || integer(state.chestStyle, 4));
  counts(state.food, FOODS);
  check(Array.isArray(state.pending) && state.pending.length <= 10000);
  for (const item of state.pending) {
    check(plain(item) && (item.kind === undefined || item.kind === 'furniture'));
    const table = item.kind === 'furniture' ? FURNITURE : MATERIALS;
    check(Object.hasOwn(table, item.item) && integer(item.count, 999) && item.count > 0);
    check(item.paid === table[item.item].price * item.count);
  }
  check(Array.isArray(state.buildings) && state.buildings.length <= 239);
  const occupied = new Set(state.land.length ? [state.land[0]] : []);
  const ids = new Set();
  for (const building of state.buildings) {
    check(plain(building) && integer(building.id) && building.id > 0 && !ids.has(building.id));
    ids.add(building.id);
    if (building.interior !== undefined) {
      check(validInterior(building));
      for (const piece of building.interior.furniture) {
        check(!ids.has(piece.id));
        ids.add(piece.id);
      }
    }
    check(inLand(building.x, building.y) && integer(building.rotation, 3) && color(building.color));
    check(building.roof === undefined || ['triangle', 'flat', 'dome'].includes(building.roof));
    check(building.door === undefined || ['round', 'square'].includes(building.door));
    check(building.style === undefined || building.recipe === 'custom' && Object.hasOwn(STYLES, building.style));
    check(building.floors === undefined || building.recipe === 'custom' && validFloors(building.floors));
    if (building.floors !== undefined) {
      check(building.wall === floorsOf(building)[0].wall && building.windows === floorsOf(building)[0].windows);
    }
    const expected = building.recipe === 'custom' ? customRecipe(building) : RECIPES[building.recipe];
    check(expected && building.w === expected.w && building.h === expected.h && building.kind === expected.kind);
    counts(building.cost, MATERIALS);
    check(JSON.stringify(Object.entries(building.cost).sort()) === JSON.stringify(Object.entries(expected.cost).sort()));
    for (const cell of buildingCells(building)) {
      check(districtForKey(cell) === districtForKey(key(building.x, building.y)));
      check(state.land.includes(cell) && !occupied.has(cell));
      occupied.add(cell);
    }
  }
  check(Array.isArray(state.pets) && state.pets.length <= PETS.length);
  const species = new Set();
  for (const pet of state.pets) {
    check(plain(pet) && integer(pet.id) && pet.id > 0 && !ids.has(pet.id));
    ids.add(pet.id);
    check(PETS.some((p) => p.id === pet.species) && !species.has(pet.species));
    species.add(pet.species);
    check(typeof pet.name === 'string' && pet.name.trim().length > 0 && pet.name.length <= 16 && integer(pet.xp, 300));
  }
  check([...ids].every((id) => id < state.nextId));
  check(state.activePet === null || state.pets.some((p) => p.id === state.activePet));
  check(Array.isArray(state.treasures) && state.treasures.length <= 100000 && state.treasures.every((id) => TREASURES.some((t) => t.id === id)));
  check(Array.isArray(state.collection) && state.collection.length <= 1000 && state.collection.every((id) => typeof id === 'string' && id.length <= 80));
  check(validCommunity(state));
  return state;
}

export function importSave(text) {
  check(typeof text === 'string' && text.length < 2000000);
  return validateSave(JSON.parse(text));
}
