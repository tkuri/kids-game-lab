import test from "node:test";
import assert from "node:assert/strict";
import { createRace, stepRace, stepVictoryLap, simulate, rankKarts, raceSummary, PLAYER_FINISH_GRACE } from "../src/sim/race.js";
import { racePrize } from "../src/sim/rewards.js";
import { visibleRivals } from "../src/sim/ai.js";
import { loadProgress, defaultSettings } from "../src/ui/settings.js";

test("three seeded 8-kart town races finish all three laps without estimated or stranded racers", () => {
  const reports = [];
  for (const seed of [5, 42, 109]) {
    const race = simulate({ seed, difficulty: 1 });
    assert.equal(race.phase, "result", `seed ${seed}`);
    assert.ok(race.karts.every((kart) => kart.progress.lap === 3 && kart.finishTime !== null && !kart.estimated));
    assert.ok(race.positionChanges > 15, `seed ${seed}: overtaking occurs`);
    const laps = race.karts.flatMap((kart) => kart.lapTimes);
    const average = laps.reduce((a, b) => a + b, 0) / laps.length;
    assert.ok(average >= 45 && average <= 55, `seed ${seed}: mean ${average}`);
    reports.push({ seed, average: +average.toFixed(2), min: +Math.min(...laps).toFixed(2), max: +Math.max(...laps).toFixed(2), positionChanges: race.positionChanges });
  }
  console.log("Town balance:", JSON.stringify(reports));
});

test("seed and fixed steps produce identical complete race results", () => {
  const a = simulate({ seed: 9, laps: 1 });
  const b = simulate({ seed: 9, laps: 1 });
  assert.deepEqual(a.karts.map((kart) => [kart.finishTime, kart.position, kart.miniturbos]), b.karts.map((kart) => [kart.finishTime, kart.position, kart.miniturbos]));
});

test("steering assist and auto acceleration finish a lap without player input or rescue", () => {
  for (const seed of [3, 42, 109]) {
    const race = createRace({ seed, laps: 1, settings: { autoAccel: true, steerAssist: true } });
    const player = race.karts[0];
    let rescues = 0;
    for (let frame = 0; frame < 90 * 60 && player.finishTime === null; frame++) {
      const wasRescuing = player.rescue > 0;
      stepRace(race);
      if (!wasRescuing && player.rescue > 0) rescues++;
    }
    assert.equal(player.ai, false);
    assert.equal(player.progress.lap, 1, `seed ${seed}: s=${player.s}`);
    assert.ok(player.finishTime !== null && !player.estimated);
    assert.equal(rescues, 0, `seed ${seed}: assist should keep the player on the route`);
  }
});

test("ranking orders finish time before lap and within-lap progress", () => {
  const race = createRace();
  race.karts[4].progress.lap = 2;
  race.karts[4].s = 500;
  race.karts[5].progress.lap = 2;
  race.karts[5].s = 700;
  race.karts[1].finishTime = 150;
  race.karts[2].finishTime = 149;
  assert.deepEqual(rankKarts(race).slice(0, 4).map((kart) => kart.id), [2, 1, 5, 4]);
});

test("player finish timeout estimates remaining AI; free mode never awards money or ends", () => {
  const race = createRace();
  race.phase = "race";
  race.time = 100;
  race.karts[0].finishTime = 84;
  race.playerFinishAt = 84;
  stepRace(race);
  assert.equal(race.phase, "result");
  assert.ok(race.karts.slice(1).every((kart) => kart.estimated && kart.finishTime > 100));
  // The result screen follows the player's goal quickly instead of waiting for every rival.
  const quick = createRace();
  quick.phase = "race";
  quick.time = 60;
  quick.karts[0].finishTime = 60;
  quick.playerFinishAt = 60;
  let frames = 0;
  while (quick.phase !== "result" && frames < 10 * 60) {
    stepRace(quick);
    frames++;
  }
  assert.equal(quick.phase, "result");
  assert.ok(frames / 60 <= PLAYER_FINISH_GRACE + 0.1);
  const free = createRace({ mode: "free", playerAI: true });
  assert.equal(free.karts.length, 1);
  for (let frame = 0; frame < 65 * 60; frame++) stepRace(free);
  assert.equal(free.phase, "race");
  assert.equal(racePrize(raceSummary(free)).total, 0);
});

test("winning run keeps finished karts moving without changing the result", () => {
  const race = simulate({ seed: 5 });
  const player = race.karts[0];
  const before = { x: player.x, z: player.z, coins: player.earnedCoins, order: rankKarts(race).map((kart) => kart.id) };
  for (let frame = 0; frame < 4 * 60; frame++) stepVictoryLap(race);
  assert.ok(Math.hypot(player.x - before.x, player.z - before.z) > 20);
  assert.ok(player.speed > 10 && player.speed < 30);
  assert.equal(player.earnedCoins, before.coins);
  assert.deepEqual(rankKarts(race).map((kart) => kart.id), before.order);
});

test("start dash rewards late throttle and penalizes an early held throttle", () => {
  const late = createRace();
  const early = createRace();
  while (late.phase === "countdown") stepRace(late, { accel: late.countdown < 0.8 });
  while (early.phase === "countdown") stepRace(early, { accel: true });
  assert.ok(late.karts[0].boost > 0.7);
  assert.ok(early.karts[0].startPenalty > 0.6);
});

test("AI perception excludes distant and unobserved rivals", () => {
  const race = createRace();
  const kart = race.karts[0];
  kart.yaw = 0;
  race.karts[1].x = kart.x;
  race.karts[1].z = kart.z + 8;
  race.karts[2].x = kart.x;
  race.karts[2].z = kart.z - 25;
  race.karts[3].x = kart.x;
  race.karts[3].z = kart.z + 100;
  const observed = visibleRivals(kart, race.karts);
  assert.ok(observed.includes(race.karts[1]));
  assert.ok(!observed.includes(race.karts[2]));
  assert.ok(!observed.includes(race.karts[3]));
});

test("malformed stored settings and money recover to playable bounded values", () => {
  const progress = loadProgress({ load: () => ({ money: -100, settings: { quality: "bad", laps: 99, sound: 900, difficulty: 999 } }) });
  assert.equal(progress.money, 0);
  assert.equal(progress.settings.quality, "normal");
  assert.equal(progress.settings.laps, 3);
  assert.equal(progress.settings.sound, 1);
  assert.equal(progress.settings.difficulty, 3);
  assert.equal(defaultSettings().autoAccel, true);
});
