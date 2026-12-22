// The underground base: digging, rooms, walls, furniture placement, connectors and walking paths.
// Pure data in, data out. No DOM here.
import { FURNITURE, CONNECTORS, TOOLS } from '../data/catalog.js';
import {
  BLOCK_TILES, COLS, FLOORS_DEEP, ROOM_TILES_H, START_BLOCKS, ENTRANCE_X,
  ROCKS, TREASURES, CAVES, BLUEPRINT_ORDER,
} from '../data/world.js';
import { rngFor, randInt, shuffle } from './rng.js';

export const SOLID = 0;
export const TUNNEL = -1;

export function createBase() {
  const grid = Array.from({ length: FLOORS_DEEP }, () => Array(COLS).fill(SOLID));
  for (const b of START_BLOCKS) grid[0][b] = 1;
  const base = {
    grid,
    rooms: { 1: { wall: 'cream', floor: 'wood', light: 'warm', name: '' } },
    nextRoom: 2,
    items: [],
    connectors: [{ uid: 1, type: 'ladder', x: ENTRANCE_X, top: -1, bottom: 0, fixed: true }],
    secretDoors: [],
    caves: [],
    radar: [],
    nextUid: 2,
  };
  // The starter room from the proposal: bed, table, chair, light, chest and the ladder up.
  const x0 = START_BLOCKS[0] * BLOCK_TILES;
  const starters = [
    ['chest', x0, 0, 'wood'],
    ['chair', x0 + 3, 0, 'wood'],
    ['table', x0 + 4, 0, 'wood'],
    ['lamp_table', x0 + 4, 1, 'yellow'],
    ['bed_small', x0 + 7, 0, 'sky'],
    ['window', x0 + 5, 1, 'sky'],
    ['lamp_pendant', x0 + 2, 2, 'wood'],
  ];
  for (const [id, x, y, color] of starters) {
    base.items.push({ uid: base.nextUid++, id, f: 0, x, y, color, flip: false });
  }
  return base;
}

export const exitFloor = (base) => base.kind === 'sky' ? base.grid.length : -1;
export const blockOf = (x) => Math.floor(x / BLOCK_TILES);
export const colsOf = (base) => base.grid[0].length;
export const isOpen = (base, f, b) => Number.isInteger(f) && Number.isInteger(b) && f >= 0 && f < base.grid.length && b >= 0 && b < colsOf(base) && base.grid[f][b] !== SOLID;
export const roomIdAt = (base, f, b) => (isOpen(base, f, b) && base.grid[f][b] > 0 ? base.grid[f][b] : null);
export const roomAtTile = (base, f, x) => roomIdAt(base, f, blockOf(x));

export function roomBlocks(base, id) {
  const out = [];
  base.grid.forEach((row, f) => row.forEach((v, b) => { if (v === id) out.push({ f, b }); }));
  return out;
}

export function roomSpan(base, id) {
  const blocks = roomBlocks(base, id);
  if (!blocks.length) return null;
  const bs = blocks.map((p) => p.b);
  return { f: blocks[0].f, x0: Math.min(...bs) * BLOCK_TILES, x1: (Math.max(...bs) + 1) * BLOCK_TILES };
}

export function roomIds(base) {
  return Object.keys(base.rooms).map(Number).filter((id) => roomBlocks(base, id).length);
}

// ---------- underground contents ----------

export function cavePlacements(seed) {
  return CAVES.map((cave, i) => {
    const rng = rngFor(seed, 77, i);
    let b0 = randInt(rng, 0, COLS - cave.width);
    return { ...cave, b0, b1: b0 + cave.width - 1 };
  });
}

export function caveAt(seed, f, b) {
  return cavePlacements(seed).find((c) => c.floor === f && b >= c.b0 && b <= c.b1) || null;
}

function treasureFor(rng, f) {
  const options = Object.entries(TREASURES).filter(([, t]) => t.floors && f >= t.floors[0] && f <= t.floors[1]);
  const weights = options.map(([, t]) => 1 / Math.pow(t.price, 0.55));
  let r = rng() * weights.reduce((a, w) => a + w, 0);
  for (let i = 0; i < options.length; i++) {
    r -= weights[i];
    if (r <= 0) return options[i][0];
  }
  return options[0][0];
}

const CHEST_ITEMS = ['cushion', 'plush_bear', 'vase', 'star_lamp', 'poster', 'rug_round', 'mushroom_lamp', 'pet_toy', 'plush_bunny', 'crystal'];

// What lies in a solid block. Deterministic from the seed; nothing is stored until it is dug.
export function contentAt(seed, f, b) {
  const cave = caveAt(seed, f, b);
  if (cave) return { type: 'cave', cave: cave.id };
  // A few fixed finds near the start so the first dig always feels good.
  if (f === 0 && b === START_BLOCKS[0] - 1) return { type: 'treasure', id: 'rose_quartz' };
  if (f === 0 && b === START_BLOCKS.at(-1) + 1) return { type: 'chest', money: 300 };
  if (f === 1 && b === START_BLOCKS[1]) return { type: 'blueprint' };
  const rng = rngFor(seed, f, b, 11);
  const r = rng();
  if (r < 0.45) return { type: 'treasure', id: treasureFor(rng, f) };
  if (r < 0.55) {
    if (rng() < 0.6) return { type: 'chest', money: Math.round((100 + f * 150) * (1 + rng() * 0.5) / 10) * 10 };
    return { type: 'chest', item: CHEST_ITEMS[Math.floor(rng() * CHEST_ITEMS.length)] };
  }
  if (r < 0.6) return { type: 'blueprint' };
  if (r < 0.75) return { type: 'coins', money: 20 + f * 10 };
  return { type: 'dirt' };
}

// ---------- rainbow veins ----------
// The rainbow drill needs にじのかけら, yet the random finds above it often held none at all.
// So every base has a few veins just above the rainbow rock, and they shine through the soil.
export const VEIN_FLOORS = [4, 5];
export const VEIN_COUNT = 4;

// Picks solid, cave-free blocks, sharing them between the floors. Works on old, half-dug bases too.
export function placeVeins(seed, base) {
  const perFloor = VEIN_FLOORS.map((f) => {
    const blocks = [];
    for (let b = 0; b < colsOf(base); b++) if (!isOpen(base, f, b) && !caveAt(seed, f, b)) blocks.push(`${f},${b}`);
    return shuffle(rngFor(seed, f, 733), blocks);
  });
  const veins = [];
  while (veins.length < VEIN_COUNT && perFloor.some((list) => list.length)) {
    for (const list of perFloor) if (list.length && veins.length < VEIN_COUNT) veins.push(list.pop());
  }
  return veins;
}

export function isVein(state, f, b) {
  return !!state.dig?.veins?.includes(`${f},${b}`) && !isOpen(state.base, f, b);
}

// Veins that are still in the ground.
export function veinSpots(state) {
  return (state.dig?.veins || []).map((key) => key.split(',').map(Number))
    .filter(([f, b]) => isVein(state, f, b))
    .map(([f, b]) => ({ f, b }));
}

// The vein that needs the least digging, and the open block to start digging from.
export function nearestVein(state) {
  const open = [];
  state.base.grid.forEach((row, f) => row.forEach((v, b) => { if (v !== SOLID) open.push({ f, b }); }));
  return veinSpots(state).map((spot) => {
    const steps = ({ f, b }) => Math.abs(f - spot.f) + Math.abs(b - spot.b);
    const from = open.reduce((best, block) => (steps(block) < steps(best) ? block : best));
    return { ...spot, from, steps: steps(from) };
  }).sort((x, y) => x.steps - y.steps || x.f - y.f || x.b - y.b)[0] || null;
}

function contentIn(state, f, b) {
  return isVein(state, f, b) ? { type: 'treasure', id: 'rainbow_shard' } : contentAt(state.seed, f, b);
}

export function rockAt(f) {
  return ROCKS[Math.min(f, ROCKS.length - 1)];
}

export function bestTool(state) {
  if (state.mode === 'creator') return TOOLS.at(-1);
  return TOOLS.filter((t) => state.inv.tools.includes(t.id)).at(-1) || TOOLS[0];
}

function adjacentOpen(base, f, b) {
  return isOpen(base, f, b - 1) || isOpen(base, f, b + 1) || isOpen(base, f - 1, b) || isOpen(base, f + 1, b);
}

// A hint is visible when the block touches open space, or the radar has scanned it.
export function hintAt(state, f, b) {
  if (state.player?.where === 'sky' || state.base.kind === 'sky') return null;
  const base = state.base;
  if (isOpen(base, f, b)) return null;
  const visible = adjacentOpen(base, f, b) || base.radar.includes(`${f},${b}`);
  if (!visible) return null;
  const c = contentIn(state, f, b);
  if (c.type === 'treasure') return { kind: TREASURES[c.id].kind, color: TREASURES[c.id].color };
  if (c.type === 'chest') return { kind: 'chest' };
  if (c.type === 'blueprint') return { kind: 'blueprint' };
  if (c.type === 'cave') return { kind: 'cave' };
  return null;
}

export function canDig(state, f, b) {
  const base = state.base;
  if (state.player?.where === 'sky' || base.kind === 'sky' || f < 0 || f >= base.grid.length || b < 0 || b >= colsOf(base)) return { ok: false, reason: 'ここは ほれないよ' };
  if (isOpen(base, f, b)) return { ok: false, reason: 'もう ほってあるよ' };
  if (!adjacentOpen(base, f, b)) return { ok: false, reason: 'となりから ほってね' };
  const rock = rockAt(f);
  const tool = bestTool(state);
  if (tool.tier < rock.tier) {
    const need = TOOLS.find((t) => t.tier >= rock.tier);
    return { ok: false, reason: `${rock.name}には ${need.name}が いるよ`, needTool: need.id };
  }
  return { ok: true, rock, tool };
}

// How many hits the digging mini-game needs; better tools dig faster.
export function digHits(state, f) {
  const rock = rockAt(f);
  const tool = bestTool(state);
  const power = tool.power + Math.max(0, tool.tier - rock.tier);
  return Math.max(1, Math.ceil(rock.hp / power));
}

// Opens the block and returns what was found. Rewards are applied by progress.giveFind().
export function dig(state, f, b) {
  const check = canDig(state, f, b);
  if (!check.ok) return { ok: false, reason: check.reason };
  const base = state.base;
  const content = contentIn(state, f, b);
  if (content.type === 'cave') {
    const cave = cavePlacements(state.seed).find((c) => c.id === content.cave);
    revealCave(state, cave);
    return { ok: true, content, cave };
  }
  base.grid[f][b] = TUNNEL;
  if (content.type === 'blueprint') {
    const next = BLUEPRINT_ORDER.find((id) => !state.inv.blueprints.includes(id));
    if (!next) return { ok: true, content: { type: 'chest', money: 300 + f * 100 } };
    return { ok: true, content: { type: 'blueprint', id: next } };
  }
  return { ok: true, content };
}

function revealCave(state, cave) {
  const base = state.base;
  const id = base.nextRoom++;
  base.rooms[id] = { wall: cave.wall, floor: 'cave', light: cave.light, name: cave.name, cave: cave.id };
  for (let b = cave.b0; b <= cave.b1; b++) base.grid[cave.floor][b] = id;
  base.caves.push(cave.id);
  // Natural furniture appears in place and belongs to the player.
  for (const itemId of cave.items) {
    const def = FURNITURE[itemId];
    const spot = findSpot(base, def, cave.floor, cave.b0 * BLOCK_TILES, (cave.b1 + 1) * BLOCK_TILES);
    if (spot) base.items.push({ uid: base.nextUid++, id: itemId, f: cave.floor, x: spot.x, y: spot.y, color: def.colors[0], flip: false });
    else state.inv.furniture[itemId] = (state.inv.furniture[itemId] || 0) + 1;
  }
}

export function findSpot(base, def, f, x0, x1) {
  const ys = def.layer === 'ceil' ? [ROOM_TILES_H - 1] : def.layer === 'back' ? [1, 0, 2] : [0];
  for (const y of ys) {
    for (let x = x0; x + def.w <= x1; x++) {
      if (canPlace(base, def, f, x, y).ok) return { x, y };
    }
  }
  return null;
}

// ---------- rooms and walls ----------

export const ROOM_NAME_MAX = 12;

// Room names are typed by the player. An empty name means "decide from the furniture".
export function cleanRoomName(name) {
  if (typeof name !== 'string') return '';
  return [...name.replace(/\s+/g, ' ').trim()].slice(0, ROOM_NAME_MAX).join('').trim();
}

export function renameRoom(base, id, name) {
  const room = base?.rooms[id];
  if (!room) return { ok: false, reason: 'へやが みつからないよ' };
  room.name = cleanRoomName(name);
  return { ok: true, name: room.name };
}

export function makeRoom(base, f, b) {
  if (base.grid[f]?.[b] !== TUNNEL) return { ok: false, reason: 'トンネルを へやに できるよ' };
  const left = roomIdAt(base, f, b - 1);
  const right = roomIdAt(base, f, b + 1);
  const join = left || right;
  if (join) {
    base.grid[f][b] = join;
    return { ok: true, room: join, joined: true };
  }
  const id = base.nextRoom++;
  base.rooms[id] = { wall: 'cream', floor: 'wood', light: 'warm', name: '' };
  base.grid[f][b] = id;
  return { ok: true, room: id, joined: false };
}

function itemCrosses(base, f, x) {
  return base.items.some((it) => {
    const def = FURNITURE[it.id];
    return it.f === f && it.x < x && it.x + def.w > x;
  });
}

// The wall between block b-1 and block b on floor f.
export function wallState(base, f, b) {
  const l = roomIdAt(base, f, b - 1);
  const r = roomIdAt(base, f, b);
  if (!l || !r) return null;
  if (l === r) return 'none';
  return base.secretDoors.some((d) => d.f === f && d.b === b) ? 'secret' : 'door';
}

export function splitRoom(base, f, b) {
  const id = roomIdAt(base, f, b);
  if (!id || roomIdAt(base, f, b - 1) !== id) return { ok: false, reason: 'おなじ へやの あいだに かべを つくれるよ' };
  if (itemCrosses(base, f, b * BLOCK_TILES)) return { ok: false, reason: 'かぐが じゃまで かべを つくれないよ' };
  const newId = base.nextRoom++;
  base.rooms[newId] = { ...base.rooms[id], name: '', cave: undefined };
  for (let x = b; x < colsOf(base) && base.grid[f][x] === id; x++) base.grid[f][x] = newId;
  return { ok: true, room: newId };
}

export function mergeRooms(base, f, b) {
  const l = roomIdAt(base, f, b - 1);
  const r = roomIdAt(base, f, b);
  if (!l || !r || l === r) return { ok: false, reason: 'となりの へやと つなげられるよ' };
  for (let x = b; x < colsOf(base) && base.grid[f][x] === r; x++) base.grid[f][x] = l;
  // The left room survives, but a name given to the right one must not vanish.
  if (!base.rooms[l].name) base.rooms[l].name = base.rooms[r].name;
  if (!roomBlocks(base, r).length) delete base.rooms[r];
  const door = base.secretDoors.findIndex((d) => d.f === f && d.b === b);
  let refund = false;
  if (door >= 0) {
    base.secretDoors.splice(door, 1);
    refund = true;
  }
  return { ok: true, refundSecret: refund };
}

export function setSecretDoor(base, f, b, on) {
  if (wallState(base, f, b) === null || wallState(base, f, b) === 'none') return { ok: false, reason: 'へやと へやの あいだに つけてね' };
  const i = base.secretDoors.findIndex((d) => d.f === f && d.b === b);
  if (on && i < 0) base.secretDoors.push({ f, b });
  if (!on && i >= 0) base.secretDoors.splice(i, 1);
  return { ok: true };
}

// ---------- furniture ----------

const overlap = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

export function itemRect(it) {
  const def = FURNITURE[it.id];
  return { x0: it.x, x1: it.x + def.w, y0: it.y, y1: it.y + def.h };
}

function connectorAtColumn(base, f, x0, x1) {
  return base.connectors.some((c) => c.x >= x0 && c.x < x1 && f >= Math.max(0, c.top) && f <= c.bottom);
}

// Items resting on top of a surface item (carried when it moves, stored with it).
export function itemsOnTop(base, it) {
  const def = FURNITURE[it.id];
  if (!def.surface) return [];
  const top = it.y + def.h;
  return base.items.filter((o) => {
    if (o === it || o.f !== it.f) return false;
    const d = FURNITURE[o.id];
    return d.layer === 'main' && o.y === top && o.x >= it.x && o.x + d.w <= it.x + def.w;
  });
}

export function canPlace(base, def, f, x, y, ignore = []) {
  if (!def) return { ok: false, reason: '？' };
  if (f < 0 || f >= base.grid.length || x < 0 || x + def.w > colsOf(base) * BLOCK_TILES || y < 0 || y + def.h > ROOM_TILES_H) return { ok: false, reason: 'はみだしちゃう' };
  const room = roomAtTile(base, f, x);
  if (!room) return { ok: false, reason: 'へやの なかに おいてね' };
  for (let tx = x; tx < x + def.w; tx++) {
    if (roomAtTile(base, f, tx) !== room) return { ok: false, reason: 'かべを またいでいるよ' };
  }
  const others = base.items.filter((o) => o.f === f && !ignore.includes(o.uid) && FURNITURE[o.id].layer === def.layer);
  const hit = others.some((o) => {
    const r = itemRect(o);
    return overlap(x, x + def.w, r.x0, r.x1) && overlap(y, y + def.h, r.y0, r.y1);
  });
  if (hit) return { ok: false, reason: 'ほかの ものと かさなってるよ' };
  if (def.layer === 'ceil' && y !== ROOM_TILES_H - 1) return { ok: false, reason: 'てんじょうに つけてね' };
  if (def.layer === 'rug' && y !== 0) return { ok: false, reason: 'ゆかに しいてね' };
  if (def.layer === 'main') {
    if (connectorAtColumn(base, f, x, x + def.w)) return { ok: false, reason: 'はしごが じゃまだよ' };
    if (y > 0) {
      if (def.kind !== 'small') return { ok: false, reason: 'ゆかに おいてね' };
      // Small things may sit on a table, shelf, bed or counter.
      const support = others.find((o) => {
        const d = FURNITURE[o.id];
        return d.surface && o.y + d.h === y && o.x <= x && o.x + d.w >= x + def.w;
      });
      if (!support) return { ok: false, reason: 'したに だいが ないよ' };
    }
  }
  return { ok: true, room };
}

export function placeItem(base, id, f, x, y, color) {
  const def = FURNITURE[id];
  const check = canPlace(base, def, f, x, y);
  if (!check.ok) return check;
  const it = { uid: base.nextUid++, id, f, x, y, color: def.colors.includes(color) ? color : def.colors[0], flip: false };
  base.items.push(it);
  return { ok: true, item: it };
}

export function moveItem(base, uid, f, x, y) {
  const it = base.items.find((o) => o.uid === uid);
  if (!it) return { ok: false, reason: '？' };
  const carried = itemsOnTop(base, it);
  const ignore = [uid, ...carried.map((c) => c.uid)];
  const check = canPlace(base, FURNITURE[it.id], f, x, y, ignore);
  if (!check.ok) return check;
  const dx = x - it.x;
  const dy = y - it.y;
  const old = { f: it.f, x: it.x, y: it.y };
  // Move the support first so the things on top can rest on its new place.
  Object.assign(it, { f, x, y });
  const others = carried.map((c) => c.uid);
  for (const c of carried) {
    const ok = canPlace(base, FURNITURE[c.id], f, c.x + dx, c.y + dy, others);
    if (!ok.ok) {
      Object.assign(it, old);
      return { ok: false, reason: 'うえの ものが おちちゃう' };
    }
  }
  for (const c of carried) Object.assign(c, { f, x: c.x + dx, y: c.y + dy });
  return { ok: true, from: old };
}

// Removes an item (and anything resting on it). Returns the removed ids.
export function removeItem(base, uid) {
  const it = base.items.find((o) => o.uid === uid);
  if (!it) return [];
  const gone = [it, ...itemsOnTop(base, it)];
  base.items = base.items.filter((o) => !gone.includes(o));
  return gone.map((g) => g.id);
}

export function itemAtPoint(base, f, tx, ty, layers = ['ceil', 'main', 'back', 'rug']) {
  // Front-most first: small items, then main, back, rug.
  const hits = base.items.filter((it) => {
    if (it.f !== f) return false;
    const def = FURNITURE[it.id];
    if (!layers.includes(def.layer)) return false;
    const r = itemRect(it);
    return tx >= r.x0 && tx < r.x1 && ty >= r.y0 && ty < r.y1;
  });
  const order = { ceil: 0, main: 1, back: 2, rug: 3 };
  hits.sort((a, b) => order[FURNITURE[a.id].layer] - order[FURNITURE[b.id].layer] || b.y - a.y);
  return hits[0] || null;
}

// ---------- connectors ----------

export function canPlaceConnector(base, type, x, top, bottom, ignoreUid = null) {
  const def = CONNECTORS[type];
  if (!def) return { ok: false, reason: '？' };
  if (top < 0 || bottom <= top || bottom >= base.grid.length || x < 0 || x >= colsOf(base) * BLOCK_TILES) return { ok: false, reason: '2つの かいを つないでね' };
  for (let f = top; f <= bottom; f++) {
    if (!isOpen(base, f, blockOf(x))) return { ok: false, reason: base.kind === 'sky' ? `${base.grid.length - f}かいの くもを ひろげてね` : `ちか${f + 1}かいを ほってね` };
    const blocked = base.items.some((it) => {
      const d = FURNITURE[it.id];
      return it.f === f && d.layer === 'main' && it.x <= x && it.x + d.w > x;
    });
    if (blocked) return { ok: false, reason: 'かぐが じゃまだよ' };
  }
  const clash = base.connectors.some((c) => c.uid !== ignoreUid && Math.abs(c.x - x) < 1 && overlap(top, bottom + 1, Math.max(0, c.top), c.bottom + 1));
  if (clash) return { ok: false, reason: 'ほかの しかけと かさなってるよ' };
  return { ok: true };
}

export function placeConnector(base, type, x, top, bottom) {
  const check = canPlaceConnector(base, type, x, top, bottom);
  if (!check.ok) return check;
  const c = { uid: base.nextUid++, type, x, top, bottom };
  base.connectors.push(c);
  return { ok: true, connector: c };
}

export function removeConnector(base, uid) {
  const i = base.connectors.findIndex((c) => c.uid === uid && !c.fixed);
  if (i < 0) return null;
  return base.connectors.splice(i, 1)[0];
}

// ---------- walking ----------

// Contiguous open runs on one floor: the places a character can walk.
export function segments(base, f) {
  const out = [];
  let start = null;
  for (let b = 0; b <= colsOf(base); b++) {
    const open = b < colsOf(base) && isOpen(base, f, b);
    if (open && start === null) start = b;
    if (!open && start !== null) {
      out.push({ f, x0: start * BLOCK_TILES, x1: b * BLOCK_TILES });
      start = null;
    }
  }
  return out;
}

export function segmentAt(base, f, x) {
  return segments(base, f).find((s) => x >= s.x0 && x < s.x1) || null;
}

// Walk graph over floors and the shared exterior landing.
// Returns steps: {f, x} walk targets; a change of f means riding a connector at that x.
export function findPath(base, from, to) {
  const exit = exitFloor(base);
  const key = (f, x) => (f === exit ? 'surface' : `${f}:${segmentAt(base, f, x)?.x0}`);
  const startKey = key(from.f, from.x);
  const goalKey = key(to.f, to.x);
  if (startKey.endsWith('undefined') || goalKey.endsWith('undefined')) return null;
  if (startKey === goalKey) return [{ f: to.f, x: to.x }];
  const prev = new Map([[startKey, null]]);
  const queue = [{ f: from.f, x: from.x, k: startKey }];
  while (queue.length) {
    const cur = queue.shift();
    const connectors = base.kind === 'sky'
      ? [...base.connectors].sort((a, b) => Math.abs(a.x + 0.5 - cur.x) - Math.abs(b.x + 0.5 - cur.x))
      : base.connectors;
    for (const c of connectors) {
      const def = CONNECTORS[c.type];
      const floors = [];
      for (let f = c.top; f <= c.bottom; f++) floors.push(f);
      if (!floors.includes(cur.f)) continue;
      if (cur.f !== exit && segmentAt(base, cur.f, c.x)?.x0 !== segmentAt(base, cur.f, cur.x)?.x0) continue;
      for (const f of floors) {
        if (f === cur.f) continue;
        if (!def.both && f < cur.f) continue; // slides and poles only go down
        const k = key(f, c.x);
        if (k.endsWith('undefined') || prev.has(k)) continue;
        prev.set(k, { from: cur, via: c, f });
        queue.push({ f, x: c.x, k });
      }
    }
  }
  if (!prev.has(goalKey)) return null;
  const finalX = to.f === exit && base.kind === 'sky' ? prev.get(goalKey).via.x + 0.5 : to.x;
  const steps = [{ f: to.f, x: finalX }];
  let k = goalKey;
  while (prev.get(k)) {
    const link = prev.get(k);
    const x = link.via.x + (base.kind === 'sky' ? 0.5 : 0);
    steps.unshift({ f: link.f, x, ride: link.via.uid });
    steps.unshift({ f: link.from.f, x });
    k = link.from.k;
  }
  return steps;
}

export function deepestFloor(base) {
  let deepest = 0;
  base.grid.forEach((row, f) => { if (row.some((v) => v !== SOLID)) deepest = f; });
  return deepest;
}
