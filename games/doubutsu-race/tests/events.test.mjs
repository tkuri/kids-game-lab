// The events of "ぜんぶいり アスレチック": cars, duels, the eating contest, swimming, ropes, snowmen.
import test from "node:test";
import assert from "node:assert/strict";
import { createRace, stepRace, simulate, NO_INPUT } from "../src/sim/race.js";
import { buildCourse, COURSE_ORDER, GP_ORDER } from "../src/sim/courses.js";
import { actionOf } from "../src/sim/challenges.js";

const course = buildCourse("zenbu");
const forward = { ...NO_INPUT, z: 1 };

// A race on the real course with the player placed at the given spot.
function raceAt(x, z, y = 0, options = {}) {
  const race = createRace({ course: "zenbu", mode: "free", animal: "dog", seed: 4, ...options });
  race.time = 0;
  race.phase = "go";
  const r = race.racers[0];
  Object.assign(r, { x, y, z, vx: 0, vy: 0, vz: 0, yaw: 0, grounded: true });
  return { race, r };
}

// Steps the race and returns the events; `input` may depend on the step number and racer.
function run(race, seconds, input = NO_INPUT, until = () => false) {
  const events = [];
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    stepRace(race, typeof input === "function" ? input(i, race.racers[0]) : input);
    events.push(...race.events);
    if (until(race.racers[0], events)) break;
  }
  return events;
}

const task = (type) => course.tasks.find((t) => t.type === type);
const ride = (vehicle) => course.rides.find((zone) => zone.vehicle === vehicle);

test("the events come in the order of the original drawing", () => {
  assert.deepEqual(course.stages.slice(1).map((s) => s.icon), ["🪨", "🏃", "⭐", "🚗", "🗡️", "🍩", "⛰️", "🕳️", "🏊", "⚔️", "⛵", "🎪", "⛄", "🏎️"]);
  assert.ok(COURSE_ORDER.includes("zenbu"));
  assert.ok(!GP_ORDER.includes("zenbu"), "the grand prix keeps its four short races");
});

test("cars are faster than running, turbo is faster still, and racers get off at the end", () => {
  const road = ride("car");
  const { race, r } = raceAt(2.3, road.z0 - 1); // between the cones
  const events = run(race, 1.5, forward);
  assert.equal(r.vehicle, "car");
  assert.equal(actionOf(r), "turbo");
  assert.ok(events.some((e) => e.type === "board"));
  assert.ok(r.vz > 11, `driving speed ${r.vz}`);
  run(race, 0.1, { ...forward, ability: true });
  run(race, 0.6, forward);
  assert.ok(r.vz > 13, `turbo speed ${r.vz}`);
  r.z = road.z1 + 0.1;
  run(race, 0.1, forward);
  assert.equal(r.vehicle, null);
});

test("a knight blocks its doorway until it is knocked out", () => {
  const knight = course.knights[0];
  const start = () => raceAt(knight.x, knight.z - 2.2);
  const idle = start();
  run(idle.race, 1, forward);
  assert.ok(idle.r.z < knight.z, "cannot walk through a standing knight");

  const { race, r } = start();
  const events = run(race, 4, (i) => ({ ...forward, ability: i % 24 === 0 }), (_, all) => all.some((e) => e.type === "knightDown"));
  assert.ok(events.some((e) => e.type === "knightDown"));
  assert.equal(r.stats.knights, 1);
  run(race, 1, forward);
  assert.ok(r.z > knight.z, "the doorway is open now");
});

// The rival stands right in front of the player's sword for the whole test.
function duelWithRivals(interference) {
  const zone = course.duels[0];
  const { race, r } = raceAt(0, zone.z0 + 2, 0, { mode: "race", rivals: 3, interference });
  const events = [];
  for (let i = 0; i < 60 * 9; i++) {
    const rival = race.racers[i < 60 * 4 ? 1 : 2];
    for (const o of race.racers.slice(1)) Object.assign(o, { x: 6, y: 0, z: zone.z0 + 2, vx: 0, vz: 0 });
    Object.assign(r, { x: 0, y: 0, z: zone.z0 + 2, vx: 0, vy: 0, vz: 0, yaw: 0 });
    Object.assign(rival, { x: 0, y: 0, z: zone.z0 + 3.4, state: "run", shield: 0, item: null });
    stepRace(race, { ...NO_INPUT, ability: i % 24 === 0 });
    events.push(...race.events.filter((e) => e.id === 0 || e.by === 0));
  }
  return events;
}

test("only one racer drops out per duel, and nobody with interference off", () => {
  const rough = duelWithRivals(true);
  assert.ok(rough.filter((e) => e.type === "swordHit").length > 4);
  assert.equal(rough.filter((e) => e.type === "dropout").length, 1);
  const gentle = duelWithRivals(false);
  assert.equal(gentle.filter((e) => e.type === "swordHit" || e.type === "dropout").length, 0);
});

// Seconds needed to clear the plate, pressing jump every `every` steps (0 = never).
function mealTime(animal, every) {
  const eat = task("eat");
  const { race, r } = raceAt(0, eat.gateZ - 1.5, 0, { animal });
  const events = run(race, 20, (i) => ({ ...forward, jump: every > 0 && i % every === 0 }), (_, all) => all.some((e) => e.type === "taskDone"));
  assert.ok(events.some((e) => e.type === "taskDone"), `${animal} never finished`);
  const t = race.time;
  run(race, 1.5, forward);
  assert.ok(r.z > eat.gateZ, "jumps over the table afterwards");
  return t;
}

test("eating: waiting works, mashing is faster, and the lion takes bigger bites", () => {
  const idle = mealTime("dog", 0);
  const mash = mealTime("dog", 10);
  assert.ok(mash < idle * 0.6, `${mash} vs ${idle}`);
  assert.ok(mealTime("lion", 10) < mash);
});

test("swimming: rhythmic strokes beat paddling", () => {
  const stage = course.stages.find((s) => s.icon === "🏊");
  const distance = (every) => {
    const { race, r } = raceAt(0, stage.z + 6, -6);
    run(race, 0.5, forward);
    assert.ok(r.swimming);
    const z = r.z;
    run(race, 1.5, (i) => ({ ...forward, jump: every > 0 && i % every === 0 }));
    return r.z - z;
  };
  assert.ok(distance(24) > distance(0) * 1.15);
});

test("tightrope: pressing against the lean keeps the balance, pressing along topples", () => {
  const rope = course.solids.find((s) => s.surface === "rope");
  const x = (rope.x0 + rope.x1) / 2;
  const cross = (sign) => {
    const { race, r } = raceAt(x, rope.z0 + 0.5, rope.y1);
    const steer = (_, me) => ({ ...forward, x: Math.abs(me.balance) > 0.1 ? Math.sign(me.balance) * sign : 0 });
    const events = run(race, 8, steer, (me) => me.z > rope.z1);
    return { events, r };
  };
  const good = cross(-1);
  assert.ok(good.r.z > rope.z1, "reaches the far side");
  assert.ok(!good.events.some((e) => e.type === "topple"));
  assert.ok(cross(1).events.some((e) => e.type === "topple"));
});

test("snowman: the gate waits for it, and fluffy snow grows the ball faster", () => {
  const snow = task("snow");
  const { race, r } = raceAt(0, snow.gateZ - 1);
  run(race, 1, forward);
  assert.ok(r.z < snow.gateZ, "the gate is shut without a snowman");

  const grow = (x, z) => {
    const spot = raceAt(x, z);
    run(spot.race, 0.5, forward);
    return spot.r.tasks[snow.id].amount;
  };
  const patch = snow.patches[0];
  const onPatch = grow((patch.x0 + patch.x1) / 2, patch.z0 + 0.5);
  const plain = raceAt(0, snow.gateZ - 1);
  run(plain.race, 0.5, { ...NO_INPUT, z: -1 });
  assert.ok(onPatch > plain.r.tasks[snow.id].amount * 2);

  r.tasks[snow.id].amount = 1.999;
  r.z = snow.gateZ - 4;
  const events = run(race, 1.5, forward);
  assert.ok(events.some((e) => e.type === "taskDone" && e.task === "snow"));
  assert.equal(r.stats.snowmen, 1);
  assert.ok(r.z > snow.gateZ, "the gate opens");
});

test("change race works on the event course too", () => {
  const race = simulate({ course: "zenbu", mode: "change", animal: "rabbit", seed: 5 }, 300);
  assert.ok(race.racers.every((r) => r.finished));
});
