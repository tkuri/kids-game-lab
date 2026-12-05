import { items } from "../data/items.js";
import { drawItemIcon } from "./item-icon.js";

export function formatTime(seconds) {
  const value = Math.max(0, seconds || 0);
  return `${Math.floor(value / 60)}:${(value % 60).toFixed(2).padStart(5, "0")}`;
}

export function createHud(track, audio) {
  const $ = (id) => document.getElementById(id);
  const nodes = Object.fromEntries([
    "position", "lap", "time", "gauge-number", "gauge-fill", "coins", "speed",
    "action-state", "countdown", "banner", "wrong-way", "dash-button", "speed-lines",
  ].map((id) => [id, $(id)]));
  const canvas = $("minimap");
  const ctx = canvas.getContext("2d");
  let point;
  // Fits the course into the minimap. World +x is the driver's left when facing +z,
  // so x is mirrored to keep the map turning the same way as the road.
  function setTrack(next) {
    track = next;
    const xs = track.samples.map((p) => p.x);
    const zs = track.samples.map((p) => p.z);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const scale = Math.min(220 / (maxX - minX), 180 / (maxZ - minZ));
    point = (p) => [130 - (p.x - (minX + maxX) / 2) * scale, 110 - (p.z - (minZ + maxZ) / 2) * scale];
    const label = $("minimap-name");
    if (label) label.textContent = track.name;
  }
  setTrack(track);
  let seen = 0;
  let bannerUntil = 0;
  let lastPositionBanner = -10;
  let lastIcon;
  function banner(text, time, seconds = 1.6) {
    nodes.banner.textContent = text;
    nodes.banner.classList.add("visible");
    bannerUntil = time + seconds;
  }
  return {
    setTrack,
    reset(race) {
      seen = race.eventSeq;
      bannerUntil = 0;
      lastPositionBanner = -10;
      nodes.banner.classList.remove("visible");
    },
    update(race) {
      const kart = race.karts[0];
      const problem = kart.math.active;
      $("math-gate").hidden = !problem;
      if (problem) {
        $("math-question").textContent = problem.text;
        for (const [index, id] of ["answer-left", "answer-right"].entries()) {
          $(id).textContent = `${index === 0 ? "◀" : "▶"}  ${problem.choices[index]}`;
          $(id).setAttribute("aria-pressed", String(kart.assistSide === (index === 0 ? -1 : 1)));
        }
      }
      const result = kart.math.result;
      $("math-result").hidden = !result || result.until < race.clock;
      if (result) {
        $("math-result").textContent = result.correct ? "✦ せいかい！ にじの はしへ！ ✦" : `ざんねん！ こたえは ${result.answer}`;
        $("math-result").className = result.correct ? "correct" : "incorrect";
      }
      const icon = kart.roulette > 0 ? items[Math.floor(race.clock * 12) % items.length].id : kart.item;
      if (icon !== lastIcon) {
        drawItemIcon($("item-icon"), icon);
        lastIcon = icon;
      }
      const name = kart.roulette > 0 ? "なにが でるかな？" : items.find((item) => item.id === kart.item)?.name || "プレゼントを とろう";
      $("item-name").textContent = name;
      $("item-slot").setAttribute("aria-label", `${name}：Space / J で つかう`);
      $("smoke-clouds").classList.toggle("active", kart.smoke > 0);
      $("smoke-clouds").classList.toggle("lightning", kart.lightning > 0);
      // Time attack has no item boxes, so both item buttons are hidden.
      $("item-slot").hidden = race.mode === "ta";
      document.querySelector(".touch-item").hidden = race.mode === "ta";
      const solo = race.mode === "free" || race.mode === "ta";
      nodes.position.textContent = solo ? (race.mode === "ta" ? "⏱" : "★") : kart.position;
      nodes.position.nextElementSibling.innerHTML = race.mode === "ta" ? "タイム" : solo ? "ドライブ" : `い <small>/ ${race.karts.length}</small>`;
      nodes.lap.textContent = race.mode === "free" ? "じゆうドライブ" : `${Math.min(race.laps, kart.progress.lap + 1)} / ${race.laps} しゅう`;
      nodes.time.textContent = formatTime(kart.finishTime ?? race.time);
      nodes["gauge-number"].textContent = Math.floor(kart.gauge);
      nodes["gauge-fill"].style.width = `${kart.gauge}%`;
      nodes.coins.textContent = kart.coins;
      nodes.speed.textContent = Math.round(kart.speed * 3.6);
      const action = kart.rescue ? "おたすけバルーン！" : kart.balloon ? "ふわっと ひこうちゅう！"
        : kart.driftTier ? ["", "あお！ ためよう", "オレンジ！", "ピンク！ ターボへ"][kart.driftTier]
          : kart.boost > 0 ? "ブースト！" : kart.slipstream > 0 ? "かぜで スピードアップ"
            : "ドリフトで ためよう";
      nodes["action-state"].textContent = action;
      nodes["action-state"].style.color = ["#d7f5ed", "#7adeff", "#ffbf6a", "#ff9ce5"][kart.driftTier];
      nodes["speed-lines"].classList.toggle("active", kart.boost > 0);
      nodes["wrong-way"].hidden = !kart.progress.wrongWay;
      nodes.countdown.textContent = race.phase === "countdown" ? Math.min(3, Math.ceil(race.countdown)) : race.time < 0.65 ? "GO!" : "";
      nodes["dash-button"].hidden = race.phase !== "countdown";
      nodes["dash-button"].textContent = race.countdown <= 1 ? "いま！ ダッシュ！" : "1 で ↑ / タップして ダッシュ";
      for (const event of race.events) {
        if (event.seq <= seen) continue;
        if (event.kart === 0 || event.kart === -1) audio.effect(event.type, event);
        if (event.kart !== 0) continue;
        const text = {
          miniturbo: "ミニターボ！", trick: "ナイストリック！", ring: "リングで かそく！",
          final_lap: "あと 1 しゅう！", finish: "ゴール！", rescue: "だいじょうぶ！ みちへ もどるよ",
          balloon_open: "ふうせん オープン！",
          item_box: "プレゼント！ なにが でるかな？", shield_block: "シールドで まもった！",
          item_use: `${items.find((item) => item.id === event.item)?.name || "アイテム"}！`,
          item_hit: "くるっ！ だいじょうぶ、すぐ はしれるよ",
          ninja_dodge: "ニンジャ よけ！ ひらり！", gold_turbo: "でんせつの きんターボ！",
          secret: "ひみつの みち はっけん！", first_lap_rocket: "ロケットスタート！ ロケットを ゲット",
        }[event.type];
        if (text) banner(text, race.clock, event.type === "finish" ? 5 : 1.6);
        if (event.type === "position_change" && event.to < event.from && race.clock - lastPositionBanner > 3) {
          banner(`${event.to}いに アップ！`, race.clock, 1.2);
          lastPositionBanner = race.clock;
        }
      }
      seen = race.eventSeq;
      if (race.clock > bannerUntil) nodes.banner.classList.remove("visible");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.beginPath();
      track.samples.forEach((p, i) => {
        const [x, y] = point(p);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = "#132e49";
      ctx.lineWidth = 15;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.strokeStyle = "#e5f1dd";
      ctx.lineWidth = 7;
      ctx.stroke();
      for (const other of [...race.karts].reverse()) {
        const [x, y] = point(other);
        ctx.beginPath();
        ctx.arc(x, y, other.id === 0 ? 7 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = other.id === 0 ? "#fff8ce" : other.racer.color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = other.id === 0 ? "#ef775c" : "#213e55";
        ctx.stroke();
      }
    },
  };
}
