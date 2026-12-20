import test from "node:test";
import assert from "node:assert/strict";
import { racePrize, gpStandings, PODIUM_PRIZES } from "../src/sim/rewards.js";
import {
  applyGrandPrix, applyRaceResult, buy, canBuy, defaultProgress, equip, sanitizeProgress,
} from "../src/sim/progress.js";
import { activeSkill, machines, skins } from "../src/data/shop.js";

const race = (overrides = {}) => ({
  mode: "normal", course: "town", difficulty: 1, position: 4, racers: 8, worstPosition: 5,
  coins: 0, itemsUsed: 2, mathCorrect: 0, mathTotal: 0, miniturbos: 3,
  ringsPassed: 0, ringTotal: 6, secretsFound: 0, skinId: "normal", ...overrides,
});

test("podium prizes keep the child's rule: 5000 / 3000 / 1000, nothing for 4th", () => {
  assert.deepEqual(PODIUM_PRIZES, [5000, 3000, 1000]);
  for (const [position, amount] of [[1, 5000], [2, 3000], [3, 1000], [4, 0], [8, 0]]) {
    const prize = racePrize(race({ position }));
    assert.equal(prize.lines.find((line) => line.id === "podium")?.amount || 0, amount);
  }
  assert.equal(racePrize(race({ mode: "keisan", position: 1 })).total, 5000);
  assert.equal(racePrize(race({ mode: "free", position: 1, coins: 9 })).total, 0);
});

test("coins and difficulty bonus add on top, with caps", () => {
  assert.equal(racePrize(race({ position: 6, coins: 12 })).total, 120);
  assert.equal(racePrize(race({ position: 6, coins: 500 })).total, 300);
  assert.equal(racePrize(race({ position: 2, difficulty: 4 })).total, 5000);
  assert.equal(racePrize(race({ position: 5, difficulty: 4 })).total, 0);
});

test("buying needs enough money, equips the item and never double-charges", () => {
  const progress = defaultProgress();
  assert.equal(canBuy(progress, "skin", "cat").reason, "money");
  progress.money = 2500;
  assert.equal(buy(progress, "skin", "cat").ok, true);
  assert.equal(progress.money, 500);
  assert.equal(progress.equipped.skin, "cat");
  assert.equal(buy(progress, "skin", "cat").reason, "owned");
  assert.equal(progress.money, 500);
  assert.equal(equip(progress, "skin", "legend"), false);
  assert.equal(equip(progress, "skin", "normal"), true);
  assert.equal(canBuy(progress, "skin", "nope").reason, "missing");
});

test("broken or hostile saves fall back to safe defaults", () => {
  for (const raw of [null, 7, "x", [], { money: -50 }, { money: Infinity }]) {
    const progress = sanitizeProgress(raw);
    assert.equal(progress.money, 0);
    assert.equal(progress.equipped.machine, "balloon");
  }
  const loaded = sanitizeProgress({
    money: 1234.9,
    owned: { skin: ["cat", "hacker", "cat"], machine: "gt" },
    equipped: { skin: "cat", machine: "gt" },
    bestTimes: { town: 150.2, mars: 3, snow: -1 },
    achievements: ["first-win", "evil"],
  });
  assert.equal(loaded.money, 1234);
  assert.deepEqual(loaded.owned.skin, ["normal", "cat"]);
  assert.equal(loaded.equipped.skin, "cat");
  assert.equal(loaded.equipped.machine, "balloon");
  assert.deepEqual(loaded.bestTimes, { town: 150.2 });
  assert.deepEqual(loaded.achievements, ["first-win"]);
});

test("race results pay prizes once and unlock achievements once", () => {
  const progress = defaultProgress();
  const first = applyRaceResult(progress, race({ position: 1, itemsUsed: 0, worstPosition: 8 }));
  const ids = first.unlocked.map((entry) => entry.id);
  assert.ok(ids.includes("first-win"));
  assert.ok(ids.includes("no-items"));
  assert.ok(ids.includes("comeback"));
  const bonus = first.unlocked.reduce((sum, entry) => sum + entry.bonus, 0);
  assert.equal(progress.money, 5000 + bonus);
  const second = applyRaceResult(progress, race({ position: 1, itemsUsed: 0, worstPosition: 8 }));
  assert.equal(second.unlocked.length, 0);
  assert.equal(progress.stats.wins, 2);
  assert.deepEqual(progress.courseWins, ["town"]);
});

test("time attack pays for new records and the first gold time only", () => {
  const progress = defaultProgress();
  const run = { mode: "ta", course: "snow", time: 160, goldTime: 165, position: 1, racers: 1 };
  const first = applyRaceResult(progress, run);
  assert.equal(first.prize.total, 2500);
  assert.equal(applyRaceResult(progress, { ...run, time: 170 }).prize.total, 0);
  assert.equal(applyRaceResult(progress, { ...run, time: 158 }).prize.total, 500);
  assert.equal(progress.bestTimes.snow, 158);
  assert.ok(!progress.achievements.includes("first-win"));
});

test("grand prix standings and winner bonus with trophy", () => {
  const standings = gpStandings([
    [{ id: 0, name: "きみ", position: 1 }, { id: 1, name: "ビュン", position: 2 }],
    [{ id: 0, name: "きみ", position: 3 }, { id: 1, name: "ビュン", position: 1 }],
  ]);
  assert.deepEqual(standings.map((row) => [row.id, row.points]), [[1, 18], [0, 16]]);
  const progress = defaultProgress();
  const result = applyGrandPrix(progress, { won: true, difficulty: 2, math: true });
  assert.equal(result.bonus, 10000);
  assert.equal(progress.trophies.length, 1);
  assert.ok(progress.achievements.includes("gp-win"));
  assert.ok(!progress.achievements.includes("comeback"));
  applyGrandPrix(progress, { won: true, difficulty: 2, math: true });
  assert.equal(progress.trophies.length, 1);
});

test("shop balance: pricier skins never raise top speed and fair race disables cheats", () => {
  const prices = skins.map((skin) => skin.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  for (const skin of skins) assert.equal(skin.skill?.topSpeed, undefined);
  for (const machine of machines) {
    const total = Object.values(machine.stars).reduce((sum, value) => sum + value, 0);
    assert.ok(total >= 15 && total <= 17, `${machine.id} star total ${total}`);
  }
  assert.equal(activeSkill("legend", true), null);
  assert.equal(activeSkill("cat", false).id, "cat");
});

test("ghost records at 20 Hz, interpolates poses and keeps only the faster run", async () => {
  const { createRecorder, recordFrame, finishGhost, ghostPose, loadGhost, saveGhost } = await import("../src/sim/ghost.js");
  const recorder = createRecorder();
  for (let step = 0; step <= 180; step++) {
    const time = step / 60;
    recordFrame(recorder, time, { x: time * 30, y: 1, z: 0, yaw: 0.5, balloon: false });
  }
  assert.ok(recorder.frames.length >= 60 && recorder.frames.length <= 62);
  const ghost = finishGhost(recorder, "town", 3, { skin: "normal" });
  const pose = ghostPose(ghost, 1.525);
  assert.ok(Math.abs(pose.x - 45.75) < 0.2);
  assert.equal(ghostPose(ghost, 99), null);
  const memory = new Map();
  const area = { getItem: (key) => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) };
  assert.equal(saveGhost(ghost, area), true);
  assert.equal(saveGhost({ ...ghost, time: 5 }, area), false);
  assert.equal(loadGhost("town", area).time, 3);
  assert.equal(loadGhost("snow", area), null);
  const broken = { getItem: () => "{bad json", setItem: () => { throw new Error("full"); } };
  assert.equal(loadGhost("town", broken), null);
  assert.equal(saveGhost(ghost, broken), false);
});

test("cosmetic skins survive purchase, save validation and re-equipping", () => {
  const progress = defaultProgress();
  progress.money = 8500;
  for (const id of ["shark", "frog", "bear", "bird", "witch"]) {
    assert.equal(buy(progress, "skin", id).ok, true);
    assert.equal(activeSkill(id, false), null);
    const saved = sanitizeProgress(JSON.parse(JSON.stringify(progress)));
    assert.equal(saved.equipped.skin, id);
    equip(saved, "skin", "normal");
    equip(saved, "skin", id);
    assert.equal(saved.equipped.skin, id);
  }
  assert.equal(progress.money, 0);
});
