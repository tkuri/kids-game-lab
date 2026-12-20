import { storage } from "../../../shared/storage.js";
import { createTrack, toWorld } from "./sim/track.js";
import { courses, courseOrder } from "./data/courses.js";
import { createRace, stepRace, stepVictoryLap, simulate } from "./sim/race.js";
import { DT } from "./sim/kart.js";
import { clamp } from "./sim/rng.js";
import { createRenderer } from "./render/scene.js";
import { createInput } from "./ui/input.js";
import { createHud } from "./ui/hud.js";
import { createScreens } from "./ui/screens.js";
import { loadProgress } from "./ui/settings.js";
import { createAudio } from "./audio/audio.js";
import { createRecorder, finishGhost, ghostPose, loadGhost, recordFrame, saveGhost } from "./sim/ghost.js";

const params = new URLSearchParams(location.search);
const debug = params.get("debug") === "1";
const store = storage("keisan-race");
const progress = loadProgress(store);
const settings = progress.settings;
// Tracks are built once per course and reused between races.
const tracks = new Map();
function trackFor(id) {
  if (!tracks.has(id)) tracks.set(id, createTrack(courses[id] || courses.town));
  return tracks.get(id);
}
if (debug && courseOrder.includes(params.get("course"))) settings.course = params.get("course");
// Debug preview of a loadout: ?look=machine,skin,balloon (never saved in debug mode).
if (debug && params.get("look")) {
  const [machine, skin, balloon] = params.get("look").split(",");
  Object.assign(progress.equipped, { machine: machine || "balloon", skin: skin || "normal", balloon: balloon || "round" });
}
let track = trackFor(settings.course);
const app = {
  debug, progress, settings, track,
  screen: "title", mode: "normal", paused: false,
  race: null, rewarded: false,
  // Grand prix state: index of the current course and every race's finishing order.
  gp: null,
  ghost: null, recorder: null, newGhost: null,
};
const audio = createAudio(settings);
let renderer;
let screens;
let accumulator = 0;
let lastTime = 0;
const input = createInput({
  pause: () => screens?.pause(),
  active: () => app.screen === "race",
  unlock: () => audio.unlock(),
});
const hud = createHud(track, audio);

// Switches the world, minimap and race track to another course.
function useCourse(id) {
  track = trackFor(id);
  app.track = track;
  renderer?.setTrack(track);
  hud.setTrack(track);
  audio.setSong(courses[id]?.theme.music ?? 0);
}

function save() {
  if (!debug) store.save(progress);
}

function demo() {
  input.clear();
  app.race = createRace({ seed: 37, track, mode: "free", playerAI: true, settings, look: progress.equipped });
  for (let i = 0; i < 60 * 8; i++) stepRace(app.race);
  renderer?.reset(app.race);
}

function debugNumber(key, fallback, low, high) {
  const value = Number(params.get(key));
  return debug && params.has(key) && Number.isFinite(value) ? clamp(value, low, high) : fallback;
}

function start() {
  input.clear();
  app.paused = false;
  app.rewarded = false;
  app.screen = "race";
  if (app.mode === "gp") settings.course = courseOrder[app.gp.index];
  useCourse(settings.course);
  renderer.setPlayerLook(progress.equipped);
  const seed = debugNumber("seed", Math.floor(Math.random() * 2147483647), 0, 4294967295);
  // Grand prix races are calculation or normal races depending on the cup setting.
  const raceMode = app.mode === "gp" ? (app.gp.math ? "keisan" : "normal") : app.mode;
  app.race = createRace({
    track, seed, mode: raceMode, settings,
    laps: debugNumber("laps", settings.laps, 1, 3),
    difficulty: settings.difficulty,
    playerAI: debug && params.get("autoplay") === "1",
    look: progress.equipped,
    fairRace: settings.fairRace,
  });
  app.recorder = app.mode === "ta" ? createRecorder() : null;
  app.ghost = app.mode === "ta" ? loadGhost(track.id) : null;
  app.newGhost = null;
  const view = debug ? params.get("view") : null;
  if (view === "fork") {
    app.mode = "keisan";
    app.race.mode = "keisan";
    app.race.phase = "race";
    app.race.time = 3;
    for (const kart of app.race.karts) {
      const s = track.forks[0].from - 44 - kart.id * 4;
      const d = kart.id % 2 ? 5 : -5;
      Object.assign(kart, toWorld(track, s, d), { s, d, speed: 26 });
      kart.progress.previousS = s;
      kart.progress.sector = Math.floor(s / track.length * track.sectors);
      kart.progress.nextSector = kart.progress.sector + 1;
    }
  }
  if (view === "items") {
    app.race.phase = "race";
    app.race.time = 3;
    app.race.karts[0].item = ["rocket", "balloon", "banana", "ice", "smoke", "shield", "magnet", "star", "warp", "lightning"].includes(params.get("item")) ? params.get("item") : "star";
    app.race.karts[0].speed = 24;
    if (params.get("use") === "1") stepRace(app.race, { item: true });
  }
  if (view === "finish") {
    // Preview: the player has just crossed the line and starts the winning run.
    app.race.phase = "race";
    app.race.time = 60;
    const player = app.race.karts[0];
    player.progress.lap = app.race.laps;
    player.finishTime = 60;
    player.speed = 26;
    app.race.playerFinishAt = 60;
  }
  const elapsed = debugNumber("elapsed", 0, 0, 210);
  if (elapsed > 0) {
    for (let i = 0; i < (elapsed + 3.5) * 60 && app.race.phase !== "result"; i++) stepRace(app.race);
  }
  document.getElementById("menus").replaceChildren();
  document.getElementById("dialogs").replaceChildren();
  document.getElementById("hud").hidden = false;
  accumulator = 0;
  hud.reset(app.race);
  renderer.reset(app.race);
  if (navigator.userActivation?.hasBeenActive) audio.unlock();
  hud.update(app.race);
}

function frame(now) {
  const dt = Math.min(0.1, (now - (lastTime || now)) / 1000);
  lastTime = now;
  const control = input.read();
  const live = app.screen === "race";
  if (!app.paused && app.screen !== "result") {
    accumulator += dt;
    let stepped = false;
    while (accumulator >= DT) {
      stepRace(app.race, live ? control : {});
      if (live && app.recorder && app.race.phase === "race") recordFrame(app.recorder, app.race.time, app.race.karts[0]);
      accumulator -= DT;
      stepped = true;
    }
    if (stepped) input.consumeAnswer();
    if (app.race.phase === "result") {
      if (live && app.recorder) {
        const kart = app.race.karts[0];
        app.newGhost = finishGhost(app.recorder, track.id, kart.finishTime ?? app.race.time, progress.equipped);
        app.recorder = null;
        if (!debug) saveGhost(app.newGhost);
      }
      if (live) screens.result();
      else demo();
    }
  } else if (!app.paused && app.screen === "result") {
    // The winning run keeps going behind the result panel.
    accumulator += dt;
    while (accumulator >= DT) {
      stepVictoryLap(app.race);
      accumulator -= DT;
    }
  }
  const view = debug && live ? params.get("view") : null;
  let displayRace = app.race;
  // Pose previews never alter race physics, progress, or the saved result.
  if (view === "balloon" || view === "drift") {
    const player = { ...app.race.karts[0] };
    if (view === "balloon") Object.assign(player, { balloon: true, airborne: true, y: player.y + 4 });
    if (view === "drift") Object.assign(player, { drift: 1, driftTier: 3 });
    displayRace = { ...app.race, karts: [player, ...app.race.karts.slice(1)] };
  }
  if (debug && app.screen === "shop" && params.has("angle")) {
    const angle = debugNumber("angle", 0, -100, 100);
    const player = app.race.karts[0];
    displayRace = { ...app.race, clock: (player.yaw + angle) / 0.45 };
  }
  const ghost = live && app.ghost && app.race.phase === "race" ? ghostPose(app.ghost, app.race.time) : null;
  renderer.render(displayRace, app.paused ? 0 : dt, {
    demo: app.screen !== "race" && app.screen !== "result", view, ghost,
    garage: app.screen === "shop",
  });
  if (live) hud.update(app.race);
  audio.update(app.race.karts[0], live && !app.paused && app.race.phase !== "result");
  if (debug) {
    window.__game = {
      phase: app.race.phase, screen: app.screen, mode: app.mode, course: track.id,
      time: app.race.time, paused: app.paused, seed: app.race.seed,
      position: app.race.karts[0].position, speed: app.race.karts[0].speed,
      player: app.race.karts[0], race: app.race,
    };
  }
  requestAnimationFrame(frame);
}

try {
  renderer = createRenderer(document.getElementById("world"), track, settings.quality);
  renderer.setPlayerLook(progress.equipped);
  screens = createScreens(app, {
    start, demo, save, useCourse,
    updateLook: () => renderer.setPlayerLook(progress.equipped),
    clearInput: () => input.clear(),
    updateSettings: () => renderer.setQuality(settings.quality),
  });
  document.getElementById("pause-button").addEventListener("click", screens.pause);
  document.addEventListener("pointerdown", () => audio.unlock(), { once: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && app.screen === "race" && !app.paused) screens.pause();
  });
  window.addEventListener("blur", () => {
    if (app.screen === "race" && !app.paused) screens.pause();
  });
  screens.title();
  if (debug) {
    app.mode = ["free", "keisan", "ta", "gp"].includes(params.get("mode")) ? params.get("mode") : "normal";
    if (app.mode === "gp") app.gp = { index: 0, results: [], math: settings.gpMath };
    if (params.get("start") === "race") start();
    const screen = params.get("screen");
    if (screen === "select") screens.select();
    if (screen === "settings") screens.settings();
    if (screen === "shop") screens.shop();
    if (screen === "collection") screens.collection();
    if (screen === "modes") screens.modes();
    if (screen === "result") {
      app.race = simulate({ track, seed: 42, laps: debugNumber("laps", 3, 1, 3) });
      screens.result(true);
    }
  }
  requestAnimationFrame(frame);
} catch (error) {
  const fatal = document.getElementById("fatal");
  fatal.hidden = false;
  fatal.textContent = "3Dの じゅんびが できなかったよ。ブラウザの 3Dひょうじを ONにして、もういちど ひらいてね。";
  const link = document.createElement("a");
  link.href = "../../index.html";
  link.textContent = " ゲームセンターへ";
  fatal.append(link);
  console.error(error);
}
