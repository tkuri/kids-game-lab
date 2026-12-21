import test from "node:test";
import assert from "node:assert/strict";
import { runners, hunters } from "../src/data/characters.js";
import { createGame } from "../src/sim/game.js";
import { cleanName, defaultProgress, displayName, validateProgress } from "../src/sim/progress.js";
import { nameField, nameHTML } from "../src/ui/names.js";
import { plazaActors } from "../src/ui/plaza.js";

test("version 1 saves gain names and a free stitched runner", () => {
  const p = validateProgress({ version: 1, unlocked: ["mint"] });
  assert.deepEqual(p.names, {});
  assert.equal(p.version, 1);
  assert.equal(runners.length, 7);
  const mu = runners[runners.findIndex((c) => c.id === "poron") + 1];
  assert.equal(mu.id, "muuchan");
  assert.equal(mu.name, "むーちゃん");
  assert.ok(!mu.price && p.unlocked.includes(mu.id) && p.unlocked.includes("mint"));
  assert.equal(displayName(mu, p), mu.name);
  assert.equal(nameField(runners.find((c) => c.id === "hoshi"), p), "");
});

test("only known own keys and clean graphemes survive", () => {
  assert.equal(cleanName("  あ\u0000\n\u200b\u202e 　い  "), "あ い");
  assert.equal(cleanName("1234567か\u3099🍎"), "1234567か\u3099");
  assert.equal(cleanName("1234567🍎い"), "1234567🍎");
  const names = JSON.parse('{"__proto__":"x","constructor":"x","toString":"x","piko":1,"unknown":"x","poron":" ","muuchan":" む " }');
  Object.setPrototypeOf(names, { fuwari: "x" });
  const p = validateProgress({ version: 1, names });
  assert.deepEqual(p.names, { muuchan: "む" });
  assert.equal(displayName(runners[4], p), "む");
});

test("text and attributes escape markup and quotes", () => {
  const p = defaultProgress();
  p.names.piko = `<b>"'&`;
  const escaped = "&lt;b&gt;&quot;&#39;&amp;";
  assert.equal(nameHTML(runners[0], p), escaped);
  assert.ok(nameField(runners[0], p).includes(`value="${escaped}"`));
});

test("free teammates rotate without repeating the player or changing randomness", () => {
  for (const character of [...runners, ...hunters]) {
    const { role: mode, id: playerCharacter } = character;
    const options = { mode, playerCharacter, runnerCount: 7, hunterCount: 4, seed: 17 };
    const game = createGame(options);
    const pool = (mode === "runner" ? runners : hunters).filter((c) => !c.price && c !== character);
    const team = game.actors.filter((a) => a.role === mode);
    assert.equal(team[0].character.id, playerCharacter);
    team.slice(1).forEach((a, i) => assert.equal(a.character.id, pool[i % pool.length].id));
    const other = createGame({ ...options, playerCharacter: pool[0].id });
    assert.equal(game.rng.state, other.rng.state);
    assert.deepEqual(game.actors.map((a) => a.animPhase), other.actors.map((a) => a.animPhase));
    const p = defaultProgress();
    p.selected[mode] = playerCharacter;
    const park = plazaActors(p);
    assert.equal(new Set(park.map((a) => a.character.id)).size, 6);
    assert.ok(park.some((a) => a.character.id === "muuchan"));
    assert.equal(park[2].role, "runner");
    assert.equal(park[5].role, "hunter");
  }
});
