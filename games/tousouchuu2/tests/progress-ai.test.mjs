import test from "node:test";
import assert from "node:assert/strict";
import { defaultProgress, validateProgress, purchase, equip, applyResult } from "../src/sim/progress.js";
import { calculateRewards, gameSummary } from "../src/sim/rewards.js";
import { createGame, simulate, stepGame } from "../src/sim/game.js";
import { hunterInput } from "../src/sim/hunter-ai.js";
import { runnerInput } from "../src/sim/runner-ai.js";
import { fixture, pair } from "./helpers.mjs";

test("damaged progress yields usable defaults and filters invalid values", () => {
  for (const raw of [undefined, null, [], "{broken", "null", { version: 99 }])
    assert.deepEqual(validateProgress(raw), defaultProgress());
  const raw = {
    version: 1,
    stars: -7,
    unlocked: ["mint", "bogus", "mint"],
    totals: { rescues: NaN, wins: Infinity },
    selected: { hunter: "mint" },
    settings: { lastConfig: { difficulty: "constructor", runnerCount: NaN } },
  };
  const cleaned = validateProgress(raw);
  assert.equal(cleaned.stars, 0);
  assert.equal(cleaned.unlocked.filter((id) => id === "mint").length, 1);
  assert.ok(!cleaned.unlocked.includes("bogus"));
  assert.equal(cleaned.selected.hunter, "gurasan");
  assert.equal(cleaned.settings.lastConfig.difficulty, "futsuu");
  assert.equal(cleaned.totals.rescues, 0);
});

test("purchase/equip are pure, reject duplicates and insufficient stars", () => {
  const progress = defaultProgress();
  progress.stars = 100;
  const bought = purchase(progress, "mint");
  assert.equal(bought.ok, true);
  assert.equal(bought.progress.stars, 20);
  assert.equal(progress.stars, 100);
  assert.ok(!progress.unlocked.includes("mint"));
  assert.equal(purchase(bought.progress, "mint").reason, "owned");
  assert.equal(purchase(bought.progress, "hoshi").reason, "stars");
  assert.equal(purchase(progress, "__proto__").reason, "unknown");
  assert.equal(equip(bought.progress, "mint").progress.selected.runner, "mint");
  assert.equal(equip(progress, "mint").ok, false);
});

test("stars have exact breakdown, achievements unlock and free play earns no stars", () => {
  const summary = {
    mode: "runner",
    completed: true,
    role: "runner",
    outcome: "runner",
    escaped: true,
    rescues: 2,
    missions: 1,
    captures: 0,
    hunterMissions: 0,
  };
  assert.deepEqual(calculateRewards(summary), {
    participation: 10,
    victory: 25,
    escape: 10,
    rescue: 10,
    mission: 6,
    capture: 0,
    hunterMission: 0,
    total: 61,
  });
  const result = applyResult(defaultProgress(), summary);
  assert.equal(result.progress.stars, 61);
  assert.ok(result.newAchievements.includes("firstRescue"));
  assert.ok(result.newUnlocks.includes("hat:flowers"));
  assert.equal(calculateRewards({ ...summary, mode: "free" }).total, 0);
});

test("AI decisions cannot use changes in unseen opponent positions", () => {
  for (const role of ["runner", "hunter"]) {
    const a = fixture({ seed: 99 });
    const b = fixture({ seed: 99 });
    const actorA = a.actors.find((actor) => actor.role === role);
    const actorB = b.actors.find((actor) => actor.role === role);
    const unseen = b.actors.find((actor) => actor.role !== role);
    unseen.x = 46;
    unseen.y = 2;
    a.teamMemory = {};
    b.teamMemory = {};
    actorA.observed = [];
    actorB.observed = [];
    actorA.memory = {};
    actorB.memory = {};
    const controller = role === "runner" ? runnerInput : hunterInput;
    const inputA = controller(a, actorA, 1 / 60);
    const inputB = controller(b, actorB, 1 / 60);
    assert.deepEqual(inputA, inputB);
    assert.deepEqual(actorA.aiState, actorB.aiState);
  }
});

test("hunter teammate chooses a visible rescue threat over a visible invulnerable runner", () => {
  const game = fixture({ mode: "hunter" });
  const hunter = game.actors.find((actor) => actor.role === "hunter");
  const [rescued, helper] = game.actors.filter((actor) => actor.role === "runner");
  Object.assign(hunter, { x: 18, y: 17 });
  hunter.observed = [
    { id: rescued.id, x: 19, y: 17, vx: 0, vy: 0, invulnT: 2, time: 0 },
    { id: helper.id, x: 21, y: 17, vx: 0, vy: 0, invulnT: 0, time: 0 },
  ];
  hunterInput(game, hunter, 1 / 60);
  assert.equal(hunter.aiState.targetId, helper.id);
});

test("hunter only covers its own public cage briefly and does not inspect unseen positions", () => {
  const games = [fixture({ mode: "hunter" }), fixture({ mode: "hunter" })];
  for (const [index, game] of games.entries()) {
    const hunter = game.actors.find((actor) => actor.role === "hunter");
    const prisoner = game.actors.find((actor) => actor.role === "runner");
    game.time = 1;
    Object.assign(hunter, { x: 19, y: 17, facing: 0, observed: [], memory: {} });
    Object.assign(prisoner, { state: "caged", x: 18, y: 17 });
    const unseen = game.actors.find((actor) => actor.role === "runner" && actor !== prisoner);
    unseen.x = index ? 45 : 3;
    game.stats.captureLog.push({ hunterId: hunter.id, runnerId: prisoner.id, time: 0 });
    game.cages.push({ actorId: prisoner.id, x: 18, y: 17, open: false, age: 1 });
    hunterInput(game, hunter, 1 / 60);
    assert.equal(hunter.aiState.task, "guard");
  }
  assert.deepEqual(games[0].actors.at(-1).aiState, games[1].actors.at(-1).aiState);
  const hunter = games[0].actors.find((actor) => actor.role === "hunter");
  games[0].time = 6;
  hunterInput(games[0], hunter, 1 / 60);
  assert.notEqual(hunter.aiState.task, "guard");
});

test("same seed gives identical entire match state", () => {
  const a = createGame({ seed: 71, autoplay: true, durationSec: 5 });
  const b = createGame({ seed: 71, autoplay: true, durationSec: 5 });
  for (let frame = 0; frame < 300; frame++) {
    stepGame(a);
    stepGame(b);
  }
  const snapshot = (game) => ({
    actors: game.actors,
    stats: game.stats,
    mission: game.mission,
    outcome: game.outcome,
    rng: game.rng,
    items: game.items,
  });
  assert.deepEqual(snapshot(a), snapshot(b));
});

for (const mode of ["runner", "hunter"]) {
  test(`60-second seeded ${mode} match has captures, rescues and moving AI`, () => {
    const game = simulate({ seed: 2, mode, durationSec: 60, events: false });
    assert.ok(game.time <= 60);
    assert.ok(["runner", "hunter"].includes(game.outcome));
    assert.ok(game.stats.captures > 0);
    assert.ok(game.stats.rescues > 0);
    assert.ok(game.stats.stalls <= 5);
    for (const actor of game.actors) {
      assert.ok(Number.isFinite(actor.x) && Number.isFinite(actor.y));
      assert.ok(actor.stats.distance > 3);
    }
    assert.equal(gameSummary(game).completed, true);
  });
}

test("free mode has no hunters by default, missions optional; party permits either role", () => {
  const free = createGame({ mode: "free" });
  assert.equal(free.timeLeft, null);
  assert.equal(free.config.missions, false);
  assert.equal(
    free.actors.some((actor) => actor.role === "hunter"),
    false,
  );
  for (const role of ["runner", "hunter"]) {
    const party = createGame({ mode: "party", role });
    assert.equal(party.actors.find((actor) => actor.player).role, role);
  }
});
