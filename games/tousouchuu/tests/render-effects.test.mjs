import test from "node:test";
import assert from "node:assert/strict";
import { Effects } from "../src/render-effects.js";

test("visual bursts stay bounded and reuse their storage after expiring", () => {
  const effects = new Effects(24);
  const storage = [...effects.pool];
  for (let i = 0; i < 200; i++) {
    effects.emit("capture", 50, 70, 0, i, 18, false);
  }
  assert.equal(effects.pool.length, 24);
  assert.equal(effects.pool.filter((p) => p.life > 0).length, 24);
  effects.emit("rescue", 10, 20, 2, 5, 24, false);
  assert.ok(effects.pool.every((p, i) => p === storage[i] && p.born === 2));
  assert.ok(
    effects.pool.every((p) => Number.isFinite(p.vx) && Number.isFinite(p.vy)),
  );
});

test("rendering the same events repeatedly never repeats a burst", () => {
  const effects = new Effects(40);
  const state = {
    reason: "escape",
    goal: { x: 4, y: 5 },
    events: [{ id: 1, type: "capture", x: 2, y: 3, time: 0 }],
  };
  const project = (x, y) => ({ x, y });
  effects.update(state, project, false, 0);
  const active = effects.pool.filter((p) => p.life > 0).length;
  for (let i = 0; i < 100; i++) effects.update(state, project, false, 0.5);
  assert.equal(active, 18);
  assert.equal(effects.pool.filter((p) => p.life > 0).length, active);
  effects.reset();
  assert.ok(effects.pool.every((p) => p.life === 0));
  effects.update(state, project, true, 0);
  assert.equal(effects.pool.filter((p) => p.life > 0).length, 3);
});

test("dust emission respects simulation time, pause and reduced motion", () => {
  const effects = new Effects(24);
  const actor = { id: 0, x: 2, y: 3, vx: 4, vy: 1, status: "active" };
  const before = JSON.stringify(actor);
  const project = (x, y) => ({ x, y });
  for (let i = 0; i < 100; i++) effects.trail(actor, 1, project, false);
  assert.equal(effects.pool.filter((p) => p.life > 0).length, 1);
  effects.trail(actor, 1.2, project, true);
  assert.equal(effects.pool.filter((p) => p.life > 0).length, 1);
  assert.equal(JSON.stringify(actor), before);
});
