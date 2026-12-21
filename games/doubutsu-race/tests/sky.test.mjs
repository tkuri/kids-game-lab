// The moves of "とんで こいで アスレチック": wings, somersaults, handstand, trampolines, bicycles.
import test from "node:test";
import assert from "node:assert/strict";
import { createRace, stepRace, simulate, NO_INPUT } from "../src/sim/race.js";
import { buildCourse, COURSE_ORDER, GP_ORDER } from "../src/sim/courses.js";
import { actionOf } from "../src/sim/challenges.js";

const course = buildCourse("tonde");
const forward = { ...NO_INPUT, z: 1 };
const zone = (move) => course.moves.find((m) => m.move === move);
const stage = (icon) => course.stages.find((s) => s.icon === icon);

// A race on the real course with the player placed at the given spot.
function raceAt(x, z, y = 0, options = {}) {
  const race = createRace({ course: "tonde", mode: "free", animal: "dog", seed: 4, ...options });
  race.time = 0;
  race.phase = "go";
  const r = race.racers[0];
  Object.assign(r, { x, y, z, vx: 0, vy: 0, vz: 0, yaw: 0, grounded: true });
  return { race, r };
}

// Steps the race and returns the events; `input` may depend on the step number.
function run(race, seconds, input = NO_INPUT, until = () => false) {
  const events = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    stepRace(race, typeof input === "function" ? input(i, race.racers[0]) : input);
    events.push(...race.events);
    if (until(race.racers[0], events)) break;
  }
  return events;
}

// Presses jump for two steps out of every `gap` steps.
const tapping = (gap) => (i) => ({ ...forward, jump: i % gap === 0, jumpHeld: i % gap < 2 });

test("the events come in the order of the drawing", () => {
  assert.deepEqual(course.stages.slice(1).map((s) => s.icon), ["↔️", "⏪", "🔨", "🕊️", "🤸", "🙃", "⏫", "🚲"]);
  assert.ok(COURSE_ORDER.includes("tonde"));
  assert.ok(!GP_ORDER.includes("tonde"), "the grand prix keeps its four races");
});

test("wings only fly when tapped, and flying is much faster than walking on the clouds", () => {
  const start = zone("fly").z0 + 8;
  const walker = raceAt(-6.5, start, -1);
  const walked = run(walker.race, 5, forward);
  assert.equal(walked.filter((e) => e.type === "flap").length, 0);
  assert.ok(walker.r.y < 0.2, `stays on the clouds: ${walker.r.y}`);
  const flyer = raceAt(-6.5, start, -1);
  let highest = -1;
  const flown = run(flyer.race, 5, tapping(26), (r) => {
    highest = Math.max(highest, r.y);
    return false;
  });
  assert.ok(flown.some((e) => e.type === "flap"));
  assert.ok(highest > 1.5, `flew up to ${highest}`);
  assert.ok(flyer.r.z - start > (walker.r.z - start) * 1.3, `${flyer.r.z - start} vs ${walker.r.z - start}`);
});

test("walking over the clouds is slow but still reaches the landing island", () => {
  const { race, r } = raceAt(-6.5, zone("fly").z0 + 6, -1);
  run(race, 40, forward, (racer) => racer.z > stage("🤸").z);
  assert.ok(r.z > stage("🤸").z, `got to ${r.z}`);
});

test("somersaults knock over pins, which give a little speed", () => {
  const pin = course.hazards.find((h) => h.type === "pin");
  const { race, r } = raceAt(pin.x, pin.z - 2, pin.y + 0.3);
  const events = run(race, 0.8, forward);
  assert.equal(r.move, "roll");
  assert.ok(events.some((e) => e.type === "pin"));
  assert.ok(r.stats.pins >= 1);
});

test("a handstand swaps left and right, except in the easy mode", () => {
  const z = zone("handstand").z0 + 1;
  const steer = (options) => {
    const { race, r } = raceAt(0, z, 0, options);
    run(race, 0.6, { ...NO_INPUT, x: 1 });
    return r.x;
  };
  assert.ok(steer({}) < -0.5);
  assert.ok(steer({ assist: true }) > 0.5);
});

test("pressing jump while coming down on a trampoline bounces higher", () => {
  const height = (input) => {
    const { race, r } = raceAt(0, stage("⏫").z + 9.4, 3);
    r.grounded = false;
    let top = 0;
    const events = run(race, 1.6, input, (racer) => {
      if (racer.vy > 0) top = Math.max(top, racer.y);
      return false;
    });
    return { top, big: events.some((e) => e.type === "bigBounce") };
  };
  const plain = height(NO_INPUT);
  const timed = height((i, r) => ({ ...NO_INPUT, jump: r.vy < 0 && r.y < 1.2, jumpHeld: r.vy < 0 && r.y < 1.2 }));
  assert.ok(!plain.big);
  assert.ok(timed.big);
  assert.ok(timed.top > plain.top + 1, `${timed.top} vs ${plain.top}`);
});

test("faster taps make a faster bicycle", () => {
  const start = stage("🚲").z + 5;
  const ride = (input) => {
    const { race, r } = raceAt(-1.8, start);
    run(race, 2.5, input);
    assert.equal(r.vehicle, "bike");
    assert.equal(actionOf(r), "pedal");
    return r.z - start;
  };
  const coasting = ride(forward);
  const slow = ride(tapping(24));
  const fast = ride(tapping(8));
  assert.ok(coasting > 8, `it rolls without tapping: ${coasting}`);
  assert.ok(slow > coasting + 1, `${slow} vs ${coasting}`);
  assert.ok(fast > slow + 2, `${fast} vs ${slow}`);
});

test("a mallet flattens the racer below it for a moment", () => {
  const h = course.hazards.find((one) => one.type === "mallet");
  const { race, r } = raceAt(h.x + h.side * h.len, h.z);
  const events = run(race, 4, NO_INPUT, (racer, all) => all.some((e) => e.type === "hit"));
  assert.ok(events.some((e) => e.type === "hit" && e.hazard === "mallet"));
  assert.ok(r.flat > 0);
  run(race, 2);
  assert.equal(r.state, "run");
  assert.ok(r.flat <= 0);
});

test("everybody finishes, even in the hardest race and the change race", () => {
  const hard = simulate({ course: "tonde", animal: "dog", seed: 5, difficulty: "gekimuzu" });
  const change = simulate({ course: "tonde", mode: "change", animal: "cat", seed: 2 });
  for (const race of [hard, change]) assert.ok(race.racers.every((r) => r.finished));
});
