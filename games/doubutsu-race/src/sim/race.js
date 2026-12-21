// Race rules: racers, abilities, items, checkpoints, ranks and the finish.
// Pure logic (no DOM, no Three.js) so races can be simulated in tests and balance runs.

import { createRng, clamp } from "./rng.js";
import { cleanName, racerNames, RIVAL_NAMES } from "./player-name.js";
import { ANIMALS, animalOf, STARTER_ANIMALS } from "./animals.js";
import { buildCourse, COURSES } from "./courses.js";
import { buildArena, buildPlaza } from "./arena.js";
import { createWorld, stepWorld, groundAt, killLevel } from "./world.js";
import { stepBody, DT, GRAVITY } from "./physics.js";
import { stepHazards, hazardHit, sleepHazards, eatBall } from "./hazards.js";
import { rollItem } from "./items.js";
import { createAi, aiInput } from "./ai.js";
import { challengeFields, stepChallenges, stepKnights, stepEating, swingSword, startTurbo, actionOf } from "./challenges.js";
import { moveFields, mirrorInput, coast, pushPedal, passRing } from "./moves.js";

export { DT };

export const DIFFICULTIES = {
  nonbiri: { id: "nonbiri", name: "のんびり", hazard: 0.72, aiSpeed: 0.8, skill: 0.4, abilityUse: 0.3, crumble: 0.95 },
  kantan: { id: "kantan", name: "かんたん", hazard: 0.86, aiSpeed: 0.87, skill: 0.6, abilityUse: 0.5, crumble: 0.75 },
  futsuu: { id: "futsuu", name: "ふつう", hazard: 1, aiSpeed: 0.93, skill: 0.78, abilityUse: 0.75, crumble: 0.6 },
  muzukashii: { id: "muzukashii", name: "むずかしい", hazard: 1.08, aiSpeed: 0.97, skill: 0.9, abilityUse: 0.95, crumble: 0.52 },
  gekimuzu: { id: "gekimuzu", name: "げきムズ", hazard: 1.16, aiSpeed: 1, skill: 0.97, abilityUse: 1, crumble: 0.45 },
};
export const DIFFICULTY_ORDER = ["nonbiri", "kantan", "futsuu", "muzukashii", "gekimuzu"];

const COLORS = ["#ff7a59", "#4aa3ff", "#ffcf3a", "#8b6cff", "#3cc47a", "#ff6fae", "#4dd0e1", "#ff9f1c"];
const SLEEP_TIME = 2.1;
const EAT_TIME = 1.8;
const AFTER_SHIELD = 3;
const START_COUNT = 3;

// Creates a race. options: { course, mode, animal, difficulty, seed, rivals, interference,
// assist, playerAI, playerName, look, rivalAnimals }
export function createRace(options = {}) {
  const mode = options.mode || "race";
  const difficulty = DIFFICULTIES[options.difficulty] || DIFFICULTIES.futsuu;
  const rng = createRng(options.seed ?? 1);
  let course;
  if (mode === "survival") course = buildArena(options.seed ?? 1);
  else if (mode === "plaza") course = buildPlaza();
  else course = options.courseData || buildCourse(options.course || "wakuwaku", { changeGates: mode === "change" });
  const world = createWorld(course, { hazardSpeed: difficulty.hazard, crumbleDelay: mode === "survival" ? 1.8 : difficulty.crumble });
  const race = {
    mode,
    playerName: cleanName(options.playerName),
    course,
    courseId: options.course || "wakuwaku",
    world,
    rng,
    difficulty,
    interference: options.interference !== false && mode !== "time",
    assist: Boolean(options.assist),
    itemsOn: options.items !== false && mode !== "time",
    time: -START_COUNT,
    phase: "countdown",
    racers: [],
    events: [],
    finishOrder: [],
    endTime: null,
    over: false,
    survivalTime: 90,
  };
  const solo = mode === "time" || mode === "free";
  const count = solo ? 1 : mode === "plaza" ? 6 : options.rivals ?? 8;
  const playerAnimal = options.animal || "rabbit";
  const rivalAnimals = options.rivalAnimals || pickRivals(rng, playerAnimal, count - 1);
  const names = options.names || [...RIVAL_NAMES].sort(() => rng.next() - 0.5);
  const assignedNames = racerNames(race.playerName, Array.from({ length: count - 1 }, (_, i) => names[(i + 1) % names.length]));
  const spawn = startSpots(course, count);
  for (let i = 0; i < count; i++) {
    const isPlayer = i === 0;
    const animal = isPlayer ? playerAnimal : rivalAnimals[i - 1];
    const r = createRacer(i, animal, spawn[i], isPlayer);
    r.name = assignedNames[i];
    r.color = COLORS[i % COLORS.length];
    r.look = isPlayer ? options.look || {} : rivalLook(rng, animal);
    if (!isPlayer || options.playerAI) r.ai = createAi(r, rng, difficulty, mode);
    race.racers.push(r);
  }
  // Grid order is shuffled so the player does not always start in front.
  if (mode === "plaza") race.phase = "go";
  if (mode === "plaza") race.time = 0;
  return race;
}

function pickRivals(rng, player, count) {
  // A mix of every animal so each race shows all the abilities.
  const pool = [];
  while (pool.length < count) {
    const round = [...STARTER_ANIMALS].sort(() => rng.next() - 0.5);
    pool.push(...round);
  }
  return pool.slice(0, count);
}

function rivalLook(rng, animal) {
  const hats = ["none", "none", "ribbon", "cap", "flower", "crown", "party", "glasses"];
  return { hat: rng.pick(hats), color: rng.chance(0.3) ? "alt1" : "base" };
}

// Survival arena: start around the hub, out of the hammers' lanes, facing the middle.
const ARENA_SPOTS = [[-6.2, 0], [6.2, 0], [-6.2, -3.1], [6.2, 3.1], [-6.2, 3.1], [6.2, -3.1], [-3.1, 0], [3.1, 0]];

function startSpots(course, count) {
  if (course.id === "arena") {
    return ARENA_SPOTS.slice(0, count).map(([x, dz]) => ({ x, y: 0, z: course.center + dz, yaw: Math.atan2(-x, -dz) }));
  }
  const spots = [];
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = 0; i < count; i++) {
    const slot = order[i];
    const col = slot % 4;
    const row = Math.floor(slot / 4);
    const x = count === 1 ? 0 : -4.8 + col * 3.2 + (row % 2) * 1.2;
    spots.push({ x, y: 0, z: course.startZ + 4 - row * 2.6 });
  }
  // The player starts in the second row, middle: rivals visible ahead, room to overtake.
  if (count >= 6) {
    const playerSpot = spots[5];
    spots[5] = spots[0];
    spots[0] = playerSpot;
  }
  return spots;
}

export function createRacer(index, animal, spot, isPlayer) {
  return {
    index,
    id: `r${index}`,
    isPlayer,
    animal,
    x: spot.x,
    y: spot.y,
    z: spot.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: spot.yaw ?? 0,
    grounded: true,
    groundId: -1,
    coyote: 0,
    jumpBuffer: 0,
    airJumps: 0,
    state: "run",
    stateTime: 0,
    stun: 0,
    sleep: 0,
    eatenBy: null,
    eatTimer: 0,
    victim: null,
    carry: 0,
    chomp: 0,
    dash: 0,
    boost: 0,
    star: 0,
    balloon: 0,
    slow: 0,
    pounce: 0,
    barrier: false,
    shield: 0,
    climbing: false,
    climbBoost: 0,
    speedScale: 1,
    cooldown: 1.5,
    charge: 0,
    item: null,
    itemSpin: 0,
    cp: 0,
    maxZ: spot.z,
    respawnCount: 0,
    finished: false,
    finishTime: null,
    rank: index + 1,
    progress: spot.z,
    out: false,
    safe: { x: spot.x, y: spot.y, z: spot.z },
    changeCooldown: 0,
    dance: 0,
    ...challengeFields(),
    ...moveFields(),
    stats: { pins: 0, rings: 0, knights: 0, snowmen: 0, falls: 0, abilities: 0, eats: 0, eaten: 0, sleeps: 0, slept: 0, items: 0, shortcuts: [], shortcutAnimals: [], bigJumps: 0, maxSleepAtOnce: 0, worstRank: 1, hits: 0 },
  };
}

// --- Main step ---------------------------------------------------------------

// Advances the race by one fixed step. `playerInput` drives racer 0 unless it is AI.
export function stepRace(race, playerInput = NO_INPUT) {
  const dt = DT;
  race.events.length = 0;
  race.time += dt;
  if (race.phase === "countdown") {
    if (race.time >= 0) {
      race.phase = "go";
      race.events.push({ type: "go" });
    }
    stepWorld(race.world, dt, race.racers);
    for (const r of race.racers) r.dance += dt;
    return race;
  }
  stepWorld(race.world, dt, race.racers);
  stepHazards(race.world, dt);
  stepKnights(race, dt, RULES);
  for (const r of race.racers) {
    const input = r.ai ? aiInput(race, r, dt) : playerInput;
    stepRacer(race, r, input, dt);
  }
  bumpRacers(race);
  updateRanks(race);
  checkEnd(race);
  return race;
}

// Race helpers handed to the event challenges (challenges.js).
const RULES = { knock, fall, canBeHit, blockedByBarrier };

// The ability button: pedals on the bicycle, turbo while driving, a sword in the duel ring, otherwise the animal's own ability.
export function useAction(race, r) {
  const action = actionOf(r);
  if (action === "pedal") return pushPedal(race, r);
  if (action === "turbo") return startTurbo(race, r);
  if (action === "sword") return swingSword(race, r, RULES);
  return useAbility(race, r);
}

export const NO_INPUT = { x: 0, z: 0, jump: false, jumpHeld: false, ability: false, item: false, retry: false };

function stepRacer(race, r, input, dt) {
  const animal = animalOf(r.animal);
  r.stateTime += dt;
  tickTimers(race, r, dt);
  if (r.out) return;

  if (r.state === "respawn") {
    if (r.stateTime >= (race.assist && r.isPlayer ? 0.7 : 1.1)) respawn(race, r);
    return;
  }
  if (r.state === "eaten") {
    stepEaten(race, r, input, dt);
    return;
  }
  if (r.state === "eating") {
    stepEating(race, r, input, dt);
    return;
  }
  if (r.state === "cannon") {
    if (r.stateTime >= 0.55) launchFromCannon(race, r);
    return;
  }
  // Waking up / mashing out of sleep.
  if (r.state === "sleep") {
    if (input.jump) r.sleep -= 0.22;
    if (input.item && r.item === "bell") useItem(race, r);
    if (r.sleep <= 0) wake(race, r);
  }
  if (r.state === "stun" && r.stun <= 0) {
    r.state = "run";
    r.stateTime = 0;
  }
  if (r.state === "finished") {
    afterFinish(race, r, dt, animal);
    return;
  }

  const controlled = r.state === "run";
  const move = controlled ? mirrorInput(race, r, input) : NO_INPUT;
  if (controlled && input.ability) useAction(race, r);
  if (controlled && input.item && r.item) useItem(race, r);
  if (controlled && input.retry && r.isPlayer && race.mode !== "survival") {
    fall(race, r, "retry");
    return;
  }
  if (r.state === "sleep" || r.state === "stun") {
    // Sliding to a stop while curled up or tumbling.
    const k = Math.exp(-(r.grounded ? 5 : 1.8) * dt);
    r.vx *= k;
    r.vz *= k;
  }
  const wasGrounded = r.grounded;
  const wasClimbing = r.climbing;
  const wasBounced = r.bounced;
  const fromX = r.x;
  const fromZ = r.z;
  r.steady = race.assist && r.isPlayer;
  if (r.vehicle === "bike") {
    coast(race, r, dt);
    if (move.jump) pushPedal(race, r);
  }
  stepBody(race.world, r, move, dt, animal);
  if (r.stroked) race.events.push({ type: "stroke", id: r.index });
  if (r.toppled) {
    r.toppled = false;
    race.events.push({ type: "topple", id: r.index });
  }
  if (r.grounded || r.vy <= 0) r.bounced = false;
  if (r.jumped) race.events.push({ type: "jump", id: r.index });
  if (r.flapped) race.events.push({ type: "flap", id: r.index });
  if (r.airJumped) race.events.push({ type: "airJump", id: r.index });
  if (r.landed) {
    race.events.push({ type: "land", id: r.index, impact: r.lastImpact || 0 });
    if (r.state === "launched") {
      r.state = "run";
      r.stateTime = 0;
    }
  }
  if (!wasClimbing && r.climbing) race.events.push({ type: "climb", id: r.index });
  if (r.climbedTo && wasClimbing && !r.climbing && r.climbedTo - (r.climbStart ?? 0) > 3) {
    race.events.push({ type: "climbTop", id: r.index });
    r.climbedTo = 0;
  }
  // Only the moment a trampoline throws us up (not every frame of the flight).
  if (r.bounced && !wasBounced) race.events.push({ type: r.bigBounced ? "bigBounce" : "bounce", id: r.index });
  r.bigBounced = false;
  if (r.grounded) trackSafeGround(race, r);

  // Lion lunge, cat pounce: short pushes after the ability.
  if (r.chomp > 0) {
    const f = r.chomp > 0.12 ? 7 : 0;
    r.vx += Math.sin(r.yaw) * f * dt * 6;
    r.vz += Math.cos(r.yaw) * f * dt * 6;
  }

  stepChallenges(race, r, Math.hypot(r.x - fromX, r.z - fromZ));
  if (r.state === "eating") return;
  hazardsAndPickups(race, r, dt);
  triggers(race, r);
  updateCheckpoint(race, r);
  if (r.y < killLevel(race.world, r.z)) fall(race, r, "fall");
}

// After the line: brake, trot to a spot on the goal plaza (spread out by place), then turn and dance.
// Finished racers stay inside the goal area, so nobody runs off the end of the course.
const FINISH_SPOTS_PER_ROW = 4;

function finishSpot(race, r) {
  const i = Math.max(0, (r.place ?? 1) - 1);
  const col = i % FINISH_SPOTS_PER_ROW;
  const row = Math.floor(i / FINISH_SPOTS_PER_ROW);
  return { x: -4.5 + col * 3, z: race.course.finishZ + 7 + row * 2.6 };
}

function afterFinish(race, r, dt, animal) {
  const spot = finishSpot(race, r);
  const dx = spot.x - r.x;
  const dz = spot.z - r.z;
  const dist = Math.hypot(dx, dz);
  if (r.grounded) {
    // Ease toward the spot: quick enough to get there, slowing down on arrival.
    const speed = Math.min(4.5, dist * 1.6);
    const wantX = dist > 0.05 ? (dx / dist) * speed : 0;
    const wantZ = dist > 0.05 ? (dz / dist) * speed : 0;
    const k = Math.min(1, 9 * dt);
    r.vx += (wantX - r.vx) * k;
    r.vz += (wantZ - r.vz) * k;
  } else {
    // In the air: bleed off speed so a big jump over the line still lands on the plaza.
    const k = Math.exp(-2.5 * dt);
    r.vx *= k;
    r.vz *= k;
  }
  stepBody(race.world, r, NO_INPUT, dt, animal);
  // Face where we trot, then turn back toward the course to cheer the others in.
  const speed = Math.hypot(r.vx, r.vz);
  const wantYaw = speed > 0.8 ? Math.atan2(r.vx, r.vz) : Math.PI;
  const turn = Math.atan2(Math.sin(wantYaw - r.yaw), Math.cos(wantYaw - r.yaw));
  r.yaw += clamp(turn, -6 * dt, 6 * dt);
  // Safety net: if anything still knocks a finished racer off, put it back on its spot quietly.
  if (r.y < race.world.killY || Math.abs(r.x) > 9 || r.z > race.course.length - 0.5) {
    r.x = spot.x;
    r.z = spot.z;
    r.y = 0.2;
    r.vx = 0;
    r.vy = 0;
    r.vz = 0;
  }
  r.dance += dt;
}

function tickTimers(race, r, dt) {
  const down = (key) => {
    if (r[key] > 0) r[key] = Math.max(0, r[key] - dt);
  };
  ["stun", "sleep", "dash", "boost", "star", "balloon", "slow", "pounce", "shield", "climbBoost", "chomp", "changeCooldown", "turboWait", "stroke", "strokeWait", "swordWait", "swing", "biteWait", "flapWait", "flap", "pedalWait", "flat"].forEach(down);
  if (r.carry > 0) {
    r.carry -= dt;
    if (r.carry <= 0 && r.victim != null) spit(race, r);
  }
  if (race.phase === "go" && r.state !== "eaten" && r.state !== "finished") {
    if (r.cooldown > 0) r.cooldown = Math.max(0, r.cooldown - dt);
    else if (r.animal === "dog") r.charge = Math.min(1, r.charge + dt / 10);
  }
  if (r.itemSpin > 0) r.itemSpin -= dt;
}

// --- Abilities -----------------------------------------------------------------

export function abilityReady(r) {
  return r.cooldown <= 0;
}

export function useAbility(race, r) {
  if (r.cooldown > 0 || r.state !== "run") return false;
  const animal = animalOf(r.animal);
  const fx = Math.sin(r.yaw);
  const fz = Math.cos(r.yaw);
  r.stats.abilities++;
  if (r.animal === "rabbit") {
    const fromGround = r.grounded || r.coyote > 0 || r.climbing;
    r.vy = fromGround ? 17 : 13.5;
    r.vx += fx * 1.5;
    r.vz += fz * 1.5;
    r.grounded = false;
    r.groundId = -1;
    r.climbing = false;
    r.bounced = true;
    r.cooldown = animal.cooldown;
    race.events.push({ type: "superJump", id: r.index });
    return true;
  }
  if (r.animal === "cheetah") {
    r.dash = 1.25;
    r.cooldown = animal.cooldown;
    r.vx = fx * 13;
    r.vz = fz * 13;
    race.events.push({ type: "dash", id: r.index });
    return true;
  }
  if (r.animal === "lion") return chomp(race, r, fx, fz);
  if (r.animal === "dog") return sleepWave(race, r);
  if (r.animal === "cat") {
    if (!(r.grounded || r.coyote > 0 || r.climbing)) return false;
    r.vy = r.climbing ? 9 : 7.5;
    if (!r.climbing) {
      r.vx = fx * 11;
      r.vz = fz * 11;
    }
    r.climbBoost = 1.2;
    r.pounce = 0.4;
    r.grounded = false;
    r.groundId = -1;
    r.bounced = true;
    r.cooldown = animal.cooldown;
    race.events.push({ type: "pounce", id: r.index });
    return true;
  }
  if (r.animal === "squirrel") {
    r.vy = Math.max(r.vy, 12.5);
    r.grounded = false;
    r.groundId = -1;
    r.bounced = true;
    r.cooldown = animal.cooldown;
    race.events.push({ type: "updraft", id: r.index });
    return true;
  }
  return false;
}

function canBeHit(r) {
  return !r.finished && !r.out && r.star <= 0 && r.shield <= 0 && r.state !== "eaten" && r.state !== "eating" && r.state !== "respawn" && r.state !== "cannon" && r.victim == null;
}

// Blocks with a barrier if the racer has one. Returns true when blocked.
function blockedByBarrier(race, r) {
  if (!r.barrier) return false;
  r.barrier = false;
  r.shield = 1;
  race.events.push({ type: "barrier", id: r.index });
  return true;
}

function chomp(race, r, fx, fz) {
  const animal = animalOf(r.animal);
  r.chomp = 0.3;
  let target = null;
  let best = 3.6;
  if (race.interference) {
    for (const o of race.racers) {
      if (o === r || !canBeHit(o)) continue;
      const dx = o.x - r.x;
      const dz = o.z - r.z;
      const d = Math.hypot(dx, dz);
      if (d > best || Math.abs(o.y - r.y) > 1.7) continue;
      if (d > 0.6 && (dx * fx + dz * fz) / d < 0.3) continue;
      best = d;
      target = o;
    }
  }
  const ateBall = eatBall(race.world, r.x, r.z, fx, fz, 3);
  const banana = race.world.bananas.find((b) => Math.hypot(b.x - r.x, b.z - r.z) < 3);
  if (banana) banana.life = 0;
  if (target && !blockedByBarrier(race, target)) {
    target.state = "eaten";
    target.stateTime = 0;
    target.eatenBy = r.index;
    target.eatTimer = EAT_TIME;
    target.item = target.item === "bell" ? target.item : target.item;
    r.victim = target.index;
    r.carry = EAT_TIME;
    r.stats.eats++;
    target.stats.eaten++;
    r.cooldown = animal.cooldown;
    race.events.push({ type: "chomp", id: r.index, victim: target.index });
    return true;
  }
  if (ateBall || banana) {
    r.boost = Math.max(r.boost, 1);
    r.cooldown = 2.5;
    race.events.push({ type: "chompBall", id: r.index });
    return true;
  }
  r.cooldown = 2;
  race.events.push({ type: "chompMiss", id: r.index });
  return true;
}

function stepEaten(race, r, input, dt) {
  const lion = race.racers[r.eatenBy];
  if (input.jump) {
    r.eatTimer -= 0.16;
    if (lion) lion.carry -= 0.16;
  }
  if (input.item && r.item === "bell") {
    useItem(race, r);
    return;
  }
  if (!lion || lion.state === "respawn" || lion.victim !== r.index) {
    release(race, r, lion);
    return;
  }
  // Ride inside the lion's mouth.
  r.x = lion.x + Math.sin(lion.yaw) * 0.85;
  r.z = lion.z + Math.cos(lion.yaw) * 0.85;
  r.y = lion.y + 0.35;
  r.vx = lion.vx;
  r.vy = 0;
  r.vz = lion.vz;
  r.yaw = lion.yaw + Math.PI;
  if (lion.carry <= 0) spit(race, lion);
}

function spit(race, lion) {
  const victim = race.racers[lion.victim];
  lion.victim = null;
  lion.carry = 0;
  lion.boost = Math.max(lion.boost, 1);
  if (victim && victim.state === "eaten") release(race, victim, lion);
}

// Pops the victim out of the lion's mouth: backwards and up, a short dizzy spell, then safe.
function release(race, r, lion) {
  r.state = "stun";
  r.stateTime = 0;
  r.stun = 0.55;
  r.eatenBy = null;
  r.shield = AFTER_SHIELD;
  let back = -4.5;
  if (lion) {
    const bx = r.x - Math.sin(lion.yaw) * 3;
    const bz = r.z - Math.cos(lion.yaw) * 3;
    if (groundAt(race.world, bx, bz, r.y + 2).y < r.y - 3) back = 0;
    r.vx = Math.sin(lion.yaw) * back;
    r.vz = Math.cos(lion.yaw) * back;
  }
  r.vy = 8;
  r.grounded = false;
  r.groundId = -1;
  race.events.push({ type: "spit", id: r.index, lion: lion ? lion.index : -1 });
}

function sleepWave(race, r) {
  const animal = animalOf(r.animal);
  const big = r.charge >= 1;
  const radius = big ? 70 : 6.5;
  let count = 0;
  if (race.interference) {
    for (const o of race.racers) {
      if (o === r || !canBeHit(o)) continue;
      if (Math.hypot(o.x - r.x, o.z - r.z) > radius || (!big && Math.abs(o.y - r.y) > 3)) continue;
      if (blockedByBarrier(race, o)) continue;
      putToSleep(race, o, big ? 1.4 : SLEEP_TIME);
      count++;
    }
  }
  const hazards = sleepHazards(race.world, r.x, r.z, big ? 30 : 9, big ? 3.5 : 3);
  r.stats.sleeps += count;
  r.stats.maxSleepAtOnce = Math.max(r.stats.maxSleepAtOnce, count);
  r.cooldown = animal.cooldown;
  r.charge = 0;
  race.events.push({ type: big ? "bigWave" : "wave", id: r.index, count, hazards, radius });
  return true;
}

function putToSleep(race, o, seconds) {
  // On the crumbling survival tiles a long nap would mean a sure fall, so naps are short there.
  if (race.mode === "survival") seconds *= 0.5;
  o.state = "sleep";
  o.stateTime = 0;
  o.sleep = seconds;
  o.dash = 0;
  o.climbing = false;
  o.stats.slept++;
  race.events.push({ type: "sleep", id: o.index });
}

function wake(race, r) {
  r.state = "run";
  r.stateTime = 0;
  r.sleep = 0;
  r.shield = AFTER_SHIELD;
  race.events.push({ type: "wake", id: r.index });
}

// --- Items ---------------------------------------------------------------------

export function useItem(race, r) {
  const item = r.item;
  if (!item) return false;
  const fx = Math.sin(r.yaw);
  const fz = Math.cos(r.yaw);
  r.item = null;
  r.stats.items++;
  race.events.push({ type: "useItem", id: r.index, item });
  if (item === "rocket") r.boost = 2.4;
  if (item === "spring") {
    r.vy = 17;
    r.grounded = false;
    r.groundId = -1;
    r.climbing = false;
    r.bounced = true;
  }
  if (item === "barrier") r.barrier = true;
  if (item === "banana") race.world.bananas.push({ x: r.x - fx * 1.6, y: r.y, z: r.z - fz * 1.6, life: 25, owner: r.index, safe: 1 });
  if (item === "balloon") {
    r.balloon = 3.2;
    if (r.vy < 4) r.vy = 6;
  }
  if (item === "star") {
    r.star = 5;
    r.shield = 0;
  }
  if (item === "fruit") {
    r.cooldown = 0;
    if (r.animal === "dog") r.charge = Math.min(1, r.charge + 0.5);
  }
  if (item === "bell") {
    if (r.state === "sleep") wake(race, r);
    else if (r.state === "eaten") {
      const lion = race.racers[r.eatenBy];
      if (lion) {
        lion.victim = null;
        lion.carry = 0;
      }
      release(race, r, lion);
    } else r.shield = Math.max(r.shield, 4);
  }
  if (item === "bomb") {
    let count = 0;
    for (const o of race.racers) {
      if (o === r || !canBeHit(o) || !race.interference) continue;
      const dx = o.x - r.x;
      const dz = o.z - r.z;
      const d = Math.hypot(dx, dz);
      if (d > 5 || Math.abs(o.y - r.y) > 2.5) continue;
      if (blockedByBarrier(race, o)) continue;
      knock(race, o, { vx: (dx / (d || 1)) * 7, vy: 9, vz: (dz / (d || 1)) * 7 }, 0.8);
      count++;
    }
    race.events.push({ type: "bomb", id: r.index, count });
  }
  if (item === "warp") warpForward(race, r);
  return true;
}

function warpForward(race, r) {
  const next = race.course.checkpoints[r.cp + 1];
  if (!next) {
    r.boost = 2.4;
    return;
  }
  const spot = next.spawns[(r.index + 3) % next.spawns.length];
  r.x = spot.x;
  r.y = spot.y + 0.3;
  r.z = spot.z;
  r.vx = 0;
  r.vy = 0;
  r.vz = 4;
  r.cp++;
  race.events.push({ type: "warp", id: r.index });
}

// --- Contact with the course ----------------------------------------------------

function knock(race, r, v, stun) {
  if (r.vehicle) {
    // Cars and boats just bounce and lose speed; the driver stays in the seat.
    r.vx = v.vx * 0.7;
    r.vz = Math.min(r.vz * 0.3, Math.abs(v.vz));
    r.vy = 3;
    r.boost = 0;
    r.grounded = false;
    r.groundId = -1;
    r.stats.hits++;
    race.events.push({ type: "hit", id: r.index });
    return;
  }
  r.vx = v.vx;
  r.vy = v.vy;
  r.vz = v.vz;
  r.grounded = false;
  r.groundId = -1;
  r.climbing = false;
  r.dash = 0;
  r.state = "stun";
  r.stateTime = 0;
  r.stun = stun;
  r.stats.hits++;
  race.events.push({ type: "hit", id: r.index });
}

function hazardsAndPickups(race, r, dt) {
  const world = race.world;
  if (r.state === "run" || r.state === "launched") {
    const hit = hazardHit(world, r.x, r.y, r.z);
    if (hit && r.star <= 0 && r.shield <= 0.05) {
      if (!blockedByBarrier(race, r)) {
        knock(race, r, hit, hit.stun ?? 0.65);
        if (hit.flat) r.flat = hit.flat;
        race.events[race.events.length - 1].hazard = hit.hazard.type;
        r.shield = 0.9;
      }
    }
  }
  // Item boxes.
  if (race.itemsOn) {
    for (const box of world.items) {
      if (box.respawn > 0) continue;
      if (Math.abs(box.x - r.x) < 1.2 && Math.abs(box.z - r.z) < 1.2 && Math.abs(box.y - (r.y + 0.6)) < 1.5) {
        box.respawn = 4;
        if (!r.item && r.state !== "eaten") {
          r.item = rollItem(race.rng, r.rank, race.racers.length, { interference: race.interference, solo: race.racers.length === 1 });
          r.itemSpin = 0.9;
          race.events.push({ type: "itemBox", id: r.index, item: r.item });
        } else {
          race.events.push({ type: "itemBox", id: r.index, item: null });
        }
      }
    }
  }
  // Bananas.
  for (const banana of world.bananas) {
    if (banana.safe > 0) {
      banana.safe -= dt;
      if (banana.owner === r.index) continue;
    }
    if (Math.abs(banana.x - r.x) < 0.8 && Math.abs(banana.z - r.z) < 0.8 && Math.abs(banana.y - r.y) < 1) {
      banana.life = 0;
      if (r.star > 0) continue;
      if (blockedByBarrier(race, r)) continue;
      if (r.state !== "run") continue;
      knock(race, r, { vx: r.vx * 0.3, vy: 5, vz: r.vz * 0.3 }, 0.9);
      race.events.push({ type: "slip", id: r.index });
    }
  }
}

function triggers(race, r) {
  for (const t of race.world.triggers) {
    if (r.x < t.x0 || r.x > t.x1 || r.z < t.z0 || r.z > t.z1 || r.y < t.y0 || r.y > t.y1) continue;
    if (t.type === "boost" && r.grounded && r.state === "run") {
      if (r.boost <= 0.2) race.events.push({ type: "boost", id: r.index });
      r.boost = Math.max(r.boost, 1.1);
      r.vz = Math.max(r.vz, 11);
    } else if (t.type === "ring") {
      passRing(race, r);
    } else if (t.type === "cannon" && r.state === "run") {
      r.state = "cannon";
      r.stateTime = 0;
      r.cannon = t;
      r.x = (t.x0 + t.x1) / 2;
      r.z = (t.z0 + t.z1) / 2;
      r.vx = 0;
      r.vy = 0;
      r.vz = 0;
      race.events.push({ type: "cannonIn", id: r.index });
    } else if (t.type === "shortcut") {
      if (!r.stats.shortcuts.includes(t.name)) {
        r.stats.shortcuts.push(t.name);
        if (t.animal === r.animal) r.stats.shortcutAnimals.push(t.animal);
        race.events.push({ type: "shortcut", id: r.index, name: t.name, animal: t.animal });
      }
    } else if (t.type === "change" && (race.mode === "change" || race.mode === "plaza") && r.animal !== t.animal && r.changeCooldown <= 0) {
      r.animal = t.animal;
      r.changeCooldown = 1;
      r.cooldown = 0;
      r.charge = 0;
      r.climbing = false;
      race.events.push({ type: "change", id: r.index, animal: t.animal });
    } else if (t.type === "finish" && !r.finished && race.mode !== "plaza") {
      finishRacer(race, r);
    }
  }
}

function launchFromCannon(race, r) {
  const t = r.cannon;
  const T = t.flight;
  r.state = "launched";
  r.stateTime = 0;
  r.vx = (t.to.x - r.x) / T;
  r.vz = (t.to.z - r.z) / T;
  r.vy = (t.to.y - r.y + 0.5 * GRAVITY * T * T) / T;
  r.yaw = Math.atan2(r.vx, r.vz);
  r.grounded = false;
  r.groundId = -1;
  r.shield = Math.max(r.shield, T + 0.3);
  if (!r.stats.shortcuts.includes("びっくり たいほう")) r.stats.shortcuts.push("びっくり たいほう");
  race.events.push({ type: "cannon", id: r.index });
}

function trackSafeGround(race, r) {
  const g = race.world.solids[r.groundId];
  if (!g || g.move || g.crumble || g.tilt || g.surface === "bouncy" || g.surface === "conveyor" || g.surface === "water" || g.surface === "rope") return;
  // Only remember spots with ground all around, so a respawn never lands on an edge.
  const w = race.world;
  for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) {
    if (Math.abs(groundAt(w, r.x + dx, r.z + dz, r.y + 0.5).y - r.y) > 0.5) return;
  }
  r.safe.x = r.x;
  r.safe.y = r.y;
  r.safe.z = r.z;
}

function updateCheckpoint(race, r) {
  if (!r.grounded) return;
  const cps = race.course.checkpoints;
  // The farthest one counts: a long flight may pass a high checkpoint without touching down there.
  let reached = r.cp;
  for (let i = r.cp + 1; i < cps.length && r.z >= cps[i].z; i++) {
    if (r.y > cps[i].y - 1.5) reached = i;
  }
  if (reached > r.cp) {
    r.cp = reached;
    if (r.isPlayer) race.events.push({ type: "checkpoint", id: r.index, cp: r.cp });
  }
  if (r.z > r.maxZ) r.maxZ = r.z;
}

// Falling off: a short comic splash, then back at the checkpoint (or the last safe spot).
export function fall(race, r, reason = "fall") {
  if (r.victim != null) spit(race, r);
  r.state = "respawn";
  r.stateTime = 0;
  r.climbing = false;
  r.dash = 0;
  r.vehicle = null;
  r.move = null;
  if (reason === "fall") r.stats.falls++;
  if (race.mode === "survival") {
    r.out = true;
    r.outTime = race.time;
    race.events.push({ type: "out", id: r.index });
    return;
  }
  race.events.push({ type: "fall", id: r.index, x: r.x, y: Math.max(r.y, splashLevel(race.world, r.z)), z: r.z, reason });
}

// Height for the splash effect: a little above the point where a fall is noticed.
function splashLevel(world, z) {
  return Math.min(-2.5, killLevel(world, z) + 4.5);
}

function respawn(race, r) {
  respawnCountUp(r);
  let spot;
  if (race.assist && r.isPlayer && r.safe) {
    spot = r.safe;
  } else {
    const cp = race.course.checkpoints[r.cp] || race.course.checkpoints[0];
    spot = cp.spawns[(r.index + r.respawnCount) % cp.spawns.length];
  }
  r.x = spot.x;
  r.y = spot.y + 1.6;
  r.z = spot.z;
  r.vx = 0;
  r.vy = 0;
  r.vz = 2;
  r.yaw = 0;
  r.state = "run";
  r.stateTime = 0;
  r.shield = 1.6;
  r.balloon = 0.8;
  r.grounded = false;
  r.groundId = -1;
  race.events.push({ type: "respawn", id: r.index });
}

function respawnCountUp(r) {
  r.respawnCount++;
}

// Animals push each other a little; a lion is heavy, a star knocks others away.
function bumpRacers(race) {
  const list = race.racers;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.out || a.state === "eaten" || a.state === "respawn" || a.state === "cannon") continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (b.out || b.state === "eaten" || b.state === "respawn" || b.state === "cannon") continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dy = b.y - a.y;
      if (Math.abs(dy) > 0.9) continue;
      const d = Math.hypot(dx, dz);
      const room = a.vehicle && b.vehicle ? 1.3 : 0.9;
      if (d > room || d < 1e-4) continue;
      const ma = animalOf(a.animal).mass * (a.star > 0 ? 6 : 1);
      const mb = animalOf(b.animal).mass * (b.star > 0 ? 6 : 1);
      const push = (room - d) / d;
      const ka = mb / (ma + mb);
      const kb = ma / (ma + mb);
      a.x -= dx * push * ka;
      a.z -= dz * push * ka;
      b.x += dx * push * kb;
      b.z += dz * push * kb;
      if (a.star > 0 && b.star <= 0 && canBeHit(b) && race.interference) knock(race, b, { vx: (dx / d) * 8, vy: 7, vz: (dz / d) * 8 }, 0.6);
      if (b.star > 0 && a.star <= 0 && canBeHit(a) && race.interference) knock(race, a, { vx: (-dx / d) * 8, vy: 7, vz: (-dz / d) * 8 }, 0.6);
    }
  }
}

// --- Ranks and finish ------------------------------------------------------------

function progressOf(race, r) {
  if (r.finished) return 1e6 - r.finishTime;
  if (race.mode === "survival") return r.out ? r.outTime : 1e5;
  const cp = race.course.checkpoints[r.cp];
  const z = r.state === "respawn" ? cp.z : r.z;
  return Math.min(z, race.course.finishZ ?? z);
}

function updateRanks(race) {
  for (const r of race.racers) r.progress = progressOf(race, r);
  const order = [...race.racers].sort((a, b) => b.progress - a.progress);
  order.forEach((r, i) => {
    r.rank = i + 1;
    if (race.time > 8 && !r.finished) r.stats.worstRank = Math.max(r.stats.worstRank, r.rank);
  });
}

function finishRacer(race, r) {
  r.finished = true;
  r.finishTime = race.time;
  r.state = "finished";
  r.stateTime = 0;
  r.dash = 0;
  r.vehicle = null;
  r.move = null;
  r.place = race.finishOrder.length + 1;
  race.finishOrder.push(r.index);
  race.events.push({ type: "finish", id: r.index, place: r.place, time: r.finishTime });
  if (r.victim != null) spit(race, r);
}

function checkEnd(race) {
  if (race.over || race.mode === "plaza" || race.mode === "free") {
    if (race.mode === "free" && race.racers[0].finished && !race.over) {
      race.over = true;
      race.endTime = race.time;
    }
    return;
  }
  if (race.mode === "survival") {
    const alive = race.racers.filter((r) => !r.out);
    if (alive.length <= 1 || race.time >= race.survivalTime || race.racers[0].out) {
      // When the player drops out, the rest is decided instantly by a quick simulated finish.
      race.over = true;
      race.endTime = race.time;
      race.events.push({ type: "end" });
    }
    return;
  }
  const player = race.racers[0];
  const allDone = race.racers.every((r) => r.finished);
  if (player.finished && (allDone || (!race.waitAll && race.time - player.finishTime > 6))) {
    race.over = true;
    race.endTime = race.time;
    race.events.push({ type: "end" });
  }
}

// Final standings: finished racers by time, the rest by progress with an estimated time.
export function standings(race) {
  if (race.mode === "survival") {
    return [...race.racers]
      .sort((a, b) => (a.out ? a.outTime : 1e9) === (b.out ? b.outTime : 1e9) ? b.z - a.z : (b.out ? b.outTime : 1e9) - (a.out ? a.outTime : 1e9))
      .map((r, i) => ({ index: r.index, place: i + 1, survived: !r.out, time: r.out ? r.outTime : race.time }));
  }
  const finishZ = race.course.finishZ;
  return [...race.racers]
    .map((r) => {
      const remaining = Math.max(0, finishZ - r.z);
      const time = r.finished ? r.finishTime : race.time + remaining / 6.5;
      return { index: r.index, time, finished: r.finished };
    })
    .sort((a, b) => a.time - b.time)
    .map((s, i) => ({ ...s, place: i + 1 }));
}

// Runs a whole race without rendering (tests, balance, title-screen demo).
export function simulate(options, maxSeconds = 400) {
  const race = createRace({ ...options, playerAI: true });
  race.waitAll = true;
  const steps = Math.round((maxSeconds + START_COUNT) / DT);
  for (let i = 0; i < steps && !race.over; i++) {
    stepRace(race);
    if (race.mode !== "survival" && race.racers.every((r) => r.finished)) break;
  }
  return race;
}

export function courseName(id) {
  return COURSES[id]?.name ?? "";
}

export { ANIMALS };
