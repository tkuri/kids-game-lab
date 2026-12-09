// Save data: versioned, validated, repaired gently. Items are moved to storage rather than lost.
import { FURNITURE, CONNECTORS } from '../data/catalog.js';
import { COLS, FLOORS_DEEP, PETS } from '../data/world.js';
import { createState, SAVE_VERSION } from './state.js';
import { canPlace, canPlaceConnector } from './base.js';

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
    else if (isObj(v) && isObj(target[k]) && k !== 'rooms' && k !== 'people' && k !== 'jobs' && k !== 'garden' && k !== 'furniture' && k !== 'treasures' && k !== 'connectors' && k !== 'dishes' && k !== 'found') fillDefaults(target[k], v);
  }
  return target;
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
  // The grid must have the right shape; a broken grid cannot be guessed, so refuse it.
  const grid = s.base.grid;
  if (!Array.isArray(grid) || grid.length !== FLOORS_DEEP || grid.some((row) => !Array.isArray(row) || row.length !== COLS)) throw new Error('bad grid');
  for (const row of grid) for (let b = 0; b < COLS; b++) row[b] = Number.isInteger(row[b]) ? row[b] : 0;
  for (const row of grid) for (let b = 0; b < COLS; b++) if (row[b] > 0 && !s.base.rooms[row[b]]) s.base.rooms[row[b]] = { wall: 'cream', floor: 'wood', light: 'warm', name: '' };
  const maxId = Math.max(1, ...grid.flat());
  s.base.nextRoom = Math.max(Number(s.base.nextRoom) || 2, maxId + 1);
  // Re-place items one by one; anything that no longer fits goes back to storage.
  const items = Array.isArray(s.base.items) ? s.base.items : [];
  s.base.items = [];
  let maxUid = 1;
  const toStorage = (id) => { s.inv.furniture[id] = (s.inv.furniture[id] || 0) + 1; };
  const order = new Map(items.map((it, i) => [it, i]));
  const sorted = items.filter(isObj).sort((a, b) => (a.y || 0) - (b.y || 0));
  for (const it of sorted) {
    const def = FURNITURE[it.id];
    if (!def) {
      (s.inv.retired ||= []).push(it.id);
      continue;
    }
    const clean = { uid: Number(it.uid) || 0, id: it.id, f: it.f | 0, x: it.x | 0, y: it.y | 0, color: def.colors.includes(it.color) ? it.color : def.colors[0], flip: !!it.flip };
    if (it.on === false) clean.on = false;
    if (canPlace(s.base, def, clean.f, clean.x, clean.y).ok && clean.uid && !s.base.items.some((o) => o.uid === clean.uid)) {
      s.base.items.push(clean);
      maxUid = Math.max(maxUid, clean.uid);
    } else toStorage(it.id);
  }
  s.base.items.sort((a, b) => order.get(items.find((o) => o.uid === a.uid)) - order.get(items.find((o) => o.uid === b.uid)));
  const conns = Array.isArray(s.base.connectors) ? s.base.connectors : [];
  s.base.connectors = conns.filter((c) => c?.fixed);
  if (!s.base.connectors.length) s.base.connectors = structuredClone(fresh.base.connectors);
  for (const c of conns) {
    if (!isObj(c) || c.fixed || !CONNECTORS[c.type]) continue;
    if (canPlaceConnector(s.base, c.type, c.x | 0, c.top | 0, c.bottom | 0).ok) {
      s.base.connectors.push({ uid: Number(c.uid) || 0, type: c.type, x: c.x | 0, top: c.top | 0, bottom: c.bottom | 0 });
      maxUid = Math.max(maxUid, Number(c.uid) || 0);
    } else s.inv.connectors[c.type] = (s.inv.connectors[c.type] || 0) + 1;
  }
  s.pets = (Array.isArray(s.pets) ? s.pets : []).filter((p) => isObj(p) && PETS[p.kind]);
  for (const p of s.pets) maxUid = Math.max(maxUid, Number(p.uid) || 0);
  s.base.nextUid = Math.max(Number(s.base.nextUid) || 2, maxUid + 1);
  s.base.secretDoors = (s.base.secretDoors || []).filter((d) => isObj(d) && d.f >= 0 && d.f < FLOORS_DEEP);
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
