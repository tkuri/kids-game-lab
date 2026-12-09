// Rules shared by the mini-games, kept free of drawing so they can be tested.
import { rngFor, pick, randInt, shuffle } from './rng.js';

// Stars 0..3 from a score and three thresholds. Trying always earns at least 1 star once you score.
export function starsFromScore(score, [one, two, three]) {
  if (score >= three) return 3;
  if (score >= two) return 2;
  if (score >= one) return 1;
  return 0;
}

// Timing judgement: distance from the perfect moment (0 = perfect).
export function judge(delta, perfect = 0.08, good = 0.2) {
  const d = Math.abs(delta);
  if (d <= perfect) return 'perfect';
  if (d <= good) return 'good';
  return 'miss';
}

// Ice cream stacking: does a scoop at offset `dx` stay on the stack below (width w)?
export function stackLands(dx, w) {
  return Math.abs(dx) < w * 0.62;
}

// Orders are generated from a seeded rng so a round can be replayed in tests.
export const BREADS = ['croissant', 'melon', 'anpan', 'shokupan', 'donut', 'cornet'];
export function breadOrder(rng, size) {
  return Array.from({ length: size }, () => pick(rng, BREADS));
}

export const FLOWER_COLORS = ['pink', 'yellow', 'white', 'blue', 'red'];
export function bouquetOrder(rng, level) {
  const kinds = shuffle(rng, FLOWER_COLORS.slice()).slice(0, level > 2 ? 2 : 1 + (rng() < 0.5 ? 1 : 0));
  const order = {};
  for (const k of kinds) order[k] = randInt(rng, 1, 3);
  return order;
}

export function bouquetDone(order, got) {
  return Object.entries(order).every(([k, n]) => (got[k] || 0) === n) && Object.keys(got).every((k) => order[k]);
}

// Dress a customer: each wish matches one style tag of the chosen pieces.
export const STYLE_TAGS = ['cute', 'cool', 'natural', 'sporty'];
export function outfitScore(wish, pieces) {
  return pieces.filter((p) => p.tags.includes(wish)).length;
}

// Red light, green light against the toy robot.
// state: {pos 0..1, phase 'away'|'turning'|'look', timer, caught}
export function heistCreate(seed) {
  return { pos: 0, phase: 'away', timer: 2.2, caught: 0, rng: rngFor(seed, 77) };
}

export function heistStep(h, dt, moving, speed = 0.11) {
  h.timer -= dt;
  let event = null;
  if (h.phase === 'away' && moving) h.pos = Math.min(1, h.pos + speed * dt);
  if (h.phase === 'turning' && moving) h.pos = Math.min(1, h.pos + speed * 0.5 * dt);
  if (h.phase === 'look' && moving && h.grace <= 0) {
    // Caught: slide back a little, never all the way.
    h.caught += 1;
    h.pos = Math.max(0, h.pos - 0.18);
    h.grace = 1.2;
    event = 'caught';
  }
  if (h.grace > 0) h.grace -= dt;
  if (h.timer <= 0) {
    if (h.phase === 'away') {
      h.phase = 'turning';
      h.timer = 0.75;
    } else if (h.phase === 'turning') {
      h.phase = 'look';
      h.timer = 1.4 + h.rng() * 1.2;
      h.grace = 0.15;
    } else {
      h.phase = 'away';
      h.timer = 1.6 + h.rng() * 2.4;
    }
  }
  if (h.pos >= 1) event = 'win';
  return event;
}

// Rhythm notes for the dance floor: lane and time, deterministic.
export function danceChart(seed, seconds = 30, bpm = 110) {
  const rng = rngFor(seed, 31);
  const beat = 60 / bpm;
  const notes = [];
  for (let t = 2; t < seconds - 1; t += beat) {
    if (rng() < 0.72) notes.push({ t, lane: randInt(rng, 0, 3) });
  }
  return notes;
}
