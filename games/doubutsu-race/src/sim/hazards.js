// Moving obstacles that bump animals away (they never block like walls do).
// Each hazard keeps its own clock so the dog's sleep wave can pause it.

import { groundAt, killLevel } from "./world.js";

const BODY = 0.45;

export function stepHazards(world, dt) {
  for (const h of world.hazards) {
    if (h.down > 0) h.down -= dt;
    if (h.sleep > 0) {
      h.sleep -= dt;
      continue;
    }
    h.t += dt * world.hazardSpeed;
    if (h.type === "roller") stepRoller(world, h, dt);
  }
}

// Balls appear at the top of a slope at a steady rhythm and roll toward the start.
function stepRoller(world, h, dt) {
  const interval = h.interval;
  const spawnIndex = Math.floor(h.t / interval);
  if (spawnIndex !== h.lastSpawn) {
    h.lastSpawn = spawnIndex;
    const lane = h.lanes[(spawnIndex * 3 + (h.seed || 0)) % h.lanes.length];
    h.balls.push({ x: lane, y: h.y + h.r, z: h.zStart, vz: -h.speed * 0.3, alive: true, spin: 0 });
  }
  for (const ball of h.balls) {
    ball.vz = Math.max(-h.speed, ball.vz - dt * 10);
    ball.z += ball.vz * dt * world.hazardSpeed;
    ball.spin += (ball.vz * dt) / h.r;
    const ground = groundAt(world, ball.x, ball.z, ball.y + 2);
    const floor = ground.y > -100 ? ground.y + h.r : ball.y - dt * 12;
    ball.y += (floor - ball.y) * Math.min(1, dt * 12);
    if (ball.z < h.zEnd || ball.y < killLevel(world, ball.z)) ball.alive = false;
  }
  h.balls = h.balls.filter((b) => b.alive);
}

// World-space positions of every dangerous part, for collision, AI and drawing.
export function pendulumHead(h) {
  const a = h.amp * Math.sin((Math.PI * 2 * h.t) / h.period + (h.offset || 0));
  return { x: h.x + h.len * Math.sin(a), y: h.y - h.len * Math.cos(a), z: h.z, angle: a };
}

export function spinnerAngle(h) {
  return (h.dir || 1) * ((Math.PI * 2 * h.t) / h.period) + (h.offset || 0);
}

export function pusherOffset(h) {
  const phase = ((h.t / h.period + (h.offset || 0)) % 1 + 1) % 1;
  // Quick punch out, short hold, slow return: readable and fair.
  if (phase < 0.12) return (phase / 0.12) * h.ext;
  if (phase < 0.35) return h.ext;
  if (phase < 0.75) return h.ext * (1 - (phase - 0.35) / 0.4);
  return 0;
}

// Big mallets beside the road. The angle is 0 when the head lies on the floor.
export const MALLET_UP = 1.35;

export function malletPhase(h) {
  return ((h.t / h.period + (h.offset || 0)) % 1 + 1) % 1;
}

export function malletAngle(h) {
  const phase = malletPhase(h);
  // Wait, lean back as a warning, slam, rest on the floor and rise again.
  if (phase < 0.36) return MALLET_UP;
  if (phase < 0.5) return MALLET_UP + 0.16 * Math.sin(((phase - 0.36) / 0.14) * Math.PI);
  if (phase < 0.57) return MALLET_UP * (1 - ((phase - 0.5) / 0.07) ** 2);
  if (phase < 0.72) return 0;
  return MALLET_UP * Math.min(1, (phase - 0.72) / 0.22);
}

export function malletHead(h) {
  const angle = malletAngle(h);
  return { x: h.x + h.side * h.len * Math.cos(angle), y: h.y + h.len * Math.sin(angle), angle };
}

// Soft bumpers stand still or slide from side to side.
export function bumperX(h) {
  return h.x + (h.amp ? h.amp * Math.sin((Math.PI * 2 * h.t) / h.period + (h.offset || 0)) : 0);
}

// Returns a bump {vx, vy, vz} when the animal touches a hazard, otherwise null.
export function hazardHit(world, x, y, z) {
  for (const h of world.hazards) {
    if (Math.abs(z - h.z) > (h.reach || 8) + 2 && h.type !== "roller") continue;
    const hit = hitOne(h, x, y, z);
    if (hit) return { ...hit, hazard: h };
  }
  return null;
}

function hitOne(h, x, y, z) {
  const cy = y + 0.5;
  if (h.type === "pendulum") {
    const head = pendulumHead(h);
    const dx = x - head.x;
    const dy = cy - head.y;
    const dz = z - head.z;
    if (dx * dx + dy * dy + dz * dz < (h.r + BODY) ** 2) {
      const swing = Math.cos((Math.PI * 2 * h.t) / h.period + (h.offset || 0));
      const side = Math.sign(swing * (h.amp > 0 ? 1 : -1)) || Math.sign(dx) || 1;
      return { vx: side * 6, vy: 8, vz: -1.5 };
    }
    return null;
  }
  if (h.type === "spinner") {
    if (y > h.y + h.h + 0.25 || y + 1 < h.y + h.h - 0.35) return null;
    const angle = spinnerAngle(h);
    const ax = Math.sin(angle);
    const az = Math.cos(angle);
    const px = x - h.x;
    const pz = z - h.z;
    const along = Math.max(-h.len, Math.min(h.len, px * ax + pz * az));
    const nx = px - along * ax;
    const nz = pz - along * az;
    if (nx * nx + nz * nz < (h.r + BODY) ** 2) {
      // Pushed along the bar's direction of travel.
      const dir = h.dir || 1;
      const tx = az * Math.sign(along) * dir;
      const tz = -ax * Math.sign(along) * dir;
      // Soft sweepers (survival arena) bump instead of flinging, so one touch is not an instant out.
      const k = h.soft ? 0.5 : 1;
      return { vx: tx * 9 * k, vy: h.soft ? 6 : 8, vz: tz * 9 * k };
    }
    return null;
  }
  if (h.type === "pusher") {
    const out = pusherOffset(h);
    const face = h.x + h.side * out;
    const x0 = Math.min(h.x - h.side * 0.5, face);
    const x1 = Math.max(h.x - h.side * 0.5, face);
    if (x > x0 - BODY && x < x1 + BODY && Math.abs(z - h.z) < h.d / 2 + BODY && y < h.y + h.hgt && y + 1 > h.y) {
      if (out > 0.2 && out < h.ext * 0.98) return { vx: h.side * 13, vy: 7, vz: 0 };
      if (out >= h.ext * 0.98) return { vx: h.side * 5, vy: 3, vz: 0 };
    }
    return null;
  }
  if (h.type === "mallet") {
    const dz = Math.abs(z - h.z);
    if (dz > h.r + BODY) return null;
    const head = malletHead(h);
    const underHead = Math.hypot(x - head.x, cy - head.y) < h.r + BODY;
    // Distance to the handle, seen along the road.
    const along = Math.max(0, Math.min(h.len, (x - h.x) * h.side * Math.cos(head.angle) + (cy - h.y) * Math.sin(head.angle)));
    const hx = h.x + h.side * along * Math.cos(head.angle);
    const hy = h.y + along * Math.sin(head.angle);
    const underHandle = dz < 0.3 + BODY && Math.hypot(x - hx, cy - hy) < 0.3 + BODY;
    if (!underHead && !underHandle) return null;
    const phase = malletPhase(h);
    // Slammed: a comic pancake. Touching it at rest is only a small bump back.
    if (phase >= 0.5 && phase < 0.6) return { vx: h.side * 1.5, vy: 3, vz: -3.5, stun: 0.75, flat: 0.9 };
    return { vx: 0, vy: 4, vz: z < h.z ? -4 : 3, stun: 0.3 };
  }
  if (h.type === "bumper") {
    if (y > h.y + h.hgt || y + 1 < h.y) return null;
    const dx = x - bumperX(h);
    const dz = z - h.z;
    const d = Math.hypot(dx, dz);
    if (d > h.r + BODY) return null;
    // Boing: always back or sideways, never a free push past the obstacle.
    const side = Math.abs(dx) < 0.15 ? 1 : Math.sign(dx);
    return { vx: side * 5.5, vy: 4.5, vz: dz < 0 ? -4 : 2, stun: 0.3 };
  }
  if (h.type === "roller" && h.log) {
    // Rolling logs span the whole path: jump over them.
    for (const ball of h.balls) {
      if (x < h.x0 - BODY || x > h.x1 + BODY) continue;
      if (Math.abs(z - ball.z) < h.r + BODY * 0.8 && y < ball.y + h.r - 0.15 && y + 1 > ball.y - h.r) {
        return { vx: 0, vy: 7, vz: -5.5 };
      }
    }
    return null;
  }
  if (h.type === "roller") {
    for (const ball of h.balls) {
      const dx = x - ball.x;
      const dy = cy - ball.y;
      const dz = z - ball.z;
      if (dx * dx + dy * dy + dz * dz < (h.r + BODY) ** 2) {
        ball.vz *= 0.7;
        return { vx: Math.sign(dx || 1) * 5, vy: 9, vz: ball.vz * 0.9 - 4 };
      }
    }
  }
  return null;
}

// Predicts danger at a point a little in the future (used by AI to time crossings).
export function dangerAt(h, x, y, z, ahead) {
  const saved = h.t;
  h.t = saved + ahead;
  const hit = h.type === "roller" ? rollerDanger(h, x, z, ahead) : hitOne(h, x, y, z);
  h.t = saved;
  return Boolean(hit);
}

function rollerDanger(h, x, z, ahead) {
  for (const ball of h.balls) {
    if (h.log) {
      if (Math.abs(ball.z + ball.vz * ahead - z) < h.r + 0.6) return true;
      continue;
    }
    const futureZ = ball.z + ball.vz * ahead;
    if (Math.abs(ball.x - x) < h.r + 0.8 && Math.abs(futureZ - z) < h.r + 1.2) return true;
  }
  return false;
}

// Dog's sleep wave and lion's chomp interact with hazards.
export function sleepHazards(world, x, z, radius, seconds) {
  let count = 0;
  for (const h of world.hazards) {
    const near = h.type === "roller"
      ? h.balls.some((b) => Math.hypot(b.x - x, b.z - z) < radius)
      : Math.hypot(h.x - x, h.z - z) < radius + (h.len || 0);
    if (near) {
      h.sleep = Math.max(h.sleep, seconds);
      count++;
    }
  }
  return count;
}

export function eatBall(world, x, z, facingX, facingZ, range) {
  for (const h of world.hazards) {
    if (h.type !== "roller") continue;
    for (const ball of h.balls) {
      const dx = ball.x - x;
      const dz = ball.z - z;
      const d = Math.hypot(dx, dz);
      if (d < range + h.r && (dx * facingX + dz * facingZ) > -0.5) {
        ball.alive = false;
        h.balls = h.balls.filter((b) => b.alive);
        return true;
      }
    }
  }
  return false;
}
