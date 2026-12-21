// Room ratings and base growth. Ratings only ever add; nothing is "wrong" to place.
import { FURNITURE, WALLS, FLOORS, LIGHTS, CONNECTORS, STAT_KEYS, THEME_AXIS, THEMES } from '../data/catalog.js';
import { BASE_LEVELS, CAVES } from '../data/world.js';
import { roomIds, roomSpan, roomBlocks, deepestFloor } from './base.js';
import { baseOfRoom, createSkyBase } from './sky.js';

const zero = () => Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));

function addStats(total, arr, scale = 1) {
  STAT_KEYS.forEach((k, i) => { total[k] += (arr?.[i] || 0) * scale; });
}

export function itemsInRoom(state, id) {
  const base = state.grid ? state : baseOfRoom(state, id);
  if (!base) return [];
  const span = roomSpan(base, id);
  if (!span) return [];
  return base.items.filter((it) => it.f === span.f && it.x >= span.x0 && it.x < span.x1);
}

export const PURPOSES = [
  ['pool', 'プールルーム'], ['bath', 'おんせん'], ['command', 'ひみつのしれいしつ'], ['game', 'ゲームルーム'],
  ['movie', 'えいがかん'], ['dance', 'ダンスルーム'], ['cafe', 'カフェ'], ['kitchen', 'キッチン'],
  ['pet', 'ペットルーム'], ['garden', 'ちかていえん'], ['space', 'うちゅうきち'], ['closet', 'ファッションルーム'],
  ['music', 'おんがくしつ'], ['workshop', 'こうさくしつ'], ['study', 'としょしつ'], ['bed', 'しんしつ'],
];

export function roomPurpose(state, id) {
  const items = itemsInRoom(state, id);
  const counts = {};
  for (const it of items) for (const t of FURNITURE[it.id].tags) counts[t] = (counts[t] || 0) + 1;
  const petsHere = state.pets.filter((p) => p.home === id).length;
  if (petsHere) counts.pet = (counts.pet || 0) + petsHere;
  const themes = {};
  for (const it of items) {
    const th = FURNITURE[it.id].theme;
    if (th) themes[th] = (themes[th] || 0) + 1;
  }
  let best = null;
  let bestCount = 0;
  for (const [tag] of PURPOSES) {
    if ((counts[tag] || 0) > bestCount) {
      best = tag;
      bestCount = counts[tag];
    }
  }
  if ((themes.magic || 0) >= 3 && bestCount < 2) return { id: 'magic', name: 'まほうのへや' };
  if (best) return { id: best, name: PURPOSES.find((p) => p[0] === best)[1] };
  const room = baseOfRoom(state, id)?.rooms[id];
  if (room?.cave) return { id: 'cave', name: CAVES.find((c) => c.id === room.cave)?.name || 'どうくつ' };
  if (items.some((it) => ['sofa', 'table', 'sofa_heart', 'ice_sofa'].includes(it.id))) return { id: 'living', name: 'リビング' };
  return { id: 'room', name: 'へや' };
}

export function roomName(state, id) {
  const room = baseOfRoom(state, id)?.rooms[id];
  return room?.name || roomPurpose(state, id).name;
}

export function roomStats(state, id) {
  const room = baseOfRoom(state, id)?.rooms[id];
  const total = zero();
  if (!room) return { stats: total, bonuses: [] };
  const items = itemsInRoom(state, id);
  for (const it of items) addStats(total, FURNITURE[it.id].stats);
  addStats(total, WALLS[room.wall]?.stats);
  addStats(total, FLOORS[room.floor]?.stats);
  addStats(total, LIGHTS[room.light]?.stats);
  const bonuses = [];
  // Theme sets: three or more of one theme lean the room that way.
  const themes = {};
  for (const it of items) {
    const th = FURNITURE[it.id].theme;
    if (th) themes[th] = (themes[th] || 0) + 1;
  }
  for (const [th, n] of Object.entries(themes)) {
    if (n >= 3) {
      total[THEME_AXIS[th]] += 3;
      total.chic += 1;
      bonuses.push(`${THEMES[th]}セット`);
    }
  }
  // Colour harmony: many things in one colour look put-together.
  const colors = {};
  for (const it of items) colors[it.color] = (colors[it.color] || 0) + 1;
  const top = Math.max(0, ...Object.values(colors));
  if (top >= 3 && top * 2 >= items.length) {
    total.chic += 2;
    bonuses.push('いろの まとまり');
  }
  // The proposal's heart: mixing cute and cool is celebrated, never penalised.
  if (total.cute >= 6 && total.cool >= 6) {
    total.fun += 2;
    total.chic += 2;
    bonuses.push('かわいい＋かっこいい ミックス');
  }
  return { stats: total, bonuses };
}

function statsForBase(state, base) {
  const total = zero();
  for (const id of roomIds(base)) {
    const { stats } = roomStats(state, id);
    for (const k of STAT_KEYS) total[k] += stats[k];
  }
  // Gadgets are part of the fun of a secret base.
  for (const c of base.connectors) if (!c.fixed) addStats(total, CONNECTORS[c.type].stats);
  total.fun += base.secretDoors.length * 3;
  total.cool += base.secretDoors.length * 2;
  return total;
}

export function baseStats(state) {
  const total = statsForBase(state, state.base);
  if (state.sky) {
    const sky = statsForBase(state, state.sky.base);
    for (const k of STAT_KEYS) total[k] += Math.max(0, sky[k] - starterSkyStats[k]);
  }
  return total;
}

// 0..5 stars per axis, with gentle thresholds so small bases still shine.
export function starsFor(value) {
  const steps = [3, 10, 22, 40, 65];
  return steps.filter((s) => value >= s).length;
}

export function gadgetCount(state) {
  return gadgetsIn(state.base);
}

function gadgetsIn(b) {
  let n = b.secretDoors.length;
  n += new Set(b.connectors.filter((c) => !c.fixed && c.type !== 'ladder').map((c) => c.type)).size;
  n += b.items.filter((it) => it.id === 'warp_gate').length >= 2 ? 1 : 0;
  n += Object.values(b.rooms).some((r) => r.floor === 'glow') ? 1 : 0;
  n += Object.values(b.rooms).some((r) => r.light === 'rainbow' || r.light === 'stars') ? 1 : 0;
  return n;
}

function pointsForBase(state, base) {
  const ids = roomIds(base);
  const purposes = new Set(ids.map((id) => roomPurpose(state, id).id));
  const stats = statsForBase(state, base);
  const statSum = Object.values(stats).reduce((a, v) => a + v, 0);
  const kinds = new Set(base.items.map((it) => it.id)).size;
  return ids.length * 4 + purposes.size * 5 + gadgetsIn(base) * 4 + statSum / 8 + kinds;
}

const starterSky = createSkyBase();
const starterState = { sky: { base: starterSky }, pets: [] };
const starterSkyStats = statsForBase(starterState, starterSky);
const starterSkyPoints = pointsForBase(starterState, starterSky);

export function basePoints(state) {
  const sky = state.sky ? Math.max(0, pointsForBase(state, state.sky.base) - starterSkyPoints) : 0;
  return Math.round(pointsForBase(state, state.base) + sky + state.base.caves.length * 4
    + state.collection.treasures.length * 2 + deepestFloor(state.base) * 2);
}

export function baseLevel(state) {
  if (state.mode === 'creator') return { ...BASE_LEVELS.at(-1), points: basePoints(state), next: null };
  const points = basePoints(state);
  let current = BASE_LEVELS[0];
  for (const l of BASE_LEVELS) if (points >= l.need) current = l;
  const next = BASE_LEVELS.find((l) => l.need > points) || null;
  return { ...current, points, next };
}

export function roomCount(state) {
  return roomIds(state.base).length;
}

export { roomBlocks };
