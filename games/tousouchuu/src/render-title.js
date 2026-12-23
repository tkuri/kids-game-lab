import { drawCharacter } from "./render-character.js";
import { glow, line, hash } from "./render-paint.js";

// The cast of the title picture, from the back to the front.
const CAST = [
  { id: 100, role: "hunter", state: "chase", x: 104, y: 236, scale: 1.85 },
  { id: 1, role: "runner", state: "flee", x: 286, y: 204, scale: 1.82 },
  { id: 0, role: "runner", state: "run", x: 214, y: 376, scale: 2.5 },
].map((a) => ({ ...a, vx: 3, vy: 0, buffs: {} }));

/** The chase from the concept picture, drawn with the real in-game characters. */
export function drawTitleHero(canvas, time, reduced) {
  const ctx = canvas.getContext("2d");
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 360, 400);
  ctx.lineCap = "round";
  glow(ctx, 104, 170, 100, 110, "#ff3d62", 0.42);
  glow(ctx, 214, 290, 140, 130, "#ffe28a", 0.5);
  for (let i = 0; i < 9; i++) {
    const t = reduced ? 0.4 : (time * 1.7 + hash(i)) % 1;
    const y = 90 + i * 33;
    const x = 150 - t * 190 + hash(i * 3) * 60;
    line(ctx, [[x, y], [x + 46, y]], i % 3 ? "#ffffff66" : "#ff7f95aa", 3);
  }
  for (const a of CAST) {
    drawCharacter(ctx, a, a.x, a.y, time, "default", a.scale, reduced, a.id === 1 ? "scared" : null);
  }
}
