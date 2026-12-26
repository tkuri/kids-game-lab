import { LOTS } from '../data/own-shop.js';
import { SHOPS, RESIDENTS } from '../data/world.js';
import { requestFor } from './progress.js';
import { rngFor } from './rng.js';

const SHOP_W = 300;
const PARK_W = 560;
export const PLACES = (() => {
  const out = [{ kind: 'hatch', x: 60, w: 300 }];
  let x = 380;
  function addLot(id) {
    const lot = LOTS.find(item => item.id === id);
    out.push({ kind: 'lot', lot, x, w: 420 });
    x += 420;
  }
  addLot('kichi');
  SHOPS.forEach((shop, i) => {
    if (i === 4) {
      out.push({ kind: 'park', x, w: PARK_W });
      x += PARK_W;
      addLot('kouen');
    }
    if (shop.id === 'fuku') addLot('ichiba');
    if (shop.id === 'game') addLot('kira');
    out.push({ kind: 'shop', shop, x, w: SHOP_W });
    x += SHOP_W;
    if (shop.id === 'kuruma') addLot('machihazure');
  });
  out.push({ kind: 'end', x, w: 200 });
  return out;
})();
export const TOWN_W = PLACES.at(-1).x + 200;
export const clampTownX = (x) => Math.max(80, Math.min(TOWN_W - 80, x));
// Solve the acceleration, cruise and braking phases in seconds, even across long frames.
export function driveStep({ x, velocity, target }, direction, speed, dt) {
  const a = speed / 0.25;
  const brake = speed / 0.18;
  if (!direction && target == null) {
    const t = Math.min(dt, Math.abs(velocity) / brake);
    const v = Math.sign(velocity) * Math.max(0, Math.abs(velocity) - brake * dt);
    const next = x + (velocity + v) * t / 2;
    return { x: clampTownX(next), velocity: next === clampTownX(next) ? v : 0 };
  }
  const goal = clampTownX(direction ? (direction > 0 ? TOWN_W : 0) : target);
  const dir = Math.sign(goal - x);
  const distance = Math.abs(goal - x);
  if (!distance) return { x: goal, velocity: 0 };

  // A new tap may be closer than the old stopping distance.
  const v = Math.min(speed, velocity * dir, Math.sqrt(2 * brake * distance));
  const peak = Math.min(speed, Math.sqrt((2 * a * distance + v * v) * brake / (a + brake)));
  const ramp = (peak - v) / a;
  const run = (peak + v) * ramp / 2;
  const cruise = Math.max(0, (distance - run - peak * peak / (2 * brake)) / peak);
  const remaining = ramp + cruise + peak / brake - dt;
  if (remaining <= 1e-8) return { x: goal, velocity: 0 };
  if (dt < ramp) {
    const next = x + dir * (v + a * dt / 2) * dt;
    return { x: clampTownX(next), velocity: next === clampTownX(next) ? dir * (v + a * dt) : 0 };
  }
  if (dt < ramp + cruise) return { x: x + dir * (run + peak * (dt - ramp)), velocity: dir * peak };
  return { x: goal - dir * brake * remaining ** 2 / 2, velocity: dir * brake * remaining };
}

const park = PLACES.find((p) => p.kind === 'park');

// At an own shop the player stops beside the goods, so nothing the child drew is hidden.
export const doorX = (p) => p.x + (p.kind === 'lot' ? 300 : p.w / 2);

export function placeAt(x) {
  return PLACES.find((p) => x >= p.x && x < p.x + p.w);
}

export function townSparkles(s) {
  const rng = rngFor(s.seed, s.day, 404);
  const sparkles = [];
  for (let i = 0; i < 3; i++) {
    const id = `park${i}`;
    if (!s.daily.park.includes(id)) sparkles.push({ id, x: park.x + 60 + rng() * (park.w - 120), kind: 'park' });
  }
  if (s.inv.map && !s.inv.map.done) sparkles.push({ id: 'map', x: park.x + park.w - 90, kind: 'map' });
  for (const r of RESIDENTS) {
    const req = requestFor(s, r.id);
    if (req?.kind === 'lost' && !s.daily.park.includes(`lost:${r.id}`)) sparkles.push({ id: `lost:${r.id}`, x: req.x, kind: 'lost', owner: r.id });
  }
  return sparkles;
}

export function townPeople(s) {
  const rng = rngFor(s.seed, s.day, 99);
  return RESIDENTS.map((r, i) => ({ res: r, x: 500 + i * 760 + rng() * 300, target: null, wait: rng() * 3, facing: 1, phase: 0, t: rng() * 10, rng: rngFor(s.seed, s.day, i, 100) }));
}

export function stepTownPeople(people, dt) {
  for (const n of people) {
    n.t += dt;
    if (n.wait > 0) {
      n.wait -= dt;
      continue;
    }
    if (n.target === null) n.target = Math.max(200, Math.min(TOWN_W - 200, n.x + (n.rng() - 0.5) * 700));
    const d = n.target - n.x;
    if (Math.abs(d) < 3) {
      n.target = null;
      n.wait = 2 + n.rng() * 4;
    } else {
      n.facing = Math.sign(d);
      n.x += Math.sign(d) * dt * 70;
      n.phase += dt * 9;
    }
  }
}
