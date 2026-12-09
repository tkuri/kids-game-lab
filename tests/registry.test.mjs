import test from "node:test";
import assert from "node:assert/strict";
import { buildRegistry, checkRegistry } from "../scripts/build-registry.mjs";
test("generated registry matches game.json; template excluded; relative entries exist", async () => {
  await checkRegistry();
  const games = await buildRegistry();
  assert.ok(games.some((g) => g.id === "tousouchuu"));
  assert.ok(games.every((g) => g.entry && !g.id.startsWith("_")));
});
test("every game shows a target grade (1-6) with a short note on the portal card", async () => {
  const games = await buildRegistry();
  for (const game of games) {
    assert.ok(Number.isInteger(game.age.minGrade), game.id);
    assert.ok(game.age.minGrade >= 1 && game.age.minGrade <= 6, game.id);
    assert.ok(game.age.note.length > 0 && game.age.note.length <= 24, game.id);
  }
});
