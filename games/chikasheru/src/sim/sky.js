import { BLOCK_TILES } from '../data/world.js';
import { FURNITURE } from '../data/catalog.js';
import { canPlaceConnector, findSpot, makeRoom, placeItem, roomIdAt, SOLID, TUNNEL } from './base.js';

export const SKY_LADDERS = [15, 26, 38];
export const PUFF_COST = 3;

const START_ROOMS = [
  ['ごはんを たべる へや', 'brick', 'wood', 'warm', ['table', 'chair']],
  ['キッチン', 'stripe_mint', 'checker', 'white', ['kitchen']],
  ['ベッドの へや', 'dot_lavender', 'carpet', 'pink', ['bed_big']],
  ['じぶんの へや', 'cloud', 'marble', 'white', ['window']],
  ['べんきょうべや', 'wood_panel', 'wood', 'warm', ['desk', 'chair', 'bookshelf']],
  ['しごとべや', 'cream', 'stone', 'white', ['job_board', 'chair']],
  ['おもちゃべや', 'candy', 'pink_tile', 'pink', ['plush_big', 'pet_toy', 'robot_deco']],
  ['そうじゅうしつ', 'starry', 'metal', 'blue', ['helm']],
];

export function createSkyBase() {
  const grid = Array.from({ length: 4 }, () => Array(18).fill(SOLID));
  const base = {
    kind: 'sky', grid, rooms: {}, nextRoom: 1009, items: [],
    connectors: SKY_LADDERS.map((x, i) => ({ uid: 1000001 + i, type: 'ladder', x, top: 2, bottom: 4, fixed: true })),
    secretDoors: [], caves: [], radar: [], nextUid: 1000004,
  };
  START_ROOMS.forEach(([name, wall, floor, light, furniture], i) => {
    const f = 2 + Math.floor(i / 4);
    const b = 5 + (i % 4) * 2;
    const id = 1001 + i;
    grid[f].fill(id, b, b + 2);
    base.rooms[id] = { name, wall, floor, light };
    for (const item of furniture) {
      const def = FURNITURE[item];
      const spot = findSpot(base, def, f, b * BLOCK_TILES, (b + 2) * BLOCK_TILES);
      placeItem(base, item, f, spot.x, spot.y, def.colors[0]);
    }
  });
  return base;
}

export function createSky(townX = 260) {
  return {
    base: createSkyBase(), x: townX, y: 0, puffs: 0, arrived: false, visited: false,
    islands: [], f: 3, playerX: SKY_LADDERS[1] + 0.5, flightHint: false, expandHint: false,
  };
}

export const skyReady = (state) => state.stats.jobs >= 1 || state.day >= 2 || state.mode === 'creator';
export const placeBase = (state, where = state.player?.where) => where === 'sky' ? state.sky?.base : state.base;
export const allBases = (state) => [state.base, state.sky?.base].filter(Boolean);
export const baseOfRoom = (state, roomId) => allBases(state).find((base) => Object.hasOwn(base.rooms, roomId));
export const baseOfItem = (state, uid) => allBases(state).find((base) => base.items.some((it) => it.uid === uid));

export function skyExpandable(base, f, b) {
  return base.grid[f]?.[b] === SOLID
    && [[f, b - 1], [f, b + 1], [f - 1, b], [f + 1, b]].some(([row, col]) => roomIdAt(base, row, col));
}

export function extendLadders(base) {
  let extended = false;
  for (const c of base.connectors) {
    if (!c.fixed) continue;
    while (c.top > 0 && canPlaceConnector(base, 'ladder', c.x, c.top - 1, c.top, c.uid).ok) {
      c.top--;
      extended = true;
    }
  }
  return extended;
}

export function expandSky(state, f, b) {
  const base = state.sky.base;
  if (!skyExpandable(base, f, b)) return { ok: false, reason: 'へやの となりの くもを ひろげてね' };
  const free = state.mode === 'creator';
  if (!free && state.sky.puffs < PUFF_COST) return { ok: false, reason: 'くもの かけらが 3つ いるよ' };
  base.grid[f][b] = TUNNEL;
  const result = makeRoom(base, f, b);
  if (!free) state.sky.puffs -= PUFF_COST;
  state.stats.skyExpanded = (state.stats.skyExpanded || 0) + 1;
  if (extendLadders(base)) result.extended = true;
  return result;
}
