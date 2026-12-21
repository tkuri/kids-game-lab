// Entry point: wires the simulation, renderer, HUD, menus, sound and save data together.
import { storage } from "../../../shared/storage.js";
import { createRace, stepRace, standings, DT, NO_INPUT } from "./sim/race.js";
import { ALL_ANIMALS, STARTER_ANIMALS, animalOf } from "./sim/animals.js";
import { GP_ORDER, COURSES } from "./sim/courses.js";
import { ITEMS } from "./sim/items.js";
import { loadProgress, applyResult, buy, equip, animalUnlocked } from "./sim/progress.js";
import { cleanName, displayName, racerNames, RIVAL_NAMES } from "./sim/player-name.js";
import { createRenderer } from "./render/scene.js";
import { createInput } from "./ui/input.js";
import { createHud } from "./ui/hud.js";
import { createAudio } from "./audio/audio.js";
import * as UI from "./ui/screens.js";

const params = new URLSearchParams(location.search);
const debug = params.get("debug") === "1";
const store = storage("doubutsu-race");
const progress = loadProgress(store.load({}));
const settings = progress.settings;
const touchDevice = matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
if (touchDevice) document.body.classList.add("touch");
if (settings.reducedMotion || matchMedia("(prefers-reduced-motion: reduce)").matches) {
  settings.reducedMotion = settings.reducedMotion || false;
  document.body.classList.toggle("reduced", Boolean(settings.reducedMotion));
}
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const renderSettings = {
  get quality() {
    return settings.quality === "auto" ? (touchDevice ? "low" : "medium") : settings.quality;
  },
  get camera() {
    return settings.camera;
  },
  get reducedMotion() {
    return settings.reducedMotion || motionPreference.matches;
  },
};

const app = {
  progress,
  screen: "title",
  race: null,
  paused: false,
  pick: { mode: "race", animal: progress.last.animal, course: progress.last.course },
  gp: null,
  resultShown: false,
  endTimer: 0,
  rewarded: false,
};

const audio = createAudio(settings);
const hud = createHud(audio);
let renderer;
try {
  renderer = createRenderer(document.getElementById("world"), renderSettings);
} catch (error) {
  const fatal = document.getElementById("fatal");
  fatal.hidden = false;
  fatal.textContent = "この ブラウザでは 3Dが つかえないみたい。べつの ブラウザで ためしてね。";
  throw error;
}
const input = createInput({
  onPause: () => togglePause(),
  isActive: () => app.screen === "race" && !app.paused,
  onFirstInput: () => audio.unlock(),
});
window.addEventListener("pointerdown", () => audio.unlock(), { once: true });
window.addEventListener("touchstart", () => document.body.classList.add("touch"), { once: true, passive: true });
document.getElementById("pause-button").addEventListener("click", () => togglePause());
document.addEventListener("visibilitychange", () => {
  if (document.hidden && app.screen === "race" && !app.paused) togglePause();
});

function save() {
  if (!debug) store.save(progress);
}

// --- Races ---------------------------------------------------------------------

function lookFor(animal) {
  return { ...progress.equipped[animal] };
}

function newRace(options) {
  const race = createRace({
    difficulty: settings.difficulty,
    interference: settings.interference,
    assist: settings.assist,
    look: lookFor(options.animal || app.pick.animal),
    ...options,
  });
  app.race = race;
  app.resultShown = false;
  app.rewarded = false;
  app.endTimer = 0;
  renderer.setRace(race);
  hud.setRace(race);
  return race;
}

// Attract-mode race behind the title screen.
function startDemo() {
  const course = "wakuwaku";
  const race = newRace({
    course, mode: "race", seed: 17, rivals: 5, animal: "rabbit",
    rivalAnimals: ["lion", "cheetah", "dog", "cat"],
    interference: false, assist: false,
  });
  for (const r of race.racers) r.look = {};
  race.time = 0;
  poseDemo(race);
  renderer.setCamera("demo");
  audio.setSong(COURSES[course].theme);
}

// Keep the selected animal facing the lens on its podium.
function startShowcase() {
  const others = ALL_ANIMALS.filter((a) => a !== ALL_ANIMALS[0]);
  const race = createRace({ mode: "plaza", animal: ALL_ANIMALS[0], rivalAnimals: others, seed: 3 });
  race.racers.forEach(r => {
    r.ai = null;
    r.yaw = 0;
    r.look = lookFor(r.animal);
    r.cooldown = 99;
  });
  app.race = race;
  app.showcase = true;
  renderer.setRace(race);
  renderer.setCamera("front");
  updateShowcase();
}

function updateShowcase() {
  const race = app.race;
  if (!race || !app.showcase) return;
  race.racers.forEach((r) => {
    r.look = lookFor(r.animal);
    const chosen = r.animal === app.pick.animal;
    r.x = chosen ? 0 : 24;
    r.y = chosen ? .38 : 0;
    r.z = -9.6;
    r.state = "run";
  });
  renderer.setFocus(ALL_ANIMALS.indexOf(app.pick.animal));
}

function startRace() {
  const mode = app.pick.mode;
  progress.last.animal = app.pick.animal;
  progress.last.course = app.pick.course;
  save();
  UI.clearMenus();
  app.showcase = false;
  if (mode === "gp" && !app.gp) app.gp = createGp();
  let options;
  if (mode === "gp") {
    const gp = app.gp;
    options = { mode: "race", course: GP_ORDER[gp.index], animal: app.pick.animal, rivalAnimals: gp.rivals, names: gp.names, seed: gp.seed + gp.index * 17, difficulty: gp.difficulty };
  } else if (mode === "survival") {
    options = { mode: "survival", animal: app.pick.animal, seed: Math.floor(Math.random() * 1e6) };
  } else {
    options = { mode, course: app.pick.course, animal: app.pick.animal, seed: Math.floor(Math.random() * 1e6) };
  }
  if (debug && params.has("seed")) options.seed = Number(params.get("seed"));
  if (debug && params.get("ai") === "1") options.playerAI = true;
  const race = newRace({ ...options, playerName: progress.playerName });
  app.screen = "race";
  app.paused = false;
  hud.show(true);
  renderer.setCamera(mode === "survival" ? "arena" : "intro");
  audio.setSong(race.course.theme);
  input.clear();
  if (race.playerName && race.mode !== "plaza") hud.banner(`がんばれ、${race.playerName}！`, "good cheer", 3);
  if (debug && params.has("skip")) {
    for (let i = 0; i < 60 * Number(params.get("skip")); i++) stepRace(race, NO_INPUT);
    renderer.setCamera(mode === "survival" ? "arena" : "follow");
  }
}

function startPlaza() {
  UI.clearMenus();
  app.showcase = false;
  app.gp = null;
  const animals = STARTER_ANIMALS.filter((a) => a !== app.pick.animal);
  const race = newRace({ mode: "plaza", animal: animalUnlocked(progress, app.pick.animal) ? app.pick.animal : "rabbit", rivalAnimals: animals, seed: 5, playerName: progress.playerName });
  app.screen = "race";
  app.paused = false;
  hud.show(true);
  renderer.setCamera("follow");
  audio.setSong("plaza");
  if (!progress.achievements.plaza) {
    progress.achievements.plaza = true;
    save();
  }
  hud.banner("アニマルひろば！ ゲートを くぐると どうぶつが かわるよ", "good", 3);
  void race;
}

// --- Grand prix --------------------------------------------------------------------

function createGp() {
  const seed = Math.floor(Math.random() * 1e6);
  const pool = [];
  while (pool.length < 7) pool.push(...STARTER_ANIMALS);
  const rivals = pool.slice(0, 7).sort(() => Math.random() - 0.5);
  const names = racerNames(progress.playerName, RIVAL_NAMES.slice(0, 7));
  const gp = {
    index: 0,
    seed,
    rivals,
    names,
    difficulty: settings.difficulty,
    points: new Array(8).fill(0),
    done: false,
    order() {
      return gp.points
        .map((points, i) => ({ points, i, name: names[i], animal: i === 0 ? app.pick.animal : rivals[i - 1], isPlayer: i === 0 }))
        .sort((a, b) => b.points - a.points || a.i - b.i);
    },
  };
  return gp;
}

const GP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];

// --- Main loop -------------------------------------------------------------------

let last = performance.now();
const frameEvents = [];
let accumulator = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const race = app.race;
  const events = frameEvents;
  events.length = 0;
  if (race && !app.paused) {
    accumulator += dt;
    let steps = 0;
    while (accumulator >= DT && steps < 6) {
      const control = app.screen === "race" ? input.read() : NO_INPUT;
      if (renderer.view.camMode === "demo") {
        race.time += DT;
        poseDemo(race);
      } else if (app.showcase) stepShowcase(race);
      else stepRace(race, control);
      events.push(...race.events);
      accumulator -= DT;
      steps++;
    }
    if (steps >= 6) accumulator = 0;
    if (app.screen === "race") onRaceEvents(race, events);

  }
  if (race) {
    renderer.update(app.paused ? 0 : dt, events);
    if (app.screen === "race") hud.update(dt, race.racers[renderer.focus] || race.racers[0]);
  }
  requestAnimationFrame(frame);
}

function stepShowcase(race) {
  race.time += DT;
  for (const r of race.racers) {
    r.stateTime += DT;
    r.dance += DT;
    r.vx = 0;
    r.vz = 0;
    r.grounded = true;
  }
}

// Stage a short tracking shot on the exit of the hammer bridge.
const demoLanes = [0, .98, -1.52, 1.95, -.46];
function poseDemo(race) {
  const t = renderSettings.reducedMotion ? 0 : race.time;
  const z = 85 + 1.7 * Math.sin(t * .71);
  for (const h of race.world.hazards) h.t = t;
  for (const r of race.racers) {
    const i = r.index;
    r.state = "run";
    r.grounded = true;
    r.vz = 8;
    r.x = demoLanes[i] ?? i + 4;
    r.y = 0;
    r.z = z - i * .78 + .24 * Math.sin(t * 2 + i);
    r.yaw = 0;
  }
}

const SOUND_FOR = {
  jump: "jump", airJump: "airJump", superJump: "superJump", bounce: "bounce", dash: "dash", pounce: "pounce",
  chomp: "chomp", chompMiss: "chompMiss", chompBall: "chompBall", spit: "spit", wave: "wave", bigWave: "bigWave",
  hit: "hit", fall: "fall", itemBox: "itemBox", useItem: "useItem", boost: "boost", cannon: "cannon",
  change: "change", bomb: "bomb", slip: "slip", barrier: "barrier", updraft: "superJump",
  turbo: "boost", board: "board", swing: "swing", clang: "clang", swordHit: "clang", knightDown: "knightDown",
  dropout: "knightDown", stroke: "stroke", bite: "bite", taskDone: "shortcut", snowBody: "checkpoint", topple: "slip",
  flap: "flap", ring: "ring", pin: "pin", pedal: "pedal", bigBounce: "superJump",
};

function onRaceEvents(race, events) {
  const player = race.racers[0];
  for (const e of events) {
    const r = race.racers[e.id];
    const mine = e.id === 0;
    const near = r && Math.hypot(r.x - player.x, r.z - player.z) < 22;
    if (SOUND_FOR[e.type] && (mine || (near && !["jump", "flap", "pedal"].includes(e.type)))) audio.play(SOUND_FOR[e.type]);
    if (e.type === "land" && mine && (e.impact || 0) < -10) audio.play("land");
    if (!mine) {
      if (e.type === "chomp" && e.victim === 0) hud.banner(`${r.name}の ライオンに ぱっくん された！`, "bad");
      if (e.type === "sleep" && e.id === 0) hud.banner("ねむらされた… Zzz", "bad");
      if ((e.type === "wave" || e.type === "bigWave") && player.state === "sleep") hud.banner(`${r.name}の いぬの ねむねむウェーブ！`, "bad");
      if (e.type === "swordHit" && e.victim === 0) hud.banner(`${r.name}に ポカッと された！`, "bad", 1);
      if (e.type === "dropout" && race.course.duels.length) hud.banner(`${r.name}が だつらく〜！`, "good", 1.4);
      if (e.type === "finish" && e.place === 1 && !player.finished && race.mode !== "plaza") hud.banner(`${r.name}が 1ばんに ゴール！`, "", 1.4);
      continue;
    }
    if (e.type === "sleep") hud.banner("ねむらされた… ジャンプれんだ！", "bad");
    if (e.type === "checkpoint") {
      audio.play("checkpoint");
      // Event courses announce the next event instead.
      if (!race.course.stages.length) hud.banner("チェックポイント！", "good", 1);
    }
    if (e.type === "stage") {
      const stage = race.course.stages[e.stage];
      hud.banner(`${stage.icon} ${stage.name}`, "good", 1.8);
    }
    if (e.type === "dropout") hud.banner("だつらく〜！ もういちど ちょうせん！", "bad", 1.6);
    if (e.type === "knightDown") hud.banner(e.boss ? "ナイトの おうさまを たおした！" : "ナイトが だつらく！ すすめ！", "good", 1.4);
    if (e.type === "topple") hud.banner("わわわっ！ おっこちた！", "bad", 1.2);
    if (e.type === "snowBody") hud.banner("からだ できた！ つぎは あたま！", "good", 1.4);
    if (e.type === "taskDone") hud.banner(e.task === "snow" ? "⛄ ゆきだるま かんせい！" : "ごちそうさま！ おなか いっぱい！", "good", 1.6);
    if (e.type === "shortcut") {
      audio.play("shortcut");
      hud.banner(`ちかみち はっけん！「${e.name}」`, "good", 2.2);
    }
    if (e.type === "chomp") hud.banner(`パクッ！ ${race.racers[e.victim].name}を つかまえた！`, "good");
    if (e.type === "wave") hud.banner(e.count ? `${e.count}ひきを ねむらせた！` : "ねむねむ〜（だれも いなかった）", e.count ? "good" : "");
    if (e.type === "bigWave") hud.banner(`ねむねむ だいウェーブ！ ${e.count}ひき すやすや`, "good", 2);
    if (e.type === "itemBox" && e.item) hud.banner(`${ITEMS[e.item].icon} ${ITEMS[e.item].name}！`, "", 1.3);
    if (e.type === "fall" && e.reason !== "duel") hud.banner(e.reason === "retry" ? "チェックポイントへ もどるよ" : "あわわ… おちちゃった！", "bad", 1.2);
    if (e.type === "change") hud.banner(`${animalOf(e.animal).icon} ${animalOf(e.animal).name}に へんしん！`, "good", 1.4);
    if (e.type === "out") hud.banner("おちちゃった！ アウト…", "bad", 2);
    if (e.type === "finish") {
      audio.play("finish");
      const solo = race.mode === "time" || race.mode === "free";
      const prefix = race.playerName ? `${race.playerName} ` : "";
      hud.banner(solo ? `${prefix}ゴール！` : `${prefix}ゴール！ ${e.place}い！`, "big", 3);
      renderer.setCamera("finish");
    }
  }
  if (race.phase === "go" && renderer.view.camMode === "intro" && race.time > 0.2) renderer.setCamera(race.mode === "survival" ? "arena" : "follow");
  // Survival: when the player is out, watch the others.
  if (race.mode === "survival" && player.out && renderer.focus === 0) {
    const alive = race.racers.findIndex((r) => !r.out);
    if (alive >= 0) renderer.setFocus(alive);
  }
  if (race.over && !app.resultShown) {
    app.endTimer += DT * events.length + 0.016;
    if (app.endTimer > (race.mode === "survival" ? 1.2 : 2.2)) finishRace();
  }
}

function finishRace() {
  const race = app.race;
  app.resultShown = true;
  const table = standings(race);
  const player = race.racers[0];
  const place = table.find((s) => s.index === 0).place;
  let gpWin = false;
  if (app.gp) {
    for (const s of table) app.gp.points[s.index] += GP_POINTS[s.place - 1] ?? 0;
    app.gp.index++;
    if (app.gp.index >= GP_ORDER.length) {
      app.gp.done = true;
      const order = app.gp.order();
      const gpPlace = order.findIndex((e) => e.isPlayer) + 1;
      gpWin = gpPlace === 1;
      const key = `gp:${app.gp.difficulty}`;
      if (gpPlace <= 3 && (!progress.trophies[key] || gpPlace < progress.trophies[key])) progress.trophies[key] = gpPlace;
    }
  }
  const changedTo = race.mode === "change" ? [...new Set(race.events.filter(() => false))] : [];
  const reward = applyResult(progress, {
    mode: app.gp ? "gp" : race.mode,
    course: race.courseId,
    difficulty: race.difficulty.id,
    animal: app.pick.animal,
    place,
    racers: race.racers.length,
    time: player.finishTime ?? race.time,
    finished: player.finished,
    stats: player.stats,
    gpWin,
    survived: race.mode === "survival" && !player.out,
    changedTo: app.changedTo ? [...app.changedTo] : changedTo,
  });
  if (gpWin) {
    progress.coins += 1000;
    reward.coins += 1000;
    reward.lines.push({ label: "グランプリ ゆうしょう！", coins: 1000 });
  }
  save();
  audio.play("coin");
  hud.show(false);
  app.screen = "result";
  UI.showResult(app, { standings: table, place, reward }, actions);
}

function togglePause() {
  if (app.screen !== "race") return;
  app.paused = !app.paused;
  if (app.paused) UI.showPause(app, actions);
  else UI.clearDialogs();
  input.clear();
}

function toTitle() {
  app.screen = "title";
  app.paused = false;
  app.gp = null;
  app.showcase = false;
  hud.show(false);
  UI.clearDialogs();
  startDemo();
  UI.showTitle(app, actions);
}

function toAnimalSelect() {
  app.screen = "select";
  hud.show(false);
  UI.clearDialogs();
  if (!app.showcase) startShowcase();
  updateShowcase();
  UI.showAnimalSelect(app, actions);
}

// --- Menu actions --------------------------------------------------------------------

const actions = {
  playerName() {
    input.clear();
    UI.showNameDialog(app, actions);
  },
  saveName(raw) {
    progress.playerName = cleanName(raw);
    save();
    if (app.screen === "title") UI.showTitle(app, actions);
    else UI.showAnimalSelect(app, actions);
    UI.toast(`${displayName(progress.playerName)}、よろしくね！`);
  },
  click: () => {
    audio.unlock();
    audio.play("click");
  },
  title: toTitle,
  pickMode(mode) {
    app.pick.mode = mode;
    app.gp = null;
    toAnimalSelect();
  },
  selectAnimal(id) {
    app.pick.animal = id;
    updateShowcase();
    UI.showAnimalSelect(app, actions);
  },
  animalNext() {
    if (!animalUnlocked(progress, app.pick.animal)) return;
    app.screen = "course";
    UI.showCourseSelect(app, actions);
  },
  dressUp() {
    app.shopReturn = "select";
    UI.showShop(app, actions, "color");
  },
  selectCourse(id) {
    app.pick.course = id;
    UI.showCourseSelect(app, actions);
  },
  setDifficulty(id) {
    settings.difficulty = id;
    save();
    UI.showCourseSelect(app, actions);
  },
  setInterference(v) {
    settings.interference = v === "1";
    save();
    UI.showCourseSelect(app, actions);
  },
  setAssist(v) {
    settings.assist = v === "1";
    save();
    UI.showCourseSelect(app, actions);
  },
  back: toAnimalSelect,
  startRace,
  plaza: startPlaza,
  again() {
    UI.clearMenus();
    if (app.gp && app.gp.done) app.gp = null;
    if (app.race?.mode === "plaza") startPlaza();
    else startRace();
  },
  gpNext() {
    UI.clearMenus();
    startRace();
  },
  changeAnimal() {
    app.gp = null;
    toAnimalSelect();
  },
  changeCourse() {
    app.gp = null;
    app.screen = "course";
    if (!app.showcase) startShowcase();
    UI.showCourseSelect(app, actions);
  },
  resume() {
    togglePause();
  },
  restart() {
    UI.clearDialogs();
    app.paused = false;
    if (app.gp) app.gp.points = app.gp.points;
    startRace();
  },
  quit: toTitle,
  toggleSound() {
    settings.sound = !settings.sound;
    audio.apply();
    save();
    UI.showPause(app, actions);
  },
  toggleAssist() {
    settings.assist = !settings.assist;
    if (app.race) app.race.assist = settings.assist;
    save();
    UI.showPause(app, actions);
  },
  shop() {
    app.shopReturn = "title";
    app.screen = "shop";
    startShowcase();
    UI.showShop(app, actions, "hat");
  },
  shopTab(tab) {
    UI.showShop(app, actions, tab);
  },
  shopAnimal(id, tab) {
    app.pick.animal = id;
    updateShowcase();
    UI.showShop(app, actions, tab);
  },
  buy(...parts) {
    const id = parts.join(":");
    const result = buy(progress, id);
    if (result.ok) {
      audio.play("coin");
      const item = result.item;
      if (item.type === "color") equip(progress, item.animal, "color", item.value);
      else if (item.type !== "animal") equip(progress, app.pick.animal, item.type, item.value);
      UI.toast(`${item.name} を てに いれた！`);
      save();
      updateShowcase();
    } else {
      UI.toast(result.reason);
    }
    const tab = id.split(":")[0];
    UI.showShop(app, actions, tab);
  },
  equip(type, value) {
    equip(progress, app.pick.animal, type, value);
    save();
    updateShowcase();
    UI.showShop(app, actions, type);
  },
  shopDone() {
    if (app.shopReturn === "select") toAnimalSelect();
    else toTitle();
  },
  records() {
    app.screen = "records";
    UI.showRecords(app, actions);
  },
  settings() {
    app.screen = "settings";
    UI.showSettings(app, actions);
  },
  setting(key, value) {
    const parsed = value === "true" ? true : value === "false" ? false : Number.isNaN(Number(value)) ? value : Number(value);
    settings[key] = parsed;
    audio.apply();
    document.body.classList.toggle("reduced", Boolean(settings.reducedMotion));
    if (key === "quality") renderer.resize();
    save();
    UI.showSettings(app, actions);
  },
  help() {
    UI.showHelp(app.screen === "race" ? "dialogs" : "menus", actions);
  },
  closeHelp() {
    if (app.screen === "race") UI.showPause(app, actions);
    else UI.showTitle(app, actions);
  },
};

// Change race: remember every animal the player turned into.
const originalOnRaceEvents = onRaceEvents;
void originalOnRaceEvents;
app.changedTo = new Set();

// --- Boot -------------------------------------------------------------------------

function boot() {
  if (debug && params.get("start")) {
    app.pick.mode = params.get("mode") || "race";
    app.pick.animal = params.get("animal") || app.pick.animal;
    app.pick.course = params.get("course") || app.pick.course;
    if (params.get("start") === "plaza") startPlaza();
    else startRace();
  } else if (debug && params.get("screen") === "select") {
    app.pick.mode = "race";
    toAnimalSelect();
  } else if (debug && params.get("screen") === "shop") {
    actions.shop();
  } else if (debug && params.get("screen") === "course") {
    app.pick.mode = params.get("mode") || "race";
    toAnimalSelect();
    actions.animalNext();
  } else {
    toTitle();
  }
  requestAnimationFrame(frame);
}
boot();

if (debug) window.__game = { app, progress, settings, renderer };
