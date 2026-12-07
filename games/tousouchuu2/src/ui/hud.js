import { portrait } from "../render/character-art.js";
import { itemIcons } from "../render/stage-art.js";
import { itemById } from "../data/items.js";
import { visibleToTeam } from "../sim/game.js";

export function clock(seconds) {
  if (seconds === null) return "∞";
  const value = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

export class HUD {
  constructor(root, onPause, onAction) {
    this.root = root;
    root.innerHTML = `<div class="time-panel hud-panel"><small>のこりじかん</small><b id="time">3:00</b></div>
      <div class="mission hud-panel" id="mission"></div>
      <button class="pause-button" aria-label="ポーズ">Ⅱ</button>
      <canvas id="minimap" width="160" height="114" aria-label="みえている なかまの ちず"></canvas>
      <div id="team" class="team"></div><div id="event" class="event-banner"></div>
      <div id="danger" class="danger" hidden><b>！</b><span>ハンターが きたよ！</span></div>
      <div id="edge-arrows"></div>
      <div class="move-help">うごかす：WASD / やじるし / タッチ<br>クリックした ところへ いけるよ</div>
      <button id="action" class="action-button"><span>✦</span><b>ぴょん</b></button>`;
    root.querySelector(".pause-button").onclick = onPause;
    root.querySelector("#action").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      onAction();
    });
    root.querySelector("#action").addEventListener("keydown", (e) => {
      if (e.key === "Enter") onAction();
    });
    this.teamKey = "";
  }

  update(game, camera, progress) {
    const root = this.root;
    const player = game.actors.find((a) => a.player);
    root.querySelector("#time").textContent = clock(game.timeLeft);
    const m = game.mission;
    const mission = root.querySelector("#mission");
    if (m) {
      const count = Math.min(8, Math.ceil(m.goal));
      const done = Math.floor(m.progress / m.goal * count);
      const ring = Math.min(100, m.timeLeft / 60 * 100);
      const icon = { star: "✦", switch: "✿", flower: "❀", heart: "♥", cage: "♜", drop: "◕", hand: "✋", cloud: "☁", bell: "♧" }[m.icon] ?? "✦";
      mission.innerHTML = `<span class="mission-icon" style="--fill:${ring}%">${m.status === "success" ? "♥" : m.status === "failed" ? "☁" : icon}</span><span><small>${m.status === "success" ? "できたね！" : m.status === "failed" ? "つぎも やってみよう" : "ミッション"}</small><b>${m.text}</b><em>${"●".repeat(done)}${"○".repeat(Math.max(0, count - done))} <small>${Math.ceil(m.timeLeft)}びょう</small></em></span>`;
    } else mission.innerHTML = `<span class="mission-icon">${player.role === "hunter" ? "✋" : "✿"}</span><span><small>${game.config.mode === "free" ? "じゆうに あそぼう" : "みんなで おにごっこ"}</small><b>${player.role === "hunter" ? "ちかづくと タッチ！" : "にげて、たすけて、ぴょん！"}</b></span>`;
    const allies = game.actors.filter((a) => a.role === player.role && !a.player && !a.inactive);
    const key = allies.map((a) => `${a.character.id}:${a.state === "caged"}:${a.emote === "ハート"}`).join();
    if (key !== this.teamKey) {
      this.teamKey = key;
      root.querySelector("#team").innerHTML = allies.map((a) => `<div class="teammate"><img src="${portrait(a.character, progress.looks[a.character.id])}" alt="${a.character.name}"><span>${a.state === "caged" ? "♜ たすけて" : a.emote === "ハート" ? "♥ ありがとう" : player.role === "hunter" ? "おいかける" : "にげてる"}</span></div>`).join("");
    }
    const action = root.querySelector("#action");
    const item = itemById[player.item];
    const cooldown = player.role === "hunter" ? player.dashCooldown / 6 : player.hopCooldown / 3;
    action.style.setProperty("--cooldown", `${Math.max(0, Math.min(100, cooldown * 100))}%`);
    action.querySelector("span").textContent = player.state === "caged" ? "♥" : item ? itemIcons[item.id] : player.role === "hunter" ? "➜" : "✦";
    const shortNames = { ball: "ボール", wand: "ステッキ", shoes: "シューズ", barrier: "バリア", hammer: "ハンマー", cookie: "クッキー", decoy: "ぬいぐるみ" };
    action.querySelector("b").textContent = player.state === "caged" ? "たすけて！" : item ? shortNames[item.id] : player.role === "hunter" ? "ダッシュ" : "ぴょん";
    action.setAttribute("aria-label", player.state === "caged" ? "たすけて！" : item?.name ?? action.querySelector("b").textContent);
    root.querySelector("#event").textContent = game.event ? `✦ ${game.event.name ?? game.event.text ?? "わくわくタイム"} ✦` : "";
    const visible = visibleToTeam(game);
    const danger = player.role === "runner" && game.actors.some((a) => a.role === "hunter" && visible.has(a.id) && Math.hypot(a.x - player.x, a.y - player.y) < 4 && a.state === "free");
    root.querySelector("#danger").hidden = !danger;
    root.classList.toggle("is-danger", danger);
    this.map(game, visible);
    this.arrows(game, camera, visible);
  }

  map(game, visible) {
    const canvas = this.root.querySelector("#minimap");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, 160, 114);
    ctx.fillStyle = "#eef0d8";
    ctx.fillRect(0, 0, 160, 114);
    const sx = 160 / game.world.stage.width;
    const sy = 114 / game.world.stage.height;
    for (const o of game.world.stage.obstacles) {
      ctx.fillStyle = o.kind.includes("pond") ? "#badde5" : "#c4d6b6";
      ctx.fillRect((o.x - (o.width ?? 2) / 2) * sx, (o.y - (o.height ?? 2) / 2) * sy, (o.width ?? 2) * sx, (o.height ?? 2) * sy);
    }
    for (const actor of game.actors) {
      if (actor.inactive || actor.role === "hunter" && !actor.player && !visible.has(actor.id)) continue;
      ctx.beginPath();
      ctx.arc(actor.x * sx, actor.y * sy, actor.player ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = actor.player ? "#d9ad46" : actor.state === "caged" ? "#b19365" : actor.role === "hunter" ? "#a991c4" : "#e8a1b5";
      ctx.fill();
      if (actor.player) {
        ctx.strokeStyle = "#fffdf5";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  arrows(game, camera, visible) {
    const zones = [...this.root.querySelectorAll(".hud-panel, .pause-button, #minimap, .team, .action-button, .move-help, .event-banner")]
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width > 0 && rect.height > 0);
    const points = [
      ...game.cages.filter((c) => !c.open).map((c) => ({ ...c, label: "♥ おり" })),
      ...(game.runnerMission?.status === "active" ? game.runnerMission.targets : []).filter((t) => !t.done && !t.collected && !t.carrierId).map((t) => ({ ...t, label: "✦" })),
      ...game.actors.filter((a) => a.role === "hunter" && !a.player && visible.has(a.id)).map((a) => ({ ...a, label: "！" })),
    ];
    const arrows = [];
    for (const target of points) {
      const p = camera.project(target.x, target.y);
      if (p.x > 40 && p.x < camera.width - 40 && p.y > 90 && p.y < camera.height - 60) continue;
      const dx = p.x - camera.width / 2;
      const dy = p.y - camera.height / 2;
      const factor = Math.min((camera.width / 2 - 33) / Math.max(1, Math.abs(dx)), (camera.height / 2 - 104) / Math.max(1, Math.abs(dy)));
      let x = camera.width / 2 + dx * Math.max(0, factor);
      let y = camera.height / 2 + dy * Math.max(0, factor);
      // Direction badges yield to HUD controls, including large action buttons.
      for (let pass = 0; pass < 3; pass++) {
        for (const rect of zones) {
          if (x + 28 < rect.left - 6 || x - 28 > rect.right + 6 || y + 15 < rect.top - 6 || y - 15 > rect.bottom + 6) continue;
          if (rect.right < camera.width * 0.4) x = rect.right + 36;
          else if (rect.left > camera.width * 0.6) x = rect.left - 36;
          else y = rect.top < camera.height / 2 ? rect.bottom + 25 : rect.top - 25;
        }
      }
      arrows.push(`<span class="edge-arrow" style="left:${x}px;top:${y}px"><i style="transform:rotate(${Math.atan2(dy, dx)}rad)">➜</i>${target.label}</span>`);
    }
    const player = game.actors.find((a) => a.player);
    if (player.searchHint) {
      const direction = player.searchHint.direction ?? player.searchHint.angle;
      if (Number.isFinite(direction)) arrows.push(`<span class="search-hint">さがしてみよう <i style="display:inline-block;transform:rotate(${direction}rad)">➜</i></span>`);
    }
    this.root.querySelector("#edge-arrows").innerHTML = arrows.join("");
  }
}
