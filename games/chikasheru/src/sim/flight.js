
import { JOBS } from '../data/world.js';
import { requestFor, shopOpen } from './progress.js';
import { rngFor } from './rng.js';
import { addToCollection } from './state.js';
import { PLACES, TOWN_W, clampTownX, doorX, townPeople, townSparkles } from './town.js';

export const FLIGHT_HEIGHT = 1000;
export const FLIGHT_SPEED = 460;
const CLIMB_SPEED = 265;

export const ISLANDS = [
  { id: 'rainbow', icon: '🌈', name: 'にじの しま', x: 1120, y: 235, coins: 0, puffs: 0, shards: 1 },
  { id: 'whale', icon: '🐳', name: 'くもくじらの しま', x: 4250, y: 530, coins: 0, puffs: 2 },
  { id: 'star', icon: '⭐', name: 'ほしの しま', x: 2680, y: 910, coins: 0, puffs: 3 },
];

export const layerName = (y) => y < 330 ? 'まちの そら' : y < 670 ? 'くもの うみ' : 'ほしの そら';

export function visitIsland(state, x, y) {
  const island = ISLANDS.find((i) => Math.hypot((i.x - x) / 120, (i.y - y) / 65) <= 1);
  if (!island || state.daily.islands.includes(island.id)) return null;
  const first = !state.sky.islands.includes(island.id);
  if (first) state.sky.islands.push(island.id);
  state.daily.islands.push(island.id);
  state.sky.puffs += island.puffs;
  state.money += island.coins;
  if (island.shards) {
    state.inv.treasures.rainbow_shard = (state.inv.treasures.rainbow_shard || 0) + island.shards;
    addToCollection(state, 'treasures', 'rainbow_shard');
  }
  return { island, first };
}

const heightInRange = (y) => Math.max(0, Math.min(FLIGHT_HEIGHT, y));
const unit = (n) => Math.max(-1, Math.min(1, n));

// The first takeoff sets the day's origin. The two nearby puffs stay put even if the house moves.
export function skyPuffs(state) {
  const origin = state.daily.puffOrigin ?? state.sky.x;
  const rng = rngFor(state.seed, state.day, 920);
  const dir = origin < TOWN_W / 2 ? 1 : -1;
  const puffs = [
    { id: 'puff0', x: clampTownX(origin + dir * (295 + rng() * 30)), y: 12 + rng() * 8, amount: 3 },
    { id: 'puff1', x: clampTownX(origin + dir * (460 + rng() * 45)), y: 36 + rng() * 14, amount: 1 },
  ];
  const span = (TOWN_W - 160) / 14;
  for (let i = 0; i < 14; i++) {
    const layer = i % 3;
    const bonus = i === 2 || i === 11;
    puffs.push({
      id: 'puff' + (i + 2),
      x: 80 + (i + 0.18 + rng() * 0.64) * span,
      y: 110 + layer * 285 + rng() * 210,
      amount: bonus ? 3 : Math.min(2, layer + 1),
    });
  }
  return puffs.filter((p) => !state.daily.puffs.includes(p.id));
}

export function collectPuffs(state, x, y) {
  state.daily.puffOrigin ??= state.sky.x;
  const found = skyPuffs(state).filter((p) => Math.hypot((x - p.x) / 69, (y - p.y) / 48) <= 1);
  for (const p of found) {
    state.daily.puffs.push(p.id);
    state.sky.puffs += p.amount;
  }
  return found;
}

export function stepFlight(craft, input, dt) {
  let { target = null } = craft;
  const { x, y, vx = 0, vy = 0 } = craft;
  let dx = unit(input.x || 0);
  let dy = unit(input.y || 0);
  if (dx || dy) target = null;
  if (target) {
    target = { x: clampTownX(target.x), y: heightInRange(target.y) };
    dx = unit((target.x - x) * 3 / FLIGHT_SPEED);
    dy = unit((target.y - y) * 3 / CLIMB_SPEED);
    if (Math.hypot(target.x - x, target.y - y) < 3 && Math.hypot(vx, vy) < 14) {
      return { x: target.x, y: target.y, vx: 0, vy: 0, target: null };
    }
  }
  const ease = 1 - Math.exp(-dt * (target ? 10 : 7));
  let nextVx = vx + (dx * FLIGHT_SPEED - vx) * ease;
  let nextVy = vy + (dy * CLIMB_SPEED - vy) * ease;
  if (!dx && Math.abs(nextVx) < 1) nextVx = 0;
  if (!dy && Math.abs(nextVy) < 1) nextVy = 0;
  const rawX = x + nextVx * dt;
  const rawY = y + nextVy * dt;
  const nextX = clampTownX(rawX);
  const nextY = heightInRange(rawY);
  return {
    x: nextX, y: nextY, vx: nextX === rawX ? nextVx : 0,
    vy: nextY === rawY ? nextVy : 0, target,
  };
}

const shortRequests = {
  lost: 'おとしものを しちゃった…',
  visit: 'ひみつきちに あそびに いきたいな！',
  dish: 'てづくりの りょうりを たべてみたいな',
};

export function townNews(state, people = townPeople(state), sparkles = townSparkles(state)) {
  const news = [];
  for (const n of people) {
    const req = requestFor(state, n.res.id);
    if (!req) continue;
    const words = shortRequests[req.kind] ?? req.text.replace('ちかで みつけた ', '').replace(' 1こ ', ' ');
    news.push({ icon: '❗', text: n.res.name + '：' + words, x: n.x, kind: 'request' });
  }
  for (const sp of sparkles) {
    const label = sp.kind === 'map' ? 'ちずの ×じるし' : sp.kind === 'lost' ? 'おとしものの ひかり' : 'こうえんで なにか ひかってるよ！';
    news.push({ icon: sp.kind === 'map' ? '🗺' : '✨', text: label, x: sp.x, kind: sp.kind });
  }
  for (const p of PLACES) {
    const own = p.kind === 'lot' && state.ownShops.find((shop) => shop.lot === p.lot.id);
    if (own?.applicant) news.push({ icon: '🙏', text: own.name + '：はたらきたい ひとが きてるよ', x: doorX(p), kind: 'request' });
    if (p.kind === 'shop' && JOBS[p.shop.id] && shopOpen(state, p.shop.id)) {
      news.push({ icon: p.shop.icon, text: p.shop.name + '：おしごと できるよ', x: doorX(p), kind: 'shop' });
    }
  }
  const islands = ISLANDS.map(({ id, icon, name, x, y }) => ({
    kind: 'island', x, y, icon: state.sky.islands.includes(id) ? icon : '☁',
    text: (state.sky.islands.includes(id) ? name : '？？？の しま') + '（' + layerName(y) + '）',
  }));
  return islands.concat(news.sort((a, b) => a.x - b.x));
}
