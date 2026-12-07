import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { createGame, stepGame, DT } from "../src/sim/game.js";
import { rules } from "../src/data/difficulty.js";
import { fixture } from "./helpers.mjs";

test("simulation modules are independent of rendering, clock, random globals and previous games", async () => {
  const directory = new URL("../src/sim/", import.meta.url);
  const modules = (await readdir(directory)).filter((name) => name.endsWith(".js"));
  for (const name of modules) {
    const source = await readFile(new URL(name, directory), "utf8");
    assert.doesNotMatch(
      source,
      /\bMath\.random\s*\(|\b(?:Date|performance)\s*[.(]|\b(?:window|document|Canvas)\b/,
    );
    assert.doesNotMatch(source, /(?:from|import)\s*["'][^"']*(?:tousouchuu\/|keisan-race\/|shared\/storage)/);
  }
});

test("public actors and events expose animation, identity, HUD and coordinate fields", () => {
  const game = createGame();
  for (const actor of game.actors) {
    for (const key of [
      "id",
      "role",
      "character",
      "x",
      "y",
      "vx",
      "vy",
      "facing",
      "state",
      "timer",
      "speed01",
      "jumpZ",
      "reachT",
      "mood",
      "emote",
      "item",
      "barrierT",
      "invulnT",
    ])
      assert.ok(Object.hasOwn(actor, key), key);
  }
  stepGame(game, { action: true });
  const jump = game.events.find((event) => event.type === "jump");
  assert.ok(jump);
  assert.ok(Number.isFinite(jump.x) && Number.isFinite(jump.y));
  assert.equal(jump.actorId, game.playerId);
});

test("manual actions affect one player, held action does not repeat, invalid dt rejects", () => {
  const game = fixture();
  stepGame(game, { action: true });
  assert.ok(game.actors[0].hopT > 0);
  assert.equal(game.actors[1].hopT, 0);
  for (let frame = 0; frame < (rules.hopCooldown + 1) / DT; frame++) stepGame(game, { action: true });
  assert.equal(game.actors[0].hopT, 0);
  assert.throws(() => stepGame(game, {}, Infinity), RangeError);
  assert.throws(() => stepGame(game, {}, -1), RangeError);
});

test("candy stage uses common engine and chocolate slows both roles", () => {
  const game = fixture({ stageId: "candy", mode: "party", role: "hunter" });
  const player = game.actors.find((actor) => actor.player);
  Object.assign(player, { x: 17, y: 17 });
  for (let i = 0; i < 60; i++) stepGame(game, { moveX: 1 });
  assert.ok(Math.abs(player.vx - 4.6 * 1.08 * 0.65) < 0.01);
  assert.equal(game.world.stage.id, "candy");
});
