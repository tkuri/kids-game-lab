import test from "node:test";
import assert from "node:assert/strict";
import { createBuilder } from "../src/sim/builder.js";
import { createRace, stepRace, NO_INPUT } from "../src/sim/race.js";
import { animalOf } from "../src/sim/animals.js";

// A tiny test course: a long flat floor, a step, a ramp and a climbable wall.
function testCourse() {
  const b = createBuilder("meadow");
  b.floor(-10, 10, -6, 120);
  b.checkpoint(0, 0, -4, 4);
  b.box(-10, -4, 0, 0.4, 30, 40);
  b.box(4, 10, -3, 5, 60, 66, { mat: "climb", climb: true });
  b.ramp(-3, 3, 80, 92, 0, 3);
  b.floor(-3, 3, 92, 100, 3);
  b.segment(-6, 120, [{ id: "main", nodes: [{ x: 0, z: 118 }] }]);
  return b.finish(120, { id: "test", name: "test", startZ: 0 });
}

function soloRace(animal) {
  const race = createRace({ courseData: testCourse(), mode: "free", animal, seed: 1 });
  race.time = 0;
  race.phase = "go";
  const r = race.racers[0];
  Object.assign(r, { x: 0, y: 0, z: 2, vx: 0, vy: 0, vz: 0, yaw: 0, grounded: true });
  return { race, r };
}

function run(race, seconds, input = NO_INPUT) {
  for (let i = 0; i < Math.round(seconds * 60); i++) stepRace(race, input);
}

const forward = { ...NO_INPUT, z: 1 };

test("running reaches the animal's top speed on flat ground", () => {
  for (const animal of ["rabbit", "lion", "cheetah", "dog", "cat"]) {
    const { race, r } = soloRace(animal);
    run(race, 1.5, forward);
    const speed = Math.hypot(r.vx, r.vz);
    assert.ok(Math.abs(speed - animalOf(animal).runSpeed) < 0.3, `${animal} speed ${speed}`);
    assert.ok(r.grounded);
  }
});

test("a held jump goes higher than a tap, and the rabbit jumps highest", () => {
  const peak = (animal, held) => {
    const { race, r } = soloRace(animal);
    stepRace(race, { ...NO_INPUT, jump: true, jumpHeld: true });
    let top = 0;
    for (let i = 0; i < 90; i++) {
      stepRace(race, { ...NO_INPUT, jumpHeld: held });
      top = Math.max(top, r.y);
    }
    return top;
  };
  assert.ok(peak("dog", true) > peak("dog", false) + 0.5);
  assert.ok(peak("rabbit", true) > peak("lion", true));
  assert.ok(peak("lion", true) > 1.4, "everyone can clear a knee-high step");
});

test("rabbit has an air jump, other animals do not", () => {
  const air = (animal) => {
    const { race, r } = soloRace(animal);
    stepRace(race, { ...NO_INPUT, jump: true, jumpHeld: true });
    run(race, 0.35, { ...NO_INPUT, jumpHeld: true });
    const before = r.vy;
    stepRace(race, { ...NO_INPUT, jump: true, jumpHeld: true });
    return r.vy - before;
  };
  assert.ok(air("rabbit") > 5);
  assert.ok(air("cheetah") < 1);
});

test("small steps are walked up, ramps are climbed", () => {
  const { race, r } = soloRace("dog");
  r.x = -7;
  r.z = 26;
  run(race, 1, forward);
  assert.ok(r.z > 32 && Math.abs(r.y - 0.4) < 0.05, `on the step: z=${r.z} y=${r.y}`);
  r.x = 0;
  r.z = 76;
  r.y = 0;
  run(race, 2.5, forward);
  assert.ok(r.z > 92 && r.y > 2.9, `up the ramp: z=${r.z} y=${r.y}`);
});

test("only the cat climbs the paw-print wall", () => {
  const climb = (animal) => {
    const { race, r } = soloRace(animal);
    r.x = 7;
    r.z = 56;
    let top = 0;
    for (let i = 0; i < 60 * 3.5; i++) {
      stepRace(race, forward);
      top = Math.max(top, r.y);
    }
    return { top, z: r.z };
  };
  const cat = climb("cat");
  assert.ok(cat.top > 4.9 && cat.z > 66, `cat climbed over: top=${cat.top} z=${cat.z}`);
  const lion = climb("lion");
  assert.ok(lion.top < 3 && lion.z < 60, `lion blocked: top=${lion.top} z=${lion.z}`);
});

test("falling off the course respawns at the checkpoint", () => {
  const { race, r } = soloRace("rabbit");
  r.x = 30;
  r.y = 5;
  run(race, 3);
  assert.equal(r.stats.falls, 1);
  assert.ok(Math.abs(r.x) < 6 && r.y > -0.1 && r.y < 1, `respawned near checkpoint x=${r.x} y=${r.y}`);
});

test("being nudged into the front of a wide step never throws an animal out of its side", () => {
  const { race, r } = soloRace("dog");
  // The climbable wall of the test course spans x 4 to 10; its front is at z 60.
  Object.assign(r, { x: 6.5, z: 59.7 });
  run(race, 0.1);
  assert.ok(Math.abs(r.x - 6.5) < 0.1, `x jumped to ${r.x}`);
  assert.ok(r.z < 59.7, "pushed back out of the front");
});
