import test from "node:test";
import assert from "node:assert/strict";
import { createBuilder } from "../src/sim/builder.js";
import { createRace, stepRace, useAbility, useItem, simulate, standings, NO_INPUT } from "../src/sim/race.js";
import { COURSE_ORDER, buildCourse } from "../src/sim/courses.js";
import { STARTER_ANIMALS } from "../src/sim/animals.js";
import { ITEMS } from "../src/sim/items.js";

function flat() {
  const b = createBuilder("meadow");
  b.floor(-12, 12, -6, 80);
  b.checkpoint(0, 0, -4, 4);
  b.segment(-6, 80, [{ id: "main", nodes: [{ x: 0, z: 78 }] }]);
  return b.finish(80, { id: "flat", name: "flat", startZ: 0 });
}

// Player plus rivals standing still on a flat field.
function field(animal, rivals, options = {}) {
  const race = createRace({ courseData: flat(), mode: "race", animal, rivalAnimals: rivals, rivals: rivals.length + 1, seed: 2, ...options });
  race.time = 0;
  race.phase = "go";
  for (const r of race.racers) {
    r.ai = null;
    Object.assign(r, { x: 0, y: 0, z: 5, vx: 0, vz: 0, vy: 0, yaw: 0, grounded: true, cooldown: 0 });
  }
  return race;
}

function run(race, seconds, input = NO_INPUT) {
  for (let i = 0; i < Math.round(seconds * 60); i++) stepRace(race, input);
}

test("lion chomps the rival in front and spits it out a moment later", () => {
  const race = field("lion", ["dog"]);
  const [lion, dog] = race.racers;
  dog.z = 7;
  assert.ok(useAbility(race, lion));
  assert.equal(dog.state, "eaten");
  assert.equal(lion.victim, 1);
  run(race, 2.5);
  assert.notEqual(dog.state, "eaten");
  assert.equal(lion.victim, null);
  assert.ok(dog.z < lion.z, "spat out behind the lion");
});

test("mashing jump gets out of the lion's mouth sooner", () => {
  const timeToEscape = (mash) => {
    const race = field("dog", ["lion"]);
    const [dog, lion] = race.racers;
    dog.z = 7;
    useAbility(race, lion);
    let t = 0;
    while (dog.state === "eaten" && t < 5) {
      stepRace(race, { ...NO_INPUT, jump: mash && Math.round(t * 60) % 6 === 0 });
      t += 1 / 60;
    }
    return t;
  };
  assert.ok(timeToEscape(true) < timeToEscape(false) - 0.4);
});

test("dog's wave puts nearby rivals to sleep; a full charge reaches everyone", () => {
  const race = field("dog", ["rabbit", "cat"]);
  const [dog, near, far] = race.racers;
  near.z = 9;
  far.z = 40;
  useAbility(race, dog);
  assert.equal(near.state, "sleep");
  assert.notEqual(far.state, "sleep");
  run(race, 3);
  assert.equal(near.state, "run");
  dog.cooldown = 0;
  dog.charge = 1;
  useAbility(race, dog);
  assert.equal(far.state, "sleep");
});

test("interference off: abilities never touch rivals", () => {
  const race = field("lion", ["cat"], { interference: false });
  const [lion, cat] = race.racers;
  cat.z = 7;
  useAbility(race, lion);
  assert.notEqual(cat.state, "eaten");
});

test("a barrier blocks one chomp", () => {
  const race = field("lion", ["rabbit"]);
  const [lion, rabbit] = race.racers;
  rabbit.z = 7;
  rabbit.barrier = true;
  useAbility(race, lion);
  assert.notEqual(rabbit.state, "eaten");
  assert.equal(rabbit.barrier, false);
});

test("cheetah dash is much faster than running; rabbit super jump is much higher", () => {
  const race = field("cheetah", []);
  const cheetah = race.racers[0];
  run(race, 1.2, { ...NO_INPUT, z: 1 });
  useAbility(race, cheetah);
  run(race, 0.6, { ...NO_INPUT, z: 1 });
  assert.ok(Math.hypot(cheetah.vx, cheetah.vz) > 11);
  const race2 = field("rabbit", []);
  const rabbit = race2.racers[0];
  useAbility(race2, rabbit);
  let top = 0;
  for (let i = 0; i < 90; i++) {
    stepRace(race2, { ...NO_INPUT, jumpHeld: true });
    top = Math.max(top, rabbit.y);
  }
  assert.ok(top > 4.5, `super jump height ${top}`);
});

test("every item can be used without breaking the race", () => {
  for (const item of Object.keys(ITEMS)) {
    const race = field("dog", ["cat", "lion", "rabbit"]);
    race.racers[1].z = 9;
    race.racers[2].z = 14;
    race.racers[3].z = 3;
    race.racers[0].item = item;
    useItem(race, race.racers[0]);
    run(race, 4, { ...NO_INPUT, z: 1 });
    for (const r of race.racers) assert.ok(Number.isFinite(r.x + r.y + r.z), `${item} keeps positions finite`);
    assert.equal(race.racers[0].item, null);
  }
});

test("same seed, same race", () => {
  const a = simulate({ course: "wakuwaku", seed: 7 }, 200);
  const b = simulate({ course: "wakuwaku", seed: 7 }, 200);
  assert.deepEqual(standings(a), standings(b));
});

test("each animal's AI finishes every course on its own", () => {
  for (const course of COURSE_ORDER) {
    for (const animal of STARTER_ANIMALS) {
      const race = simulate({ course, mode: "time", animal, seed: 3, difficulty: "futsuu" }, 240);
      const r = race.racers[0];
      assert.ok(r.finished, `${animal} on ${course} stuck at z=${r.z.toFixed(1)}`);
    }
  }
});

test("a full 8-animal race finishes with everyone ranked", () => {
  const race = simulate({ course: "jungle", seed: 4 }, 300);
  const table = standings(race);
  assert.equal(table.length, 8);
  assert.ok(race.racers.every((r) => r.finished));
  assert.deepEqual(table.map((s) => s.place), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test("change race gates turn racers into other animals", () => {
  const course = buildCourse("wakuwaku", { changeGates: true });
  assert.ok(course.triggers.some((t) => t.type === "change"));
  const race = simulate({ course: "wakuwaku", mode: "change", seed: 5 }, 300);
  assert.ok(race.racers.every((r) => r.finished));
});

test("survival battle ends with survivors or after the time limit", () => {
  const race = createRace({ mode: "survival", animal: "cat", seed: 3, playerAI: true });
  race.waitAll = true;
  while (!race.over && race.time < 120) stepRace(race);
  assert.ok(race.over);
  assert.ok(race.time <= race.survivalTime + 0.1);
});

test("after the goal everyone stops on the goal plaza instead of running off the end", () => {
  for (const course of COURSE_ORDER) {
    const race = simulate({ course, seed: 6 }, 300);
    assert.ok(race.racers.every((r) => r.finished), `${course}: not everyone finished`);
    // Keep stepping well after the last finisher: nobody may drift off or fall.
    for (let i = 0; i < 8 * 60; i++) stepRace(race);
    for (const r of race.racers) {
      const where = `${course}: ${r.animal} at x=${r.x.toFixed(1)} y=${r.y.toFixed(1)} z=${r.z.toFixed(1)}`;
      assert.ok(r.y > -0.5, where);
      assert.ok(Math.abs(r.x) < 8.5, where);
      assert.ok(r.z > race.course.finishZ && r.z < race.course.length - 1, where);
      assert.ok(Math.hypot(r.vx, r.vz) < 0.5, `${where} still moving`);
    }
  }
});

test("a racer flying over the line at top speed still stops on the plaza", () => {
  const race = simulate({ course: "wakuwaku", seed: 1 }, 300);
  const r = race.racers[0];
  r.x = 7;
  r.y = 3;
  r.z = race.course.finishZ;
  r.vx = 6;
  r.vy = 9;
  r.vz = 14;
  for (let i = 0; i < 6 * 60; i++) stepRace(race);
  assert.ok(r.y > -0.5 && Math.abs(r.x) < 8.5 && r.z < race.course.length - 1);
});
