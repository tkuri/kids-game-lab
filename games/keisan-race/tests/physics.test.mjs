import test from "node:test";
import assert from "node:assert/strict";
import { town } from "../src/data/courses.js";
import { racers } from "../src/data/racers.js";
import { createTrack, drivingBounds, sampleTrack, toWorld, project, createProgress, updateProgress, roadAt, lanesAt } from "../src/sim/track.js";
import { addBoost, createKart, DT, stepKart, resolveCollisions } from "../src/sim/kart.js";

const track = createTrack();
const openTrack = createTrack({ ...town, width: 2000, forks: [], sections: [], ramps: [], panels: [], gaps: [], rings: [], extras: [], coinRows: [] });
function drive(kart, seconds, input, surface = openTrack, emit = () => {}) {
  for (let i = 0; i < Math.round(seconds * 60); i++) stepKart(surface, kart, input, {}, [], emit);
}
function place(kart, surface, s, d = 0) {
  Object.assign(kart, toWorld(surface, s, d), { s, d });
}

test("arc-length samples, local/global (s,d) projection, height and fork symmetry", () => {
  assert.ok(track.length >= 900 && track.length <= 1300);
  assert.ok(track.spacing > 0.99 && track.spacing <= 1);
  for (let s = 0.4; s < track.length; s += 13.7) {
    for (const d of [-7, 0, 7]) {
      const world = toWorld(track, s, d);
      for (const hint of [s - 5, undefined]) {
        const result = project(track, world.x, world.z, hint);
        const error = Math.min(Math.abs(result.s - s), track.length - Math.abs(result.s - s));
        assert.ok(error < 0.08, `s=${s} error=${error}`);
        assert.ok(Math.abs(result.d - d) < 0.02);
      }
      assert.ok(Number.isFinite(world.y));
    }
  }
  for (const fork of track.forks) {
    const s = (fork.from + fork.to) / 2;
    const lanes = lanesAt(track, s);
    assert.equal(lanes[0].d, -lanes[1].d);
    assert.equal(lanes[0].width, lanes[1].width);
    assert.equal(roadAt(track, s, 0).surface, "grass");
    assert.equal(roadAt(track, s, lanes[0].d).surface, "asphalt");
    const lengths = [-1, 1].map((side) => {
      let length = 0;
      let previous;
      for (let distance = fork.from; distance <= fork.to; distance += 0.5) {
        const lane = lanesAt(track, distance).find((value) => value.side === side);
        const p = toWorld(track, distance, lane.d);
        if (previous) length += Math.hypot(p.x - previous.x, p.y - previous.y, p.z - previous.z);
        previous = p;
      }
      return length;
    });
    assert.ok(Math.abs(lengths[0] - lengths[1]) < 0.02, `equal fork lengths: ${lengths}`);
  }
  assert.equal(track.extras.length, 1);
  const point = track.extras[0].line[1];
  const projected = project(track, point.x, point.z);
  assert.equal(roadAt(track, projected.s, projected.d, point.x, point.z).surface, "asphalt");
});

test("sectors require a complete ordered lap; reverse and finish-line oscillation never add laps", () => {
  const progress = createProgress(1);
  for (let s = 1; s < track.length + 2; s++) updateProgress(track, progress, s % track.length, DT);
  assert.equal(progress.lap, 1);
  const reverse = createProgress(1);
  for (let i = 0; i < 2400; i++) {
    const s = ((1 - i) % track.length + track.length) % track.length;
    updateProgress(track, reverse, s, DT);
  }
  assert.equal(reverse.lap, 0);
  assert.ok(reverse.wrongWay);
  const oscillating = createProgress(1);
  for (let i = 0; i < 400; i++) updateProgress(track, oscillating, i % 2 ? 1 : track.length - 1, DT);
  assert.equal(oscillating.lap, 0);
  const teleported = createProgress(1);
  updateProgress(track, teleported, track.length * 0.7, DT);
  updateProgress(track, teleported, 1, DT);
  assert.equal(teleported.lap, 0);
});

test("acceleration curve, boost cap and grass braking are distinct", () => {
  const kart = createKart(openTrack, 0, racers[0], false);
  drive(kart, 2.6, { accel: true });
  assert.ok(kart.speed > 27 && kart.speed <= 30, `speed ${kart.speed}`);
  const before = kart.speed;
  addBoost(kart, 1);
  drive(kart, 0.8, { accel: true });
  assert.ok(kart.speed > before + 8 && kart.speed <= 40);
  const grass = createKart(track, 0, racers[0], false);
  place(grass, track, track.length * 0.46, 20);
  grass.speed = 30;
  drive(grass, 0.5, { accel: true }, track);
  assert.ok(grass.speed < 20 && grass.speed >= 15);
});

test("all three drift tiers emit once and releasing grants the matching miniturbo", () => {
  for (const [seconds, tier, duration] of [[0.8, 1, 0.6], [1.5, 2, 1], [2.5, 3, 1.5]]) {
    const kart = createKart(openTrack, 0, racers[0], false);
    kart.speed = 22;
    const events = [];
    drive(kart, seconds, { accel: true, steer: 0.5, drift: true }, openTrack, (type, actor, detail) => events.push({ type, ...detail }));
    assert.equal(kart.driftTier, tier);
    assert.equal(events.filter((event) => event.type === "drift_tier").length, tier);
    drive(kart, DT, { accel: true });
    assert.equal(kart.drift, 0);
    assert.ok(kart.boost > duration - 0.04 && kart.boost <= duration);
    assert.equal(kart.miniturbos, 1);
  }
});

test("balloon consumes a finite gauge, reduces fall, releases and recharges on ground", () => {
  const balloon = createKart(openTrack, 0, racers[0], false);
  const falling = createKart(openTrack, 0, racers[0], false);
  for (const kart of [balloon, falling]) {
    kart.airborne = true;
    kart.y += 12;
    kart.vy = 0;
    kart.gauge = 100;
    kart.speed = 23;
  }
  drive(balloon, 1, { accel: true, balloon: true });
  drive(falling, 1, { accel: true });
  assert.ok(balloon.y > falling.y + 5);
  assert.ok(balloon.gauge > 66 && balloon.gauge < 67);
  assert.ok(balloon.balloon);
  drive(balloon, 2.1, { accel: true, balloon: true });
  assert.equal(balloon.gauge, 0);
  assert.equal(balloon.balloon, false);
  drive(balloon, 4, { accel: true });
  assert.equal(balloon.airborne, false);
  assert.ok(balloon.gauge > 3);
  const ground = createKart(openTrack, 0, racers[0], false);
  drive(ground, DT, { balloon: true });
  assert.ok(ground.airborne && ground.balloon);
  assert.ok(ground.gauge < 35 && ground.gauge > 34);
});

test("ramp, trick landing, panel, ring and coins trigger usable events", () => {
  const kart = createKart(track, 0, racers[0], false);
  const ramp = track.ramps[0];
  place(kart, track, ramp.s - 0.1);
  kart.speed = 30;
  const events = [];
  const emit = (type) => events.push(type);
  drive(kart, DT, { accel: true }, track, emit);
  assert.ok(kart.airborne && kart.vy > 9);
  drive(kart, DT, { accel: true, drift: true }, track, emit);
  assert.ok(kart.trick);
  for (let i = 0; i < 150; i++) {
    const p = sampleTrack(track, kart.s);
    kart.yaw = p.yaw;
    stepKart(track, kart, { accel: true }, {}, [], emit);
  }
  assert.ok(events.includes("land"));
  assert.ok(events.includes("boost"));
  const panel = track.panels[0];
  place(kart, track, panel.s, panel.d);
  Object.assign(kart, { airborne: false, speed: 0, boost: 0 });
  drive(kart, DT, {}, track, emit);
  assert.ok(kart.boost > 0.9);
  const coin = track.coins[0];
  place(kart, track, coin.s, coin.d);
  drive(kart, DT, {}, track, emit);
  assert.equal(kart.coins, 1);
  const ring = track.rings[0];
  const ringKart = createKart(track, 0, racers[0], false);
  place(ringKart, track, ring.s, ring.d);
  Object.assign(ringKart, { y: sampleTrack(track, ring.s).y + ring.height, vy: 0, airborne: true, gauge: 10 });
  drive(ringKart, DT, { balloon: true }, track, emit);
  assert.ok(events.includes("ring"));
  assert.ok(ringKart.gauge > 40);
});

test("soft walls and kart separation preserve motion; rescue returns to the safe road", () => {
  const a = createKart(track, 0, racers[0], false);
  const b = createKart(track, 1, racers[1], false);
  Object.assign(b, { x: a.x + 1, y: a.y, z: a.z, speed: 20 });
  a.speed = 25;
  resolveCollisions([a, b]);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 2.7);
  assert.ok(a.speed > 20);
  place(a, track, track.length * 0.10, 10.5);
  a.speed = 25;
  drive(a, DT, { accel: true }, track);
  assert.ok(a.d < track.width / 2 && a.speed > 15);
  a.safeS = track.length * 0.3;
  place(a, track, track.length * 0.36);
  a.y -= 10;
  a.airborne = true;
  drive(a, DT, {}, track);
  assert.ok(a.rescue > 1.7);
  drive(a, 1.85, {}, track);
  assert.equal(a.rescue, 0);
  assert.ok(Math.abs(a.d) < 1);
});

test("rescue checkpoints exclude the ramp, void and landing approach and never move ahead", () => {
  const ramp = track.ramps[0];
  const gap = track.gaps[0];
  for (const s of [ramp.s - 2, ramp.s + 2, gap.from + 2, gap.to - 2]) {
    const kart = createKart(track, 0, racers[0], false);
    place(kart, track, s);
    kart.safeS = s + 5;
    kart.y -= 10;
    kart.airborne = true;
    stepKart(track, kart);
    assert.ok(kart.rescue > 0);
    assert.ok(kart.safeS < ramp.s - ramp.length);
    assert.ok(kart.safeS < s);
    assert.equal(roadAt(track, kart.safeS, kart.safeD).onRoad, true);
    assert.notEqual(roadAt(track, kart.safeS, kart.safeD).edge, "void");
    drive(kart, 1.85, {}, track);
    assert.equal(kart.rescue, 0);
    assert.equal(kart.airborne, false);
  }
});

test("outer fences bound grass driving and balloon flight before the buildings", () => {
  for (const airborne of [false, true]) {
    const kart = createKart(track, 0, racers[0], false);
    const s = track.length * 0.46;
    const bounds = drivingBounds(track, s);
    place(kart, track, s, bounds.max + 1);
    Object.assign(kart, { speed: 25, airborne, y: kart.y + (airborne ? 8 : 0) });
    stepKart(track, kart, { accel: true });
    assert.ok(kart.d <= drivingBounds(track, kart.s).max - 0.79);
    assert.ok(kart.speed > 15);
  }
});

test("drafting, easy drift and steering assists use the normal driving model", () => {
  const kart = createKart(openTrack, 0, racers[0], false);
  kart.speed = 22;
  const events = [];
  for (let frame = 0; frame < 74; frame++) {
    const leader = {
      x: kart.x + Math.sin(kart.yaw) * 8,
      z: kart.z + Math.cos(kart.yaw) * 8,
    };
    stepKart(openTrack, kart, { accel: true }, {}, [leader], (type) => events.push(type));
  }
  assert.ok(events.includes("slipstream"));
  assert.ok(kart.slipstream > 1.9);
  const normal = createKart(openTrack, 0, racers[0], false);
  const easy = createKart(openTrack, 0, racers[0], false);
  normal.speed = easy.speed = 22;
  for (let frame = 0; frame < 60; frame++) {
    const input = { accel: true, steer: 0.4, drift: true };
    stepKart(openTrack, normal, input);
    stepKart(openTrack, easy, input, { easyDrift: true });
  }
  assert.ok(easy.driftCharge > normal.driftCharge * 1.15);
  const assisted = createKart(track, 0, racers[0], false);
  place(assisted, track, track.length * 0.46, 10);
  assisted.speed = 22;
  stepKart(track, assisted, { accel: true }, { steerAssist: true });
  assert.ok(assisted.steer < 0);
});

test("balloons can open from drift hops and airborne karts ignore grass slowing", () => {
  const hop = createKart(track, 0, racers[0], false);
  hop.speed = 22;
  stepKart(track, hop, { accel: true, steer: 0.4, drift: true });
  assert.ok(hop.airborne && hop.hop > 0);
  stepKart(track, hop, { accel: true, steer: 0.4, drift: true, balloon: true });
  assert.ok(hop.balloon && hop.gauge > 49);
  const ground = createKart(track, 0, racers[0], false);
  const air = createKart(track, 0, racers[0], false);
  for (const kart of [ground, air]) {
    place(kart, track, track.length * 0.46, 20);
    kart.speed = 30;
  }
  Object.assign(air, { y: air.y + 8, airborne: true });
  drive(ground, 0.5, { accel: true }, track);
  drive(air, 0.5, { accel: true, balloon: true }, track);
  assert.ok(air.speed > ground.speed + 8);
});
