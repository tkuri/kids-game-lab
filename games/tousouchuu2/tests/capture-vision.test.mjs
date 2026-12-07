import test from "node:test";
import assert from "node:assert/strict";
import { captureActor, stepCapture, stepRescue } from "../src/sim/capture.js";
import { canSee, visibleToTeam, updateObservations } from "../src/sim/vision.js";
import { checkOutcome, createGame, stepGame } from "../src/sim/game.js";
import { fixture, pair, advance } from "./helpers.mjs";

test("capture requires range, uninterrupted windup and unobstructed sight", () => {
  const game = fixture();
  const { runner, hunter } = pair(game, 1.1);
  stepCapture(game, 1);
  assert.equal(runner.state, "free");
  hunter.x = runner.x + 0.7;
  stepCapture(game, 0.14);
  assert.equal(runner.state, "free");
  stepCapture(game, 0.01);
  assert.equal(runner.state, "caged");
  assert.equal(game.stats.captures, 1);
  assert.equal(hunter.stats.captures, 1);
  const blocked = fixture();
  const p = pair(blocked);
  blocked.world.stage.obstacles.push({
    shape: "roundRect",
    x: 5.35,
    y: 20,
    width: 0.1,
    height: 2,
    corner: 0,
  });
  stepCapture(blocked, 1);
  assert.equal(p.runner.state, "free");
});

function rescueFixture(count) {
  const game = fixture({ runnerCount: 4 });
  const { runner, hunter } = pair(game);
  runner.item = "shoes";
  captureActor(game, hunter, runner);
  hunter.x = 40;
  const helpers = game.actors.filter((actor) => actor.role === "runner" && actor !== runner);
  helpers.forEach((actor, index) =>
    Object.assign(actor, { x: index < count ? runner.x + 1 : 20, y: runner.y }),
  );
  return { game, runner, hunter, helpers, cage: game.cages[0] };
}

test("one helper takes 2.6s, two take 1.625s; departure decays progress", () => {
  for (const [count, duration] of [
    [1, 2.6],
    [2, 2.6 / 1.6],
    [3, 1.3],
  ]) {
    const { game, runner, cage } = rescueFixture(count);
    stepRescue(game, duration - 0.01);
    assert.equal(runner.state, "caged");
    stepRescue(game, 0.01);
    assert.equal(cage.open, true);
    assert.equal(runner.state, "free");
    assert.equal(runner.item, "shoes");
    assert.equal(runner.invulnT, 3);
  }
  const { game, helpers, cage } = rescueFixture(1);
  stepRescue(game, 1.3);
  assert.equal(cage.progress, 0.5);
  helpers[0].x = 40;
  stepRescue(game, 1);
  assert.equal(cage.progress, 0.25);
});

test("hammer rescue is immediate, consumes hammer, invulnerability prevents recapture", () => {
  const { game, runner, hunter, helpers } = rescueFixture(1);
  helpers[0].item = "hammer";
  stepRescue(game, 1 / 60);
  assert.equal(runner.state, "free");
  assert.equal(helpers[0].item, null);
  assert.equal(helpers[0].stats.rescues, 1);
  assert.equal(captureActor(game, hunter, runner), false);
});

test("cage flower pushes camping hunter out after 6s; fairy obeys difficulty", () => {
  const { game, hunter, cage } = rescueFixture(0);
  hunter.x = cage.x + 1;
  hunter.y = cage.y;
  stepRescue(game, 5.9);
  assert.equal(cage.flowerT, 0);
  stepRescue(game, 0.1);
  assert.ok(cage.flowerT > 0);
  assert.ok(Math.hypot(hunter.x - cage.x, hunter.y - cage.y) > 2.5);
  for (const [difficulty, seconds] of [
    ["nonbiri", 20],
    ["kantan", 28],
    ["futsuu", 40],
    ["mechamuzu", 100],
  ]) {
    const sample = rescueFixture(0);
    const reference = createGame({ difficulty });
    sample.game.difficulty = reference.difficulty;
    stepRescue(sample.game, seconds - 0.1);
    assert.equal(sample.runner.state, "caged");
    stepRescue(sample.game, 0.1);
    assert.equal(sample.runner.state === "free", difficulty !== "mechamuzu");
  }
});

test("all captured wins immediately, timer awards runner team, free mode never ends", () => {
  const game = fixture({ mode: "runner", durationSec: 1 });
  for (const runner of game.actors.filter((actor) => actor.role === "runner")) runner.state = "caged";
  game.timeLeft = 0;
  assert.equal(checkOutcome(game), "hunter");
  const timer = fixture({ mode: "runner", durationSec: 1 });
  advance(timer, 1);
  assert.equal(timer.outcome, "runner");
  const free = fixture();
  for (const actor of free.actors) actor.state = "caged";
  assert.equal(checkOutcome(free), null);
  assert.equal(free.timeLeft, null);
  const unlimited = fixture({ mode: "party", durationSec: 0 });
  advance(unlimited, 2);
  assert.equal(unlimited.outcome, null);
  assert.equal(unlimited.timeLeft, null);
});

test("sight checks radius, 240-degree front, short rear, walls, flowers and disguise", () => {
  const game = fixture();
  const { hunter, runner } = pair(game, 5);
  hunter.facing = Math.PI;
  assert.equal(canSee(game, hunter, runner), true);
  hunter.facing = 0;
  assert.equal(canSee(game, hunter, runner), false);
  hunter.x = runner.x + 2;
  assert.equal(canSee(game, hunter, runner), true);
  runner.state = "hidden";
  assert.equal(canSee(game, hunter, runner), false);
  hunter.x = runner.x + 1;
  assert.equal(canSee(game, hunter, runner), true);
  runner.state = "free";
  runner.transformT = 6;
  hunter.x = runner.x + 2.4;
  hunter.facing = Math.PI;
  assert.equal(canSee(game, hunter, runner), false);
  runner.vx = 1;
  assert.equal(canSee(game, hunter, runner), true);
  hunter.x = runner.x + 8;
  assert.equal(canSee(game, hunter, runner), false);
});

test("memory is a snapshot; unseen movement never updates it or current team arrows", () => {
  const game = fixture({ runnerCount: 1 });
  const { runner, hunter } = pair(game, 3);
  runner.facing = 0;
  updateObservations(game);
  assert.ok(visibleToTeam(game).has(hunter.id));
  const snapshot = { ...hunter.memory[runner.id] };
  runner.x = 45;
  game.time = 1;
  updateObservations(game);
  assert.deepEqual(hunter.memory[runner.id], snapshot);
  assert.equal(visibleToTeam(game).has(hunter.id), false);
  game.time = 21;
  updateObservations(game);
  assert.deepEqual(Object.keys(hunter.memory), []);
  assert.deepEqual(Object.keys(hunter.searchHint).sort(), ["angle", "time"]);
});

test("help is a rising-edge signal and pause preserves simulation time", () => {
  const { game, runner } = rescueFixture(0);
  stepGame(game, { action: true });
  assert.ok(runner.helpT > 0);
  assert.ok(game.events.some((event) => event.type === "help"));
  stepGame(game, { action: true });
  assert.ok(!game.events.some((event) => event.type === "help"));
  game.paused = true;
  const time = game.time;
  stepGame(game, {}, 0.5);
  assert.equal(game.time, time);
});
