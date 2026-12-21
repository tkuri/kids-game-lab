import { bindNames } from "./ui/names.js";
import { storage } from "../../../shared/storage.js";
import { createGame, stepGame } from "./sim/game.js";
import { defaultProgress, validateProgress, purchase, equip, applyResult } from "./sim/progress.js";
import { gameSummary } from "./sim/rewards.js";
import { characters } from "./data/characters.js";
import { Renderer } from "./render/renderer.js";
import { portrait, drawCharacter } from "./render/character-art.js";
import { Audio } from "./audio/audio.js";
import { Input } from "./ui/input.js";
import { HUD } from "./ui/hud.js";
import { screenHTML } from "./ui/screens.js";
import { plazaActors } from "./ui/plaza.js";
import { debugOptions, debugGame } from "./ui/debug.js";

const canvas = document.querySelector("#world");
const ui = document.querySelector("#ui");
const hudRoot = document.querySelector("#hud");
const overlay = document.querySelector("#overlay");
const saved = storage("tousouchuu2");
const audio = new Audio();
const renderer = new Renderer(canvas);
const debug = debugOptions(location.search);
const state = {
  progress: validateProgress(saved.load(defaultProgress())),
  config: null,
  screen: "plaza",
  game: null,
  countdown: 0,
  wardrobeRole: "runner",
  wardrobeSlot: "hat",
  collectionTab: "characters",
  result: null,
  resultGame: null,
};
state.config = { ...state.progress.settings.lastConfig };
let park = plazaActors(state.progress);
let realTime = 0;
let lastFrame = 0;
let lastHUD = 0;
let toastUntil = 0;
const systemMotion = matchMedia("(prefers-reduced-motion: reduce)");
const reduced = () => systemMotion.matches || state.progress.settings.reducedMotion;
const input = new Input(
  canvas,
  null,
  () => togglePause(),
  () => state.screen === "playing",
  renderer.camera,
);
const hud = new HUD(
  hudRoot,
  () => togglePause(),
  () => {
    void audio.unlock();
    if (!state.game?.paused && state.countdown <= 0) input.pulse = true;
  },
);

function save() {
  if (!saved.save(state.progress)) toast("ほぞんできないけれど、このまま あそべるよ。");
}

function toast(text, seconds = 3) {
  document.querySelector("#toast").textContent = text;
  toastUntil = realTime + seconds;
}

function settings() {
  audio.enabled = state.progress.settings.sound;
  audio.volume = state.progress.settings.bgmVolume;
  document.documentElement.style.setProperty("--button-size", state.progress.settings.buttonSize);
  document.body.classList.toggle("reduced", reduced());
}

function show(screen) {
  state.screen = screen;
  input.clear();
  overlay.innerHTML = "";
  hudRoot.hidden = screen !== "playing";
  ui.hidden = screen === "playing";
  if (screen !== "playing") {
    ui.innerHTML = screenHTML(screen, state);
    ui.querySelector(".sheet")?.scrollTo(0, 0);
  }
  if (screen === "plaza") {
    state.game = null;
    park = plazaActors(state.progress);
  }
  if (debug && state.game) {
    state.game.screen = screen;
    state.game.phase = screen;
    state.game.mode = state.game.config.mode;
    window.__game = state.game;
  }
}

function setupMode(mode) {
  const sameMode = state.config.mode === mode;
  const role =
    mode === "hunter" ? "hunter" : mode === "runner" ? "runner" : sameMode ? state.config.role : "runner";
  const sameRole = state.config.role === role;
  state.config = {
    ...state.config,
    mode,
    role,
    runnerCount: sameRole ? state.config.runnerCount : role === "hunter" ? 6 : 5,
    hunterCount: mode === "free" ? 0 : Math.max(1, sameRole ? state.config.hunterCount : 2),
    events: sameMode ? state.config.events : state.progress.settings.defaultEvents,
    missions: mode !== "free",
  };
  show("setup");
}

function readSetup(form) {
  const data = new FormData(form);
  const duration =
    data.get("durationChoice") === "custom"
      ? Math.min(15, Math.max(1, Number(data.get("customMinutes")) || 3)) * 60
      : Number(data.get("durationChoice"));
  state.config = {
    ...state.config,
    role: data.get("role") ?? state.config.role,
    stageId: data.get("stageId"),
    durationSec: duration,
    difficulty: data.get("difficulty"),
    runnerCount: Number(data.get("runnerCount")),
    hunterCount: Number(data.get("hunterCount")),
    events: data.get("events") === "on",
    missions: state.config.mode !== "free" || data.get("missions") === "on",
  };
}

function startGame(skipCountdown = false, readyGame = null) {
  const role = state.config.mode === "hunter" ? "hunter" : state.config.role;
  const seed = debug?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
  state.game =
    readyGame ?? createGame({ ...state.config, seed, playerCharacter: state.progress.selected[role] });
  state.countdown = skipCountdown ? 0 : 3;
  state.game.phase = state.countdown ? "countdown" : "playing";
  state.game.mode = state.game.config.mode;
  hud.teamKey = "";
  hud.banner = null;
  renderer.effects.particles = [];
  renderer.effects.pops = [];
  renderer.springs.clear();
  renderer.sceneryOpacity.clear();
  if (readyGame?.presentationFrozen) {
    for (const event of readyGame.events) {
      renderer.effects.emit(event, reduced());
      hud.announce(event, readyGame);
    }
  }
  show("playing");
  renderer.game(state.game, realTime, 0, state.progress, reduced(), true);
  hud.update(state.game, renderer.camera, state.progress);
  if (debug) window.__game = state.game;
  if (state.countdown > 0) countdown();
  canvas.focus({ preventScroll: true });
}

function countdown() {
  const player = state.game.actors.find((a) => a.player);
  overlay.innerHTML = /* HTML */ `<div class="countdown" aria-live="polite">
    <img src="${portrait(player.character)}" alt="" /><b>${Math.max(1, Math.ceil(state.countdown))}</b>
    <p>
      ${player.role === "hunter" ? "✋ ちかづいて タッチ！ ボタンで ダッシュ。" : "✦ にげよう！ おりに ちかづくと おたすけ。"}
    </p>
  </div>`;
}

function togglePause(force) {
  if (state.screen !== "playing" || !state.game) return;
  const game = state.game;
  game.paused = force ?? !game.paused;
  input.clear();
  if (game.paused)
    overlay.innerHTML = /* HTML */ `<div class="modal-backdrop">
      <section class="modal" role="dialog" aria-modal="true" aria-label="ポーズ">
        <h2>ひとやすみ ☁</h2>
        <button class="primary" data-resume>つづける</button><button data-restart>やりなおす</button
        ><button data-screen="plaza">ひろばへ</button
        ><button data-sound>おと：${state.progress.settings.sound ? "ON" : "OFF"}</button>
      </section>
    </div>`;
  else if (state.countdown > 0) countdown();
  else overlay.innerHTML = "";
}

function finish(preview = false) {
  const game = state.game;
  state.result = applyResult(state.progress, gameSummary(game));
  state.resultGame = game;
  if (!preview) {
    state.progress = state.result.progress;
    save();
  }
  audio.play(game.outcome === game.config.role ? "resultWin" : "resultLose");
  show("result");
}

function shop(id, characterId) {
  if (!state.progress.unlocked.includes(id)) {
    const bought = purchase(state.progress, id);
    if (!bought.ok) {
      toast("スターを あつめて また きてね！");
      return;
    }
    state.progress = bought.progress;
    audio.play("pickup");
    toast("あたらしい おしゃれ！ ♥");
  }
  state.progress = equip(state.progress, characterId, id === characterId ? undefined : id).progress;
  save();
  show("wardrobe");
}

function handleClick(event) {
  const button = event.target.closest("button, a");
  if (!button) return;
  void audio.unlock();
  const data = button.dataset;
  if (data.minutes) {
    const minutes = ui.querySelector('[name="customMinutes"]');
    minutes.value = Math.max(1, Math.min(15, Number(minutes.value) + Number(data.minutes)));
  }
  if (data.screen) show(data.screen);
  if (data.mode) setupMode(data.mode);
  if (data.character) {
    readSetup(ui.querySelector("form"));
    state.progress = equip(state.progress, data.character).progress;
    save();
    show("setup");
  }
  if (data.role) {
    state.wardrobeRole = data.role;
    show("wardrobe");
  }
  if (data.slot) {
    state.wardrobeSlot = data.slot;
    show("wardrobe");
  }
  if (data.shopCharacter) shop(data.shopCharacter, data.shopCharacter);
  if (data.cosmetic) shop(data.cosmetic, state.progress.selected[state.wardrobeRole]);
  if (data.resetLook) {
    state.progress.looks[data.resetLook] = {};
    save();
    show("wardrobe");
  }
  if (data.collection) {
    state.collectionTab = data.collection;
    show("collection");
  }
  if (Object.hasOwn(data, "resume")) togglePause(false);
  if (Object.hasOwn(data, "retry") || Object.hasOwn(data, "restart")) startGame();
  if (Object.hasOwn(data, "sound")) {
    state.progress.settings.sound = !state.progress.settings.sound;
    settings();
    save();
    togglePause(true);
  }
  if (Object.hasOwn(data, "delete"))
    overlay.innerHTML = /* HTML */ `<div class="modal-backdrop">
      <section class="modal" role="dialog" aria-label="データを けす">
        <h2>データを けす？</h2>
        <p>スターも なかまも きろくも<br />さいしょに もどるよ。</p>
        <button data-cancel-delete>やめる</button><button data-confirm-delete>けして はじめから</button>
      </section>
    </div>`;
  if (Object.hasOwn(data, "cancelDelete")) overlay.innerHTML = "";
  if (Object.hasOwn(data, "confirmDelete")) {
    state.progress = defaultProgress();
    state.config = { ...state.progress.settings.lastConfig };
    settings();
    save();
    show("settings");
    toast("はじめから あそぼう！");
  }
}

bindNames(ui, state, save);
ui.addEventListener("click", handleClick);
overlay.addEventListener("click", handleClick);
ui.addEventListener("submit", (event) => {
  event.preventDefault();
  if (event.target.id !== "setup-form") return;
  readSetup(event.target);
  state.progress.settings.lastConfig = { ...state.config };
  save();
  void audio.unlock();
  const start = event.target.querySelector('[type="submit"]');
  start.disabled = true;
  start.textContent = "じゅんびちゅう…";
  // Paint the label first: the first ground illustration can take a moment.
  requestAnimationFrame(() => setTimeout(startGame));
});
ui.addEventListener("change", (event) => {
  if (event.target.form?.id === "setup-form") {
    if (event.target.name === "durationChoice")
      ui.querySelector(".custom-time").hidden = event.target.value !== "custom";
    if (event.target.name === "role") {
      readSetup(event.target.form);
      const counts = state.config.role === "hunter" ? [4, 6, 8] : [4, 5, 6];
      if (!counts.includes(state.config.runnerCount)) {
        state.config.runnerCount = state.config.role === "hunter" ? 6 : 5;
      }
      state.config.hunterCount = Math.max(state.config.role === "hunter" ? 1 : 0, state.config.hunterCount);
      show("setup");
    }
  }
  if (event.target.form?.id === "settings-form") {
    const form = new FormData(event.target.form);
    Object.assign(state.progress.settings, {
      sound: form.get("sound") === "on",
      bgmVolume: Number(form.get("bgmVolume")),
      reducedMotion: form.get("reducedMotion") === "on",
      buttonSize: Number(form.get("buttonSize")),
      defaultEvents: form.get("defaultEvents") === "on",
    });
    settings();
    save();
  }
});

canvas.addEventListener("pointerdown", (event) => {
  void audio.unlock();
  if (state.screen !== "plaza") return;
  const hit = renderer.plazaHits.find((h) => Math.hypot(h.x - event.clientX, h.y - event.clientY) < h.radius);
  if (hit) {
    hit.actor.plazaHop = realTime + 0.7;
    audio.play("jump");
  }
});
window.addEventListener("blur", () => {
  if (state.screen === "playing") togglePause(true);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state.screen === "playing") togglePause(true);
});

function frame(milliseconds) {
  const dt = Math.min(0.05, Math.max(0, (milliseconds - (lastFrame || milliseconds)) / 1000));
  lastFrame = milliseconds;
  realTime += dt;
  if (state.screen === "playing") {
    const game = state.game;
    if (!game.paused) {
      if (state.countdown > 0) {
        const before = Math.ceil(state.countdown);
        state.countdown -= dt;
        if (Math.ceil(state.countdown) !== before) {
          audio.play("countdown");
          if (state.countdown > 0) countdown();
          else {
            overlay.innerHTML = "";
            input.clear();
            game.phase = "playing";
          }
        }
      } else if (!game.presentationFrozen) {
        stepGame(game, input.read(game.actors.find((a) => a.player)), dt);
        for (const event of game.events) {
          renderer.effects.emit(event, reduced());
          hud.announce(event, game);
          if (
            event.actorId === game.playerId ||
            [
              "rescue",
              "capture",
              "missionStart",
              "missionSuccess",
              "missionFail",
              "eventStart",
              "fairy",
            ].includes(event.type)
          ) {
            const sound = event.type === "jump" && event.mechanism ? "bounce" : event.type;
            if (sound !== "result") audio.play(sound);
          }
          if (event.type === "missionFail") toast("☁ つぎも やってみよう！");
        }
        if (game.outcome) finish();
      }
    }
    if (state.screen === "playing") {
      if (debug?.view === "thumbnail") renderer.thumbnail(game, realTime, state.progress);
      else renderer.game(game, reduced() ? 0 : realTime, dt, state.progress, reduced());
      if (realTime - lastHUD > 0.1) {
        hud.update(game, renderer.camera, state.progress);
        lastHUD = realTime;
      }
    }
  } else {
    renderer.plaza(park, realTime, state.screen, state.progress, reduced());
    if (state.screen === "result") drawResult();
  }
  audio.update(
    state.game?.world.stage.id ?? "garden",
    state.game?.event,
    document.hidden || state.game?.paused,
  );
  if (toastUntil && realTime > toastUntil) {
    document.querySelector("#toast").textContent = "";
    toastUntil = 0;
  }
  requestAnimationFrame(frame);
}

function drawResult() {
  const resultCanvas = document.querySelector("#result-canvas");
  if (!resultCanvas) return;
  const box = resultCanvas.getBoundingClientRect();
  const dpr = Math.min(2, devicePixelRatio || 1);
  const width = Math.round(box.width * dpr);
  const height = Math.round(box.height * dpr);
  if (resultCanvas.width !== width || resultCanvas.height !== height) {
    resultCanvas.width = width;
    resultCanvas.height = height;
  }
  const ctx = resultCanvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, box.width, box.height);
  const actors = state.resultGame.actors.slice(0, 8);
  const columns = innerWidth < 600 ? 4 : actors.length;
  const rows = Math.ceil(actors.length / columns);
  const rowHeight = box.height / rows;
  // Wide ears and dancing hands need room on both sides of every cell.
  const gutter = Math.min(14, box.width * 0.04);
  const cellWidth = (box.width - gutter * 2) / columns;
  const size = Math.min(cellWidth * 0.64, rowHeight * 0.46);
  actors.forEach((actor, i) => {
    const x = gutter + cellWidth * ((i % columns) + 0.5);
    const y = rowHeight * (Math.floor(i / columns) + 1) - size * 0.28;
    const look = state.progress.looks[actor.character.id] ?? {};
    drawCharacter(
      ctx,
      {
        ...actor,
        player: false,
        state: "free",
        mood: "happy",
        jumpZ: 0,
        facing: 0,
        speed01: 0,
        animPhase: i,
        barrierT: 0,
        invulnT: 0,
      },
      x,
      y,
      size,
      realTime,
      {
        dance: true,
        reduced: reduced(),
        look: { dance: ["hop", "spin", "sway"][i % 3], ...look },
      },
    );
  });
}

settings();
show("plaza");
if (debug) {
  const screens = ["plaza", "modes", "setup", "wardrobe", "collection", "settings", "help"];
  if (debug.start || debug.view || debug.result || debug.screen === "result") {
    const game = debugGame(debug, {
      ...state.config,
      playerCharacter: state.progress.selected[debug.start === "hunter" ? "hunter" : "runner"],
    });
    startGame(true, game);
    if (debug.result || debug.screen === "result") {
      const role = debug.result === "hunter" ? "hunter" : "runner";
      game.config.role = role;
      game.config.mode = role;
      const p = game.actors.find((a) => a.player);
      p.role = role;
      p.character = characters.find((c) => c.id === state.progress.selected[role]);
      game.outcome = debug.outcome === "lose" ? (role === "runner" ? "hunter" : "runner") : role;
      finish(true);
    }
    if (debug.view === "thumbnail") {
      game.presentationFrozen = true;
      hudRoot.hidden = true;
    }
  } else if (screens.includes(debug.screen)) show(debug.screen);
}
requestAnimationFrame(frame);
