// Save data: versioned, validated, repaired gently. Items are moved to storage rather than lost.
import { FURNITURE, CONNECTORS } from '../data/catalog.js';
import { BLOCK_TILES, PETS } from '../data/world.js';
import { createState, SAVE_VERSION } from './state.js';
import { extendLadders } from './sky.js';
import { cleanRoomName, colsOf, canPlace, canPlaceConnector, segmentAt } from './base.js';
import { carById, CAR_COLORS } from '../data/cars.js';
import { clampTownX } from './town.js';
import { FLIGHT_HEIGHT } from './flight.js';

export const KEY_PREFIX = 'kids-game-lab:chikasheru';
export const slotKey = (mode) => `${KEY_PREFIX}:${mode === 'creator' ? 'creator' : 'normal'}:v1`;
export const backupKey = (mode) => `${slotKey(mode)}:backup`;
export const SETTINGS_KEY = `${KEY_PREFIX}:settings`;
export const photoKey = (mode) => `${KEY_PREFIX}:photos:${mode === 'creator' ? 'creator' : 'normal'}`;

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Fill any field a newer version added, keeping everything the player already has.
function fillDefaults(target, defaults) {
  for (const [k, v] of Object.entries(defaults)) {
    if (!(k in target) || target[k] === undefined || target[k] === null && v !== null) target[k] = structuredClone(v);
    else if (isObj(v) && isObj(target[k]) && k !== 'sky' && k !== 'rooms' && k !== 'people' && k !== 'jobs' && k !== 'garden' && k !== 'furniture' && k !== 'treasures' && k !== 'connectors' && k !== 'dishes' && k !== 'found') fillDefaults(target[k], v);
  }
  return target;
}

function repairBase(base, fresh, inv) {
  // The grid must have the right shape; a broken grid cannot be guessed, so refuse it.
  if (!isObj(base)) throw new Error('bad base');
  delete base.kind;
  if (fresh.kind) base.kind = fresh.kind;
  if (!isObj(base.rooms)) base.rooms = {};
  const grid = base.grid;
  if (!Array.isArray(grid) || grid.length !== fresh.grid.length || grid.some((row) => !Array.isArray(row) || row.length !== colsOf(fresh))) throw new Error('bad grid');
  for (const row of grid) for (let b = 0; b < colsOf(fresh); b++) row[b] = Number.isInteger(row[b]) ? row[b] : 0;
  for (const row of grid) for (let b = 0; b < colsOf(fresh); b++) if (row[b] > 0 && !isObj(base.rooms[row[b]])) base.rooms[row[b]] = { wall: 'cream', floor: 'wood', light: 'warm', name: '' };
  for (const room of Object.values(base.rooms).filter(isObj)) room.name = cleanRoomName(room.name);
  const maxId = Math.max(1, ...grid.flat());
  base.nextRoom = Math.max(Number(base.nextRoom) || fresh.nextRoom, maxId + 1);
  // Re-place items one by one; anything that no longer fits goes back to storage.
  const conns = Array.isArray(base.connectors) ? base.connectors : [];
  base.connectors = structuredClone(fresh.connectors);
  const items = Array.isArray(base.items) ? base.items : [];
  base.items = [];
  let maxUid = fresh.nextUid - 1;
  const toStorage = (id) => { inv.furniture[id] = (inv.furniture[id] || 0) + 1; };
  const order = new Map(items.filter(isObj).map((it, i) => [Number(it.uid), i]));
  const sorted = items.filter(isObj).sort((a, b) => (a.y || 0) - (b.y || 0));
  for (const it of sorted) {
    const def = FURNITURE[it.id];
    if (!def) {
      (inv.retired ||= []).push(it.id);
      continue;
    }
    const clean = { uid: Number(it.uid) || 0, id: it.id, f: it.f | 0, x: it.x | 0, y: it.y | 0, color: def.colors.includes(it.color) ? it.color : def.colors[0], flip: !!it.flip };
    if (it.on === false) clean.on = false;
    if (canPlace(base, def, clean.f, clean.x, clean.y).ok && clean.uid && !base.items.some((o) => o.uid === clean.uid)) {
      base.items.push(clean);
      maxUid = Math.max(maxUid, clean.uid);
    } else toStorage(it.id);
  }
  base.items.sort((a, b) => order.get(a.uid) - order.get(b.uid));
  for (const c of conns) {
    if (!isObj(c) || c.fixed || !CONNECTORS[c.type]) continue;
    if (canPlaceConnector(base, c.type, c.x | 0, c.top | 0, c.bottom | 0).ok) {
      base.connectors.push({ uid: Number(c.uid) || 0, type: c.type, x: c.x | 0, top: c.top | 0, bottom: c.bottom | 0 });
      maxUid = Math.max(maxUid, Number(c.uid) || 0);
    } else inv.connectors[c.type] = (inv.connectors[c.type] || 0) + 1;
  }
  base.nextUid = Math.max(Number(base.nextUid) || 2, maxUid + 1);
  base.secretDoors = (Array.isArray(base.secretDoors) ? base.secretDoors : []).filter((d) => isObj(d) && d.f >= 0 && d.f < fresh.grid.length);
}

// Only the original two-storey footprint needs translating. Room IDs and garden keys stay intact.
function migrateSky(sky) {
  const base = sky.base;
  if (!Array.isArray(base.grid) || base.grid.length !== 2 ||
      !base.grid.every((row) => Array.isArray(row) && row.length === 12)) return false;
  const empty = () => Array(18).fill(0);
  base.grid = [empty(), empty(), ...base.grid.map((row) => [0, 0, 0, ...row, 0, 0, 0])];
  for (const item of Array.isArray(base.items) ? base.items.filter(isObj) : []) {
    item.f += 2;
    item.x += 9;
  }
  for (const c of Array.isArray(base.connectors) ? base.connectors.filter(isObj) : []) {
    c.top += 2;
    c.bottom += 2;
    c.x += 9;
  }
  for (const door of Array.isArray(base.secretDoors) ? base.secretDoors.filter(isObj) : []) {
    door.f += 2;
    door.b += 3;
  }
  sky.f += 2;
  sky.playerX += 9;
  return true;
}

function repairSky(s, fresh) {
  const sky = s.sky;
  try {
    if (!isObj(sky) || !isObj(sky.base)) throw new Error('bad sky');
    const base = sky.base;
    const migrated = migrateSky(sky);
    if (!isObj(base.rooms) || !base.grid?.every?.((row) => Array.isArray(row) && row.every((id) => id === 0 || Number.isInteger(id) && id >= 1001))
      || fresh.base.connectors.some((c) => base.grid.slice(c.top).some((row) => !(row[Math.floor(c.x / BLOCK_TILES)] > 0)))) {
      throw new Error('bad clouds');
    }
    fillDefaults(sky, fresh);
    repairBase(base, fresh.base, s.inv);
    extendLadders(base);
    if (!Array.isArray(sky.islands)) sky.islands = [];
    if (migrated && Array.isArray(s.pets)) {
      for (const pet of s.pets) {
        if (pet?.where !== 'sky') continue;
        pet.f += 2;
        pet.x += 9;
      }
    }
    sky.x = clampTownX(Number.isFinite(sky.x) ? sky.x : fresh.x);
    sky.y = Number.isFinite(sky.y) ? Math.max(0, Math.min(FLIGHT_HEIGHT, sky.y)) : fresh.y;
    sky.puffs = Number.isFinite(sky.puffs) ? Math.max(0, Math.floor(sky.puffs)) : 0;
    sky.arrived = sky.arrived === true;
    sky.visited = sky.visited === true;
    if (!segmentAt(base, sky.f, sky.playerX)) Object.assign(sky, { f: fresh.f, playerX: fresh.playerX });
  } catch {
    s.sky = fresh;
  }
  if (s.player.where === 'sky' && !s.sky.arrived) s.player.where = 'base';
}

export function repairState(raw) {
  if (!isObj(raw)) throw new Error('not a save');
  if (typeof raw.version !== 'number' || raw.version > SAVE_VERSION) throw new Error('unknown version');
  const mode = raw.mode === 'creator' ? 'creator' : 'normal';
  const fresh = createState(mode, Number(raw.seed) || 1);
  const s = fillDefaults(structuredClone(raw), fresh);
  s.mode = mode;
  s.version = SAVE_VERSION;
  s.money = Math.max(0, Math.floor(Number(s.money) || 0));
  repairBase(s.base, fresh.base, s.inv);
  repairSky(s, fresh.sky);
  const garage = s.garage;
  const cars = [];
  for (const item of Array.isArray(garage?.cars) ? garage.cars : []) {
    const car = carById(item?.id);
    if (!car || cars.some((c) => c.id === car.id)) continue;
    cars.push({ id: car.id, color: CAR_COLORS.includes(item.color) ? item.color : car.color });
  }
  const valid = cars.some((c) => c.id === garage?.current);
  s.garage = {
    cars,
    current: valid ? garage.current : cars[0]?.id ?? null,
    riding: valid && garage.riding === true && s.player.where !== 'sky',
  };
  if (!isObj(s.stats)) s.stats = fresh.stats;
  if (!Number.isFinite(s.stats.driveDistance) || s.stats.driveDistance < 0) s.stats.driveDistance = 0;
  if (!isObj(s.daily)) s.daily = fresh.daily;
  if (!Array.isArray(s.daily.islands)) s.daily.islands = [];
  s.daily.puffs = Array.isArray(s.daily.puffs) ? s.daily.puffs : [];
  if (!Number.isFinite(s.daily.puffOrigin)) s.daily.puffOrigin = null;
  s.pets = (Array.isArray(s.pets) ? s.pets : []).filter((p) => isObj(p) && PETS[p.kind]);
  for (const p of s.pets) s.base.nextUid = Math.max(s.base.nextUid, (Number(p.uid) || 0) + 1);
  for (const [k, v] of Object.entries(s.inv.furniture)) if (!FURNITURE[k] || !(v > 0)) delete s.inv.furniture[k];
  return s;
}

export function exportText(state) {
  return JSON.stringify({ game: 'chikasheru', exportedAt: new Date().toISOString(), save: state });
}

export function importText(text) {
  const data = JSON.parse(text);
  const raw = data?.game === 'chikasheru' ? data.save : data;
  return repairState(raw);
}

// Storage wrapper: never throws, keeps a backup of the previous good save.
export function loadSlot(storage, mode) {
  let text = null;
  try {
    text = storage.getItem(slotKey(mode));
  } catch {
    return { state: null, status: 'unavailable' };
  }
  if (!text) return { state: null, status: 'empty' };
  try {
    return { state: repairState(JSON.parse(text)), status: 'ok' };
  } catch {
    try {
      const backup = storage.getItem(backupKey(mode));
      if (backup) return { state: repairState(JSON.parse(backup)), status: 'restored' };
    } catch {
      // fall through
    }
    return { state: null, status: 'broken' };
  }
}

export function writeSlot(storage, state) {
  try {
    const text = JSON.stringify(state);
    const key = slotKey(state.mode);
    const previous = storage.getItem(key);
    if (previous && previous !== text) {
      try {
        repairState(JSON.parse(previous));
        storage.setItem(backupKey(state.mode), previous);
      } catch {
        // A broken previous save is not copied over the backup.
      }
    }
    storage.setItem(key, text);
    return true;
  } catch {
    return false;
  }
}

export function hasSlot(storage, mode) {
  try {
    return !!storage.getItem(slotKey(mode));
  } catch {
    return false;
  }
}
