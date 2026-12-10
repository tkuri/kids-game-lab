import test from "node:test";
import assert from "node:assert/strict";
import { defaultProgress, loadProgress, applyResult, buy, equip, animalUnlocked, SHOP } from "../src/sim/progress.js";

const stats = (extra = {}) => ({ falls: 0, eats: 0, sleeps: 0, shortcuts: [], shortcutAnimals: [], maxSleepAtOnce: 0, worstRank: 1, ...extra });

test("old or broken saves still load with defaults", () => {
  assert.equal(loadProgress(null).coins, 0);
  const p = loadProgress({ coins: 120.7, owned: ["hat:cap", 3], settings: { sound: false }, equipped: { cat: { hat: "cap" } } });
  assert.equal(p.coins, 120);
  assert.deepEqual(p.owned, ["hat:cap"]);
  assert.equal(p.settings.sound, false);
  assert.equal(p.settings.music, 0.5);
  assert.equal(p.equipped.cat.hat, "cap");
  assert.equal(p.equipped.cat.color, "base");
});

test("coins follow the finishing place and bonuses", () => {
  const p = defaultProgress();
  const first = applyResult(p, { mode: "race", course: "wakuwaku", difficulty: "futsuu", animal: "cat", place: 1, racers: 8, time: 70, finished: true, stats: stats({ shortcuts: ["きのぼり ルート"], shortcutAnimals: ["cat"] }) });
  assert.equal(first.coins, 500 + 100 + 50);
  assert.ok(first.unlocked.includes("firstWin"));
  assert.ok(first.unlocked.includes("catShortcut"));
  const eighth = applyResult(p, { mode: "race", course: "wakuwaku", difficulty: "futsuu", animal: "cat", place: 8, racers: 8, time: 90, finished: true, stats: stats({ falls: 2 }) });
  assert.equal(eighth.coins, 50);
  assert.equal(p.coins, 700);
  assert.equal(p.records.wakuwaku.cat.bestPlace, 1);
  assert.equal(p.records.wakuwaku.cat.bestTime, 70);
});

test("time attack keeps the best time per course and animal", () => {
  const p = defaultProgress();
  applyResult(p, { mode: "time", course: "jungle", difficulty: "futsuu", animal: "dog", place: 1, racers: 1, time: 80, finished: true, stats: stats() });
  const better = applyResult(p, { mode: "time", course: "jungle", difficulty: "futsuu", animal: "dog", place: 1, racers: 1, time: 75, finished: true, stats: stats() });
  assert.equal(p.timeRecords.jungle.dog, 75);
  assert.ok(better.newRecord);
  applyResult(p, { mode: "time", course: "jungle", difficulty: "futsuu", animal: "dog", place: 1, racers: 1, time: 90, finished: true, stats: stats() });
  assert.equal(p.timeRecords.jungle.dog, 75);
});

test("shop: buy needs coins, items are owned once, equip needs ownership", () => {
  const p = defaultProgress();
  assert.equal(buy(p, "hat:crown").ok, false);
  p.coins = 5000;
  assert.equal(buy(p, "hat:crown").ok, true);
  assert.equal(buy(p, "hat:crown").ok, false);
  assert.equal(p.coins, 3000);
  assert.equal(equip(p, "rabbit", "hat", "crown"), true);
  assert.equal(equip(p, "rabbit", "hat", "tophat"), false);
  assert.equal(p.equipped.rabbit.hat, "crown");
  assert.equal(animalUnlocked(p, "squirrel"), false);
  assert.equal(buy(p, "animal:squirrel").ok, false);
  p.coins = 4000;
  assert.equal(buy(p, "animal:squirrel").ok, true);
  assert.equal(animalUnlocked(p, "squirrel"), true);
});

test("shop prices are positive and ids unique", () => {
  const ids = new Set(SHOP.map((s) => s.id));
  assert.equal(ids.size, SHOP.length);
  assert.ok(SHOP.every((s) => s.price > 0));
});
