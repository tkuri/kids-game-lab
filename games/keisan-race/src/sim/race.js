import { racers } from "../data/racers.js";
import { createTrack, updateProgress } from "./track.js";
import { seededRandom, clamp } from "./rng.js";
import { createKart, DT, stepKart, resolveCollisions, addBoost } from "./kart.js";
import { aiInput, visibleRivals } from "./ai.js";
import { initForks, prepareFork, crossFork, stepBridge } from "./forks.js";
import { initItems, updateItems, useItem, aiUseItem } from "./items.js";

export function createRace(options = {}) {
  const track = options.track || createTrack();
  const mode = ["free", "keisan"].includes(options.mode) ? options.mode : "normal";
  const race = {
    track, mode,
    seed: options.seed ?? 42,
    random: seededRandom(options.seed ?? 42),
    difficulty: clamp(options.difficulty ?? 1, 0, 4),
    laps: Math.round(clamp(options.laps ?? 3, 1, 3)),
    settings: { autoAccel: true, steerAssist: true, easyDrift: true, mathLevel: 1, thinkTime: 6, practice: "add", table: 7, ...options.settings },
    karts: racers.slice(0, mode === "free" ? 1 : 8).map((racer, id) => {
      return createKart(track, id, racer, id !== 0 || Boolean(options.playerAI));
    }),
    phase: "countdown", countdown: 3.5, time: 0, clock: 0,
    events: [], eventSeq: 0, positionChanges: 0, playerFinishAt: null,
  };
  initForks(race);
  initItems(race);
  return race;
}

export function emitEvent(race, type, kart, detail = {}) {
  race.events.push({ seq: ++race.eventSeq, type, kart: kart?.id ?? -1, time: race.time, ...detail });
  if (race.events.length > 256) race.events.shift();
}

export function rankKarts(race) {
  return [...race.karts].sort((a, b) => {
    if (a.finishTime !== null || b.finishTime !== null) {
      if (a.finishTime === null) return 1;
      if (b.finishTime === null) return -1;
      return a.finishTime - b.finishTime;
    }
    return b.progress.lap - a.progress.lap || b.s - a.s;
  });
}

function updateRanks(race, emit) {
  rankKarts(race).forEach((kart, index) => {
    if (kart.position !== index + 1) {
      if (race.time > 3) {
        emit("position_change", kart, { from: kart.position, to: index + 1 });
        race.positionChanges++;
      }
      kart.position = index + 1;
    }
  });
}

function finishKart(race, kart, emit) {
  kart.finishTime = race.time;
  kart.drift = 0;
  emit("finish", kart);
  if (kart.id === 0) race.playerFinishAt = race.time;
}

export function stepRace(race, input = {}) {
  if (race.phase === "result") return;
  const emit = (type, kart, detail) => emitEvent(race, type, kart, detail);
  race.clock += DT;
  if (race.phase === "countdown") {
    const before = Math.ceil(race.countdown);
    race.countdown -= DT;
    if (Math.ceil(race.countdown) !== before) emit("countdown", null, { count: Math.ceil(race.countdown) });
    const player = race.karts[0];
    const accel = input.accel || (player.ai && race.countdown < 0.8);
    if (accel && !player.startHeld) player.startPressed = race.countdown;
    player.startHeld = accel;
    if (race.countdown <= 0) {
      race.phase = "race";
      for (const kart of race.karts) {
        if (kart.ai || (kart.startPressed !== null && kart.startPressed <= 1 && kart.startHeld)) addBoost(kart, 0.8, emit);
        else if (kart.startPressed > 2 && kart.startHeld) kart.startPenalty = 0.65;
      }
      emit("start", null);
    }
    return;
  }
  race.time += DT;
  updateItems(race, DT, emit);
  for (const kart of race.karts) {
    if (kart.finishTime !== null) continue;
    prepareFork(race, kart, kart.ai ? {} : input);
    const observed = visibleRivals(kart, race.karts);
    const hazards = race.hazards.filter((hazard) => {
      const dx = hazard.x - kart.x;
      const dz = hazard.z - kart.z;
      return Math.hypot(dx, dz) < 42 && dx * Math.sin(kart.yaw) + dz * Math.cos(kart.yaw) > -5;
    });
    const control = kart.ai
      ? aiInput(race.track, kart, observed, race.difficulty, race.random, race.time, DT, hazards)
      : input;
    // AI throttle and braking must remain under its controller's control.
    const settings = kart.ai ? { ...race.settings, autoAccel: false } : race.settings;
    const oldLap = kart.progress.lap;
    const itemPressed = kart.ai ? aiUseItem(race, kart, observed) : control.item && !kart.itemHeld;
    if (itemPressed) useItem(race, kart, emit);
    kart.itemHeld = Boolean(control.item);
    const oldS = kart.s;
    if (kart.bridge) stepBridge(race.track, kart, DT);
    else stepKart(race.track, kart, control, settings, observed, emit);
    crossFork(race, kart, oldS, emit);
    const lapped = updateProgress(race.track, kart.progress, kart.s, DT);
    if (lapped || kart.progress.lap > oldLap) {
      kart.lapTimes.push(race.time - kart.lapStart);
      kart.lapStart = race.time;
      emit("lap", kart, { lap: kart.progress.lap });
      if (kart.progress.lap === race.laps - 1) emit("final_lap", kart);
      if (race.mode !== "free" && kart.progress.lap >= race.laps) finishKart(race, kart, emit);
    }
  }
  resolveCollisions(race.karts);
  updateRanks(race, emit);
  const allFinished = race.karts.every((kart) => kart.finishTime !== null);
  // Headless/autoplay races must prove actual finishes, including racers delayed by items.
  const playerWaiting = !race.karts[0].ai && race.playerFinishAt !== null && race.time - race.playerFinishAt > 15;
  if (race.mode !== "free" && (allFinished || playerWaiting)) {
    for (const kart of race.karts) {
      if (kart.finishTime !== null) continue;
      const covered = kart.progress.lap * race.track.length + kart.s;
      const remaining = race.laps * race.track.length - covered;
      kart.finishTime = race.time + remaining / Math.max(10, covered / race.time);
      kart.estimated = true;
    }
    updateRanks(race, emit);
    race.phase = "result";
    emit("result", null);
  }
}

export function reward(race) {
  if (race.mode === "free") return 0;
  const kart = race.karts[0];
  const podium = [5000, 3000, 1000][kart.position - 1] || 0;
  const bonus = podium ? [0, 0, 500, 1000, 2000][race.difficulty] : 0;
  return podium + bonus + kart.earnedCoins * 10;
}

export function simulate(options = {}, maxSeconds = 230) {
  const race = createRace({ ...options, playerAI: true });
  for (let frame = 0; frame < maxSeconds * 60 && race.phase !== "result"; frame++) stepRace(race);
  return race;
}
