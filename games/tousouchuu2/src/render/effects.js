import { heart, star, ellipse } from "./character-art.js";
import { cloud } from "./stage-art.js";

export class Effects {
  constructor() {
    this.particles = [];
  }

  emit(event, reduced = false) {
    const hearts = ["rescue", "fairy", "help", "plaza"].includes(event.type);
    const count = reduced ? 2 : 8;
    for (let i = 0; i < count; i++) this.particles.push({
      x: event.x, y: event.y, age: 0, life: 1.2,
      vx: Math.cos(i * 2.4) * 0.8, vy: -0.4 - (i % 3) * 0.4,
      kind: hearts ? "heart" : event.type === "itemHit" ? "cloud" : "star",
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
      if (p.kind === "heart") heart(ctx, point.x, point.y - 30 - p.age * 15, 12);
      else if (p.kind === "cloud") cloud(ctx, point.x, point.y - 28, 16, "#fff7f5");
      else star(ctx, point.x, point.y - 28 - p.age * 15, 8, "#fff1af", 4);
    }
    ctx.globalAlpha = 1;
    this.particles = this.particles.filter((p) => p.age < p.life);
  }
}
