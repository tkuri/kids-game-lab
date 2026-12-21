// Event-style challenges for the "ぜんぶいり" course: sponge-sword duels, the eating contest,
// rolling a snowman, and riding cars and boats. Pure rules; race.js calls these every step and
// passes its own helpers (`rules`) for knocking racers about, so nothing here touches the DOM.

import { RADIUS } from "./physics.js";
import { TURBO_TIME, TURBO_COOLDOWN } from "./vehicles.js";
import { animalOf } from "./animals.js";
import { stepMove } from "./moves.js";

export const SWORD_WAIT = 0.34;
const SWORD_REACH = 2.5;
const HEARTS = 3;
const KNIGHT_PERIOD = 2.5;
export const KNIGHT_WARN = 0.6;
const KNIGHT_REACH = 2.6;
const KNIGHT_DOWN = 6;
const BITES_PER_SECOND = 1.6;
const BITE_WAIT = 0.08;

// Extra racer fields used only by these challenges.
export function challengeFields() {
  return {
    vehicle: null,
    turboWait: 0,
    swimming: false,
    stroke: 0,
    strokeWait: 0,
    onRope: false,
    balance: 0,
    balanceVel: 0,
    steady: false,
    duel: -1,
    hearts: HEARTS,
    swordWait: 0,
    swing: 0,
    biteWait: 0,
    tasks: {},
    taskId: null,
    rolling: false,
    stage: 0,
  };
}

export function createKnights(course) {
  return (course.knights || []).map((k, index) => ({ ...k, index, maxHp: k.hp, t: index * 0.4, hurt: 0, swing: 0, down: 0 }));
}

// --- Which action does the ability button do right now? --------------------------------

export function actionOf(r) {
  if (r.vehicle === "bike") return "pedal";
  if (r.vehicle) return "turbo";
  if (r.duel >= 0) return "sword";
  return "ability";
}

export function startTurbo(race, r) {
  if (r.turboWait > 0) return false;
  r.boost = TURBO_TIME;
  r.turboWait = TURBO_COOLDOWN;
  race.events.push({ type: "turbo", id: r.index });
  return true;
}

// --- Sword duels -------------------------------------------------------------------------

// One swing hits the knight in front and, when interference is on, the closest rival.
export function swingSword(race, r, rules) {
  if (r.swordWait > 0) return false;
  r.swordWait = SWORD_WAIT;
  r.swing = 0.22;
  race.events.push({ type: "swing", id: r.index });
  const knight = knightInReach(race.world, r);
  if (knight) {
    hitKnight(race, r, knight);
    return true;
  }
  if (race.interference) {
    const rival = rivalInReach(race, r, rules);
    if (rival) hitRival(race, r, rival, rules);
  }
  return true;
}

export function knightInReach(world, r) {
  return world.knights.find((k) => k.down <= 0 && Math.abs(k.x - r.x) < (k.boss ? 2.6 : 1.9) && k.z - r.z > 0 && k.z - r.z < SWORD_REACH) || null;
}

function rivalInReach(race, r, rules) {
  const fx = Math.sin(r.yaw);
  const fz = Math.cos(r.yaw);
  let best = null;
  let bestD = SWORD_REACH;
  for (const o of race.racers) {
    if (o === r || o.duel !== r.duel || !rules.canBeHit(o)) continue;
    const dx = o.x - r.x;
    const dz = o.z - r.z;
    const d = Math.hypot(dx, dz);
    if (d > bestD || Math.abs(o.y - r.y) > 1.6) continue;
    if (d > 0.5 && (dx * fx + dz * fz) / d < 0.2) continue;
    best = o;
    bestD = d;
  }
  return best;
}

function hitKnight(race, r, knight) {
  knight.hp--;
  knight.hurt = 0.25;
  // Every hit also delays the knight's own swing, so quick hits are the best defense.
  knight.t = Math.max(0, knight.t - 0.3);
  race.events.push({ type: "clang", id: r.index, knight: knight.index });
  if (knight.hp > 0) return;
  knight.down = KNIGHT_DOWN;
  r.stats.knights++;
  const block = race.world.byId.get(knight.solid);
  if (block) block.active = false;
  race.events.push({ type: "knightDown", id: r.index, knight: knight.index, boss: Boolean(knight.boss) });
}

// Three touches knock a rival out of the ring, but only one racer drops out per duel
// (the original note says "1人 だつらく"); it comes back from the checkpoint.
function hitRival(race, r, rival, rules) {
  if (rules.blockedByBarrier(race, rival)) return;
  const dx = rival.x - r.x;
  const dz = rival.z - r.z;
  const d = Math.hypot(dx, dz) || 1;
  rival.vx = (dx / d) * 5;
  rival.vz = (dz / d) * 5;
  rival.vy = 3;
  rival.grounded = false;
  rival.groundId = -1;
  rival.shield = 0.6;
  rival.hearts--;
  race.events.push({ type: "swordHit", id: r.index, victim: rival.index });
  if (rival.hearts > 0) return;
  const duel = race.world.duels[r.duel];
  if (duel.dropped != null) {
    rival.hearts = 1;
    return;
  }
  duel.dropped = rival.index;
  rival.hearts = HEARTS;
  race.events.push({ type: "dropout", id: rival.index, by: r.index });
  rules.fall(race, rival, "duel");
}

export function stepKnights(race, dt, rules) {
  const world = race.world;
  for (const k of world.knights) {
    k.hurt = Math.max(0, k.hurt - dt);
    k.swing = Math.max(0, k.swing - dt);
    if (k.down > 0) {
      k.down -= dt;
      // Wait for the doorway to clear before standing up again.
      const crowded = race.racers.some((r) => Math.abs(r.x - k.x) < k.w / 2 + 0.6 && Math.abs(r.z - k.z) < 1.8);
      if (k.down <= 0 && crowded) k.down = 0.3;
      if (k.down <= 0) {
        k.hp = k.maxHp;
        k.t = 0;
        world.byId.get(k.solid).active = true;
      }
      continue;
    }
    const near = race.racers.filter((r) => r.state === "run" && k.z - r.z > 0 && k.z - r.z < 5 && Math.abs(r.x - k.x) < k.w / 2 + 1.5);
    if (!near.length) {
      k.t = Math.min(k.t, 0.6);
      continue;
    }
    k.t += dt * world.hazardSpeed;
    if (k.t < KNIGHT_PERIOD) continue;
    k.t = 0;
    k.swing = 0.3;
    race.events.push({ type: "knightSwing", id: near[0].index, knight: k.index });
    for (const r of near) {
      if (k.z - r.z > KNIGHT_REACH || Math.abs(r.x - k.x) > k.w / 2 + 0.7 || r.y > 1.3) continue;
      if (!rules.canBeHit(r) || rules.blockedByBarrier(race, r)) continue;
      rules.knock(race, r, { vx: (r.x - k.x) * 1.2, vy: 5, vz: -7 }, 0.45);
      r.shield = 0.9;
    }
  }
}

// True while the knight holds its sword up (the player should step back or hop).
export function knightWarning(k) {
  return k.down <= 0 && k.t > KNIGHT_PERIOD - KNIGHT_WARN;
}

// --- Zones and tasks -----------------------------------------------------------------------

// Runs after the body moved. `moved` is the ground distance covered in this step.
export function stepChallenges(race, r, moved) {
  const course = race.course;
  stepStage(race, r, course);
  stepRide(race, r, course);
  stepMove(race, r);
  stepDuelZone(race, r, course);
  r.rolling = false;
  for (const task of course.tasks) {
    if (r.z < task.z0 - 2 || r.z > task.gateZ + 1) continue;
    const progress = (r.tasks[task.id] ||= { amount: 0, done: false });
    if (progress.done) continue;
    if (task.type === "snow") rollSnow(race, r, task, progress, moved);
    if (progress.done || r.z <= task.gateZ - RADIUS) continue;
    // The gate stays shut for this racer until its task is done.
    r.z = task.gateZ - RADIUS;
    r.vz = Math.min(0, r.vz);
    if (task.type === "eat" && r.grounded && r.state === "run") sitDown(race, r, task);
  }
}

function stepStage(race, r, course) {
  const next = course.stages[r.stage + 1];
  if (!next || r.z < next.z) return;
  r.stage++;
  race.events.push({ type: "stage", id: r.index, stage: r.stage });
}

function stepRide(race, r, course) {
  const ride = r.finished ? null : course.rides.find((zone) => r.z >= zone.z0 && r.z < zone.z1);
  const vehicle = ride ? ride.vehicle : null;
  if (vehicle === r.vehicle) return;
  r.vehicle = vehicle;
  if (vehicle) {
    r.dash = 0;
    r.climbing = false;
    r.turboWait = Math.min(r.turboWait, 1);
    race.events.push({ type: "board", id: r.index, vehicle });
  } else {
    race.events.push({ type: "unboard", id: r.index });
  }
}

function stepDuelZone(race, r, course) {
  const index = course.duels.findIndex((zone) => r.z >= zone.z0 && r.z < zone.z1);
  if (index === r.duel) return;
  r.duel = index;
  r.hearts = HEARTS;
}

function sitDown(race, r, task) {
  r.state = "eating";
  r.stateTime = 0;
  r.taskId = task.id;
  r.vx = 0;
  r.vz = 0;
  r.dash = 0;
  r.yaw = 0;
  race.events.push({ type: "eatStart", id: r.index });
}

// Eating contest: bites happen slowly by themselves, and once per press of the jump button.
export function stepEating(race, r, input, dt) {
  const task = race.course.tasks.find((t) => t.id === r.taskId);
  const progress = r.tasks[r.taskId];
  if (!task || !progress) {
    r.state = "run";
    return;
  }
  r.z = task.gateZ - RADIUS;
  r.vx = 0;
  r.vz = 0;
  progress.amount += (BITES_PER_SECOND * dt) / task.bites;
  if (input.jump && r.biteWait <= 0) {
    progress.amount += (animalOf(r.animal).bite ?? 1) / task.bites;
    r.biteWait = BITE_WAIT;
    race.events.push({ type: "bite", id: r.index });
  }
  if (progress.amount < 1) return;
  finishTask(race, r, task, progress);
  // Full tummy: leap over the table and off to the next event.
  r.state = "run";
  r.stateTime = 0;
  r.taskId = null;
  r.vy = 8.5;
  r.vz = 7.5;
  r.grounded = false;
  r.groundId = -1;
  r.bounced = true;
  r.jumpBuffer = 0;
  r.shield = Math.max(r.shield, 0.6);
}

// The snowball grows with the distance rolled, three times as fast on the fluffy patches.
function rollSnow(race, r, task, progress, moved) {
  if (r.z < task.z0 || !r.grounded || r.state !== "run") return;
  r.rolling = true;
  const fluffy = task.patches.some((p) => r.x > p.x0 && r.x < p.x1 && r.z > p.z0 && r.z < p.z1);
  const before = Math.floor(progress.amount);
  progress.fluffy = fluffy;
  progress.amount += (moved * (fluffy ? 3 : 1) * (animalOf(r.animal).snow ?? 1)) / task.need;
  if (Math.floor(progress.amount) === before) return;
  if (progress.amount >= 2) {
    finishTask(race, r, task, progress);
    r.stats.snowmen++;
  } else {
    race.events.push({ type: "snowBody", id: r.index });
  }
}

function finishTask(race, r, task, progress) {
  progress.done = true;
  progress.amount = task.type === "snow" ? 2 : 1;
  race.events.push({ type: "taskDone", id: r.index, task: task.type });
}
