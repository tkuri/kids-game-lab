import test from "node:test";
import assert from "node:assert/strict";
import { buildRegistry, checkRegistry } from "../scripts/build-registry.mjs";
test("generated registry matches game.json; template excluded; relative entries exist", async () => {
  await checkRegistry();
  const games = await buildRegistry();
  assert.ok(games.some((g) => g.id === "tousouchuu"));
  assert.ok(games.every((g) => g.entry && !g.id.startsWith("_")));
});
