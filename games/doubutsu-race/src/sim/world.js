// The course as the simulation sees it: solid blocks and ramps, trigger zones, hazards and
// item boxes. Solids are axis-aligned so collision stays fast and predictable; motion comes
// from moving/crumbling/tilting solids whose offsets are recomputed every step.

import { clamp } from "./rng.js";
import { createKnights } from "./challenges.js";

const BUCKET = 8;

export function createWorld(course, { hazardSpeed = 1, crumbleDelay = 0.55 } = {}) {
  const solids = course.solids.map((s, index) => ({
    ...s,
    index,
    dx: 0,
    dy: 0,
    dz: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    active: true,
    state: "idle",
    timer: 0,
    angle: 0,
    angleVel: 0,
    load: 0,
  }));
  const byId = new Map(solids.filter((s) => s.id).map((s) => [s.id, s]));
  const world = {
    course,
    time: 0,
    hazardSpeed,
    crumbleDelay,
    // Survival gives everyone a few calm seconds before tiles start to drop.
    crumbleAfter: course.crumbleAfter || 0,
    solids,
    byId,
    buckets: new Map(),
    triggers: course.triggers.map((t) => ({ ...t })),
    hazards: course.hazards.map((h) => ({ ...h, t: h.phase || 0, sleep: 0, balls: [] })),
    items: course.items.map((item) => ({ ...item, respawn: 0 })),
    bananas: [],
    killY: course.killY ?? -8,
    knights: createKnights(course),
    duels: course.duels.map(() => ({ dropped: null })),
  };
  indexSolids(world);
  return world;
}

// Every solid is listed in each z bucket it can ever touch (including its motion range).
function indexSolids(world) {
  for (const s of world.solids) {
    const reach = s.move && s.move.ax === "z" ? Math.abs(s.move.amp) : 0;
    const first = Math.floor((s.z0 - reach - 1) / BUCKET);
    const last = Math.floor((s.z1 + reach + 1) / BUCKET);
    for (let b = first; b <= last; b++) {
      if (!world.buckets.has(b)) world.buckets.set(b, []);
      world.buckets.get(b).push(s);
    }
  }
}

export function solidsNear(world, z) {
  return world.buckets.get(Math.floor(z / BUCKET)) || EMPTY;
}
const EMPTY = [];

// Falling below this height counts as a fall; caves lie deeper than the rest of the course.
export function killLevel(world, z) {
  const zone = world.course.killZones.find((k) => z >= k.z0 && z < k.z1);
  return zone ? zone.y : world.killY;
}

// Current bounds of a solid including its motion offset.
export function bounds(s) {
  return {
    x0: s.x0 + s.dx,
    x1: s.x1 + s.dx,
    z0: s.z0 + s.dz,
    z1: s.z1 + s.dz,
  };
}

// Height of the walkable top of a solid at a point (ramps slope along z).
export function topAt(s, x, z) {
  if (s.kind === "ramp") {
    const t = clamp((z - (s.z0 + s.dz)) / (s.z1 - s.z0), 0, 1);
    return s.ya + (s.yb - s.ya) * t + s.dy;
  }
  return s.y1 + s.dy;
}

export function bottomOf(s) {
  if (s.kind === "ramp") return Math.min(s.ya, s.yb) - (s.thick ?? 0.6) + s.dy;
  return s.y0 + s.dy;
}

export function slopeOf(s) {
  if (s.kind !== "ramp") return 0;
  return (s.yb - s.ya) / (s.z1 - s.z0);
}

// Highest solid top under a point (within maxY), used by AI probes and respawns.
export function groundAt(world, x, z, maxY = 1e9) {
  let best = -Infinity;
  let solid = null;
  for (const s of solidsNear(world, z)) {
    if (!s.active) continue;
    const b = bounds(s);
    if (x < b.x0 || x > b.x1 || z < b.z0 || z > b.z1) continue;
    const top = topAt(s, x, z);
    if (top <= maxY && top > best) {
      best = top;
      solid = s;
    }
  }
  return { y: best, solid };
}

// Advances moving, crumbling and tilting solids, hazards and item boxes by one step.
export function stepWorld(world, dt, racers) {
  world.time += dt;
  const t = world.time * world.hazardSpeed;
  for (const s of world.solids) {
    if (s.move) {
      const { ax, amp, period, phase = 0 } = s.move;
      const w = (Math.PI * 2) / (period / world.hazardSpeed);
      const offset = amp * Math.sin(w * world.time + phase);
      const speed = amp * w * Math.cos(w * world.time + phase);
      s.dx = ax === "x" ? offset : 0;
      s.dy = ax === "y" ? offset : 0;
      s.dz = ax === "z" ? offset : 0;
      s.vx = ax === "x" ? speed : 0;
      s.vy = ax === "y" ? speed : 0;
      s.vz = ax === "z" ? speed : 0;
    }
    if (s.crumble) stepCrumble(world, s, dt);
    if (s.tilt) stepTilt(s, dt, t, racers);
  }
  for (const item of world.items) {
    if (item.respawn > 0) item.respawn -= dt;
  }
  for (const banana of world.bananas) banana.life -= dt;
  world.bananas = world.bananas.filter((b) => b.life > 0);
}

function stepCrumble(world, s, dt) {
  // Survival rings sink for good (with two seconds of warning wobble first).
  if (s.vanishAt != null && s.state !== "gone") {
    if (world.time >= s.vanishAt) {
      s.state = "gone";
      s.active = false;
    } else if (world.time >= s.vanishAt - 2.5) {
      s.warn = true;
    }
  }
  if (s.state === "gone") {
    s.dy = Math.max(-12, s.dy - dt * 8);
    return;
  }
  if (s.state === "shake") {
    s.timer -= dt;
    if (s.timer <= 0) {
      s.state = "fallen";
      s.active = false;
      s.timer = world.course.id === "arena" ? 2.2 : 3.2;
    }
  } else if (s.state === "fallen") {
    s.timer -= dt;
    s.dy = Math.max(-12, s.dy - dt * 14);
    if (s.timer <= 0) {
      s.state = "idle";
      s.active = true;
      s.dy = 0;
    }
  }
}

export function touchCrumble(world, s) {
  if (world.time < world.crumbleAfter) return;
  if (s.crumble && s.state === "idle") {
    s.state = "shake";
    s.timer = world.crumbleDelay;
  }
}

// Tilting planks lean toward the side their riders stand on, plus a gentle sway.
function stepTilt(s, dt, t, racers) {
  const center = (s.x0 + s.x1) / 2;
  const half = (s.x1 - s.x0) / 2;
  let load = 0;
  for (const r of racers) {
    if (r.groundId === s.index && r.grounded) load += clamp((r.x - center) / half, -1, 1) * 0.16;
  }
  const target = clamp(load + Math.sin(t * 1.3 + s.z0) * 0.1, -0.3, 0.3);
  s.angleVel += (target - s.angle) * 9 * dt;
  s.angleVel *= Math.exp(-3 * dt);
  s.angle += s.angleVel * dt;
}
