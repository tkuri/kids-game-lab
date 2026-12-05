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
  const xs = track.samples.map((p) => p.x);
  const zs = track.samples.map((p) => p.z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const scale = Math.min(220 / (maxX - minX), 180 / (maxZ - minZ));
  const point = (p) => [130 + (p.x - (minX + maxX) / 2) * scale, 110 - (p.z - (minZ + maxZ) / 2) * scale];
  let seen = 0;
  let bannerUntil = 0;
  let lastPositionBanner = -10;
  function banner(text, time, seconds = 1.6) {
    nodes.banner.textContent = text;
    nodes.banner.classList.add("visible");
    bannerUntil = time + seconds;
  }
  return {
    reset(race) {
      seen = race.eventSeq;
      bannerUntil = 0;
      lastPositionBanner = -10;
      nodes.banner.classList.remove("visible");
    },
    update(race) {
      const kart = race.karts[0];
      nodes.position.textContent = race.mode === "free" ? "★" : kart.position;
      nodes.position.nextElementSibling.innerHTML = race.mode === "free" ? "ドライブ" : "い <small>/ 8</small>";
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
