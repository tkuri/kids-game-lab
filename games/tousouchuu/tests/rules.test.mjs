import test from "node:test";
import assert from "node:assert/strict";
import {
  createGame,
  step,
  player,
  capture,
  collectItem,
  updateInteractions,
  useSlot,
  canSee,
  calculateReward,
  simulate,
} from "../src/simulation.js";
import { createStage, canStand, lineClear } from "../src/stage.js";
import { findPath } from "../src/pathfinding.js";
import { ITEMS, ABILITIES, PACE, RUNNER_SPEED, DIFFICULTIES } from "../src/data.js";
const quiet = () => {
  const s = createGame({ seed: 7 });
  s.time = 20;
  for (const a of s.actors) {
    a.ai = false;
    a.buffs.barrier = 0;
  }
  return s;
};
test("deterministic seeded simulation and independent state", () => {
  const a = simulate({ seed: 41 }),
    b = simulate({ seed: 41 });
  assert.equal(a.winner, b.winner);
  assert.equal(a.time, b.time);
  assert.deepEqual(
    a.actors.map((a) => [a.x, a.y, a.status]),
    b.actors.map((a) => [a.x, a.y, a.status]),
  );
  assert.notDeepEqual(
    createGame({ seed: 1 }).mission,
    createGame({ seed: 3 }).mission,
  );
});
test("collision slides along walls and runner-only gaps route hunters around", () => {
  const s = quiet(),
    p = player(s);
  Object.assign(p, { x: 2.5, y: 3.5 });
  for (let i = 0; i < 45; i++) step(s, 0.05, { x: 1, y: 0.3 });
  assert.ok(p.x < 2.8);
  assert.ok(p.y > 3.9);
  assert.ok(canStand(s.stage, p.x, p.y, "runner"));
  assert.equal(canStand(s.stage, 10.5, 9.5, "runner"), true);
  assert.equal(canStand(s.stage, 10.5, 9.5, "hunter"), false);
  const from = { x: 9.5, y: 9.5 },
    to = { x: 11.5, y: 9.5 };
  assert.equal(findPath(s.stage, from, to, "runner").length, 1);
  assert.ok(findPath(s.stage, from, to, "hunter").length > 1);
});
test("all stage spawns and patrol targets are valid; paths stay traversable", () => {
  const stage = createStage();
  for (const role of ["runner", "hunter"])
    for (const pos of [...stage.spawns, ...stage.points, ...stage.goals])
      assert.ok(
        canStand(stage, pos.x, pos.y, role),
        `${role}: ${JSON.stringify(pos)}`,
      );
  for (const role of ["runner", "hunter"]) {
    const path = findPath(stage, stage.spawns[0], stage.spawns[2], role);
    assert.ok(path.length);
    let from = stage.spawns[0];
    for (const p of path) {
      assert.ok(lineClear(stage, from, p, role));
      from = p;
    }
  }
});
test("line of sight, grass, smoke and stealth conceal only unobserved enemies", () => {
  const s = quiet(),
    r = player(s),
    h = s.actors.find((a) => a.role === "hunter");
  Object.assign(h, { x: 2.5, y: 4.5 });
  Object.assign(r, { x: 7.5, y: 4.5 });
  assert.equal(canSee(s, h, r), false);
  Object.assign(h, { x: 6.5, y: 6.5 });
  Object.assign(r, { x: 8, y: 6.5 });
  assert.equal(canSee(s, h, r), true);
  Object.assign(h, { x: 5.5, y: 6.5 });
  assert.equal(canSee(s, h, r), false);
  Object.assign(h, { x: 12.5, y: 8.5 });
  Object.assign(r, { x: 15.5, y: 8.5 });
  assert.equal(canSee(s, h, r), true);
  s.smoke.push({ x: 14, y: 8.5, radius: 1, until: 30 });
  assert.equal(canSee(s, h, r), false);
});
test("capture loses items, barrier absorbs one tag, repeated capture has no extra first reward", () => {
  const s = quiet(),
    r = player(s),
    h = s.actors.find((a) => a.role === "hunter");
  r.items = ["dash", "freeze"];
  r.buffs.barrier = 100;
  assert.equal(capture(s, h, r), false);
  assert.equal(r.buffs.barrier, 0);
  s.time = 25;
  assert.equal(capture(s, h, r), true);
  assert.equal(r.status, "captured");
  assert.deepEqual(r.items, []);
  assert.equal(s.firstCaptures.length, 1);
  r.status = "active";
  r.buffs.invincible = 0;
  capture(s, h, r);
  assert.equal(s.firstCaptures.length, 1);
  s.mode = "hunter";
  s.winner = null;
  assert.equal(calculateReward(s), 50);
});
test("rescue takes six seconds, decays, multiple helpers / action / kit accelerate, 3s immunity", () => {
  const s = quiet(),
    r = player(s),
    h = s.actors.find((a) => a.role === "hunter"),
    helper = s.actors[1];
  Object.assign(r, { x: 8.5, y: 8.5 });
  Object.assign(h, { x: 30.5, y: 18.5 });
  capture(s, h, r);
  Object.assign(helper, { x: 8.8, y: 8.5 });
  updateInteractions(s, 3);
  assert.equal(r.rescue, 3);
  helper.x = 15.5;
  updateInteractions(s, 1);
  assert.ok(r.rescue < 3);
  Object.assign(helper, { x: 8.8, y: 8.5 });
  updateInteractions(s, 4);
  assert.equal(r.status, "active");
  assert.equal(r.buffs.invincible, s.time + 3);
  assert.equal(capture(s, h, r), false);
  s.time += 4;
  capture(s, h, r);
  helper.buffs.rescue = s.time + 20;
  updateInteractions(s, 2.5);
  assert.equal(r.status, "active");
});
test("item inventory capped at two; all eight items have usable effects", () => {
  const s = quiet(),
    p = player(s);
  p.items = [];
  const item = { type: "dash", active: true };
  assert.equal(collectItem(s, p, item), true);
  item.active = true;
  collectItem(s, p, item);
  item.active = true;
  assert.equal(collectItem(s, p, item), false);
  assert.equal(p.items.length, 2);
  for (const def of ITEMS) {
    const n = quiet(),
      a = player(n);
    a.items = [def.id];
    assert.equal(useSlot(n, a, 0), true, def.id);
    assert.equal(a.items.length, 0);
    assert.equal(a.used, 1);
  }
});
test("all hunter abilities enforce cooldown and frozen entities cannot teleport repeatedly", () => {
  for (const ability of ABILITIES) {
    const s = createGame({ mode: "hunter", abilities: [ability.id, "dash"] });
    s.time = 20;
    const p = player(s);
    assert.equal(useSlot(s, p, 0), true, ability.id);
    assert.equal(useSlot(s, p, 0), false);
    assert.equal(p.cooldowns[0], s.time + ability.cooldown);
    s.time += ability.cooldown;
    assert.equal(useSlot(s, p, 0), true);
  }
});
test("every required mission opens the gate, including truly simultaneous devices", () => {
  for (const type of [0, 1, 2]) {
    const s = quiet();
    s.mission.type = type;
    s.mission.open = false;
    const nodes = (s.mission.nodes =
      type === 2
        ? [
            { x: 8.5, y: 8.5, progress: 0, done: false },
            { x: 12.5, y: 8.5, progress: 0, done: false },
          ]
        : [{ x: 8.5, y: 8.5, progress: 0, done: false, key: true }]);
    Object.assign(s.actors[0], nodes[0]);
    if (type === 2) {
      updateInteractions(s, 3);
      assert.equal(s.mission.open, false);
      Object.assign(s.actors[1], nodes[1]);
    }
    updateInteractions(s, s.mission.required);
    assert.equal(s.mission.open, true, "type " + type);
  }
});

test("objectives are separated, operate in order, and group work cannot finish instantly", () => {
  for (let seed = 1; seed <= 50; seed++) {
    const s = createGame({ seed });
    const expected = s.mission.type === 2 ? 4 : 3;
    assert.equal(s.mission.nodes.length, expected);
    assert.ok(s.mission.required >= 20);
    for (const n of s.mission.nodes) {
      assert.ok(Math.hypot(n.x - player(s).x, n.y - player(s).y) >= 12);
      for (const other of s.mission.nodes) {
        if (other !== n)
          assert.ok(Math.hypot(n.x - other.x, n.y - other.y) >= 18);
      }
    }
    assert.ok(
      Math.hypot(
        s.stage.secret.x - player(s).x,
        s.stage.secret.y - player(s).y,
      ) > 20,
    );
  }
  const s = quiet();
  s.mission.type = 0;
  s.mission.nodes = [
    { x: 8.5, y: 8.5, progress: 0, done: false },
    { x: 12.5, y: 8.5, progress: 0, done: false },
  ];
  const runners = s.actors.filter((a) => a.role === "runner");
  for (const r of runners) Object.assign(r, s.mission.nodes[1]);
  updateInteractions(s, 2);
  assert.equal(
    s.mission.nodes[1].progress,
    0,
    "later devices wait for their turn",
  );
  for (const r of runners) Object.assign(r, s.mission.nodes[0]);
  updateInteractions(s, 2);
  assert.ok(s.mission.nodes[0].progress <= 2.6, "cooperative effort is capped");
  assert.equal(s.mission.open, false);
});
test("runner rewards require personal escape; hunter rewards are unique captures + victory × level", () => {
  const s = quiet();
  s.winner = "runner";
  player(s).status = "captured";
  assert.equal(calculateReward(s), 0);
  player(s).status = "escaped";
  player(s).rescues = 2;
  assert.equal(
    calculateReward(s),
    200 + Math.floor((s.duration + s.prep - s.time) * 2) + 150,
  );
  s.mode = "hunter";
  s.firstCaptures = [0, 1, 2];
  s.winner = "hunter";
  s.reason = "complete";
  assert.equal(calculateReward(s), 450);
  s.config = { ...s.config, multiplier: 5 };
  assert.equal(calculateReward(s), 2250);
});
test("time and all-captured endings; teammate escape still wins without personal reward", () => {
  const s = quiet();
  s.time = s.duration + s.prep;
  updateInteractions(s, 0.1);
  assert.equal(s.winner, "hunter");
  assert.equal(s.reason, "timeout");
  const n = quiet();
  n.mission.open = true;
  player(n).status = "captured";
  Object.assign(n.actors[1], n.goal);
  updateInteractions(n, 0.1);
  assert.equal(n.winner, "runner");
  assert.equal(calculateReward(n), 0);
});

test("the quicker tempo applies to everyone, and the player still outruns a plain hunter", () => {
  const s = quiet(),
    p = player(s);
  Object.assign(p, { x: 12.5, y: 8.5, personality: 3 });
  for (let i = 0; i < 60; i++) step(s, 1 / 30, { x: 1, y: 0 });
  // Two seconds along an open street, minus the short acceleration.
  const distance = p.x - 12.5;
  assert.ok(distance > RUNNER_SPEED * PACE * 1.8, `moved ${distance}`);
  assert.ok(distance > 2.12 * 2, "faster than the first release");
  for (const level of DIFFICULTIES) {
    assert.ok(level.hunterSpeed < RUNNER_SPEED);
  }
});
