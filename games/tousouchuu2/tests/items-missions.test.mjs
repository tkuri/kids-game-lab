import test from "node:test";
import assert from "node:assert/strict";
import { useItem, hitHunter, stepItems, dropItem } from "../src/sim/items.js";
import { stepActorTimers } from "../src/sim/actors.js";
import { stepCapture } from "../src/sim/capture.js";
import { startMission, stepMissions, finishMission, startHunterMission } from "../src/sim/missions.js";
import { startEvent, endEvent } from "../src/sim/events.js";
import { isWalkable } from "../src/sim/world.js";
import { createGame, stepGame } from "../src/sim/game.js";
import { fixture, pair, advance } from "./helpers.mjs";

test("ball hits a visible hunter, follows gently and cannot hit through walls", () => {
  const game = fixture({ runnerCount: 1 });
  const { runner, hunter } = pair(game, 2);
  runner.item = "ball";
  useItem(game, runner);
  for (let i = 0; i < 30; i++) stepItems(game, 1 / 60);
  assert.equal(hunter.state, "floating");
  assert.ok(hunter.stunT > 0);
  const blocked = fixture({ runnerCount: 1 });
  const p = pair(blocked, 2);
  blocked.world.stage.obstacles.push({ shape: "roundRect", x: 6, y: 20, width: 0.2, height: 4, corner: 0 });
  p.runner.item = "ball";
  useItem(blocked, p.runner);
  assert.equal(blocked.projectiles[0].targetId, null);
  for (let i = 0; i < 50; i++) stepItems(blocked, 1 / 60);
  assert.equal(p.hunter.stunT, 0);
  assert.ok(p.runner.item === "ball" || blocked.items.some((item) => item.kind === "ball" && !item.budId));
});

test("wand respects range and obstruction, and hunters get 2s item immunity after effects", () => {
  const game = fixture();
  const { runner, hunter } = pair(game, 3);
  runner.item = "wand";
  useItem(game, runner);
  assert.equal(hunter.state, "sleeping");
  assert.equal(hunter.stunT, 3.2);
  stepActorTimers(hunter, 3.2);
  assert.equal(hunter.itemGuardT, 2);
  assert.equal(hitHunter(game, hunter, "floating", 2.8, runner.id), false);
  stepActorTimers(hunter, 2);
  assert.equal(hitHunter(game, hunter, "floating", 2.8, runner.id), true);
});

test("wand covers the full circle, while a wall still blocks its wave", () => {
  for (const blocked of [false, true]) {
    const game = fixture();
    const { runner, hunter } = pair(game, 3);
    runner.facing = Math.PI;
    if (blocked)
      game.world.stage.obstacles.push({
        shape: "roundRect",
        x: 6.5,
        y: 20,
        width: 0.2,
        height: 3,
        corner: 0,
      });
    runner.item = "wand";
    useItem(game, runner);
    assert.equal(hunter.stunT > 0, !blocked);
  }
});

for (const [kind, timer, seconds] of [
  ["shoes", "boostT", 5],
  ["barrier", "barrierT", 20],
  ["cookie", "transformT", 6],
]) {
  test(`${kind} consumes one item, sets its timer and expires`, () => {
    const game = fixture();
    const runner = game.actors[0];
    runner.item = kind;
    assert.equal(useItem(game, runner), true);
    assert.equal(runner.item, null);
    assert.equal(runner[timer], seconds);
    stepActorTimers(runner, seconds);
    assert.equal(runner[timer], 0);
  });
}

test("barrier absorbs exactly one touch and grants short separation", () => {
  const game = fixture();
  const { runner, hunter } = pair(game);
  runner.item = "barrier";
  useItem(game, runner);
  stepCapture(game, 0.15);
  assert.equal(runner.state, "free");
  assert.equal(runner.barrierT, 0);
  assert.ok(hunter.stunT > 0);
  assert.ok(runner.invulnT > 0);
});

test("decoy is an observable doll lasting 5s, hammer is reserved for automatic rescue", () => {
  const game = fixture();
  const runner = game.actors[0];
  runner.item = "decoy";
  useItem(game, runner);
  assert.equal(game.projectiles[0].kind, "decoy");
  assert.equal(game.projectiles[0].lifeT, 5);
  stepItems(game, 5);
  assert.equal(game.projectiles.length, 0);
  runner.item = "hammer";
  assert.equal(useItem(game, runner), false);
  assert.equal(runner.item, "hammer");
});

test("buds respect simultaneous cap and eight-second respawn", () => {
  const game = fixture({ runnerCount: 1 });
  assert.equal(game.items.length, 4);
  const original = game.items[0];
  const bud = game.buds.find((candidate) => candidate.id === original.budId);
  const runner = game.actors[0];
  Object.assign(runner, { x: original.x, y: original.y });
  stepItems(game, 1 / 60);
  assert.ok(runner.item);
  assert.equal(bud.cooldown, 8);
  assert.equal(game.items.length, 4);
  assert.ok(!game.items.some((item) => item.budId === bud.id));
  stepItems(game, 7.9);
  assert.ok(bud.cooldown > 0);
  const custom = dropItem(game, { x: 10, y: 9 }, "shoes");
  assert.ok(isWalkable(game.world, custom.x, custom.y, 0.25));
});

test("mission success, failure, cooldown and no immediate repeats", () => {
  const game = fixture();
  game.config.missions = true;
  startMission(game, "switches");
  for (const target of game.runnerMission.targets) {
    Object.assign(game.actors[0], { x: target.x, y: target.y });
    stepMissions(game, 1 / 60);
  }
  assert.equal(game.runnerMission.status, "success");
  assert.equal(game.world.gateOpen, true);
  assert.equal(game.stats.missionsSucceeded, 1);
  const previous = game.runnerMission.id;
  game.time = game.nextMissionT - 0.01;
  stepMissions(game, 0.01);
  assert.equal(game.runnerMission.id, previous);
  game.time = game.nextMissionT;
  stepMissions(game, 0.01);
  assert.notEqual(game.runnerMission.id, previous);
  game.runnerMission.timeLeft = 0.01;
  stepMissions(game, 0.02);
  assert.equal(game.runnerMission.status, "failed");
  assert.equal(game.hunterBoostT, 10);
});

test("flower and gather accumulate the specified team time and confer rewards", () => {
  const game = fixture();
  game.config.missions = true;
  for (const id of ["flower", "gather"]) {
    startMission(game, id);
    const target = game.runnerMission.targets[0];
    for (const runner of game.actors.filter((actor) => actor.role === "runner"))
      Object.assign(runner, { x: target.x, y: target.y });
    stepMissions(game, id === "flower" ? 2 : 3);
    assert.equal(game.runnerMission.status, "success");
    if (id === "gather") assert.equal(game.actors[0].barrierT, 20);
  }
});

test("drops travel separately from inventory, deliver to pond, and show bridge", () => {
  const game = fixture();
  game.config.missions = true;
  const runner = game.actors[0];
  runner.item = "hammer";
  startMission(game, "drops");
  for (const target of game.runnerMission.targets) {
    Object.assign(runner, { x: target.x, y: target.y });
    stepMissions(game, 0.01);
    assert.equal(target.carrierId, runner.id);
    assert.equal(runner.item, "hammer");
    Object.assign(runner, game.world.stage.missionPoints.delivery[0]);
    stepMissions(game, 0.01);
    assert.equal(target.done, true);
  }
  assert.equal(game.runnerMission.status, "success");
  assert.equal(game.world.bridgeT, 60);
});

test("hunter missions track capture, dodge, cooperation and prevention separately", () => {
  const game = fixture({ mode: "hunter", hunterCount: 2 });
  game.config.missions = true;
  startMission(game, "stars");
  startHunterMission(game, "catch");
  assert.equal(game.mission.timeLeft, 30);
  game.stats.captures++;
  stepMissions(game, 0.1);
  assert.equal(game.mission.status, "success");
  startHunterMission(game, "dodge");
  game.stats.dodges += 2;
  stepMissions(game, 0.1);
  assert.equal(game.mission.status, "success");
  startHunterMission(game, "together");
  game.stats.captureLog.push(
    { hunterId: "hunter0", time: game.time },
    { hunterId: "hunter1", time: game.time },
  );
  stepMissions(game, 0.1);
  assert.equal(game.mission.status, "success");
  startHunterMission(game, "stop");
  finishMission(game, false);
  stepMissions(game, 0.1);
  assert.equal(game.mission.status, "success");
});

test("party-only events change team temporarily and restore it; events off stays off", () => {
  const game = fixture({ mode: "party", hunterCount: 2 });
  const count = game.actors.length;
  startEvent(game, "moreHunters");
  assert.equal(game.actors.length, count + 1);
  endEvent(game);
  assert.equal(game.actors.length, count);
  startEvent(game, "lessHunters");
  assert.ok(game.actors.some((actor) => actor.inactive));
  endEvent(game);
  assert.ok(game.actors.every((actor) => !actor.inactive));
  advance(game, 51);
  assert.equal(game.event, null);
  const party = createGame({ mode: "party", events: true });
  party.nextEventT = 0;
  stepGame(party);
  assert.ok(party.event);
});
