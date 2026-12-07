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
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      if (p.kind === "heart") heart(ctx, point.x, point.y - 40, 20, "#ff5fa2");
      else if (p.kind === "cloud") cloud(ctx, point.x, point.y - 42, 26, "#fff7ff");
      else if (p.kind === "bubble") {
        ctx.lineWidth = 3;
        ellipse(ctx, point.x, point.y - 40, 16, 16, "#bdeaff70", "#b879ed");
      } else star(ctx, point.x, point.y - 40, 14, "#ffda4c", 5);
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
