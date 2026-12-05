import { app } from "./state.js";
import { audio } from "./runtime.js";
import { $, el, clock, toast } from "./dom.js";
import { player } from "../simulation.js";
import { MISSIONS, ITEMS, ABILITIES } from "../data.js";
export function updateHud() {
  const p = player(app.game),
    m = app.game.mission,
    left = Math.max(0, app.game.duration + app.game.prep - app.game.time),
    runners = app.game.actors.filter((a) => a.role === "runner"),
    caught = runners.filter((a) => a.status === "captured").length;
  $("#timer").textContent = clock(left);
  $(".timer").classList.toggle("urgent", left < 30);
  $("#mission-label").textContent =
    app.mode === "runner" ? "いま やること" : "ハンターの ミッション";
  $("#mission-text").textContent =
    app.mode === "runner"
      ? m.open
        ? "★ ゴールが ひらいた！ だっしゅつしよう！"
        : MISSIONS[m.type]
      : m.open
        ? "★ ゴールへの とうそうを とめよう！"
        : app.game.hunterMission.announced &&
            !app.game.hunterMission.done &&
            !app.game.hunterMission.failed
          ? "じかんないに 2にん つかまえよう！"
          : "とうそうしゃを つかまえよう！";
  const dots = $("#mission-progress");
  dots.replaceChildren();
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
  } else
    dots.append(
      el(
        "span",
        "",
        `つかまっている ${caught} / ${runners.length}にん　はじめての ほかく ${app.game.firstCaptures.length}にん`,
      ),
    );
  const special = app.game.special;
  $("#special-text").textContent =
    special && !special.done && !special.failed
      ? `${special.type === "release" ? "⚑ ついかハンターを とめよう！" : "★ ひみつの たからばこ！"} あと${Math.ceil(special.deadline - app.game.time)}びょう`
      : "";
  $("#team-label").textContent =
    app.mode === "runner" ? "なかまの ようす" : "とうそうしゃの ようす";
  const team = $("#team");
  team.replaceChildren();
  for (const r of runners) {
    const face = el(
      "div",
      `team-face ${r.status === "captured" ? "caught" : ""}`,
    );
    face.setAttribute("role", "img");
    face.setAttribute(
      "aria-label",
      `${r.id === app.game.playerId ? "きみ" : r.name}：${r.status === "captured" ? "つかまった" : r.status === "escaped" ? "ゴール" : "にげている"}`,
    );
    face.append(
      el(
        "span",
        "",
        r.status === "captured"
          ? "▥"
          : r.status === "escaped"
            ? "★"
            : ["🧢", "👒", "🧢", "🧢"][r.id % 4],
      ),
      el(
        "small",
        "",
        r.id === app.game.playerId
          ? "きみ"
          : r.status === "captured"
            ? "つかまった"
            : r.name,
      ),
    );
    team.append(face);
  }
  const prep = Math.max(0, Math.ceil(app.game.prep - app.game.time));
  $("#countdown").classList.toggle("captured", p.status === "captured");
  if (prep > 0) {
    $("#countdown").innerHTML =
      `<b>${prep}</b><small>${app.mode === "hunter" ? "とうそうしゃの じゅんびちゅう" : "もうすぐ ハンターが くるよ！"}</small>`;
  } else if (app.game.time - app.game.prep < 1.4)
    $("#countdown").innerHTML = "スタート！";
  else $("#countdown").replaceChildren();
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
    b.replaceChildren(
      el("span", "", def?.icon || "＋"),
      el("small", "", `${slot ? "X" : "Z"} ${def?.name || "あいてる"}`),
    );
    b.classList.toggle("empty", !def);
    b.style.setProperty(
      "--cooldown",
      (def && app.mode === "hunter" ? (1 - cool / def.cooldown) * 100 : 100) +
        "%",
    );
    b.setAttribute("aria-label", def?.name || "アイテムの あき");
    if (cool > 0) b.append(el("i", "cooldown-number", Math.ceil(cool)));
  }
  $("#call-button small").textContent =
    p.status === "captured" ? "C たすけて" : "C よぶ";
  $("#spectate").hidden = p.status !== "captured";
  if (p.status === "captured" && !app.spectator)
    $("#countdown").innerHTML =
      "<small>つかまった！ Cで「たすけて！」<br>なかまが たすけに くるよ。</small>";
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
