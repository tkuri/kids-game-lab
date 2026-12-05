import { RUNNER_NAMES } from "../data.js";
import { canStand } from "../stage.js";

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export function random(seed = 1) {
  let s = Number(seed) >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const shuffle = (array, rng) => {
  const a = array.map((p) => ({ ...p }));
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

export function actor(id, role, pos, ai, type = "normal") {
  return {
    id,
    role,
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    ai,
    type,
    personality: id % 6,
    name: role === "runner" ? RUNNER_NAMES[id % 8] : "ハンター",
    status: "active",
    items: [],
    cooldowns: [0, 0],
    abilities: ["dash", "search"],
    buffs: {},
    memory: [],
    path: [],
    think: 0,
    repath: 0,
    target: null,
    state: "patrol",
    rescue: 0,
    rescues: 0,
    captures: 0,
    used: 0,
    seen: false,
    stuck: 0,
    maxStuck: 0,
    travel: 0,
    warpIndex: 0,
    lastSample: { x: pos.x, y: pos.y, time: 0 },
    callUntil: 0,
  };
}

export function player(state) {
  return state.actors.find((a) => a.id === state.playerId);
}

export function emit(s, type, pos = {}, extra = {}) {
  s.events.push({
    id: ++s.eventSeq,
    type,
    x: pos.x ?? 0,
    y: pos.y ?? 0,
    time: s.time,
    ...extra,
  });
  if (s.events.length > 80) s.events.shift();
}

export function bestPoint(s, a, score) {
  let best = null,
    value = -Infinity;
  for (const p of s.stage.points) {
    const v = score(p);
    if (v > value && canStand(s.stage, p.x, p.y, a.role)) {
      best = p;
      value = v;
    }
  }
  return best ? { ...best } : null;
}
