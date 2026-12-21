import { shade, rose, gold } from "./stage-paint.js";
export function drift(c, w, h, time) {
  c.save();
  for (let i = 0; i < 32; i++) {
    const x = ((i * 0.618 + w + time * 0.007) % 1) * w + Math.sin(time + i) * 18;
    const y = ((i * 0.37513 + time * 0.043) % 1) * h;
    c.globalAlpha = 0.54 + 0.24 * Math.sin(time * 1.6 + i);
    if (i % 3 === 0) {
      c.beginPath();
      c.ellipse(x, y, 6, 3, time + i, 0, Math.PI * 2);
      c.fillStyle = "#ffb5ce";
      c.fill();
    } else star(c, x, y, 4 + (i % 6), "#fffef6", 4);
  }
  c.restore();
}
import { heart, star, ellipse } from "./character-art.js";
import { cloud } from "./stage-art.js";

export class Effects {
  constructor() {
    this.particles = [];
    this.pops = [];
  }

  emit(event, reduced = false) {
    const hearts = ["rescue", "fairy", "help", "plaza"].includes(event.type);
    const impactful = ["capture", "rescue", "fairy", "itemHit", "barrier"].includes(event.type);
    if (!impactful && !["help", "jump", "pickup"].includes(event.type)) return;
    const text = {
      capture: "タッチ！",
      rescue: "ありがとう！",
      fairy: "おまたせ！",
      itemHit: event.effect === "sleeping" ? "Zzz… おやすみ" : "ぽよーん！",
      barrier: "ぽよよーん！",
    }[event.type];
    if (text) this.pops.push({ x: event.x, y: event.y, age: 0, text, bubble: event.type === "barrier" });
    const count = reduced ? 3 : impactful ? 16 : 6;
    for (let i = 0; i < count; i++)
      this.particles.push({
        x: event.x,
        y: event.y,
        age: 0,
        life: 1.5,
        vx: Math.cos(i * 2.4) * (reduced ? 0.15 : 1.5),
        vy: Math.sin(i * 2.4) * (reduced ? 0.15 : 1) - 0.6,
        kind: hearts
          ? "heart"
          : event.type === "barrier"
            ? "bubble"
            : event.type === "itemHit" && i % 2
              ? "cloud"
              : "star",
      });
    this.particles = this.particles.slice(-120);
  }

  draw(ctx, camera, dt, reduced) {
    for (const p of this.particles) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const point = camera.project(p.x, p.y);
      if (p.kind === "star") point.y -= 26 * Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      if (p.kind === "heart")
        heart(ctx, point.x, point.y - 40, 20, shade(ctx, point.x, point.y - 55, 5, 23, rose));
      else if (p.kind === "cloud") cloud(ctx, point.x, point.y - 42, 26, "#fff7ff");
      else if (p.kind === "bubble") {
        ctx.lineWidth = 3;
        ellipse(ctx, point.x, point.y - 40, 16, 16, "#bdeaff70", "#b879ed");
      } else star(ctx, point.x, point.y - 40, 14, shade(ctx, point.x, point.y - 54, 4, 26, gold), 5);
    }
    ctx.globalAlpha = 1;
    this.particles = this.particles.filter((p) => p.age < p.life);
    ctx.save();
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.font = `900 ${camera.width < 900 ? 24 : 32}px system-ui, sans-serif`;
    for (const pop of this.pops) {
      pop.age += dt;
      const point = camera.project(pop.x, pop.y);
      const rise = reduced ? 0 : Math.min(1, pop.age * 3) * 20;
      ctx.globalAlpha = Math.max(0, Math.min(1, (1.5 - pop.age) * 3));
      ctx.strokeStyle = "#fffaff";
      ctx.lineWidth = 8;
      ctx.strokeText(pop.text, point.x, point.y - camera.scale * 1.7 - rise);
      ctx.fillStyle = pop.bubble ? "#8040bb" : "#d8318d";
      ctx.fillText(pop.text, point.x, point.y - camera.scale * 1.7 - rise);
    }
    ctx.restore();
    this.pops = this.pops.filter((p) => p.age < 1.5);
  }
}
