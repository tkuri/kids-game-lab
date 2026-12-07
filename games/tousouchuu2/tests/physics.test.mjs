import test from "node:test";
import assert from "node:assert/strict";
import { createRng, random } from "../src/sim/rng.js";
import { createGame, stepGame, DT } from "../src/sim/game.js";
import {
  moveActor,
  isWalkable,
  traversalLinks,
  beginTraversal,
  stepMechanisms,
  showBridge,
  stepWorld,
  safePoint,
} from "../src/sim/world.js";
import { findPath, navigationMap } from "../src/sim/nav.js";
import { shapeDistance, segmentHits } from "../src/sim/geometry.js";
import { stages } from "../src/data/stages.js";
import { fixture, advance, pair } from "./helpers.mjs";

test("seeded RNG reproduces string, zero and numeric seeds", () => {
  for (const seed of [0, 123, "おにごっこ"]) {
    const a = createRng(seed);
    const b = createRng(seed);
    const values = Array.from({ length: 100 }, () => random(a));
    assert.deepEqual(
      values,
      Array.from({ length: 100 }, () => random(b)),
    );
    assert.ok(values.every((n) => n >= 0 && n < 1));
    assert.equal(new Set(values).size, 100);
  }
});

test("fixed step is independent of caller frame size; subframe action is retained", () => {
  const a = fixture();
  const b = fixture();
  for (let i = 0; i < 120; i++) stepGame(a, { moveX: 0.4, moveY: -0.3 });
  for (let i = 0; i < 60; i++) stepGame(b, { moveX: 0.4, moveY: -0.3 }, DT * 2);
  assert.deepEqual(
    a.actors.map(({ x, y, vx, vy }) => ({ x, y, vx, vy })),
    b.actors.map(({ x, y, vx, vy }) => ({ x, y, vx, vy })),
  );
  stepGame(a, { action: true }, DT / 2);
  assert.equal(a.actors[0].hopT, 0);
  stepGame(a, { action: false }, DT / 2);
  assert.ok(a.actors[0].hopT > 0);
  assert.ok(a.events.some((event) => event.type === "jump"));
  stepGame(a);
  assert.ok(!a.events.some((event) => event.type === "jump"));
});

test("swept movement cannot cross a thin wall, round corner or stage boundary", () => {
  const game = fixture();
  game.world.stage.obstacles = [{ shape: "roundRect", x: 10, y: 20, width: 0.3, height: 10, corner: 0.1 }];
  const runner = game.actors[0];
  Object.assign(runner, { x: 5, y: 20 });
  moveActor(game.world, runner, 20, 0);
  assert.ok(runner.x <= 10 - 0.15 - runner.radius + 0.001);
  assert.ok(isWalkable(game.world, runner.x, runner.y, runner.radius));
  moveActor(game.world, runner, 0, -100);
  assert.ok(runner.y >= runner.radius);
  const rounded = { shape: "roundRect", x: 0, y: 0, width: 4, height: 4, corner: 1 };
  assert.ok(shapeDistance(2, 2, rounded) > 0);
  assert.equal(segmentHits({ x: -4, y: 0 }, { x: 4, y: 0 }, rounded), true);
  assert.equal(segmentHits({ x: -4, y: 3 }, { x: 4, y: 3 }, rounded), false);
});

test("analog movement preserves magnitude, diagonal speed and braking", () => {
  const half = fixture();
  const full = fixture();
  advance(half, 1, { moveX: 0.5 });
  advance(full, 1, { moveX: 1, moveY: 1 });
  assert.ok(Math.abs(Math.hypot(full.actors[0].vx, full.actors[0].vy) - 4.6) < 0.01);
  assert.ok(Math.abs(half.actors[0].vx - 2.3) < 0.01);
  advance(half, 0.8);
  assert.ok(Math.abs(half.actors[0].vx) < 0.001);
});

test("A* routes around walls with role-specific links and safe smooth segments", () => {
  const game = fixture();
  const from = { x: 21, y: 12.5 };
  const to = { x: 27, y: 12.5 };
  const runnerPath = findPath(game.world, "runner", from, to);
  const hunterPath = findPath(game.world, "hunter", from, to);
  assert.ok(runnerPath.some((node) => node.activate?.kind === "tunnel"));
  assert.ok(!hunterPath.some((node) => node.activate?.kind === "tunnel"));
  assert.ok(hunterPath.length >= 2);
  assert.equal(navigationMap(game.world, "runner").walkable.length, 97 * 69);
  for (const node of hunterPath) assert.ok(isWalkable(game.world, node.x, node.y, 0.45));
});

test("only runners traverse tunnels; bounce and slide land safely for both roles", () => {
  const game = fixture();
  const { runner, hunter } = pair(game);
  const tunnel = traversalLinks(game.world, "runner").find((link) => link.kind === "tunnel");
  assert.equal(
    traversalLinks(game.world, "hunter").some((link) => link.kind === "tunnel"),
    false,
  );
  assert.equal(beginTraversal(game, hunter, tunnel), false);
  assert.equal(beginTraversal(game, runner, tunnel), true);
  stepMechanisms(game, runner, 0.5);
  assert.equal(runner.x, tunnel.to.x);
  assert.equal(runner.travel, null);
  for (const role of ["runner", "hunter"]) {
    const actor = game.actors.find((candidate) => candidate.role === role);
    for (const kind of ["bounce", "slide"]) {
      actor.mechanismCooldown = 0;
      const link = traversalLinks(game.world, role).find((candidate) => candidate.kind === kind);
      actor.navLink = link;
      assert.equal(beginTraversal(game, actor, link), true);
      stepMechanisms(game, actor, link.duration);
      assert.ok(isWalkable(game.world, actor.x, actor.y, actor.radius));
    }
  }
});

test("both stage schemas include eight buds, mission points and drawable dimensions", () => {
  for (const stage of stages) {
    assert.equal(stage.buds.length, 8);
    assert.deepEqual([stage.width, stage.height], [48, 34]);
    for (const object of stage.decorations) {
      assert.ok(object.kind);
      assert.ok(object.radius > 0 || (object.width > 0 && object.height > 0));
    }
    const game = createGame({ stageId: stage.id });
    for (const actor of game.actors) assert.ok(isWalkable(game.world, actor.x, actor.y, actor.radius));
  }
});

test("closing bridge relocates actors and cages safely and invalidates navigation", () => {
  const game = fixture();
  showBridge(game.world, 1);
  assert.ok(isWalkable(game.world, 35, 10, 0.38));
  assert.equal(isWalkable(game.world, 35, 8, 0.38), false);
  Object.assign(game.actors[0], { x: 35, y: 10 });
  const revision = game.world.revision;
  stepWorld(game, 1);
  assert.ok(game.world.revision > revision);
  assert.ok(isWalkable(game.world, game.actors[0].x, game.actors[0].y, game.actors[0].radius));
});

test("offstage retreat and landing inside a low bed recover onto safe ground", () => {
  const game = fixture();
  const point = safePoint(game.world, { x: 100000, y: -100000 });
  assert.ok(isWalkable(game.world, point.x, point.y));
  Object.assign(game.actors[0], { x: 19, y: 10, hopT: 0 });
  stepGame(game);
  assert.ok(isWalkable(game.world, game.actors[0].x, game.actors[0].y, game.actors[0].radius));
});
