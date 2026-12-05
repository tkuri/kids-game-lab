import test from "node:test";
import assert from "node:assert/strict";
import { generateProblem } from "../src/sim/math.js";
import { seededRandom } from "../src/sim/rng.js";
import { createRace, stepRace, simulate } from "../src/sim/race.js";
import { toWorld } from "../src/sim/track.js";
import { hitKart, rollItem, updateItems, useItem } from "../src/sim/items.js";
import { items } from "../src/data/items.js";

test("all six math levels have valid ranges, correct arithmetic and positive distinct distractors", () => {
  for (let level = 1; level <= 6; level++) {
    const random = seededRandom(level);
    let left = 0;
    const kinds = new Set();
    for (let i = 0; i < 2000; i++) {
      const p = generateProblem(random, { level });
      kinds.add(p.operation);
      const numeric = (text) => text.includes("/") ? text.split("/").map(Number).reduce((a, b) => a / b) : Number(text);
      assert.ok(numeric(p.wrong) > 0);
      assert.notEqual(numeric(p.wrong), p.value);
      assert.ok(Math.abs(numeric(p.answer) - p.value) < 1e-10);
      assert.equal(p.choices[p.correctSide < 0 ? 0 : 1], p.answer);
      left += p.correctSide === -1;
      const [a, b, c] = p.operands;
      if (level === 1) assert.ok(a <= 10 && b <= 10 && p.value >= 0 && p.value <= 10);
      if (level === 2) assert.ok(a >= 10 && a <= 99 && b >= 10 && b <= 99);
      if (level === 3) assert.ok(a >= 1 && a <= 9 && b >= 1 && b <= 9);
      if (p.operation === "add" || p.operation === "decimal") assert.ok(Math.abs(p.value - (a + b)) < 1e-10);
      if (p.operation === "subtract") assert.equal(p.value, a - b);
      if (p.operation === "times") assert.equal(p.value, a * b);
      if (p.operation === "divide") assert.equal(p.value, a / b);
      if (p.operation === "mixed") assert.equal(p.value, p.text.includes("×") ? a * b + c : a - b / c);
      if (p.operation === "fraction") assert.equal(p.value, (a + b) / c);
      if (p.operation === "missing") assert.equal(p.value + a, b);
    }
    assert.ok(left > 800 && left < 1200, `level ${level}: left ${left}`);
    if (level === 6) assert.deepEqual([...kinds].sort(), ["decimal", "fraction", "missing"]);
  }
});

test("practice restricts operations and the selected times table; seeds reproduce problems", () => {
  const random = seededRandom(42);
  for (const practice of ["add", "subtract", "times", "divide"]) {
    for (let i = 0; i < 100; i++) {
      const p = generateProblem(random, { level: "practice", practice, table: 7 });
      assert.equal(p.operation, practice);
      if (practice === "times") assert.equal(p.operands[0], 7);
    }
  }
  const a = seededRandom(92);
  const b = seededRandom(92);
  for (let i = 0; i < 40; i++) assert.deepEqual(generateProblem(a, { level: 6 }), generateProblem(b, { level: 6 }));
});

function forkRun(correct, side, mode = "keisan") {
  const race = createRace({ mode, seed: 42, laps: 1 });
  const kart = race.karts[0];
  race.karts = [kart];
  race.boxes = [];
  race.phase = "race";
  const fork = race.track.forks[0];
  const s = fork.from - 1;
  Object.assign(kart, toWorld(race.track, s, -side * 5), { s, d: -side * 5, speed: 30 });
  kart.progress.previousS = s;
  kart.progress.sector = Math.floor(s / race.track.length * race.track.sectors);
  kart.progress.nextSector = kart.progress.sector + 1;
  stepRace(race);
  if (mode === "keisan") {
    const p = kart.math.active;
    p.correctSide = correct ? side : -side;
    p.choices = p.correctSide < 0 ? [p.answer, p.wrong] : [p.wrong, p.answer];
  }
  let bridged = false;
  while (race.time < 20 && kart.s < fork.to + 1) {
    stepRace(race);
    bridged ||= Boolean(kart.bridge);
    assert.equal(kart.rescue, 0);
  }
  return { race, kart, time: race.time, bridged };
}

test("correct lane rides the bridge; incorrect lane takes a longer drive, records review and can finish", () => {
  const reports = [];
  for (const side of [-1, 1]) {
    const correct = forkRun(true, side);
    const wrong = forkRun(false, side);
    assert.equal(correct.bridged, true);
    assert.equal(wrong.bridged, false);
    assert.equal(correct.kart.math.correct, 1);
    assert.equal(wrong.kart.math.mistakes.length, 1);
    const difference = wrong.time - correct.time;
    reports.push({ side, correct: correct.time, wrong: wrong.time, difference });
    assert.ok(difference >= 2 && difference <= 3.1, `route advantage ${difference}`);
    while (wrong.race.time < 100 && wrong.kart.finishTime === null) stepRace(wrong.race);
    assert.equal(wrong.kart.progress.lap, 1);
    assert.equal(wrong.kart.estimated, false);
  }
  console.log("Fork timings at 30m/s:", JSON.stringify(reports));
});

test("normal forks have no questions or bridge and equal left/right travel time", () => {
  const left = forkRun(false, -1, "normal");
  const right = forkRun(false, 1, "normal");
  assert.equal(left.bridged || right.bridged, false);
  assert.equal(left.kart.math.active, null);
  assert.ok(Math.abs(left.time - right.time) <= 0.05, `${left.time} / ${right.time}`);
});

test("tapping a card guides into that screen-side lane even with general steering assist off", () => {
  const race = createRace({ mode: "keisan", seed: 42, settings: { steerAssist: false } });
  const kart = race.karts[0];
  race.karts = [kart];
  race.phase = "race";
  const s = race.track.forks[0].from - 65;
  Object.assign(kart, toWorld(race.track, s), { s, d: 0, speed: 26 });
  kart.progress.previousS = s;
  stepRace(race);
  const side = kart.math.active.correctSide;
  stepRace(race, { answerSide: side });
  for (let i = 0; i < 360 && !kart.bridge; i++) stepRace(race);
  assert.equal(kart.forkSide, side);
  assert.ok(kart.bridge);
  assert.equal(kart.math.correct, 1);
});

test("rank distributions preserve front defence and rare last-place comeback items", () => {
  const counts = (rank) => {
    const result = Object.fromEntries(items.map((item) => [item.id, 0]));
    const random = seededRandom(56);
    for (let i = 0; i < 20000; i++) result[rollItem(rank, random)]++;
    return result;
  };
  const front = counts(1);
  const middle = counts(4);
  const last = counts(8);
  assert.equal(front.star + front.warp + front.lightning, 0);
  assert.ok(front.shield > 4200 && front.shield < 5400);
  assert.ok(last.star > middle.star * 5);
  assert.ok(last.lightning > 350 && last.lightning < 850);
  assert.ok(last.warp > 2800);
  assert.equal(counts(6).lightning, 0);
});

test("banana and ice use real hazard collisions, one shield, bounded stun and repeat-hit immunity", () => {
  for (const kind of ["banana", "ice"]) {
    for (const shield of [false, true]) {
      const race = createRace();
      const [owner, target] = race.karts;
      race.karts = [owner, target];
      race.boxes = [];
      target.coins = 6;
      target.item = shield ? "shield" : null;
      Object.assign(target, { x: owner.x, z: owner.z + (kind === "banana" ? -4 : 3), y: owner.y, airborne: false });
      owner.yaw = 0;
      owner.item = kind;
      assert.equal(useItem(race, owner), true);
      assert.equal(owner.item, null);
      updateItems(race, 1 / 60, () => {});
      assert.equal(race.hazards.length, 0);
      assert.equal(target.coins, shield ? 6 : 4);
      assert.ok(target.stun <= 1.2);
      assert.equal(target.item, null);
      assert.equal(hitKart(target, kind), false);
      assert.equal(target.coins, shield ? 6 : 4);
      updateItems(race, 1.6, () => {});
      assert.equal(hitKart(target, kind), true);
    }
  }
});

test("present box disappears, roulettes for 1.2s, holds only one and respawns", () => {
  const race = createRace();
  const kart = race.karts[0];
  race.karts = [kart];
  const box = race.boxes[0];
  Object.assign(kart, toWorld(race.track, box.s, box.d), { s: box.s, d: box.d });
  updateItems(race, 1 / 60, () => {});
  assert.ok(box.cooldown > 4.9);
  assert.ok(kart.roulette > 1.1 && kart.item === null);
  for (let frame = 0; frame < 73; frame++) updateItems(race, 1 / 60, () => {});
  assert.ok(kart.item);
  const item = kart.item;
  for (let frame = 0; frame < 300; frame++) updateItems(race, 1 / 60, () => {});
  assert.equal(kart.item, item);
  assert.equal(box.cooldown, 0);
});

test("support, star and warp items apply their distinct effects without holding a second item", () => {
  for (const item of ["rocket", "balloon", "shield", "magnet", "star", "warp"]) {
    const race = createRace();
    const kart = race.karts[0];
    race.karts = [kart];
    kart.item = item;
    const before = kart.s;
    assert.equal(useItem(race, kart), true);
    assert.equal(kart.item, null);
    assert.equal(useItem(race, kart), false);
    if (item === "rocket") assert.equal(kart.boost, 1.5);
    if (item === "balloon") assert.ok(kart.gauge === 100 && kart.superBalloon === 5);
    if (item === "shield") assert.equal(kart.shield, 8);
    if (item === "magnet") assert.equal(kart.magnet, 5);
    if (item === "star") {
      assert.ok(kart.star === 6 && kart.boost === 6);
      assert.equal(hitKart(kart, "ice"), false);
    }
    if (item === "warp") assert.ok(Math.abs(kart.s - before - 80) < 0.001);
  }
  const race = createRace();
  const kart = race.karts[0];
  kart.item = "warp";
  race.karts[1].s = kart.s + 20;
  useItem(race, kart);
  assert.ok(kart.s <= race.karts[1].s - 5);
});

test("smoke affects the nearest three ahead, thunder everyone ahead, and both respect shields", () => {
  for (const item of ["smoke", "lightning"]) {
    const race = createRace();
    const actor = race.karts.at(-1);
    race.karts.forEach((kart, i) => {
      kart.s = 100 - i * 10;
    });
    actor.item = item;
    race.karts[6].shield = 8;
    useItem(race, actor);
    assert.equal(race.karts[6].shield, 0);
    assert.equal(race.karts[6].coins, 0);
    const affected = race.karts.filter((kart) => item === "smoke" ? kart.smoke > 0 : kart.lightning > 0);
    assert.equal(affected.length, item === "smoke" ? 2 : 6);
    assert.ok(affected.every((kart) => kart.stun <= 1.2 && kart.invincible === 1.5));
  }
});

test("all eight AI finish a full math race with personal problems and review records", () => {
  const race = simulate({ mode: "keisan", seed: 42, laps: 3, settings: { mathLevel: 6 } });
  assert.equal(race.phase, "result");
  for (const kart of race.karts) {
    assert.equal(kart.progress.lap, 3);
    assert.equal(kart.estimated, false);
    assert.equal(kart.math.correct + kart.math.mistakes.length, 6);
  }
  assert.ok(new Set(race.karts.flatMap((kart) => kart.math.mistakes.map((p) => p.question))).size > 1);
});
