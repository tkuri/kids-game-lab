// Rival AI. Rule-based and using exactly the same controls as the player: it steers along
// route nodes, times hazards, jumps gaps it can see, and uses its animal's ability.
// It only reads what a player could see (positions on screen, hazard motion), never hidden data.

import { clamp, wrapAngle } from "./rng.js";
import { animalOf } from "./animals.js";
import { groundAt, bounds } from "./world.js";
import { actionOf } from "./challenges.js";
import { mirrorInput } from "./moves.js";
import { dangerAt, spinnerAngle } from "./hazards.js";
import { GRAVITY } from "./physics.js";
import { mash, swimStrokes, ropeInput, weaveLane, duelPlan, snowSweep, snowDone, driveTurbo, seatX, flyInput, bounceTiming, hopAgainstBelt } from "./challenge-ai.js";

const PERSONALITIES = [
  { id: "careful", shortcut: 0.2, aggressive: 0.4, patience: 1.3 },
  { id: "bold", shortcut: 1, aggressive: 0.7, patience: 0.8 },
  { id: "mischief", shortcut: 0.5, aggressive: 1.3, patience: 1 },
  { id: "steady", shortcut: 0.6, aggressive: 0.8, patience: 1 },
];

export function createAi(r, rng, difficulty, mode) {
  return {
    rng,
    mode,
    skill: clamp(difficulty.skill + rng.range(-0.08, 0.06), 0.25, 0.99),
    speed: clamp(difficulty.aiSpeed + rng.range(-0.04, 0.03), 0.6, 1),
    abilityUse: difficulty.abilityUse,
    personality: PERSONALITIES[r.index % PERSONALITIES.length],
    seg: -1,
    route: null,
    node: 0,
    wait: 0,
    bestZ: r.z,
    stuck: 0,
    fails: {},
    lastFallCount: 0,
    think: 0,
    mash: 0,
    itemHold: rng.range(0.4, 1.8),
    wander: null,
    wanderTime: 0,
    jumpLatch: 0,
    hazardCommit: 0,
  };
}

const IDLE = { x: 0, z: 0, jump: false, jumpHeld: false, ability: false, item: false, retry: false };

export function aiInput(race, r, dt) {
  const ai = r.ai;
  const out = { x: 0, z: 0, jump: false, jumpHeld: false, ability: false, item: false, retry: false };
  if (r.state === "sleep" || r.state === "eaten") {
    // Mash to wake up faster, like a player would.
    ai.mash -= dt;
    if (ai.mash <= 0) {
      out.jump = true;
      ai.mash = 0.22 - ai.skill * 0.1 + ai.rng.range(0, 0.12);
    }
    if (r.item === "bell") out.item = true;
    return out;
  }
  if (r.state === "eating") {
    mash(ai, dt, out);
    return out;
  }
  if (r.state !== "run" && r.state !== "launched") return IDLE;
  if (race.mode === "survival") return survival(race, r, dt, out);
  if (race.mode === "plaza") return wander(race, r, dt, out);
  // Upside down the stick is mirrored for rivals too, so they push the other way.
  return mirrorInput(race, r, racing(race, r, dt, out));
}

// --- Racing ---------------------------------------------------------------------

function racing(race, r, dt, out) {
  const ai = r.ai;
  const animal = animalOf(r.animal);
  const world = race.world;
  if (r.finished) return out;

  pickSegment(race, r);
  const route = ai.route;
  if (!route) {
    out.z = 1;
    return out;
  }
  advanceNodes(race, r);
  if (r.onRope) {
    ropeInput(r, dt, out);
    checkStuck(race, r, dt, out);
    return out;
  }
  let node = route.nodes[ai.node] || route.nodes[route.nodes.length - 1];
  let tx = node.x;
  let tz = node.z;
  let throttle = ai.speed;
  let stop = false;

  // Moving platforms: wait at the edge, hop on when it comes close.
  if (node.ride) {
    const plan = planRide(race, r, node);
    tx = plan.x;
    tz = plan.z;
    stop = plan.stop;
    if (plan.jump) out.jump = true;
    throttle = 1;
  }

  // Hazard timing: hold at the wait spot until the crossing looks clear.
  if (node.hz != null && !node.jumpOver && !node.dodge) {
    const h = world.hazards[node.hz];
    const near = Math.hypot(node.x - r.x, node.z - r.z) < 1.6;
    if (near && r.grounded && ai.hazardCommit <= 0) {
      // Weaker rivals sometimes just run for it (decided once per hazard, not every frame).
      if (ai.hzNode !== `${ai.seg}:${ai.node}`) {
        ai.hzNode = `${ai.seg}:${ai.node}`;
        ai.reckless = ai.rng.next() < (1 - ai.skill) * 0.45;
      }
      if (!ai.reckless && crossingDanger(r, h, animal)) {
        stop = true;
        ai.wait += dt;
        // A clever dog puts the hammer to sleep instead of waiting.
        if (r.animal === "dog" && r.cooldown <= 0 && ai.rng.next() < ai.abilityUse * 0.05) out.ability = true;
      } else {
        ai.hazardCommit = 1.2;
        ai.node++;
        node = route.nodes[ai.node] || node;
        tx = node.x;
        tz = node.z;
      }
    }
  }
  if (ai.hazardCommit > 0) {
    ai.hazardCommit -= dt;
    throttle = 1;
  }

  // Rolling balls: slide sideways into a clear lane.
  if (node.dodge && node.hz != null) {
    tx = dodgeLane(race, r, world.hazards[node.hz], tx);
  }
  // Event challenges: weaving between soft obstacles, duels, the long table and the snow field.
  if (node.weave) {
    tx = weaveLane(race, r, node.weave, tx, dt);
    tz = Math.min(tz, r.z + (r.vehicle ? 9 : 4));
  }
  if (node.spread) tx = seatX(r, node.spread);
  if (node.duel != null) ({ x: tx, z: tz } = duelPlan(race, r, node, out, dt));
  if (node.snowGate && !snowDone(race, r) && r.z > node.z - 4) ({ x: tx, z: tz } = snowSweep(race, r, node));
  if (r.swimming) swimStrokes(r, dt, out);
  const flying = r.move === "fly" && !r.vehicle;
  if (flying) ({ x: tx, z: tz } = flyInput(race, r, landingSpot(race), dt, out));
  if (r.vehicle === "bike") mash(ai, dt, out);
  else if (r.vehicle) driveTurbo(race, r, out);
  bounceTiming(race, r, out);
  hopAgainstBelt(race, r, out);
  // Floor sweepers and logs: hop just before they arrive.
  if (node.jumpOver && node.hz != null && r.grounded) {
    const h = world.hazards[node.hz];
    if (barComing(r, h, ai)) out.jump = true;
    if (r.animal === "dog" && r.cooldown <= 0 && ai.rng.next() < ai.abilityUse * 0.01) out.ability = true;
  }
  if (node.jumpOver) throttle = 1;

  // Steering.
  let dx = tx - r.x;
  let dz = tz - r.z;
  const d = Math.hypot(dx, dz) || 1;
  dx /= d;
  dz /= d;
  if (!stop) {
    out.x = dx * throttle;
    out.z = dz * throttle;
  } else {
    // Settle in place (and keep centered on a moving platform).
    const g = r.groundId >= 0 ? world.solids[r.groundId] : null;
    if (g && g.move) {
      const b = bounds(g);
      out.x = clamp(((b.x0 + b.x1) / 2 - r.x) * 0.8, -1, 1);
      out.z = clamp(((b.z0 + b.z1) / 2 - r.z) * 0.8, -1, 1);
    }
  }

  // Generic gap and step jumps from what is visible ahead.
  const onFoot = !r.vehicle && !r.swimming && !flying && !node.calm && node.duel == null;
  if (!node.ride && !stop && onFoot) terrainJumps(race, r, animal, out, node);
  if (onFoot) airControl(race, r, animal, out, node);

  // Climb nodes: keep pushing into the wall.
  if (node.act === "climb" && animal.climb && r.climbing) {
    out.x = 0;
    out.z = 1;
  }
  if (node.act === "climb" && !animal.climb && r.item === "spring" && Math.abs(node.z - r.z) < 2.5 && r.grounded) out.item = true;
  if (node.act === "double" && r.animal !== "rabbit" && r.item === "spring" && Math.abs(node.z - r.z) < 3 && r.grounded) out.item = true;
  if (node.act === "cannon") throttle = 1;

  if (actionOf(r) === "ability" && !r.swimming) useAbilities(race, r, animal, out, node, dt);
  else if (r.duel >= 0 && race.interference && r.swordWait <= 0 && rivalAhead(race, r, 2.2) && ai.rng.next() < 0.03 * ai.personality.aggressive) out.ability = true;
  useItems(race, r, out, dt);
  checkStuck(race, r, dt, out);
  out.jumpHeld = out.jump || r.vy > 0 || r.gliding || (animal.glide && !r.grounded && ai.glideHold);
  return out;
}

// Where the flight ends: a spot above the landing island.
function landingSpot(race) {
  const zone = race.course.moves.find((m) => m.move === "fly");
  const z = zone.z1 + 4;
  return { x: 0, y: groundAt(race.world, 0, z).y + 1.5, z };
}

function pickSegment(race, r) {
  const ai = r.ai;
  const segments = race.course.segments;
  let index = segments.length - 1;
  for (let i = 0; i < segments.length; i++) {
    if (r.z < segments[i].z1 - 0.01) {
      index = i;
      break;
    }
  }
  const fellAgain = r.stats.falls > ai.lastFallCount;
  if (index === ai.seg && !fellAgain) return;
  if (fellAgain && ai.route) {
    const key = `${index}:${ai.route.id}`;
    ai.fails[key] = (ai.fails[key] || 0) + 1;
  }
  ai.lastFallCount = r.stats.falls;
  ai.seg = index;
  ai.route = chooseRoute(race, r, segments[index], index);
  ai.node = 0;
  ai.wait = 0;
  // Skip nodes that are already behind.
  while (ai.node < ai.route.nodes.length - 1 && ai.route.nodes[ai.node].z < r.z - 1 && !ai.route.nodes[ai.node].ride) ai.node++;
}

function chooseRoute(race, r, segment, index) {
  const ai = r.ai;
  const routes = segment.routes;
  if (routes.length === 1) return routes[0];
  let best = null;
  let bestScore = -Infinity;
  for (const route of routes) {
    const usable = !route.only || route.only.includes(r.animal) || r.item === "spring";
    if (!usable) continue;
    const fails = ai.fails[`${index}:${route.id}`] || 0;
    let score = 1 + (route.prefer?.[r.animal] ?? 0) * (0.6 + ai.personality.shortcut * 0.6);
    if (route.safe) score += 0.4 * ai.personality.patience - fails * 0;
    if (route.only && r.item === "spring" && !route.only.includes(r.animal)) score += 0.8;
    if (route.id === "jump" && r.animal === "cheetah" && r.cooldown > 1.5) score -= 3;
    score -= fails * 1.6;
    score += ai.rng.range(0, 1.4);
    if (score > bestScore) {
      bestScore = score;
      best = route;
    }
  }
  return best || routes.find((route) => route.safe) || routes[0];
}

function advanceNodes(race, r) {
  const ai = r.ai;
  const nodes = ai.route.nodes;
  for (let guard = 0; guard < 3 && ai.node < nodes.length - 1; guard++) {
    const n = nodes[ai.node];
    if (n.hz != null && !n.jumpOver && !n.dodge) break;
    if (n.duel != null || n.snowGate) {
      // These stay current until the doorway is really behind us.
      const open = n.snowGate && snowDone(race, r) && r.z > n.z - 5;
      if (r.z < n.z + 0.8 && !open) break;
      ai.node++;
      continue;
    }
    if (n.ride) {
      const p = race.world.byId.get(n.ride);
      // Standing on it, or already well past it (after choosing a new route in the middle).
      if (p && r.grounded && (r.groundId === p.index || r.z > n.z + 3)) {
        ai.node++;
        continue;
      }
      break;
    }
    const close = Math.hypot(n.x - r.x, n.z - r.z) < (n.r ?? 1.4);
    // Weaving racers may be anywhere sideways, so only the distance ahead counts.
    const passed = r.z > n.z + (n.weave ? -1.4 : 0.6) && (n.act !== "climb" || !r.climbing);
    if (close || passed) ai.node++;
    else break;
  }
}

// Is the hazard going to hit us while we cross it at full speed?
function crossingDanger(r, h, animal) {
  const speed = animal.runSpeed;
  const hz = h.z;
  const span = h.type === "pusher" ? h.d / 2 + 0.9 : (h.r || 1) + 1.1;
  // Distance covered from the current speed with the animal's acceleration.
  const v0 = Math.max(0, r.vz);
  const rise = Math.max(0, (speed - v0) / animal.accel);
  const along = (t) => (t < rise ? v0 * t + 0.5 * animal.accel * t * t : v0 * rise + 0.5 * animal.accel * rise * rise + speed * (t - rise));
  for (let t = 0; t <= 2.5; t += 0.04) {
    const z = r.z + along(t);
    if (z > hz + span + 0.3) break;
    if (Math.abs(z - hz) > span) continue;
    if (dangerAt(h, r.x, r.y, z, t)) return true;
  }
  return false;
}

function barComing(r, h, ai) {
  const lead = 0.14 + (1 - ai.skill) * ai.rng.range(-0.08, 0.12);
  for (const a of [lead, lead + 0.07, lead + 0.14]) {
    if (dangerAt(h, r.x + r.vx * a, r.y, r.z + r.vz * a, a)) return true;
  }
  return false;
}

function dodgeLane(race, r, h, fallback) {
  const ai = r.ai;
  if (ai.rng.next() > 0.35 + ai.skill * 0.65 && ai.dodgeX != null) return ai.dodgeX;
  let best = ai.dodgeX ?? r.x;
  let bestCost = Infinity;
  for (let x = -5.6; x <= 5.6; x += 0.8) {
    let cost = Math.abs(x - r.x) * 0.25 + Math.abs(x - fallback) * 0.05;
    for (let t = 0.1; t < 1.3; t += 0.15) {
      const z = r.z + 6 * t;
      if (dangerAt(h, x, r.y, z, t)) cost += 5 / (t + 0.2);
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = x;
    }
  }
  ai.dodgeX = best;
  return best;
}

// Platform hopping: returns where to steer and whether to jump now.
function planRide(race, r, node) {
  const world = race.world;
  const p = world.byId.get(node.ride);
  const result = { x: node.x, z: node.z, stop: false, jump: false };
  if (!p) return result;
  const air = 0.55;
  const future = platformBoundsAt(world, p, air);
  const cx = (future.x0 + future.x1) / 2;
  const halfW = (future.x1 - future.x0) / 2;
  if (!r.grounded) {
    result.x = cx;
    result.z = (future.z0 + future.z1) / 2;
    return result;
  }
  const gap = future.z0 - r.z;
  // Approach the edge first.
  const reach = 3.6;
  if (gap > reach) {
    const g = r.groundId >= 0 ? world.solids[r.groundId] : null;
    const edge = g ? bounds(g).z1 - 0.45 : r.z + 1;
    result.z = Math.min(future.z0 - reach + 0.8, edge);
    result.x = g && g.move ? (bounds(g).x0 + bounds(g).x1) / 2 : r.x;
    if (Math.abs(result.z - r.z) < 0.4) result.stop = true;
    if (g && !g.move && gap > reach + 1.2) result.x = cx;
    return result;
  }
  const aligned = Math.abs(cx - r.x) < halfW - 0.5;
  if (aligned) {
    result.jump = true;
    result.x = cx;
    result.z = future.z1;
  } else {
    result.stop = true;
    result.x = r.x;
    result.z = r.z;
  }
  return result;
}

function platformBoundsAt(world, p, ahead) {
  if (!p.move) return bounds(p);
  const { ax, amp, period, phase = 0 } = p.move;
  const w = (Math.PI * 2) / (period / world.hazardSpeed);
  const off = amp * Math.sin(w * (world.time + ahead) + phase);
  return {
    x0: p.x0 + (ax === "x" ? off : 0),
    x1: p.x1 + (ax === "x" ? off : 0),
    z0: p.z0 + (ax === "z" ? off : 0),
    z1: p.z1 + (ax === "z" ? off : 0),
  };
}

// Jump over a visible gap (if there is ground to land on) or up a step we can reach.
function terrainJumps(race, r, animal, out, node) {
  if (!r.grounded || r.climbing) return;
  const world = race.world;
  const ai = r.ai;
  const len = Math.hypot(out.x, out.z);
  if (len < 0.2) return;
  const fx = out.x / len;
  const fz = out.z / len;
  const speed = Math.max(Math.hypot(r.vx, r.vz), 3);
  const reachH = animal.jump ** 2 / (2 * GRAVITY) + 0.35 + (animal.airJumps ? 1.8 : 0);
  // Step up.
  const ahead = groundAt(world, r.x + fx * 0.95, r.z + fz * 0.95, r.y + 6);
  if (ahead.y > r.y + 0.45 && ahead.y - r.y <= reachH && !(ahead.solid && ahead.solid.climb && animal.climb)) {
    if (!ahead.solid?.surface || ahead.solid.surface !== "bouncy") out.jump = true;
  }
  // Gap.
  const below = groundAt(world, r.x + fx * 0.75, r.z + fz * 0.75, r.y + 0.5);
  if (below.y < r.y - 1.2) {
    const range = jumpRange(r, animal, speed);
    let landing = false;
    for (let dist = 1.5; dist <= range; dist += 0.5) {
      const g = groundAt(world, r.x + fx * dist, r.z + fz * dist, r.y + reachH);
      if (g.y > r.y - 2.5 && g.solid && !(g.solid.crumble && g.solid.state !== "idle")) {
        landing = true;
        break;
      }
    }
    if (landing) {
      // A small timing error for weaker AIs makes for the occasional comic splash.
      if (ai.rng.next() < 0.985 || ai.skill > 0.9) out.jump = true;
    } else if (!node.open) {
      out.x *= 0.2;
      out.z *= 0.2;
    }
  }
}

function jumpRange(r, animal, speed) {
  const up = animal.jump / GRAVITY;
  const down = Math.sqrt((2 * (animal.jump ** 2 / (2 * GRAVITY) + 1)) / (GRAVITY * 1.3));
  const extra = animal.airJumps ? 3.5 : 0;
  return Math.min(11, speed * (up + down) + extra + (r.dash > 0 || r.boost > 0 ? 2 : 0));
}

// In the air: rabbits air-jump toward higher or far ground, squirrels glide, balloons rescue.
function airControl(race, r, animal, out, node) {
  if (r.grounded || r.climbing) return;
  const world = race.world;
  const ai = r.ai;
  const below = groundAt(world, r.x, r.z, r.y + 0.2);
  const target = groundAt(world, node.x, node.z, r.y + 6);
  const falling = r.vy < 1.5;
  const noFloor = below.y < r.y - 4;
  if (r.airJumps > 0 && falling && r.vy > -6) {
    const nodeClose = Math.hypot(node.x - r.x, node.z - r.z) < 6;
    const needHeight = nodeClose && target.y > r.y + 0.2;
    if (needHeight || !landsSafely(world, r)) out.jump = true;
  }
  ai.glideHold = animal.glide && (noFloor || target.y > below.y + 0.5);
  if (r.animal === "squirrel" && noFloor && r.cooldown <= 0 && r.vy < -2 && ai.rng.next() < 0.1) out.ability = true;
  if (noFloor && r.vy < -3 && r.item === "balloon") out.item = true;
}

// Follows the current arc (no more input) and reports whether it ends on solid ground.
function landsSafely(world, r) {
  let x = r.x;
  let y = r.y;
  let z = r.z;
  let vy = r.vy;
  const step = 0.05;
  for (let t = 0; t < 1.6; t += step) {
    vy -= 28 * (vy < 0 ? 1.3 : 1) * step;
    x += r.vx * step;
    z += r.vz * step;
    const next = y + vy * step;
    const g = groundAt(world, x, z, y + 0.1);
    if (g.solid && next <= g.y && g.y > r.y - 6) return true;
    y = next;
    if (y < r.y - 6) return false;
  }
  return false;
}

function useAbilities(race, r, animal, out, node, dt) {
  const ai = r.ai;
  if (r.cooldown > 0 || out.ability) return;
  const use = ai.abilityUse;
  const roll = ai.rng.next();
  if (r.animal === "cheetah") {
    if ((node.act === "dash" && Math.abs(node.z - r.z) < 4) || (r.grounded && roll < use * 0.08 && clearAhead(race, r, 20))) out.ability = true;
  } else if (r.animal === "rabbit") {
    if (node.act === "double" && r.grounded && Math.abs(node.z - r.z) < 3.5 && roll < use * 0.4) out.ability = true;
    else if (rivalAhead(race, r, 2.5) && r.grounded && clearAhead(race, r, 6) && roll < use * 0.03) out.ability = true;
  } else if (r.animal === "lion") {
    // Carrying a rival makes the lion slower, so it only chomps where the ground ahead is solid.
    if (race.interference && rivalAhead(race, r, 3) && !node.ride && clearAhead(race, r, 6) && roll < use * 0.12 * ai.personality.aggressive) out.ability = true;
    if (!race.interference && clearAhead(race, r, 8) && roll < use * 0.02) out.ability = true;
    if (node.dodge && ballAhead(race, r) && roll < use * 0.2) out.ability = true;
  } else if (r.animal === "dog") {
    const near = race.interference ? rivalsNear(race, r, 6) : 0;
    if (r.charge >= 1 && r.rank > 1 && roll < use * 0.02) out.ability = true;
    else if (near >= 2 && roll < use * 0.08 * ai.personality.aggressive) out.ability = true;
    else if (near >= 1 && r.rank > 2 && roll < use * 0.015) out.ability = true;
  } else if (r.animal === "cat") {
    const wallSoon = node.act === "climb" && Math.abs(node.z - r.z) < 4 && r.grounded;
    if ((wallSoon && roll < use * 0.3) || (r.grounded && roll < use * 0.01 && clearAhead(race, r, 8))) out.ability = true;
  }
}

function clearAhead(race, r, dist) {
  const world = race.world;
  const fx = Math.sin(r.yaw);
  const fz = Math.cos(r.yaw);
  if (Math.abs(wrapAngle(r.yaw)) > 0.45) return false;
  for (let d = 2; d <= dist; d += 2) {
    const g = groundAt(world, r.x + fx * d, r.z + fz * d, r.y + 0.5);
    if (Math.abs(g.y - r.y) > 0.5) return false;
  }
  for (const h of world.hazards) {
    if (h.z > r.z && h.z < r.z + dist + 3 && Math.abs(h.x - r.x) < (h.len || 4) + 2) return false;
  }
  return true;
}

function rivalAhead(race, r, dist) {
  const fx = Math.sin(r.yaw);
  const fz = Math.cos(r.yaw);
  return race.racers.some((o) => {
    if (o === r || o.finished || o.state === "eaten" || o.shield > 0 || o.star > 0) return false;
    const dx = o.x - r.x;
    const dz = o.z - r.z;
    const d = Math.hypot(dx, dz);
    return d < dist && d > 0.3 && (dx * fx + dz * fz) / d > 0.5 && Math.abs(o.y - r.y) < 1.5;
  });
}

function rivalsNear(race, r, dist) {
  return race.racers.filter((o) => o !== r && !o.finished && o.state === "run" && o.shield <= 0 && Math.hypot(o.x - r.x, o.z - r.z) < dist && Math.abs(o.y - r.y) < 3).length;
}

function ballAhead(race, r) {
  for (const h of race.world.hazards) {
    if (h.type !== "roller") continue;
    if (h.balls.some((b) => b.z > r.z && b.z - r.z < 4 && Math.abs(b.x - r.x) < 2.5)) return true;
  }
  return false;
}

function useItems(race, r, out, dt) {
  const ai = r.ai;
  if (!r.item) return;
  ai.itemHold -= dt;
  if (ai.itemHold > 0) return;
  const item = r.item;
  let use = false;
  if (item === "rocket") use = clearAhead(race, r, 14);
  if (item === "barrier" || item === "star" || item === "warp") use = true;
  if (item === "banana") use = race.racers.some((o) => o !== r && o.z < r.z && r.z - o.z < 7 && Math.abs(o.x - r.x) < 3);
  if (item === "bomb") use = rivalsNear(race, r, 4.5) >= 1;
  if (item === "fruit") use = r.cooldown > 3;
  if (item === "spring") use = ai.itemHold < -8 && r.grounded && clearAhead(race, r, 6);
  if (item === "balloon") use = ai.itemHold < -15 && r.grounded;
  if (item === "bell") use = false;
  if (use) {
    out.item = true;
    ai.itemHold = ai.rng.range(0.5, 2);
  }
}

// If no progress is made for a while, ask for a respawn like a player pressing "もどる".
function checkStuck(race, r, dt, out) {
  const ai = r.ai;
  if (r.z > ai.bestZ + 1) {
    ai.bestZ = r.z;
    ai.stuck = 0;
    return;
  }
  ai.stuck += dt;
  const limit = (ai.route && ai.route.nodes.some((n) => n.ride || n.hz != null || n.duel != null || n.snowGate) ? 10 : 6) * ai.personality.patience;
  if (ai.stuck > limit) {
    ai.stuck = 0;
    ai.bestZ = r.z - 30;
    const key = `${ai.seg}:${ai.route?.id}`;
    ai.fails[key] = (ai.fails[key] || 0) + 1;
    ai.seg = -1;
    out.retry = true;
    r.ai.forcedRetry = (r.ai.forcedRetry || 0) + 1;
  }
}

// --- Survival and plaza -------------------------------------------------------------

function survival(race, r, dt, out) {
  const ai = r.ai;
  const world = race.world;
  ai.wanderTime -= dt;
  const under = r.groundId >= 0 ? world.solids[r.groundId] : null;
  const danger = under && (under.state === "shake" || under.warn);
  if (!ai.wander || ai.wanderTime <= 0 || danger || !tileOk(world, ai.wander)) {
    ai.wander = pickTile(race, r);
    ai.wanderTime = ai.rng.range(1.2, 2.6);
  }
  if (ai.wander) {
    const dx = ai.wander.x - r.x;
    const dz = ai.wander.z - r.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.5) {
      out.x = (dx / d) * ai.speed;
      out.z = (dz / d) * ai.speed;
    }
  }
  for (const h of world.hazards) {
    if (h.type === "spinner") meetSweeper(r, h, ai, out);
    if (h.jumpable && r.grounded && barComing(r, h, ai)) out.jump = true;
  }
  avoidHammers(world, r, ai, out);
  if (r.grounded) {
    const len = Math.hypot(out.x, out.z);
    if (len > 0.2) {
      const fx = out.x / len;
      const fz = out.z / len;
      const below = groundAt(world, r.x + fx * 0.8, r.z + fz * 0.8, r.y + 0.5);
      if (below.y < r.y - 1) {
        const far = groundAt(world, r.x + fx * 3.2, r.z + fz * 3.2, r.y + 0.5);
        if (far.y > r.y - 0.5) out.jump = true;
        else {
          out.x = -out.x;
          out.z = -out.z;
        }
      }
    }
  }
  const animal = animalOf(r.animal);
  if (r.cooldown <= 0 && race.interference) {
    const roll = ai.rng.next();
    if (r.animal === "lion" && rivalAhead(race, r, 3) && roll < 0.08) out.ability = true;
    if (r.animal === "dog" && rivalsNear(race, r, 6) >= 1 && roll < 0.05) out.ability = true;
  }
  airControl(race, r, animal, out, ai.wander || { x: 0, z: race.course.center });
  if (r.item) {
    ai.itemHold -= dt;
    if (ai.itemHold <= 0 && (r.item !== "bomb" || rivalsNear(race, r, 4.5) >= 1)) {
      out.item = true;
      ai.itemHold = ai.rng.range(0.6, 2);
    }
  }
  out.jumpHeld = out.jump || r.vy > 0;
  return out;
}

function tileOk(world, spot) {
  const g = groundAt(world, spot.x, spot.z, 1);
  return g.solid && g.solid.state === "idle" && !g.solid.warn;
}

// A sweeper bar is slow near its hub, so hopping over it while running the same way
// lands back on it. When it is close, run against its motion to cross it quickly.
function meetSweeper(r, h, ai, out) {
  let coming = false;
  for (let t = 0.1; t <= 0.4 + ai.skill * 0.5; t += 0.15) {
    if (dangerAt(h, r.x, r.y, r.z, t)) coming = true;
  }
  if (!coming) return;
  const angle = spinnerAngle(h);
  const ax = Math.sin(angle);
  const az = Math.cos(angle);
  const along = (r.x - h.x) * ax + (r.z - h.z) * az;
  const dir = h.dir || 1;
  const tx = az * Math.sign(along || 1) * dir;
  const tz = -ax * Math.sign(along || 1) * dir;
  out.x = -tx * ai.speed;
  out.z = -tz * ai.speed;
}

// Hammers swing across x: wait when one is about to pass where we are heading,
// and step out of its lane (along z) when it is about to pass right here.
function avoidHammers(world, r, ai, out) {
  const look = 0.35 + ai.skill * 0.45;
  for (const h of world.hazards) {
    if (h.type !== "pendulum") continue;
    let here = false;
    let ahead = false;
    for (let t = 0.1; t <= look; t += 0.15) {
      if (dangerAt(h, r.x, r.y, r.z, t)) here = true;
      if (dangerAt(h, r.x + out.x * 0.3, r.y, r.z + out.z * 0.3, t)) ahead = true;
    }
    if (here) {
      out.x = 0;
      out.z = (r.z >= h.z ? 1 : -1) * ai.speed;
      return;
    }
    if (ahead) {
      out.x = 0;
      out.z = 0;
    }
  }
}

// True when a tile sits in a hammer's swing lane.
function inHammerLane(world, x, z) {
  return world.hazards.some((h) => h.type === "pendulum" && Math.abs(z - h.z) < 1.8 && Math.abs(x - h.x) < h.len * Math.sin(h.amp) + 1);
}

function pickTile(race, r) {
  const ai = r.ai;
  const world = race.world;
  let best = null;
  let bestScore = -Infinity;
  for (const s of world.solids) {
    if (!s.active || s.state !== "idle" || s.warn) continue;
    const x = (s.x0 + s.x1) / 2;
    const z = (s.z0 + s.z1) / 2;
    const d = Math.hypot(x - r.x, z - r.z);
    const fromCenter = Math.hypot(x, z - race.course.center);
    let score = -d * 0.4 - fromCenter * 0.08 + ai.rng.range(0, 2.5);
    // Spread out: crowded tiles crumble under everyone at once.
    for (const o of race.racers) {
      if (o !== r && !o.out && Math.abs(o.x - x) < 1.6 && Math.abs(o.z - z) < 1.6) score -= 1.5;
    }
    if (d < 1) score -= 1;
    if (inHammerLane(world, x, z)) score -= 3;
    if (score > bestScore) {
      bestScore = score;
      best = { x, z };
    }
  }
  return best;
}

function wander(race, r, dt, out) {
  const ai = r.ai;
  ai.wanderTime -= dt;
  if (!ai.wander || ai.wanderTime <= 0) {
    ai.wander = { x: ai.rng.range(-18, 18), z: ai.rng.range(-8, 40) };
    ai.wanderTime = ai.rng.range(2, 6);
    ai.idle = ai.rng.chance(0.35);
  }
  if (!ai.idle) {
    const dx = ai.wander.x - r.x;
    const dz = ai.wander.z - r.z;
    const d = Math.hypot(dx, dz);
    if (d > 1) {
      out.x = (dx / d) * 0.6;
      out.z = (dz / d) * 0.6;
    }
  }
  if (r.grounded && ai.rng.next() < 0.006) out.jump = true;
  const animal = animalOf(r.animal);
  terrainJumps(race, r, animal, out, { open: false });
  for (const h of race.world.hazards) {
    if (h.jumpable && r.grounded && barComing(r, h, ai)) out.jump = true;
  }
  out.jumpHeld = out.jump || r.vy > 0;
  return out;
}
