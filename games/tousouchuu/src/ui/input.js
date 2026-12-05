import { app } from "./state.js";
import { progress, audio, renderer } from "./runtime.js";
import { $, dialogRoot, wallet } from "./dom.js";
import { player, useSlot, command } from "../simulation.js";
import { persist } from "../progress.js";
export function clearInput() {
  app.keyboard.clear();
  app.touchVector = { x: 0, y: 0 };
  app.action = false;
  app.activePointer = null;
  app.joystick = null;
  $("#joystick").hidden = true;
  $("#action-button").classList.remove("pressed");
}
export function readInput() {
  const keys = app.keyboard;
  return {
    x:
      app.touchVector.x +
      Number(keys.has("d") || keys.has("arrowright")) -
      Number(keys.has("a") || keys.has("arrowleft")),
    y:
      app.touchVector.y +
      Number(keys.has("s") || keys.has("arrowdown")) -
      Number(keys.has("w") || keys.has("arrowup")),
    action: app.action || keys.has(" "),
  };
}
export function setupInput({ showPause }) {
  $("#pause-button").addEventListener("click", showPause);
  $("#sound-toggle").addEventListener("click", () => {
    audio.unlock();
    progress.settings.volume = progress.settings.volume ? 0 : 0.35;
    persist(progress);
    wallet();
  });
  for (let slot = 0; slot < 2; slot++)
    $("#slot" + slot).addEventListener("pointerdown", (e) => {
      e.preventDefault();
      audio.unlock();
      if (app.screen === "game" && !app.paused)
        useSlot(app.game, player(app.game), slot);
    });
  $("#call-button").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (app.screen === "game" && !app.paused) command(app.game);
  });
  $("#action-button").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (app.screen === "game" && !app.paused) {
      app.action = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.classList.add("pressed");
    }
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    $("#action-button").addEventListener(event, () => {
      app.action = false;
      $("#action-button").classList.remove("pressed");
    });
  $("#spectate").addEventListener("click", () => {
    const allies = app.game.actors.filter(
      (a) => a.role === "runner" && a.status === "active",
    );
    if (!allies.length) return;
    const i = allies.findIndex((a) => a.id === app.spectator);
    app.spectator = allies[(i + 1) % allies.length].id;
  });
  document.addEventListener("keydown", (e) => {
    if (app.screen !== "game") return;
    const key = e.key.toLowerCase();
    if (
      [
        "arrowup",
        "arrowdown",
        "arrowleft",
        "arrowright",
        " ",
        "escape",
        "w",
        "a",
        "s",
        "d",
        "z",
        "x",
        "c",
      ].includes(key)
    )
      e.preventDefault();
    if (key === "escape" && !e.repeat) {
      if (app.paused) {
        app.paused = false;
        dialogRoot.replaceChildren();
        clearInput();
        audio.unlock();
      } else showPause();
      return;
    }
    if (app.paused) return;
    audio.unlock();
    app.keyboard.add(key);
    if (!e.repeat) {
      if (key === "z") useSlot(app.game, player(app.game), 0);
      if (key === "x") useSlot(app.game, player(app.game), 1);
      if (key === "c") command(app.game);
    }
  });
  document.addEventListener("keyup", (e) =>
    app.keyboard.delete(e.key.toLowerCase()),
  );
  window.addEventListener("blur", () => {
    clearInput();
    if (app.screen === "game") showPause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      clearInput();
      audio.pause();
      if (app.screen === "game") showPause();
    }
  });
  window.addEventListener("resize", () => {
    clearInput();
    renderer.resize();
  });
  $("#world").addEventListener("pointerdown", (e) => {
    if (
      app.screen !== "game" ||
      app.paused ||
      e.pointerType === "mouse" ||
      e.clientX > innerWidth * 0.55 ||
      e.clientY < innerHeight * 0.25 ||
      app.activePointer !== null
    )
      return;
    app.activePointer = e.pointerId;
    app.joystick = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    $("#joystick").hidden = false;
    $("#joystick").style.left = e.clientX + "px";
    $("#joystick").style.top = e.clientY + "px";
    audio.unlock();
  });
  $("#world").addEventListener("pointermove", (e) => {
    if (app.activePointer !== e.pointerId || !app.joystick) return;
    let dx = e.clientX - app.joystick.x,
      dy = e.clientY - app.joystick.y,
      len = Math.hypot(dx, dy);
    if (len > 42) {
      dx *= 42 / len;
      dy *= 42 / len;
    }
    app.touchVector = { x: dx / 42, y: dy / 42 };
    $("#joystick>div").style.transform = `translate(${dx}px,${dy}px)`;
  });
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    $("#world").addEventListener(name, (e) => {
      if (e.pointerId === app.activePointer) {
        app.activePointer = null;
        app.joystick = null;
        app.touchVector = { x: 0, y: 0 };
        $("#joystick").hidden = true;
        $("#joystick>div").style.transform = "";
      }
    });
}
