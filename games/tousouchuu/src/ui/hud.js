import { app } from "./state.js";
import { audio, progress } from "./runtime.js";
import { drawCharacter } from "../render-character.js";
import { makeItemIcon } from "../render-art.js";
import { $, el, clock, toast } from "./dom.js";
import { player } from "../simulation.js";
import { ITEMS, ABILITIES } from "../data.js";

const portraits = new Map();
const itemIcons = new Map();
const missionCopy = [
  "⚡ スイッチを じゅんに おそう！",
  "🔑 たからばこを じゅんに さがそう！",
  "⚙ 2つずつ そうちを うごかそう！",
];

function portrait(actor) {
  const skin = actor.id === app.game.playerId ? progress.equipped.runner : "default";
  const key = `${actor.id % 4}:${skin}`;
  if (!portraits.has(key)) {
    const canvas = el("canvas");
    canvas.width = 80;
    canvas.height = 80;
    // Crop the existing character to a static face, independent of world animation.
    const still = {
      id: actor.id,
      role: "runner",
      vx: 0,
      vy: 0,
      buffs: {},
    };
    drawCharacter(canvas.getContext("2d"), still, 40, 147, 0, skin, 1.45, true);
    portraits.set(key, canvas);
  }
  const canvas = el("canvas");
  canvas.width = 80;
  canvas.height = 80;
  canvas.getContext("2d").drawImage(portraits.get(key), 0, 0);
  return canvas;
}

// Each button owns its canvases, so holding two of the same item still shows both.
function itemIcon(slot, id) {
  const key = `${slot}:${id}`;
  if (!itemIcons.has(key)) itemIcons.set(key, makeItemIcon(id));
  return itemIcons.get(key);
}

function updateTeam(runners) {
  const team = $("#team");
  const signature =
    runners.map((r) => `${r.id}:${r.status}:${r.name}`).join("|") +
    `:${app.game.playerId}:${progress.equipped.runner}`;
  if (team.dataset.signature === signature) return;
  team.dataset.signature = signature;
  team.replaceChildren();
  for (const r of runners) {
    const statusClass = r.status === "captured"
      ? "caught"
      : r.status === "escaped" ? "escaped" : "";
    const face = el("div", `team-face ${statusClass}`);
    const name = r.id === app.game.playerId ? "きみ" : r.name;
    const state = r.status === "captured" ? "つかまった" : r.status === "escaped" ? "ゴール" : "にげている";
    face.setAttribute("role", "img");
    face.setAttribute("aria-label", `${name}：${state}`);
    const frame = el("span", "face-frame");
    frame.append(portrait(r));
    face.append(frame, el("small", "", name));
    team.append(face);
  }
}

export function updateHud() {
  const p = player(app.game),
    m = app.game.mission,
    left = Math.max(0, app.game.duration + app.game.prep - app.game.time),
    runners = app.game.actors.filter((a) => a.role === "runner"),
    caught = runners.filter((a) => a.status === "captured").length;
  $("#timer").textContent = clock(left);
  $(".timer").classList.toggle("urgent", left <= 30);
  $("#hud").classList.toggle("hints-hidden", app.game.time > app.game.prep + 6);
  $("#mission-label").textContent =
    app.mode === "runner" ? "いま やること" : "ハンターの ミッション";
  $("#mission-text").textContent =
    app.mode === "runner"
      ? m.open
        ? "⚑ ゴールへ にげよう！"
        : missionCopy[m.type]
      : m.open
        ? "⚑ ゴールを まもろう！"
        : app.game.hunterMission.announced &&
            !app.game.hunterMission.done &&
            !app.game.hunterMission.failed
          ? "じかんないに 2にん つかまえよう！"
          : "とうそうしゃを つかまえよう！";
  const dots = $("#mission-progress");
  dots.replaceChildren();
  dots.classList.toggle("captures", app.mode === "hunter");
  if (app.mode === "runner") {
    for (const n of m.nodes) {
      const i = el("i");
      i.style.setProperty("--progress", (n.progress / m.required) * 100 + "%");
      i.setAttribute("aria-label", n.done ? "できた" : "まだ");
      dots.append(i);
    }
    dots.append(
      el(
        "span",
        "",
        `${m.nodes.filter((n) => n.done).length} / ${m.nodes.length}`,
      ),
    );
  } else {
    for (const runner of runners) {
      const dot = el("i");
      dot.style.setProperty("--progress", runner.status === "captured" ? "100%" : "0%");
      dots.append(dot);
    }
    dots.append(el("span", "", `のこり ${runners.length - caught}にん`));
  }
  const special = app.game.special;
  $("#special-text").textContent =
    special && !special.done && !special.failed
      ? `${special.type === "release" ? "⚑ ついかハンターを とめよう！" : "★ ひみつの たからばこ！"} あと${Math.ceil(special.deadline - app.game.time)}びょう`
      : "";
  $("#team-label").textContent =
    app.mode === "runner" ? "なかまの ようす" : "とうそうしゃの ようす";
  updateTeam(runners);
  const prep = Math.max(0, Math.ceil(app.game.prep - app.game.time));
  $("#countdown").classList.toggle("captured", p.status === "captured");
  if (prep > 0) {
    setCountdown(`<b>${prep}</b><small>${app.mode === "hunter" ? "とうそうしゃの じゅんびちゅう" : "もうすぐ ハンターが くるよ！"}</small>`);
  } else if (app.game.time - app.game.prep < 1.4)
    setCountdown("スタート！");
  else setCountdown("");
  for (let slot = 0; slot < 2; slot++) {
    const b = $("#slot" + slot),
      type = app.mode === "runner" ? p.items[slot] : p.abilities[slot],
      def = (app.mode === "runner" ? ITEMS : ABILITIES).find(
        (a) => a.id === type,
      ),
      cool =
        app.mode === "hunter"
          ? Math.max(0, p.cooldowns[slot] - app.game.time)
          : 0;
    const icon = el("span", "", app.mode === "runner" && def ? "" : def?.icon || "＋");
    if (app.mode === "runner" && def) icon.append(itemIcon(slot, def.id));
    b.replaceChildren(
      icon,
      el("small", "", def?.name || "あいてる"),
      el("kbd", "slot-key", slot ? "X" : "Z"),
    );
    b.classList.toggle("empty", !def);
    b.style.setProperty(
      "--cooldown",
      (def && app.mode === "hunter" ? (1 - cool / def.cooldown) * 100 : 100) +
        "%",
    );
    const wait = cool > 0 ? ` あと${Math.ceil(cool)}びょう` : "";
    b.setAttribute(
      "aria-label",
      `${def?.name || "アイテムの あき"}（${slot ? "X" : "Z"}）${wait}`,
    );
    if (cool > 0) b.append(el("i", "cooldown-number", Math.ceil(cool)));
  }
  $("#call-button small").textContent =
    p.status === "captured" ? "C たすけて" : "C よぶ";
  $("#spectate").hidden = p.status !== "captured";
  if (p.status === "captured" && !app.spectator)
    setCountdown("<small>つかまった！ Cで「たすけて！」<br>なかまが たすけに くるよ。</small>");
}
// Rewrite the countdown only when its content changes, so the DOM stays stable between frames.
function setCountdown(html) {
  const element = $("#countdown");
  if (element.dataset.html === html) return;
  element.dataset.html = html;
  element.innerHTML = html;
}
export function events() {
  const messages = {
    release: "ハンター ほうしゅつ！",
    capture: "ポンッ！ なかまが つかまった！",
    rescue: "なかまを きゅうしゅつ！",
    gate: "★ ゴールが ひらいたよ！",
    switch: "そうちを うごかした！",
    special: "⚑ とくべつミッション！",
    "special-success": "とくべつミッション せいこう！",
    "hunter-mission": "⚑ じかんないに 2にん つかまえよう！",
    "hunter-success": "ナイス！ ミッション せいこう！",
    secret: "★ ひみつを はっけん！ +75G",
    trap: "トラップ！ すこし おそくなるよ",
  };
  for (const e of app.game.events)
    if (e.id > app.seenEvent) {
      app.seenEvent = e.id;
      audio.effect(e.type);
      if (messages[e.type]) {
        let text = messages[e.type];
        if (e.type === "capture" && e.actor === app.game.playerId)
          text = "つかまった！ Cで なかまを よぼう！";
        $("#banner").textContent = text;
        $("#banner").classList.add("visible");
        app.bannerUntil = app.game.time + 3;
      }
      if (e.type === "call")
        toast(
          app.mode === "hunter"
            ? "なかまの ハンターを よんだよ！"
            : app.game.command?.kind === "help"
              ? "たすけて！ なかまに つたえたよ。"
              : "ついてきて！ なかまに つたえたよ。",
        );
    }
  if (app.game.time > app.bannerUntil) $("#banner").classList.remove("visible");
}
