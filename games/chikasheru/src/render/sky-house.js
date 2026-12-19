import { puff } from './scenery.js';
import { box, gradient, glow, ell, line, poly, rr } from './paint.js';
import { drawPerson } from './character.js';

export const SKY_HOUSE_LADDERS = [-69, -3, 69];

export function drawSkyHouse(ctx, x, y, scale, {
  groundY, ladderLength, look, angle = 0, night = false, t = 0, reduced = false,
} = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (!reduced && angle) ctx.rotate(angle);
  const bob = reduced ? 0 : Math.sin(t * 1.1) * 4;
  const shadow = night ? '#a0b4e5' : '#bce8fa';
  const bottom = ladderLength ?? (groundY - y) / scale;
  if (Number.isFinite(bottom)) {
    for (const lx of SKY_HOUSE_LADDERS) {
      for (const dx of [-5, 5]) line(ctx, lx + dx, bob + 8, lx + dx, bottom, '#a57758', 2.5);
      for (let yy = bob + 14; yy < bottom; yy += 12) line(ctx, lx - 5, yy, lx + 5, yy, '#bc8c66', 2.5);
    }
  }
  ctx.translate(0, bob);
  ell(ctx, 0, 10, 99, 17, shadow, null);
  box(ctx, -71, -62, 142, 67, 7, night ? '#aeb9e2' : '#fff1ce', '#775c77', 2.5);
  poly(ctx, [[-82, -60], [-49, -91], [49, -91], [82, -60]], '#de8194', '#775c77', 3);
  for (let i = 0; i < 3; i++) {
    const w = 10 + i * 1.8;
    const y = -91 + i * 10;
    for (let j = -5; j <= 5; j++) {
      box(ctx, (j - 0.5) * w, y, w, 12, 3, night ? '#a45782' : '#ec7582', '#a54861', 1);
    }
  }
  box(ctx, -78, -60, 156, 5, 2, '#a4564a');
  line(ctx, -70, -29, 70, -29, '#d5a586', 2);
  for (const wx of [-49, -16, 17, 50]) {
    for (const wy of [-52, -21]) {
      const pilot = look && wx === 17 && wy === -52;
      box(ctx, wx - 9, wy, 18, 19, 5, gradient(ctx, 0, wy, 0, 19, ...(night ? ['#ffac53', '#fff7ae'] : ['#5caee7', '#c2f5ff'])), '#896e86', 1.5);
      box(ctx, wx - 11, wy + 18, 22, 3, 1, '#d48359', '#985456', 1);
      if (night) glow(ctx, wx, wy + 10, 20, '#ffd659', 0.38);
      if (pilot) {
        ctx.save();
        rr(ctx, wx - 8, wy + 1, 16, 17, 4);
        ctx.clip();
        drawPerson(ctx, wx, wy + 26, 0.33, look, { t, reduced, blink: !reduced && t % 3.1 < 0.12 });
        ctx.restore();
      } else {
        line(ctx, wx, wy + 1, wx, wy + 18, '#fff5df', 1.5);
      }
    }
  }
  const puffs = [[-84, 3, 16], [-60, 7, 17], [-32, 9, 18], [0, 10, 19], [32, 9, 18], [60, 7, 17], [84, 3, 16]];
  for (const [cx, cy, r] of puffs) puff(ctx, cx, cy, r, night);
  for (const cx of [-70, -42, 19, 74]) puff(ctx, cx, 14, 10, night);
  ctx.restore();
}
