import test from "node:test";
import assert from "node:assert/strict";
import {
  defaults,
  buySkin,
  completeMatch,
  loadProgress,
} from "../src/progress.js";
import { createGame, player } from "../src/simulation.js";
test("cosmetic purchases spend exactly once, cannot buy achievement skins, and never affect simulation", () => {
  const p = defaults();
  p.coins = 200;
  assert.equal(buySkin(p, "runner", "ninja"), true);
  assert.equal(p.coins, 20);
  assert.equal(p.equipped.runner, "ninja");
  assert.equal(buySkin(p, "runner", "ninja"), true);
  assert.equal(p.coins, 20);
  assert.equal(buySkin(p, "runner", "ghost"), false);
  assert.equal(buySkin(p, "runner", "dino"), false);
  const a = createGame({ seed: 18 }),
    b = createGame({ seed: 18 });
  assert.deepEqual(a.actors, b.actors);
});
test("match records, personal rewards, achievements and unlocks survive blocked storage", () => {
  const p = defaults(),
    s = createGame({ seed: 18 });
  s.phase = "result";
  s.winner = "runner";
  s.reason = "escape";
  player(s).status = "escaped";
  const result = completeMatch(p, s);
  assert.ok(result.reward > 0);
  assert.equal(p.records.runner.matches, 1);
  assert.equal(p.records.runner.wins, 1);
  assert.equal(p.records.hunter.matches, 0);
  assert.ok(p.owned.includes("runner:gold"));
  assert.ok(p.owned.includes("runner:ghost"));
  assert.ok(p.achievements.includes("no-items"));
  assert.equal(result.saved, false);
  const lost = createGame({ seed: 18 });
  lost.winner = "runner";
  player(lost).status = "captured";
  const before = p.coins;
  assert.equal(completeMatch(p, lost).reward, 0);
  assert.equal(p.coins, before);
  assert.equal(p.records.runner.wins, 2);
});
test("malformed or unavailable localStorage falls back to validated defaults", () => {
  assert.deepEqual(loadProgress(), defaults());
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: () =>
        JSON.stringify({
          coins: -10,
          equipped: { runner: "unknown" },
          achievements: 42,
          records: { runner: { matches: NaN } },
          settings: { volume: 99 },
        }),
      setItem: () => {
        throw new Error("blocked");
      },
    },
  });
  const p = loadProgress();
  assert.equal(p.coins, 0);
  assert.equal(p.settings.volume, 1);
  assert.equal(p.equipped.runner, "default");
  assert.equal(p.records.runner.matches, 0);
  delete globalThis.localStorage;
});
