import { racers } from "../data/racers.js";
import { createTrack, roadAt, updateProgress } from "./track.js";
import { seededRandom, clamp } from "./rng.js";
import { createKart, DT, stepKart, resolveCollisions, addBoost } from "./kart.js";
import { aiInput, visibleRivals } from "./ai.js";
import { initForks, prepareFork, crossFork, stepBridge } from "./forks.js";
import { initItems, updateItems, useItem, aiUseItem } from "./items.js";
import { applyLoadout, resetLapSkills } from "./loadout.js";

export function createRace(options = {}) {
  const track = options.track || createTrack();
  // free = solo endless drive, ta = solo time attack without item boxes.
  const mode = ["free", "keisan", "ta"].includes(options.mode) ? options.mode : "normal";
  const solo = mode === "free" || mode === "ta";
  const race = {
    track, mode,
    seed: options.seed ?? 42,
    random: seededRandom(options.seed ?? 42),
    // Separate stream so the winning run never shifts the racing AI's dice.
    cruiseRandom: seededRandom((options.seed ?? 42) + 7919),
    difficulty: clamp(options.difficulty ?? 1, 0, 4),
    laps: Math.round(clamp(options.laps ?? 3, 1, 3)),
    settings: { autoAccel: true, steerAssist: true, easyDrift: true, mathLevel: 1, thinkTime: 6, practice: "add", table: 7, ...options.settings },
    karts: racers.slice(0, solo ? 1 : 8).map((racer, id) => {
      return createKart(track, id, racer, id !== 0 || Boolean(options.playerAI));
    }),
    phase: "countdown", countdown: 3.5, time: 0, clock: 0,
    events: [], eventSeq: 0, positionChanges: 0, playerFinishAt: null,
  };
  initForks(race);
  initItems(race);
  if (mode === "ta") race.boxes = [];
  race.fairRace = Boolean(options.fairRace);
  for (const kart of race.karts) {
    const look = kart.id === 0 ? options.look : kart.racer.look;
    applyLoadout(kart, look, { fairRace: race.fairRace, neutral: kart.id !== 0 });
    kart.stats = { itemsUsed: 0, worstPosition: kart.position, rings: 0, secrets: [] };
  }
  return race;
}

// Counters used by the result screen and achievements.
// Seconds of winning run after the player's goal before the result screen
// (rivals still racing then get an estimated time).
export const PLAYER_FINISH_GRACE = 3;
// Relaxed autopilot speed for karts that already finished.
const CRUISE_SPEED = 19;

const STAT_EVENTS = { item_use: "itemsUsed", ring: "rings" };

export function emitEvent(race, type, kart, detail = {}) {
  if (kart?.stats && STAT_EVENTS[type]) kart.stats[STAT_EVENTS[type]]++;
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
    if (race.time > 3 && kart.stats) kart.stats.worstPosition = Math.max(kart.stats.worstPosition, kart.position);
  });
}

function finishKart(race, kart, emit) {
  kart.finishTime = race.time;
  kart.drift = 0;
  emit("finish", kart);
  if (kart.id === 0) race.playerFinishAt = race.time;
}

// Winning run: a finished kart keeps driving on a gentle autopilot. It never
// races, picks up prizes, or emits events, so results stay untouched.
function cruiseKart(race, kart) {
  const control = aiInput(race.track, kart, [], race.difficulty, race.cruiseRandom, race.time, DT, []);
  const cruise = {
    steer: control.steer,
    accel: kart.speed < CRUISE_SPEED,
    brake: kart.speed > CRUISE_SPEED + 5,
  };
  const coins = kart.coins;
  const earnedCoins = kart.earnedCoins;
  stepKart(race.track, kart, cruise, { ...race.settings, autoAccel: false }, [], () => {});
  kart.coins = coins;
  kart.earnedCoins = earnedCoins;
}

// Keeps the winning run moving behind the result screen.
export function stepVictoryLap(race) {
  if (race.phase !== "result") return;
  race.clock += DT;
  race.time += DT;
  for (const kart of race.karts) cruiseKart(race, kart);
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
        // ロケット skin: stronger start dash and one rocket on the first lap.
        const dash = 0.8 * (kart.skill?.startDash || 1);
        if (kart.ai || (kart.startPressed !== null && kart.startPressed <= 1 && kart.startHeld)) addBoost(kart, dash, emit);
        else if (kart.startPressed > 2 && kart.startHeld) kart.startPenalty = 0.65;
        if (kart.skill?.firstLapRocket && !kart.item) {
          kart.item = "rocket";
          kart.skillState.rocketGiven = true;
          emit("first_lap_rocket", kart);
        }
      }
      emit("start", null);
    }
    return;
  }
  race.time += DT;
  updateItems(race, DT, emit);
  for (const kart of race.karts) {
    if (kart.finishTime !== null) {
      cruiseKart(race, kart);
      continue;
    }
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
    if (kart.id === 0 && !kart.airborne) {
      // Secret paths count once each, for the explorer achievement.
      const extra = roadAt(race.track, kart.s, kart.d, kart.x, kart.z).extra;
      if (extra && !kart.stats.secrets.includes(extra)) {
        kart.stats.secrets.push(extra);
        emit("secret", kart, { extra });
      }
    }
    const lapped = updateProgress(race.track, kart.progress, kart.s, DT);
    if (lapped || kart.progress.lap > oldLap) {
      kart.lapTimes.push(race.time - kart.lapStart);
      kart.lapStart = race.time;
      emit("lap", kart, { lap: kart.progress.lap });
      resetLapSkills(kart);
      if (kart.progress.lap === race.laps - 1) emit("final_lap", kart);
      if (race.mode !== "free" && kart.progress.lap >= race.laps) finishKart(race, kart, emit);
    }
  }
  resolveCollisions(race.karts);
  updateRanks(race, emit);
  const allFinished = race.karts.every((kart) => kart.finishTime !== null);
  // Headless/autoplay races must prove actual finishes, including racers delayed by items.
  // A human player only sees a short goal celebration; rivals still racing get an estimated time.
  const playerWaiting = !race.karts[0].ai && race.playerFinishAt !== null && race.time - race.playerFinishAt > PLAYER_FINISH_GRACE;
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

// Summary of the player's race for prizes and achievements (see progress.js).
export function raceSummary(race, mode = race.mode) {
  const kart = race.karts[0];
  return {
    mode,
    course: race.track.id,
    difficulty: race.difficulty,
    position: kart.position,
    racers: race.karts.length,
    worstPosition: kart.stats?.worstPosition ?? kart.position,
    time: kart.finishTime ?? race.time,
    coins: kart.earnedCoins,
    itemsUsed: kart.stats?.itemsUsed ?? 0,
    mathCorrect: kart.math?.correct ?? 0,
    mathTotal: (kart.math?.correct ?? 0) + (kart.math?.mistakes?.length ?? 0),
    miniturbos: kart.miniturbos,
    ringsPassed: kart.stats?.rings ?? 0,
    ringTotal: race.track.rings.length * race.laps,
    secretsFound: kart.stats?.secrets?.length ?? 0,
    skinId: kart.look?.skin ?? "normal",
    goldTime: race.track.goldTime,
  };
}

export function simulate(options = {}, maxSeconds = 230) {
  const race = createRace({ ...options, playerAI: true });
  for (let frame = 0; frame < maxSeconds * 60 && race.phase !== "result"; frame++) stepRace(race);
  return race;
}
