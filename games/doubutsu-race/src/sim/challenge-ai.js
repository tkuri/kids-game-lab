// How rivals handle the event challenges. Same controls as the player (stick, jump, ability button)
// and only what can be seen on screen: knights raising swords, obstacles ahead, their own balance.

import { clamp } from "./rng.js";
import { dangerAt, bumperX } from "./hazards.js";
import { groundAt } from "./world.js";
import { knightWarning } from "./challenges.js";
import { VEHICLES } from "./vehicles.js";

// Presses the jump button at a human mashing rhythm (eating contest, waking up).
export function mash(ai, dt, out) {
  ai.mash -= dt;
  if (ai.mash > 0) return;
  out.jump = true;
  ai.mash = 0.27 - ai.skill * 0.1 + ai.rng.range(0, 0.12);
}

// Crawl strokes with a slightly uneven rhythm.
export function swimStrokes(r, dt, out) {
  const ai = r.ai;
  ai.strokeIn = (ai.strokeIn ?? 0) - dt;
  if (ai.strokeIn > 0) return;
  out.jump = true;
  ai.strokeIn = 0.42 + ai.rng.range(0, 0.3 * (1.2 - ai.skill));
}

// Tightrope: lean back toward the middle; weaker rivals react late and press too softly.
export function ropeInput(r, dt, out) {
  const ai = r.ai;
  ai.ropeThink = (ai.ropeThink ?? 0) - dt;
  if (ai.ropeThink <= 0) {
    ai.ropeThink = 0.05 + (1 - ai.skill) * ai.rng.range(0.1, 0.45);
    const want = -(r.balance * 2.4 + r.balanceVel * 1.2);
    ai.ropePress = Math.abs(want) < 0.12 ? 0 : clamp(want, -1, 1) * (0.55 + ai.skill * 0.45);
  }
  out.x = ai.ropePress;
  // Slow down while wobbling badly.
  out.z = Math.abs(r.balance) > 0.55 ? 0.35 : ai.speed;
}

// Picks a sideways line between soft obstacles: nearby ones weigh the most.
export function weaveLane(race, r, [x0, x1], fallback, dt) {
  const ai = r.ai;
  ai.weaveThink = (ai.weaveThink ?? 0) - dt;
  if (ai.weaveThink > 0 && ai.weaveX != null && ai.weaveX >= x0 && ai.weaveX <= x1) return ai.weaveX;
  ai.weaveThink = 0.12 + (1 - ai.skill) * ai.rng.range(0.05, 0.45);
  const speed = Math.max(4, r.vz);
  const look = r.vehicle ? 18 : r.move === "roll" ? 15 : 11;
  const ahead = race.world.hazards.filter((h) => h.type === "bumper" && h.z > r.z - 0.6 && h.z < r.z + look);
  // Bowling pins on the somersault hill are worth steering into.
  const pins = r.move === "roll" ? race.world.hazards.filter((h) => h.type === "pin" && !(h.down > 0) && h.z > r.z && h.z < r.z + look) : [];
  let best = clamp(fallback, x0, x1);
  let bestCost = Infinity;
  for (let x = x0; x <= x1 + 1e-6; x += 0.7) {
    let cost = Math.abs(x - r.x) * 0.22 + Math.abs(x - fallback) * 0.03;
    // Sticking with the last choice avoids dithering in front of a moving obstacle.
    if (ai.weaveX != null) cost += Math.abs(x - ai.weaveX) * 0.25;
    for (const h of ahead) {
      const t = Math.max(0, h.z - r.z) / speed;
      // Probe the line itself and a little margin on both sides.
      for (const dx of [-0.45, 0, 0.45]) {
        if (dangerAt(h, x + dx, h.y, h.z, t)) cost += 3 / (0.35 + t);
      }
      // Rolling and walking upside down turn slowly: do not cut across right in front of an obstacle.
      const hx = bumperX(h);
      if (r.move && h.z - r.z < 5 && (hx - r.x) * (hx - x) < 0) cost += 6;
    }
    for (const pin of pins) if (Math.abs(pin.x - x) < 0.8) cost -= 0.4;
    for (const t of race.world.triggers) {
      if (t.type === "boost" && t.z0 > r.z && t.z0 < r.z + look && x > t.x0 && x < t.x1) cost -= 1.2;
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = x;
    }
  }
  ai.weaveX = best;
  return best;
}

// Duel: choose a doorway, hit its knight, step back when the sword goes up. Returns a steering target.
export function duelPlan(race, r, node, out, dt) {
  const ai = r.ai;
  const row = race.world.knights.filter((k) => k.row === node.duel && Math.abs(k.z - node.z) < 1);
  ai.duelThink = (ai.duelThink ?? 0) - dt;
  if (ai.duelThink <= 0 || !row.includes(ai.duelKnight)) {
    ai.duelThink = ai.rng.range(0.4, 0.9);
    const cost = (k) => Math.abs(k.x - r.x) * 0.35 + (k.down > 1 ? -2.5 : k.hp * 0.5) + ai.rng.range(0, 0.8);
    ai.duelKnight = row.map((k) => ({ k, c: cost(k) })).sort((a, b) => a.c - b.c)[0].k;
    ai.backOff = ai.rng.next() < ai.skill;
  }
  const knight = ai.duelKnight;
  if (knight.down > 0) return { x: knight.x, z: knight.z + (Math.abs(knight.x - r.x) < 1 ? 4 : -1.4) };
  const gap = knight.z - r.z;
  if (gap < 2.4 && r.swordWait <= 0 && ai.rng.next() < 0.12 + ai.skill * 0.2) out.ability = true;
  if (knightWarning(knight) && gap < 3.4 && ai.backOff) return { x: r.x, z: r.z - 2 };
  const spread = knight.boss ? ((r.index % 5) - 2) * 0.9 : 0;
  return { x: knight.x + spread, z: knight.z - 1.2 };
}

// Snowball not finished yet at the gate: keep rolling from side to side in front of it.
export function snowSweep(race, r, node) {
  const ai = r.ai;
  if (!ai.sweep) ai.sweep = r.x > 0 ? -1 : 1;
  if (r.x * ai.sweep > 6) ai.sweep *= -1;
  return { x: r.x + ai.sweep * 4, z: node.z - 3.5 };
}

export function snowDone(race, r) {
  const task = race.course.tasks.find((t) => t.type === "snow");
  return !task || Boolean(r.tasks[task.id]?.done);
}

// Turbo on a clear stretch of road or water.
export function driveTurbo(race, r, out) {
  const ai = r.ai;
  if (r.turboWait > 0 || r.vz < VEHICLES[r.vehicle].top * 0.7) return;
  const blocked = race.world.hazards.some((h) => h.type === "bumper" && h.z > r.z && h.z < r.z + 12 && Math.abs(h.x - r.x) < 2.4 + Math.abs(h.amp || 0));
  if (!blocked && ai.rng.next() < 0.02 + ai.abilityUse * 0.06) out.ability = true;
}

// Seats at the long table are picked by lane so everyone gets elbow room.
export function seatX(r, spread) {
  return clamp(((r.index % 8) / 7) * 2 - 1, -1, 1) * spread;
}

// Wings: aim for the next hoop, step around balloons, and flap whenever the racer sinks too low.
export function flyInput(race, r, landing, dt, out) {
  const ai = r.ai;
  const world = race.world;
  const hoop = world.triggers.find((t) => t.type === "ring" && t.z1 > r.z + 0.6 && t.z0 < landing.z);
  const target = hoop ? { x: (hoop.x0 + hoop.x1) / 2, y: hoop.y0 + 1.9, z: hoop.z1 } : landing;
  ai.flyThink = (ai.flyThink ?? 0) - dt;
  if (ai.flyThink <= 0) {
    ai.flyThink = 0.5;
    // Weaker rivals misjudge the height and sometimes miss the hoop.
    ai.flyError = ai.rng.range(-1, 1) * (1.15 - ai.skill) * 2;
  }
  let x = target.x;
  for (const h of world.hazards) {
    if (h.type !== "bumper" || h.z < r.z - 0.5 || h.z > r.z + 6) continue;
    const hx = bumperX(h);
    const level = Math.abs(h.y + 0.9 - r.y) < 2.2;
    if (level && Math.abs(hx - r.x) < 1.8) x = hx + (r.x >= hx ? 2.6 : -2.6);
  }
  const height = target.y + ai.flyError - 0.4;
  if (r.flapWait <= 0 && r.y + r.vy * 0.22 < height && r.vy < 3) {
    ai.flapIn = (ai.flapIn ?? 0) - dt;
    if (ai.flapIn <= 0) {
      out.jump = true;
      ai.flapIn = (1 - ai.skill) * ai.rng.range(0.05, 0.35);
    }
  }
  return { x, z: Math.max(target.z, r.z + 4) };
}

// Trampoline row: press jump just before touching down for the big bounce.
export function bounceTiming(race, r, out) {
  if (r.grounded || r.vy > -4) return;
  const under = groundAt(race.world, r.x, r.z, r.y + 0.2);
  if (!under.solid?.bigBounce) return;
  const near = r.y - under.y < -r.vy * 0.1;
  if (near && r.ai.rng.next() < r.ai.skill * 0.18) out.jump = true;
}

// Hopping on a floor that runs backward keeps more speed.
export function hopAgainstBelt(race, r, out) {
  if (!r.grounded || r.groundId < 0) return;
  const floor = race.world.solids[r.groundId];
  if (floor.hopHelps && floor.z1 - r.z > 4 && r.ai.rng.next() < r.ai.skill * 0.035) out.jump = true;
}
