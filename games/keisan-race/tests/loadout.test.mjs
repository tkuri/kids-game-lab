import test from "node:test";
import assert from "node:assert/strict";
import { createRace, stepRace, raceSummary } from "../src/sim/race.js";
import { createTrack } from "../src/sim/track.js";
import { courses, courseOrder } from "../src/data/courses.js";
import { hitKart } from "../src/sim/items.js";
import { applyLoadout, resetLapSkills } from "../src/sim/loadout.js";
import { createRecorder, finishGhost, ghostPose, loadGhost, recordFrame, saveGhost } from "../src/sim/ghost.js";
import { applyRaceResult, defaultProgress } from "../src/sim/progress.js";
import { gpStandings } from "../src/sim/rewards.js";

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

const target = () => ({ invincible: 0, star: 0, shield: 0, item: null, finishTime: null, coins: 5, speed: 20 });

test("the player's loadout applies machine mods and the skin's cheat skill", () => {
  const race = createRace({ seed: 1, look: { machine: "gt", skin: "ninja", balloon: "star" } });
  const player = race.karts[0];
  assert.equal(player.look.machine, "gt");
  assert.ok(player.mods.topSpeed > 1, "GT is faster on straights");
  assert.equal(player.skill.dodgePerLap, 1);
  // Rivals keep their tuned handling but carry their own looks.
  assert.ok(race.karts.slice(1).every((kart) => kart.mods.topSpeed === 1 && kart.look));
});

test("fair races keep the look but remove every cheat skill", () => {
  const race = createRace({ seed: 1, look: { machine: "mini", skin: "legend" }, fairRace: true });
  assert.equal(race.karts[0].look.skin, "legend");
  assert.ok(race.karts.every((kart) => !kart.skill || Object.keys(kart.skill).length === 0));
});

test("ninja dodges one hit per lap and refills on the next lap", () => {
  const kart = applyLoadout(target(), { skin: "ninja" });
  assert.equal(hitKart(kart, "banana"), false, "first hit is dodged");
  kart.invincible = 0;
  assert.equal(hitKart(kart, "banana"), true, "second hit lands");
  resetLapSkills(kart);
  kart.invincible = 0;
  assert.equal(hitKart(kart, "banana"), false, "dodge refills each lap");
});

test("penguin slips on bananas for half as long", () => {
  const normal = applyLoadout(target(), { skin: "normal" });
  const penguin = applyLoadout(target(), { skin: "penguin" });
  hitKart(normal, "banana");
  hitKart(penguin, "banana");
  assert.ok(penguin.stun < normal.stun * 0.6);
});

test("time attack is a solo race without item boxes", () => {
  const race = createRace({ seed: 3, mode: "ta", playerAI: true, laps: 1 });
  assert.equal(race.mode, "ta");
  assert.equal(race.karts.length, 1);
  assert.equal(race.boxes.length, 0);
  for (let frame = 0; frame < 60 * 120 && race.phase !== "result"; frame++) stepRace(race);
  assert.equal(race.phase, "result");
  const summary = raceSummary(race);
  assert.equal(summary.racers, 1);
  const progress = defaultProgress();
  const outcome = applyRaceResult(progress, summary);
  assert.ok(outcome.summary.newBest);
  assert.equal(progress.stats.wins, 0, "solo runs are not wins");
  assert.ok(progress.bestTimes.town > 0);
});

test("ghosts record on a fixed 20 Hz schedule and only faster runs replace them", () => {
  const recorder = createRecorder();
  for (let frame = 0; frame < 60 * 3; frame++) {
    recordFrame(recorder, frame / 60, { x: frame / 6, y: 0, z: 0, yaw: 0, balloon: false });
  }
  assert.equal(recorder.frames.length, 60);
  const ghost = finishGhost(recorder, "town", 50, {});
  assert.ok(Math.abs(ghostPose(ghost, 1.5).x - 15) < 0.2);
  const store = memoryStorage();
  assert.equal(saveGhost(ghost, store), true);
  assert.equal(saveGhost({ ...ghost, time: 55 }, store), false);
  assert.equal(loadGhost("town", store).time, 50);
  assert.equal(loadGhost("candy", store), null);
});

test("grand prix standings add points over the four courses", () => {
  const race = (order) => order.map((id, i) => ({ id, name: `r${id}`, position: i + 1 }));
  const standings = gpStandings([race([0, 1, 2]), race([1, 0, 2]), race([0, 2, 1]), race([2, 0, 1])]);
  assert.equal(standings[0].id, 0);
  assert.equal(standings[0].points, 10 + 8 + 10 + 8);
  assert.equal(courseOrder.length, 4);
});

test("calculation races finish on every course", () => {
  for (const id of courseOrder) {
    const track = createTrack(courses[id]);
    const race = createRace({ seed: 11, track, mode: "keisan", playerAI: true, laps: 1 });
    for (let frame = 0; frame < 60 * 150 && race.phase !== "result"; frame++) stepRace(race);
    assert.equal(race.phase, "result", `${id} finishes`);
    const math = race.karts[0].math;
    assert.ok(math.correct + math.mistakes.length >= 1, `${id} asked a question`);
  }
});
