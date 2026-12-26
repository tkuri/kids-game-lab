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

const targets = {
  zakka: [1, 5, 10],
  techno: [1, 3, 5],
  dougu: [1, 5, 10],
  himitsu: [1, 3, 5],
  toy: [1, 4, 8],
  kuruma: [1, 5, 10],
};

export function workResult(id, score) {
  return { score, stars: starsFromScore(score, targets[id]), label: score + 'こ かんせい！' };
}

// Later orders keep one, then two features of the previous sample.
export function wrapOrder(rng, score, previous = []) {
  const changes = shuffle(rng, [0, 1, 2]).slice(0, Math.max(1, 3 - Math.floor(score / 3)));
  return [0, 1, 2].map(i => {
    if (previous[i] == null) return randInt(rng, 0, 3);
    return changes.includes(i) ? (previous[i] + randInt(rng, 1, 3)) % 4 : previous[i];
  });
}

export function correctStep(order, index, choice) {
  return index < order.length && order[index] === choice;
}

export function spellOrder(rng, score, previous = []) {
  const sequence = Array.from({ length: score + 2 }, () => randInt(rng, 0, 3));
  if (sequence.every((v, i) => previous[i] === v)) sequence[0] = (sequence[0] + 1) % 4;
  return sequence;
}

export const mixes = [
  { pair: [0, 2], name: 'オレンジ', color: '#ff9132' },
  { pair: [1, 2], name: 'みどり', color: '#49bd72' },
  { pair: [0, 1], name: 'むらさき', color: '#995ada' },
  { pair: [0, 3], name: 'ピンク', color: '#ff92bf' },
  { pair: [1, 3], name: 'みずいろ', color: '#87e0ff' },
  { pair: [2, 3], name: 'クリーム', color: '#fff1ac' },
];

export function paintOrder(rng, last) {
  return pick(rng, mixes.filter(m => m !== last));
}

export function mixPaint(a, b) {
  return mixes.find(m => a !== b && m.pair.includes(a) && m.pair.includes(b));
}

export function toyGoal(rng) {
  return randInt(rng, 3, 9);
}

export function windAmount(amount, angle) {
  const delta = Math.atan2(Math.sin(angle), Math.cos(angle));
  return Math.min(10, amount + Math.abs(delta) * 2 / Math.PI);
}

export function inRing(amount, goal) {
  return Math.abs(amount - goal) <= 0.65;
}

// Spots live in tool coordinates. Sweep a capsule so quick strokes leave no gaps.
export function rustSpots(rng, pickaxe) {
  const spots = [];
  for (let y = -36; y <= 36; y += 12) {
    const width = pickaxe ? 15 : 63 - Math.max(0, y - 12);
    for (let x = -width; x <= width; x += 12) {
      if (pickaxe && Math.abs(y) > 12) continue;
      spots.push({ x: x + randInt(rng, -3, 3), y: y + randInt(rng, -3, 3) });
    }
  }
  if (pickaxe) {
    for (let x = 24; x <= 96; x += 9) {
      for (const sign of [-1, 1]) spots.push({ x: sign * x, y: x * x / 320 - 6 });
    }
  }
  return spots;
}

export function scrub(spots, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return spots.filter(p => {
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1);
    const k = Math.min(1, Math.max(0, t));
    return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy) > 22;
  });
}

export function polished(left, total) {
  return left * 10 <= total;
}

// Split a serpentine traversal into disjoint paths, then reflect or transpose the board.
export function wireBoard(rng, score) {
  const size = Math.min(5, 3 + Math.floor(score / 2));
  const transpose = rng() < 0.5;
  const flip = rng() < 0.5;
  const cells = Array.from({ length: size * size }, (_, i) => {
    const y = Math.floor(i / size);
    const x = Boolean(y % 2) === flip ? i % size : size - 1 - i % size;
    return transpose ? x * size + y : y * size + x;
  });
  const paths = [];
  for (let n = size; n > 1; n--) {
    const length = Math.max(2, Math.floor(cells.length / n) + randInt(rng, -1, 1));
    paths.push(cells.splice(0, Math.min(cells.length - 2 * (n - 1), length)));
  }
  paths.push(cells);
  const solution = shuffle(rng, paths);
  const ends = solution.map(path => [path[0], path.at(-1)]);
  return { size, ends, solution };
}

export function wireStep(board, wires, color, path, cell) {
  const { size, ends } = board;
  const last = path.at(-1);
  const distance = Math.abs(last % size - cell % size) + Math.abs(Math.floor(last / size) - Math.floor(cell / size));
  if (cell < 0 || cell >= size * size || distance !== 1) return path;
  if (ends.some((pair, i) => i !== color && (pair.includes(cell) || wires[i]?.includes(cell)))) return null;
  if (path.includes(cell)) return path.slice(0, path.indexOf(cell) + 1);
  return [...path, cell];
}

export function connected(board, color, path) {
  return path.length > 1 && board.ends[color].includes(path.at(-1));
}
