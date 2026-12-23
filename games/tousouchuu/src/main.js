import {
  createGame,
  step,
  player,
  visibleEnemies,
  distance,
} from "./simulation.js";
import { drawCharacter } from "./renderer.js";
import { drawTitleHero } from "./render-title.js";
import { app, debug, params } from "./ui/state.js";
import { progress, audio, renderer } from "./ui/runtime.js";
import { $, menus, hud, dialogRoot, applyTheme, wallet } from "./ui/dom.js";
import { createScreens } from "./ui/screens.js";
import { updateHud, events } from "./ui/hud.js";
import { clearInput, readInput, setupInput } from "./ui/input.js";

const screens = createScreens({
  startGame,
  resetDemo,
  clearInput,
});
const { showTitle, showPause, showResult, showShop } = screens;
setupInput({ showPause });

function resetDemo() {
  app.game = createGame({
    mode: "runner",
    difficulty: 1,
    seed: 43,
    playerAI: true,
  });
  for (let i = 0; i < 130; i++) step(app.game, 0.1);
  renderer.prepare(app.game.stage);
  renderer.focus(player(app.game), true);
  app.seenEvent = app.game.eventSeq;
}
function startGame() {
  clearInput();
  app.screen = "game";
  app.paused = false;
  app.spectator = null;
  app.resultData = null;
  app.coinAnimation = null;
  app.lastDanger = false;
  applyTheme();
  const seed =
    debug && params.has("seed")
      ? Number(params.get("seed"))
      : Math.floor(Math.random() * 2147483647);
  const duration =
    debug && params.has("duration")
      ? Math.max(5, Math.min(240, Number(params.get("duration")) || 20))
      : undefined;
  app.game = createGame({
    mode: app.mode,
    difficulty: app.difficulty,
    seed,
    duration,
    abilities: [...app.abilities],
    hunterType: app.hunterType,
    playerAI: debug && params.get("autoplay") === "1",
  });
  renderer.prepare(app.game.stage);
  renderer.focus(player(app.game), true);
  app.seenEvent = app.game.eventSeq;
  menus.replaceChildren();
  dialogRoot.replaceChildren();
  hud.hidden = false;
  $("#pause-button").hidden = false;
  $("#shade").classList.add("playing");
  $("#banner").classList.remove("visible");
  if (navigator.userActivation?.hasBeenActive) audio.unlock();
  updateHud();
  if (debug) window.__game = app.game;
}
// Fixed simulation steps keep gameplay independent of display refresh rate.
function frame(now) {
  const delta = Math.min(0.1, (now - (app.last || now)) / 1000);
  app.last = now;
  if (!app.paused && app.screen !== "result") {
    app.accumulator += delta;
    const input = readInput();
    while (app.accumulator >= 1 / 30) {
      step(app.game, 1 / 30, app.screen === "game" ? input : {});
      app.accumulator -= 1 / 30;
    }
    if (app.game.phase === "result") {
      if (app.screen === "game") showResult();
      else resetDemo();
    }
  }
  const view = debug && app.screen === "game" ? params.get("view") : null;
  renderer.render(app.game, {
    demo: app.screen !== "game" && app.screen !== "result",
    skin: progress.equipped[app.game.mode],
    spectator: app.spectator ?? undefined,
    // Screenshot camera and gate previews change presentation only.
    focusPoint:
      view === "goal"
        ? app.game.goal
        : view === "mission"
          ? app.game.mission.nodes.find((node) => !node.done)
          : view === "cage"
            ? app.game.actors.find((actor) => actor.status === "captured")
            : undefined,
    previewGate:
      view === "goal" && params.has("gate")
        ? params.get("gate") === "open"
        : undefined,
    previewRescue:
      debug && app.screen === "game" && params.get("effect") === "rescue",
  });
  if (app.screen === "game" && !app.paused) {
    events();
    if (now - app.lastHud > 100) {
      app.lastHud = now;
      updateHud();
    }
    const p = player(app.game),
      danger = visibleEnemies(app.game, p).some(
        (a) => a.role === "hunter" && distance(a, p) < 5,
      );
    if (danger && !app.lastDanger) audio.effect("alarm");
    app.lastDanger = danger;
    audio.update(app.game.time, danger, true);
  }
  if (app.screen === "shop")
    for (const c of document.querySelectorAll(".skin-card canvas")) {
      const ctx = c.getContext("2d"),
        time = renderer.reduced ? 0 : now / 1000;
      ctx.clearRect(0, 0, 180, 180);
      ctx.save();
      ctx.translate(90, 164);
      ctx.scale(1.34, 1.34);
      const actor = (c.previewActor ??= {
        id: 0,
        role: c.dataset.role,
        vx: 0,
        vy: 0,
        buffs: {},
      });
      actor.vx = renderer.reduced ? 0 : Math.sin(time * 0.6);
      actor.vy = renderer.reduced ? 0 : Math.cos(time * 0.6);
      drawCharacter(
        ctx,
        actor,
        0,
        0,
        time,
        c.dataset.skin,
        1,
        renderer.reduced,
      );
      ctx.restore();
    }
  if (app.screen === "title") {
    const hero = $("#title-hero");
    if (hero?.offsetParent) drawTitleHero(hero, now / 1000, renderer.reduced);
  }
  const countdown = $("#countdown b");
  if (countdown && !app.paused) {
    const fraction = app.game.time % 1;
    const pop = renderer.reduced
      ? 1
      : 1 + Math.sin(Math.min(1, fraction / 0.35) * Math.PI) * 0.28;
    countdown.style.transform = `scale(${pop})`;
  }
  if (app.coinAnimation) {
    const t = Math.min(1, (now - app.coinAnimation.start) / 1100);
    app.coinAnimation.element.textContent = Math.round(
      app.coinAnimation.target * (1 - (1 - t) ** 3),
    ).toLocaleString("ja-JP");
    if (t === 1) app.coinAnimation = null;
  }
  if (now > app.toastUntil) $("#toast").classList.remove("visible");
  requestAnimationFrame(frame);
}

showTitle();
wallet();
if (debug && ["runner", "hunter"].includes(params.get("start"))) {
  app.mode = params.get("start");
  startGame();
  // Advance the real simulation for reproducible screenshots, without waiting in real time.
  const elapsed = Math.max(
    0,
    Math.min(180, Number(params.get("elapsed")) || 0),
  );
  for (let i = 0; i < elapsed * 30 && app.game.phase !== "result"; i++)
    step(app.game, 1 / 30);
  app.seenEvent = app.game.eventSeq;
  renderer.focus(player(app.game), true);
  updateHud();
}
if (debug && params.has("result")) {
  app.mode = params.get("result") === "hunter" ? "hunter" : "runner";
  startGame();
  app.game.phase = "result";
  const won = params.get("outcome") !== "lose";
  app.game.winner = won ? app.mode : app.mode === "runner" ? "hunter" : "runner";
  app.game.reason = app.game.winner === "hunter" ? "complete" : "escape";
  app.game.time = 58 + app.game.prep;
  if (app.mode === "runner") player(app.game).status = won ? "escaped" : "captured";
  else app.game.firstCaptures = [0, 1, 2, 3];
  showResult();
}
if (debug && ["runner", "hunter"].includes(params.get("shop"))) {
  showShop(params.get("shop"));
}
// Read-only menu previews make small screenshot batches possible.
if (debug && params.has("screen")) {
  const preview = {
    prep: screens.showPrep,
    collection: screens.showCollection,
    records: screens.showRecords,
    help: screens.showHelp,
    settings: screens.showSettings,
  }[params.get("screen")];
  if (params.get("mode") === "hunter") app.mode = "hunter";
  preview?.();
}
requestAnimationFrame(frame);
