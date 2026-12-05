import test from "node:test";
import assert from "node:assert/strict";
import { measure } from "../../../scripts/balance.mjs";
import { createGame, step } from "../src/simulation.js";
test("AI vs AI: both modes × three levels × 8 seeds finish without persistent stalls", () => {
  const rows = measure({ seeds: 8, levels: [0, 2, 4] });
  console.table(rows);
  for (const row of rows) {
    assert.equal(row.undecided, 0);
    assert.ok(row.maxStuckSeconds < 10, JSON.stringify(row));
  }
  const runner = rows.filter((r) => r.mode === "runner"),
    hunter = rows.filter((r) => r.mode === "hunter");
  assert.ok(runner[0].runnerWins >= 4, "easy runners should win at least half");
  assert.ok(
    runner[2].hunterWins >= runner[0].hunterWins,
    "legend hunters stronger than easy",
  );
  assert.ok(
    hunter[2].runnerWins >= hunter[0].runnerWins,
    "hunter mode has stronger runners at legend",
  );
});
test("hunter memory never acquires a hidden player position without observation", () => {
  const s = createGame({ seed: 1, playerAI: false });
  s.time = 20;
  const p = s.actors[0],
    h = s.actors.find((a) => a.role === "hunter");
  Object.assign(p, { x: 4.5, y: 4.5 });
  Object.assign(h, { x: 31.5, y: 25.5 });
  for (let i = 0; i < 15; i++) step(s, 0.05);
  assert.ok(!h.memory.some((m) => m.id === p.id));
});
