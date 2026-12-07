import test from "node:test";
import assert from "node:assert/strict";
import { defaultProgress, validateProgress, purchase, equip, applyResult } from "../src/sim/progress.js";
import { Camera } from "../src/render/camera.js";
import { debugOptions, debugGame } from "../src/ui/debug.js";
import { hidesCharacter, fadeScenery } from "../src/render/occlusion.js";
import { placeBadge } from "../src/ui/indicator-layout.js";

test("presentation settings survive purchases, equipment and result saves; corrupt values recover", () => {
  const progress = defaultProgress();
  progress.stars = 200;
  Object.assign(progress.settings, {
    bgmVolume: 0.7,
    buttonSize: 1.4,
    defaultEvents: false,
    sound: false,
    reducedMotion: true,
  });
  const bought = purchase(progress, "hat:knit").progress;
  const equipped = equip(bought, "piko", "hat:knit").progress;
  const completed = applyResult(equipped, {
    completed: true,
    mode: "runner",
    role: "runner",
    outcome: "runner",
    escaped: true,
  }).progress;
  assert.deepEqual(completed.settings, progress.settings);
  assert.equal(validateProgress(JSON.parse(JSON.stringify(completed))).looks.piko.hat, "knit");
  progress.settings.bgmVolume = Infinity;
  progress.settings.buttonSize = 999;
  progress.settings.defaultEvents = "wrong";
  const recovered = validateProgress(progress);
  assert.equal(recovered.settings.bgmVolume, 0.4);
  assert.equal(recovered.settings.buttonSize, 1);
  assert.equal(recovered.settings.defaultEvents, true);
});

test("camera pointer coordinates round-trip at all target aspect ratios", () => {
  for (const [width, height] of [
    [1280, 720],
    [844, 390],
    [390, 844],
  ]) {
    const camera = new Camera();
    camera.update({ x: 31, y: 24 }, width, height, 0, true);
    const screen = camera.project(29.5, 26.8);
    const world = camera.unproject(screen.x, screen.y);
    assert.ok(Math.abs(world.x - 29.5) < 1e-10);
    assert.ok(Math.abs(world.y - 26.8) < 1e-10);
  }
});

test("all debug routing is gated by debug=1", () => {
  assert.equal(debugOptions("?start=hunter&result=runner&duration=1"), null);
  assert.equal(debugOptions("?debug=0&screen=wardrobe"), null);
  assert.equal(debugOptions("?debug=1&start=hunter").start, "hunter");
  const config = defaultProgress().settings.lastConfig;
  assert.equal(
    debugGame({ start: "free" }, config).actors.some((a) => a.role === "hunter"),
    false,
  );
  const cage = debugGame({ start: "free", view: "cage" }, { ...config, runnerCount: 1, hunterCount: 0 });
  assert.equal(cage.cages.length, 1);
  assert.equal(cage.cages[0].progress, 0.58);
});

test("scenery fades for either team, restores smoothly, and leaves front actors alone", () => {
  const camera = new Camera();
  camera.update({ x: 10, y: 10 }, 1280, 720, 0, true);
  for (const art of ["tree", "lollipopTree", "cookieHouse", "flowerHouse", "candyTunnel"]) {
    const object = { art, x: 10, y: 12, width: 4, height: 3 };
    for (const role of ["runner", "hunter"]) {
      assert.equal(hidesCharacter(object, { x: 10, y: 10, role }, camera), true);
      assert.equal(hidesCharacter(object, { x: 10, y: 13, role }, camera), false);
      assert.equal(hidesCharacter(object, { x: 18, y: 10, role }, camera), false);
    }
  }
  const fading = fadeScenery(1, true, 0.1, false);
  assert.ok(fading > 0.35 && fading < 1);
  assert.ok(fadeScenery(fading, false, 0.1, false) > fading);
  assert.equal(fadeScenery(1, true, 0.1, true), 0.35);
});

test("crowded edge badges remain separate and yield to the teammate panel", () => {
  for (const [width, height] of [
    [1280, 720],
    [844, 390],
    [390, 844],
  ]) {
    const occupied = [];
    const zones = [{ left: 0, right: 140, top: 0, bottom: 210 }];
    for (let index = 0; index < 6; index++) {
      const badge = placeBadge({ x: 33, y: height * 0.5 }, true, width, height, zones, occupied);
      assert.ok(badge.x >= 29 && badge.x <= width - 29);
      assert.ok(badge.y >= 29 && badge.y <= height - 29);
      assert.ok(occupied.every((other) => Math.hypot(other.x - badge.x, other.y - badge.y) >= 60));
      assert.ok(badge.y - 29 >= 214 || badge.x - 29 >= 144);
      occupied.push(badge);
    }
  }
});
