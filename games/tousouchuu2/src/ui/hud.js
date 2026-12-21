import { nameHTML } from "./names.js";
import { portrait } from "../render/character-art.js";
import { itemIcon } from "../render/stage-art.js";
import { itemById } from "../data/items.js";
import { visibleToTeam } from "../sim/game.js";
import { placeBadge } from "./indicator-layout.js";

const cageIcon = /* HTML */ `<svg class="cage-icon" viewBox="0 0 40 44" aria-hidden="true">
  <g fill="none" stroke="#985000" stroke-width="2.5">
    <circle cx="20" cy="5" r="3" />
    <path d="M4 40V24C4 3 36 3 36 24V40Z" />
    <path d="M12 40V23C12 8 28 8 28 23V40M20 11V40M4 28H36" />
  </g>
</svg>`;

export function clock(seconds) {
  if (seconds === null) return "∞";
  const value = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, "0")}`;
}

export class HUD {
  constructor(root, onPause, onAction) {
    this.root = root;
    root.innerHTML = /* HTML */ `<div class="time-panel hud-panel">
        <svg viewBox="0 0 44 48" aria-hidden="true" fill="white" stroke="#932054" stroke-width="2.5">
          <path d="M17 12V4Q22 0 27 4V12M8 19L3 13L8 8L14 13M30 13L36 8L41 13L36 19" fill="#ffe583"/>
          <circle cx="22" cy="27" r="19"/>
          <circle cx="22" cy="27" r="15" stroke="#ffa5c6"/>
          <path d="M22 16V27L30 22" fill="none" stroke-linecap="round" stroke-width="3.5"/>
        </svg>
        <small>のこりじかん</small><b id="time">3:00</b>
      </div>
      <div class="mission hud-panel" id="mission"></div>
      <button class="pause-button" aria-label="ポーズ">Ⅱ</button>
      <canvas id="minimap" width="160" height="114" aria-label="みえている なかまの ちず"></canvas>
      <div id="team" class="team"></div>
      <div id="event" class="event-banner"></div>
      <div id="danger" class="danger" hidden><b>！</b><span>ハンターが きたよ！</span></div>
      <div id="edge-arrows"></div>
      <div id="hunter-score" class="hunter-score" hidden></div>
      <div id="rescue-help" class="rescue-help" hidden></div>
      <div id="moment-banner" class="moment-banner" hidden aria-live="polite"></div>
      <div class="move-help">うごかす：WASD / やじるし / タッチ<br />クリックした ところへ いけるよ</div>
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

  announce(event, game) {
    if (!["missionStart", "missionSuccess"].includes(event.type)) return;
    this.banner = {
      until: game.time + 1.5,
      icon: event.type === "missionSuccess" ? "🌈" : "⭐",
      text: event.type === "missionSuccess" ? "できたね！ だいせいこう！" : "ミッション スタート！",
    };
  }

  update(game, camera, progress) {
    const root = this.root;
    const player = game.actors.find((a) => a.player);
    root.querySelector("#time").textContent = clock(game.timeLeft);
    const m = game.mission;
    const mission = root.querySelector("#mission");
    let missionHTML;
    if (m) {
      const count = Math.min(8, Math.ceil(m.goal));
      const done = Math.floor((m.progress / m.goal) * count);
      const ring = Math.round(Math.min(100, (m.timeLeft / 60) * 100));
      const icon =
        {
          star: "✦",
          switch: "✿",
          flower: "❀",
          heart: "♥",
          cage: "♜",
          drop: "◕",
          hand: "✋",
          cloud: "☁",
          bell: "♧",
        }[m.icon] ?? "✦";
      missionHTML = /* HTML */ `<span class="mission-icon" style="--fill:${ring}%"
          >${m.status === "success" ? "♥" : m.status === "failed" ? "☁" : icon}</span
        ><span
          ><small
            >${m.status === "success" ? "できたね！" : m.status === "failed" ? "つぎも やってみよう" : "ミッション"}</small
          ><b>${m.text}</b
          ><em
            >${"●".repeat(done)}${"○".repeat(Math.max(0, count - done))}
            <small>${Math.ceil(m.timeLeft)}びょう</small></em
          ></span
        >`;
    } else
      missionHTML = /* HTML */ `<span class="mission-icon">${player.role === "hunter" ? "✋" : "✿"}</span
        ><span
          ><small>${game.config.mode === "free" ? "じゆうに あそぼう" : "みんなで おにごっこ"}</small
          ><b>${player.role === "hunter" ? "ちかづくと タッチ！" : "にげて、たすけて、ぴょん！"}</b></span
        >`;
    if (missionHTML !== this.missionHTML) {
      this.missionHTML = missionHTML;
      mission.innerHTML = missionHTML;
    }
    const allies = game.actors.filter((a) => a.role === player.role && !a.player && !a.inactive);
    const key = allies.map((a) => `${a.character.id}:${a.state === "caged"}:${a.emote === "ハート"}`).join();
    if (key !== this.teamKey) {
      this.teamKey = key;
      root.querySelector("#team").innerHTML = allies
        .map(
          (a) =>
            /* HTML */ `<div class="teammate ${a.state === "caged" ? "caged" : ""}">
              <img
                src="${portrait(a.character, progress.looks[a.character.id])}"
                alt="${nameHTML(a.character, progress)}"
              /><span><small>${nameHTML(a.character, progress)}</small><br
                >${a.state === "caged" ? `${cageIcon} たすけて` : a.emote === "ハート" ? "♥ ありがとう" : player.role === "hunter" ? "おいかける" : "にげてる"}</span
              >
            </div>`,
        )
        .join("");
    }
    const action = root.querySelector("#action");
    action.classList.toggle("is-caged", player.state === "caged");
    const item = itemById[player.item];
    const cooldown = player.role === "hunter" ? player.dashCooldown / 6 : player.hopCooldown / 3;
    action.style.setProperty("--cooldown", `${Math.max(0, Math.min(100, cooldown * 100))}%`);
    const slot = action.querySelector("span");
    const held = player.state === "caged" ? null : item;
    const symbol = player.state === "caged" ? "♥" : player.role === "hunter" ? "➜" : "✦";
    const keyIcon = held?.id ?? symbol;
    if (slot.dataset.icon !== keyIcon) {
      slot.dataset.icon = keyIcon;
      if (held) {
        this.itemImage ??= new Image();
        this.itemImage.alt = "";
        this.itemImage.src = itemIcon(held.id, 96);
        slot.replaceChildren(this.itemImage);
      } else slot.textContent = symbol;
    }
    const shortNames = {
      ball: "ボール",
      wand: "ステッキ",
      shoes: "シューズ",
      barrier: "バリア",
      hammer: "ハンマー",
      cookie: "クッキー",
      decoy: "ぬいぐるみ",
    };
    action.querySelector("b").textContent =
      player.state === "caged"
        ? "たすけて！"
        : item
          ? shortNames[item.id]
          : player.role === "hunter"
            ? "ダッシュ"
            : "ぴょん";
    action.setAttribute(
      "aria-label",
      player.state === "caged" ? "たすけて！" : (item?.name ?? action.querySelector("b").textContent),
    );
    root.querySelector("#event").textContent = game.event
      ? `✦ ${game.event.name ?? game.event.text ?? "わくわくタイム"} ✦`
      : "";
    const visible = visibleToTeam(game);
    // Anything already drawn on screen is visible to the child, including a pursuer behind them.
    for (const hunter of game.actors.filter((actor) => actor.role === "hunter" && !actor.inactive)) {
      const point = camera.project(hunter.x, hunter.y);
      if (
        point.x >= -camera.scale * 0.7 &&
        point.x <= camera.width + camera.scale * 0.7 &&
        point.y >= 0 &&
        point.y <= camera.height + camera.scale * 1.5
      )
        visible.add(hunter.id);
    }
    const danger =
      player.role === "runner" &&
      player.state !== "caged" &&
      game.actors.some(
        (a) =>
          a.role === "hunter" &&
          visible.has(a.id) &&
          a.state === "free" &&
          a.aiState.targetId === player.id &&
          ["chase", "notice"].includes(a.aiState.task),
      );
    root.querySelector("#danger").hidden = !danger;
    root.classList.toggle("is-danger", danger);
    root.querySelector(".move-help").classList.toggle("expired", game.time >= 8);
    const score = root.querySelector("#hunter-score");
    score.hidden = player.role !== "hunter";
    const runners = game.actors.filter((a) => a.role === "runner");
    score.textContent = `つかまえた ${runners.filter((a) => a.state === "caged").length} / ${runners.length}`;
    const help = root.querySelector("#rescue-help");
    help.hidden = player.state !== "caged";
    if (!help.hidden) {
      const cage = game.cages.find((c) => c.actorId === player.id && !c.open);
      const helper = allies.find(
        (a) =>
          a.state !== "caged" &&
          (cage?.helpers.includes(a.id) || (a.aiState.task === "rescue" && a.aiState.targetId === cage?.id)),
      );
      help.innerHTML = helper
        ? /* HTML */ `<img src="${portrait(helper.character)}" alt="" />${nameHTML(helper.character, progress)}が
            たすけに きてるよ！`
        : "たすけて！ボタンで よぼう";
    }
    const banner = root.querySelector("#moment-banner");
    banner.hidden = !this.banner || game.time >= this.banner.until;
    if (!banner.hidden)
      banner.innerHTML = /* HTML */ `<strong>${this.banner.icon}</strong>${this.banner.text}`;
    this.map(game, visible);
    this.arrows(game, camera, visible, progress);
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
      ctx.fillRect(
        (o.x - (o.width ?? 2) / 2) * sx,
        (o.y - (o.height ?? 2) / 2) * sy,
        (o.width ?? 2) * sx,
        (o.height ?? 2) * sy,
      );
    }
    for (const actor of game.actors) {
      if (actor.inactive || (actor.role === "hunter" && !actor.player && !visible.has(actor.id))) continue;
      ctx.beginPath();
      ctx.arc(actor.x * sx, actor.y * sy, actor.player ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = actor.player
        ? "#d9ad46"
        : actor.state === "caged"
          ? "#b19365"
          : actor.role === "hunter"
            ? "#a991c4"
            : "#e8a1b5";
      ctx.fill();
      if (actor.player) {
        ctx.strokeStyle = "#fffdf5";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  arrows(game, camera, visible, progress) {
    const zones = [
      ...this.root.querySelectorAll(
        ".hud-panel, .pause-button, #minimap, .team, .action-button, .event-banner, .hunter-score, .rescue-help, .move-help:not(.expired)",
      ),
    ]
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width > 0 && rect.height > 0);
    const player = game.actors.find((a) => a.player);
    // Hunters do not need cage or runner-mission badges; they only clutter the edges.
    const showBadges = player?.role === "runner";
    // Keep only the few nearest targets per kind, so the edges never fill with badges.
    const nearest = (list, count) => list
      .toSorted((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y))
      .slice(0, count);
    const points = !showBadges ? [] : [
      ...nearest(
        game.cages
          .filter((c) => !c.open)
          .map((c) => ({
            ...c,
            kind: "cage",
            actor: game.actors.find((a) => a.id === c.actorId),
            label: "おりの なかま",
          })),
        2,
      ),
      ...nearest(
        (game.runnerMission?.status === "active" ? game.runnerMission.targets : [])
          .filter((t) => !t.done && !t.collected && !t.carrierId)
          .map((t) => ({ ...t, kind: "mission-target", label: "ミッションの ほし" })),
        1,
      ),
      ...nearest(
        game.actors
          .filter((a) => a.role === "hunter" && !a.player && visible.has(a.id))
          .map((a) => ({ ...a, kind: "hunter", actor: a, label: "みえている ハンター" })),
        2,
      ),
    ];
    const arrows = [];
    const occupied = [];
    for (const target of points) {
      const p = camera.project(target.x, target.y);
      if (p.x > 40 && p.x < camera.width - 40 && p.y > 90 && p.y < camera.height - 60) continue;
      const dx = p.x - camera.width / 2;
      const dy = p.y - camera.height / 2;
      const factor = Math.min(
        (camera.width / 2 - 33) / Math.max(1, Math.abs(dx)),
        (camera.height / 2 - 104) / Math.max(1, Math.abs(dy)),
      );
      let x = camera.width / 2 + dx * Math.max(0, factor);
      let y = camera.height / 2 + dy * Math.max(0, factor);
      const verticalEdge = Math.abs(dx) / camera.width > Math.abs(dy) / camera.height;
      const badge = placeBadge({ x, y }, verticalEdge, camera.width, camera.height, zones, occupied);
      occupied.push(badge);
      x = badge.x;
      y = badge.y;
      const near = 0.85 + 0.25 * Math.max(0, 1 - Math.hypot(dx, dy) / 1000);
      const face = target.actor
        ? /* HTML */ `<img
            src="${portrait(target.actor.character, progress.looks[target.actor.character.id])}"
            alt=""
          />`
        : "";
      const symbol = target.kind === "cage" ? cageIcon : target.kind === "mission-target" ? "★" : "";
      arrows.push(
        /* HTML */ `<span
          class="edge-arrow ${target.kind}"
          role="img"
          aria-label="${target.label}"
          style="left:${x}px;top:${y}px;--near:${near}"
        >
          <i style="transform:rotate(${Math.atan2(dy, dx)}rad)">➜</i>${face}<span class="badge-symbol"
            >${symbol}</span
          ></span
        >`,
      );
    }
    if (player?.searchHint) {
      const direction = player.searchHint.direction ?? player.searchHint.angle;
      if (Number.isFinite(direction))
        arrows.push(
          /* HTML */ `<span class="search-hint"
            >さがしてみよう <i style="display:inline-block;transform:rotate(${direction}rad)">➜</i></span
          >`,
        );
    }
    this.root.querySelector("#edge-arrows").innerHTML = arrows.join("");
  }
}
