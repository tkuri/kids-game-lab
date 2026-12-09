import { RANKS } from '../data/content.js';
import { FURNITURE } from '../data/furniture.js';
import { RESIDENTS, townResidents } from './residents.js';
import { randomSource } from './random.js';

export const REQUEST_DAYS = 4;
export const MAX_FRIENDSHIP = 20;
export const REQUESTS = {
  bench: { text: 'ベンチが 1つ ほしいな', recipe: 'bench', count: 1 },
  flowers: { text: '花畑を 3つ 見たいな', recipe: 'flower', count: 3 },
  books: { text: '本屋が あると うれしいな', recipe: 'bookstore', count: 1 },
  trees: { text: '木を 2本 ながめたいな', recipe: 'tree', count: 2 },
  cafe: { text: 'カフェで ひとやすみ したいな', recipe: 'cafe', count: 1 },
  room: { text: 'へやに 家具を 2つ おいてね', furniture: true, count: 2 },
  treasure: { text: '小さな宝石の お宝を 見せてね', treasure: 'smallGem', count: 1 },
};

const dayOf = (state) => state.jobs + state.adventures;
const cycleOf = (state) => Math.floor(dayOf(state) / REQUEST_DAYS);

export function residentFriendship(state, id) {
  const points = state.community?.friends[id]?.points || 0;
  return { points, hearts: Math.floor(points / 4), maximum: points === MAX_FRIENDSHIP };
}

export function arrivalGoal(state, score) {
  const resident = RESIDENTS[state.community?.count ?? 3];
  if (!resident) return null;
  const homes = state.buildings.filter((b) => b.kind === 'home').length;
  const level = RANKS.findLastIndex((rank) => state.earned >= rank[1]);
  const need = resident.arrival;
  return {
    resident,
    conditions: [
      { text: `おうち ${homes} / ${need.homes}こ`, ready: homes >= need.homes },
      { text: `街の評価 ${score} / ${need.score}`, ready: score >= need.score },
      { text: `${RANKS[need.rank][0]}ランク`, ready: level >= need.rank },
    ],
  };
}

function makeRequests(state, cycle) {
  // A local random stream never consumes the pet lottery's seed.
  const random = randomSource((state.seed ^ Math.imul(cycle + 1, 2654435761)) >>> 0);
  const residents = [...townResidents(state)];
  for (let i = residents.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [residents[i], residents[j]] = [residents[j], residents[i]];
  }
  return residents.slice(0, 3).map((resident) => {
    const favorites = Object.keys(REQUESTS).filter((id) => resident.likes.includes(REQUESTS[id].recipe));
    const pool = [...Object.keys(REQUESTS), ...favorites, ...favorites];
    return { resident: resident.id, kind: pool[Math.floor(random() * pool.length)], claimed: false };
  });
}

function requestCount(state, kind) {
  const request = REQUESTS[kind];
  if (!request) return 0;
  if (request.recipe) return state.buildings.filter((b) => b.recipe === request.recipe).length;
  if (request.furniture) return state.buildings.reduce((sum, b) => sum + (b.interior?.furniture.length || 0), 0);
  return state.treasures.includes(request.treasure) ? 1 : 0;
}

export function requestComplete(state, kind) {
  return Object.hasOwn(REQUESTS, kind) && requestCount(state, kind) >= REQUESTS[kind].count;
}

export function residentRequests(state) {
  const cycle = cycleOf(state);
  const saved = state.community?.requests;
  const items = saved?.cycle === cycle ? saved.items : makeRequests(state, cycle);
  return items.map((item) => ({
    ...item,
    ...REQUESTS[item.kind],
    current: Math.min(REQUESTS[item.kind].count, requestCount(state, item.kind)),
    ready: !item.claimed && requestComplete(state, item.kind),
    remaining: REQUEST_DAYS - dayOf(state) % REQUEST_DAYS,
  }));
}

function remember(state, id) {
  if (!state.collection.includes(id)) state.collection.push(id);
}

function friendOf(state, id) {
  state.community.friends[id] ??= { points: 0, talked: -1, likes: [] };
  return state.community.friends[id];
}

function addFriendship(state, resident, amount) {
  const friend = friendOf(state, resident.id);
  friend.points = Math.min(MAX_FRIENDSHIP, friend.points + amount);
  if (friend.points === MAX_FRIENDSHIP) remember(state, `residentGift:${resident.id}`);
}

// Called only at state transitions, never from a render frame.
export function syncResidents(state, score) {
  state.community ??= { count: 3, friends: {}, requests: null };
  let goal = arrivalGoal(state, score);
  while (goal && goal.conditions.every((condition) => condition.ready)) {
    state.community.count++;
    goal = arrivalGoal(state, score);
  }
  for (const resident of townResidents(state)) {
    const friend = friendOf(state, resident.id);
    const placed = resident.likes.filter((recipe) => state.buildings.some((b) => b.recipe === recipe));
    if (state.buildings.some((b) => b.interior?.furniture.some((piece) => piece.item === resident.furniture))) placed.push(`furniture:${resident.furniture}`);
    for (const id of placed) {
      if (friend.likes.includes(id)) continue;
      friend.likes.push(id);
      addFriendship(state, resident, 1);
    }
  }
  const cycle = cycleOf(state);
  if (state.community.requests?.cycle !== cycle) state.community.requests = { cycle, items: makeRequests(state, cycle) };
}

export function talkToResident(state, id) {
  const resident = townResidents(state).find((item) => item.id === id);
  if (!resident) throw new Error('いま街にいる住民をえらんでね');
  const friend = friendOf(state, id);
  remember(state, `resident:${id}`);
  if (friend.talked !== dayOf(state)) {
    friend.talked = dayOf(state);
    addFriendship(state, resident, 1);
  }
  const request = state.community.requests.items.find((item) => item.resident === id);
  if (request && !request.claimed && requestComplete(state, request.kind)) {
    request.claimed = true;
    // One small material per request; no cash or cumulative earnings.
    const material = ['flowers', 'trees'].includes(request.kind) ? 'plant' : 'wood';
    state.chest[material] = (state.chest[material] || 0) + 1;
    remember(state, `material:${material}`);
    addFriendship(state, resident, 3);
  }
}

// Optional v2 extension. Invalid social data must not replace the player's save.
export function validCommunity(state) {
  const value = state.community;
  if (value === undefined) return true;
  if (!value || !Number.isInteger(value.count) || value.count < 3 || value.count > RESIDENTS.length) return false;
  if (!value.friends || typeof value.friends !== 'object' || Array.isArray(value.friends)) return false;
  const residents = RESIDENTS.slice(0, value.count);
  for (const [id, friend] of Object.entries(value.friends)) {
    const resident = residents.find((item) => item.id === id);
    if (!resident || !friend || !Number.isInteger(friend.points) || friend.points < 0 || friend.points > MAX_FRIENDSHIP) return false;
    if (!Number.isSafeInteger(friend.talked) || friend.talked < -1 || friend.talked > dayOf(state)) return false;
    if (!Array.isArray(friend.likes) || new Set(friend.likes).size !== friend.likes.length) return false;
    if (!friend.likes.every((item) => resident.likes.includes(item) || (item === `furniture:${resident.furniture}` && FURNITURE[resident.furniture]))) return false;
  }
  const requests = value.requests;
  if (!requests || !Number.isSafeInteger(requests.cycle) || requests.cycle < 0 || requests.cycle > cycleOf(state)) return false;
  if (!Array.isArray(requests.items) || requests.items.length > 3) return false;
  if (new Set(requests.items.map((item) => item?.resident)).size !== requests.items.length) return false;
  return requests.items.every((item) => item && residents.some((r) => r.id === item.resident) && Object.hasOwn(REQUESTS, item.kind) && typeof item.claimed === 'boolean');
}
