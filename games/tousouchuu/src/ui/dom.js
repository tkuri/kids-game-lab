import { app } from "./state.js";
import { progress, audio } from "./runtime.js";
export const $ = (selector) => document.querySelector(selector);
export const menus = $("#menus"),
  hud = $("#hud"),
  dialogRoot = $("#dialog-root");
export const clock = (seconds) => {
  const value = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
};
export const el = (tag, className, text) => {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
};
export function button(text, className, fn) {
  const b = el("button", className, text);
  b.type = "button";
  b.addEventListener("click", () => {
    audio.unlock();
    audio.effect("click");
    fn();
  });
  return b;
}
export function toast(text) {
  $("#toast").textContent = text;
  $("#toast").classList.add("visible");
  app.toastUntil = performance.now() + 3000;
}
export function wallet() {
  $("#coins").textContent = progress.coins.toLocaleString("ja-JP");
  $("#sound-toggle").textContent = progress.settings.volume > 0 ? "♫" : "♪";
  document.documentElement.style.setProperty(
    "--btn",
    progress.settings.buttonSize,
  );
}
export function applyTheme() {
  document.body.classList.toggle("hunter-theme", app.mode === "hunter");
}
