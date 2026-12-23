const COLORS = ["#ff748c", "#ffe078", "#8ce6cb", "#85cfff", "#cfa1ff"];
const BURSTS = new Set([
  "capture",
  "rescue",
  "gate",
  "finish",
  "release",
  "pickup",
  "special-success",
]);

// Fixed storage: active particles never allocate objects or grow an array.
export class Effects {
  constructor(limit = 144) {
    this.pool = Array.from({ length: limit }, () => ({ life: 0 }));
    this.cursor = 0;
    this.lastEvent = 0;
    this.trails = new WeakMap();
  }

  reset() {
    for (const p of this.pool) p.life = 0;
    this.lastEvent = 0;
    this.trails = new WeakMap();
  }

  emit(type, x, y, born, seed, count, reduced, now = born, screen = false) {
    const life =
      type === "dust"
        ? 0.55
        : type === "finish"
          ? 3.5
          : type === "gate"
            ? 3
            : 1.5;
    for (let i = 0; i < (reduced ? Math.min(3, count) : count); i++) {
      let p;
      for (let j = 0; j < this.pool.length; j++) {
        const candidate = this.pool[this.cursor];
        this.cursor = (this.cursor + 1) % this.pool.length;
        if (!candidate.life || now - candidate.born > candidate.life) {
          p = candidate;
          break;
        }
      }
      if (!p) break;
      const angle = i * 2.39996 + seed;
      Object.assign(p, {
        type,
        x: screen ? x + (i % 2 ? -1 : 1) * x * 0.65 : x,
        y,
        born,
        life,
        screen,
        vx:
          Math.cos(angle) *
          (type === "dust" ? 12 : type === "finish" ? 180 : 70),
        vy:
          type === "dust"
            ? -8
            : Math.sin(angle) * 45 -
              (type === "gate" || type === "finish" ? 120 : 35),
        size: 3 + (i % 4),
        spin: angle,
        color:
          type === "dust"
            ? "#fff1d8"
            : type === "capture"
              ? "#ffe68b"
              : COLORS[i % COLORS.length],
      });
    }
  }

  trail(a, time, project, reduced) {
    if (reduced || a.status !== "active" || Math.hypot(a.vx, a.vy) < 1) return;
    if (time - (this.trails.get(a) ?? -1) < 0.1) return;
    this.trails.set(a, time);
    const at = project(a.x - a.vx * 0.06, a.y - a.vy * 0.06);
    this.emit("dust", at.x, at.y, time, a.id, 1, false);
  }

  update(s, project, reduced, now) {
    for (const e of s.events) {
      if (e.id <= this.lastEvent) continue;
      this.lastEvent = e.id;
      if (!BURSTS.has(e.type) || now - e.time > 3.5) continue;
      const at = project(
        ...(e.type === "finish" && s.reason === "escape"
          ? [s.goal.x, s.goal.y]
          : [e.x, e.y]),
      );
      this.emit(
        e.type,
        at.x,
        at.y - 35,
        e.time,
        e.id,
        e.type === "finish" ? 64 : e.type === "gate" ? 42 : 18,
        reduced,
        now,
      );
    }
  }

  // Dust lies on the street and is drawn before the actors; everything else goes on top.
  draw(ctx, now, reduced, screen = false, dust = false) {
    for (const p of this.pool) {
      const age = now - p.born;
      if (!p.life || p.screen !== screen || (p.type === "dust") !== dust || age < 0 || age > p.life) continue;
      const capture = p.type === "capture";
      const motion = reduced ? 0 : age;
      const xx = capture
        ? p.x + Math.cos(p.spin + motion * 4) * 43
        : p.x + p.vx * motion;
      const yy = capture
        ? p.y - 45 + Math.sin(p.spin + motion * 4) * 12
        : p.y + p.vy * motion + motion * motion * 32;
      ctx.save();
      ctx.translate(xx, yy);
      ctx.globalAlpha = Math.min(1, (p.life - age) * 2);
      if (!reduced) ctx.rotate(p.spin + age * 3);
      ctx.fillStyle = p.color;
      if (p.type === "dust") {
        // Three soft puffs read as a kicked-up cloud instead of a flat dot.
        const size = 4 + age * 11;
        ctx.globalAlpha *= 0.8;
        for (let layer = 0; layer < 2; layer++) {
          ctx.fillStyle = layer ? "#fffaf2" : "#c9b2bd";
          for (const [ox, oy, r] of [[-0.8, 0.1, 0.7], [0.8, 0.2, 0.6], [0, -0.4, 0.9]]) {
            ctx.beginPath();
            ctx.arc(ox * size, oy * size - layer * 1.5, r * size - layer, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (capture || p.type === "rescue") {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? p.size * 0.45 : p.size;
          const angle = (i * Math.PI) / 5 - Math.PI / 2;
          if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
          else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size, p.size, p.size * 2);
      }
      ctx.restore();
    }
  }
}

export function makeDangerFrame(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  const ctx = canvas.getContext("2d");
  // Four strips keep the center completely clear on every aspect ratio.
  const size = Math.min(100, height * 0.24);
  for (let side = 0; side < 4; side++) {
    ctx.save();
    ctx.translate(
      side === 1 || side === 2 ? width : 0,
      side === 2 ? height : 0,
    );
    if (side === 1) ctx.rotate(Math.PI / 2);
    if (side === 2) ctx.rotate(Math.PI);
    if (side === 3) {
      ctx.translate(0, height);
      ctx.rotate(-Math.PI / 2);
    }
    const gradient = ctx.createLinearGradient(0, 0, 0, size);
    gradient.addColorStop(0, "#fa284de0");
    gradient.addColorStop(0.35, "#f3264e65");
    gradient.addColorStop(1, "#f3264e00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, side % 2 ? height : width, size);
    ctx.restore();
  }
  return canvas;
}
