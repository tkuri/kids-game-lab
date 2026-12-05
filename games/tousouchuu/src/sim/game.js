import { DIFFICULTIES, ITEMS, TYPES } from "../data.js";
import { createStage, canStand } from "../stage.js";
import { random, shuffle, actor, emit, distance } from "./common.js";
import { remember, visibleEnemies } from "./vision.js";
import { aiInput, move } from "./movement.js";
import { useSlot } from "./items.js";
import { updateInteractions } from "./rules.js";

export function createGame({
  mode = "runner",
  difficulty = 0,
  seed = 1,
  playerAI = false,
  duration,
  hunterType = "normal",
  abilities = ["dash", "search"],
} = {}) {
  difficulty = Math.max(0, Math.min(4, Math.floor(difficulty)));
  const rng = random(seed),
    stage = createStage(),
    config = DIFFICULTIES[difficulty],
    points = shuffle(stage.points, rng),
    spawn = stage.spawns[Math.floor(rng() * stage.spawns.length)];
  const missionType = Math.floor(rng() * 3);
  // Spread objectives across neighborhoods; a nearby random goal cannot end the round.
  const selected = [];
  for (const point of points) {
    if (distance(point, spawn) < 12) continue;
    if (selected.every((other) => distance(point, other) >= 18))
      selected.push(point);
    if (selected.length === (missionType === 2 ? 4 : 3)) break;
  }
  const nodes = selected.map((p, i) => ({
    ...p,
    id: i,
    progress: 0,
    done: false,
    key: missionType === 1,
  }));
  const goal = [...stage.goals].sort((a, b) => {
    const clearance = (p) =>
      Math.min(distance(p, spawn), ...nodes.map((n) => distance(p, n)));
    return clearance(b) - clearance(a);
  })[0];
  const state = {
    mode,
    difficulty,
    seed,
    rng,
    stage,
    config,
    time: 0,
    duration: duration ?? config.duration,
    prep: mode === "hunter" ? 10 : 8,
    phase: "playing",
    winner: null,
    reason: null,
    actors: [],
    playerId: mode === "runner" ? 0 : 100,
    mission: {
      type: missionType,
      nodes,
      open: false,
      required: missionType === 2 ? 24 : 26,
    },
    goal: { ...goal },
    items: [],
    smoke: [],
    decoys: [],
    traps: [],
    events: [],
    eventSeq: 0,
    firstCaptures: [],
    totalRescues: 0,
    bonus: 0,
    special: null,
    specialStarted: false,
    hunterMission: {
      start: 35,
      deadline: 80,
      done: false,
      failed: false,
      baseline: 0,
    },
    secretFound: false,
    command: null,
  };
  const nr = mode === "runner" ? 4 : config.runners,
    nh = mode === "runner" ? config.hunters : 1 + config.allies;
  for (let i = 0; i < nr; i++) {
    const pos =
      i === 0
        ? spawn
        : stage.spawns[(stage.spawns.indexOf(spawn) + i) % stage.spawns.length];
    const a = actor(
      i,
      "runner",
      { x: pos.x + (i % 2) * 0.65, y: pos.y + (i % 2) * 0.55 },
      i !== 0 || mode === "hunter" || playerAI,
    );
    if (!canStand(stage, a.x, a.y, "runner")) Object.assign(a, pos);
    a.items = i === 0 && mode === "runner" ? ["dash", "smoke"] : [];
    if (mode === "runner") a.buffs.barrier = state.prep + 50;
    state.actors.push(a);
  }
  for (let i = 0; i < nh; i++) {
    const a = actor(
      100 + i,
      "hunter",
      { x: stage.box.x - i * 0.75, y: stage.box.y + 1 },
      mode === "runner" || i !== 0 || playerAI,
      i === 0 && mode === "hunter" ? hunterType : TYPES[i % 5].id,
    );
    a.abilities =
      i === 0 ? abilities : ["dash", a.type === "trap" ? "trap" : "search"];
    // Gradual release leaves time to explore before the whole team joins the chase.
    a.releaseAt = state.prep + i * (mode === "runner" ? 35 : 25);
    state.actors.push(a);
  }
  state.items = points
    .filter((p) => !nodes.some((n) => distance(p, n) < 1))
    .map((p, i) => ({
      ...p,
      id: i,
      type: ITEMS[i % ITEMS.length].id,
      active: true,
      respawn: 0,
    }));
  emit(state, "start", spawn);
  return state;
}

export function step(s, dt, input = {}) {
  if (s.phase !== "playing") return s;
  dt = Math.min(0.1, Math.max(0, dt));
  s.time += dt;
  if (s.time >= s.prep && !s.released) {
    s.released = true;
    emit(s, "release", s.stage.box);
  }
  if (!s.specialStarted && s.time >= Math.min(95, s.duration * 0.5)) {
    s.specialStarted = true;
    const p = s.stage.points[Math.floor(s.rng() * s.stage.points.length)];
    s.special = {
      ...p,
      type: s.rng() < 0.5 ? "release" : "treasure",
      progress: 0,
      done: false,
      failed: false,
      deadline: s.time + 30,
    };
    emit(s, "special", p);
  }
  for (const a of s.actors) {
    if (a.status !== "active") continue;
    if (a.role === "hunter" && s.time < (a.releaseAt ?? s.prep)) {
      a.vx = a.vy = 0;
      a.lastSample = { x: a.x, y: a.y, time: s.time };
      continue;
    }
    if (a.role === "hunter" && !a.released) {
      a.released = true;
      if (a.releaseAt > s.prep) emit(s, "release", a);
    }
    const moveInput = a.ai
      ? aiInput(s, a, dt)
      : { x: input.x || 0, y: input.y || 0 };
    if (
      a.role === "hunter" &&
      a.type === "trap" &&
      s.time >= (a.nextTrap ?? s.prep + 8)
    ) {
      s.traps.push({ x: a.x, y: a.y, until: s.time + 28, owner: a.id });
      a.nextTrap = s.time + 18;
    }
    if (!a.ai) {
      remember(s, a, visibleEnemies(s, a));
      if (input.slot0) useSlot(s, a, 0);
      if (input.slot1) useSlot(s, a, 1);
    }
    if (a.ai) {
      const near = a.memory.some(
        (t) => s.time - t.time < 1.2 && distance(a, t) < 4,
      );
      if (a.role === "runner") {
        const skill = s.mode === "hunter" ? s.difficulty + 1 : 4;
        if (s.rng() < dt * 0.6 * skill) {
          const idx = a.items.findIndex((type) =>
            near
              ? [
                  "dash",
                  "freeze",
                  "smoke",
                  "barrier",
                  "warp",
                  "decoy",
                ].includes(type)
              : ["radar", "rescue", "barrier"].includes(type),
          );
          if (idx >= 0) useSlot(s, a, idx);
        }
      } else if (
        (near || a.type === "trap") &&
        (s.difficulty > 0 || s.mode === "hunter")
      )
        for (let i = 0; i < 2; i++) if (s.rng() < dt * 0.25) useSlot(s, a, i);
    }
    move(s, a, moveInput, dt);
  }
  for (const item of s.items)
    if (!item.active && s.time >= item.respawn) item.active = true;
  s.smoke = s.smoke.filter((a) => a.until > s.time);
  s.decoys = s.decoys.filter((a) => a.until > s.time);
  s.traps = s.traps.filter((a) => a.until > s.time);
  updateInteractions(s, dt, input);
  return s;
}

export function simulate(options = {}, dt = 0.1) {
  const s = createGame({ ...options, playerAI: true });
  let frames = 0;
  while (s.phase === "playing" && frames++ < 10000) step(s, dt);
  return s;
}
