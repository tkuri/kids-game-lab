import test from "node:test";
import assert from "node:assert/strict";
import { cleanName, displayName, MAX_NAME, DEFAULT_NAME, racerNames, RIVAL_NAMES } from "../src/sim/player-name.js";
import { defaultProgress, loadProgress } from "../src/sim/progress.js";
import { createRace, stepRace, standings } from "../src/sim/race.js";

test("names normalize Japanese, strip invisible controls and collapse spaces", () => {
  for (const raw of [undefined, null, 123, {}, [], true]) assert.equal(cleanName(raw), "");
  assert.equal(cleanName("  か\u3099　　タ 漢A1  "), "が タ 漢A1");
  assert.equal(cleanName("た\n\r\t\u0000\u0085ろ\u200b\u200c\u200e\u200f\u202a\u202e\u2066\u2069\ufeffう"), "たろう");
  assert.equal(cleanName("\u00ad\u034f\u061c\u180e\u2028\u2029\u2060"), "");
  assert.equal(cleanName("<b>x"), "<b>x");
  assert.equal(MAX_NAME, 8);
  assert.equal(DEFAULT_NAME, "あなた");
  assert.equal(displayName(cleanName("　 ")), "あなた");
  assert.equal(displayName("たろう"), "たろう");
});

test("the limit counts graphemes including joined emoji and combining marks", () => {
  assert.equal(cleanName("あいうえおかきくけ"), "あいうえおかきく");
  assert.equal(cleanName("あいうえおかき く"), "あいうえおかき");
  assert.equal(cleanName("🐱".repeat(9)), "🐱".repeat(8));
  for (const emoji of ["👨‍👩‍👧‍👦", "🏳️‍🌈", "👍🏽", "🇯🇵", "1️⃣"]) {
    assert.equal(cleanName(emoji.repeat(9)), emoji.repeat(8));
  }
  assert.equal(cleanName("e\u0301".repeat(9)), "é".repeat(8));
});

test("Array.from is the fallback when Segmenter is unavailable", () => {
  const segmenter = Intl.Segmenter;
  try {
    Intl.Segmenter = undefined;
    assert.equal(cleanName("🐱".repeat(9)), "🐱".repeat(8));
  } finally {
    Intl.Segmenter = segmenter;
  }
});

test("old saves and malformed player names load safely", () => {
  assert.equal(defaultProgress().playerName, "");
  for (const raw of [null, undefined, {}, { coins: 120 }, { playerName: null }, { playerName: 42 }, { playerName: {} }]) {
    assert.equal(loadProgress(raw).playerName, "");
  }
  assert.equal(loadProgress({ coins: 120 }).coins, 120);
  assert.equal(loadProgress({ playerName: "　か\u3099\n🐱　" }).playerName, "が🐱");
  assert.equal(loadProgress({ playerName: "あ".repeat(20) }).playerName, "あ".repeat(8));
});

test("only conflicting rivals change, including fallback exhaustion", () => {
  const rivals = RIVAL_NAMES.slice(0, 7);
  const names = racerNames("ぴょんた", rivals);
  assert.equal(names[0], "ぴょんた");
  assert.notEqual(names[1], "ぴょんた");
  assert.deepEqual(names.slice(2), rivals.slice(1));
  assert.equal(new Set(names).size, names.length);
  assert.deepEqual(racerNames("", rivals), ["あなた", ...rivals]);
  const crowded = racerNames("ぴょんた", [...RIVAL_NAMES, "らいばる1", "らいばる2", "ぴょんた"]);
  assert.equal(new Set(crowded).size, crowded.length);
  assert.equal(crowded.at(-3), "らいばる1");
  assert.equal(crowded.at(-2), "らいばる2");
});

test("GP assignments stay identical in every race and the points table", () => {
  const names = racerNames("ぴょんた", RIVAL_NAMES.slice(0, 7));
  for (const course of ["wakuwaku", "jungle", "savanna", "sweets"]) {
    const race = createRace({ names, playerName: "ぴょんた", course, seed: 4 });
    assert.deepEqual(race.racers.map((r) => r.name), names);
  }
  assert.equal(createRace().racers[0].name, "あなた");
  assert.equal(createRace({ playerName: "　たろう\n" }).racers[0].name, "たろう");
});

test("renaming consumes no extra randomness and cannot change a seeded result", () => {
  for (const gp of [false, true]) {
    const make = (playerName) => createRace({
      seed: 2,
      course: "savanna",
      playerAI: true,
      playerName,
      ...(gp ? { names: racerNames(playerName, RIVAL_NAMES.slice(0, 7)) } : {}),
    });
    const blank = make("");
    const collision = blank.racers[1].name;
    const named = make(collision);
    blank.waitAll = true;
    named.waitAll = true;
    const snapshot = (race) => JSON.parse(JSON.stringify(race.racers.map(({ name, ...racer }) => racer)));
    assert.deepEqual(snapshot(blank), snapshot(named));
    for (let frame = 0; frame < 160 * 60 && !blank.over; frame++) {
      stepRace(blank);
      stepRace(named);
    }
    assert.ok(blank.over);
    assert.ok(blank.racers.every((racer) => racer.finished));
    assert.deepEqual(snapshot(blank), snapshot(named));
    assert.deepEqual(standings(blank), standings(named));
    assert.equal(blank.rng.next(), named.rng.next());
  }
});
