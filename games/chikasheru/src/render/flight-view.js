import { puff, drawCloud, drawBush } from './scenery.js';
import { FLIGHT_HEIGHT, layerName } from '../sim/flight.js';
import { OUT, box, circ, ell, line, poly, sparkle, star, text } from './paint.js';
import { drawIcon } from './icons.js';

export function drawUpperSky(ctx, v, altitude, night) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 0, 0, v.height);
  g.addColorStop(0, night ? '#151341' : '#232261');
  g.addColorStop(0.6, night ? '#39347a' : '#535fc2');
  g.addColorStop(1, night ? '#73589f' : '#88caf6');
  ctx.globalAlpha = Math.min(1, altitude / 820);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, v.width, v.height);
  ctx.globalAlpha = Math.min(1, Math.max(0, (altitude - 540) / 180));
  for (let i = 0; i < 85; i++) {
    const x = (i * 173 + 2000 - v.camX * 0.12) % v.width;
    sparkle(ctx, x, (i * i * 47 + v.low * 0.12) % v.height, 1 + i % 4, '#fff4bb');
  }
  // Two banks of clouds drift past the house as it climbs.
  for (let row = 0; row < 2; row++) {
    ctx.globalAlpha = row ? 0.54 : 0.33;
    for (let i = -1; i < v.width / 82 + 2; i++) {
      const x = i * 82 - (v.camX * (row ? 0.12 : 0.08)) % 82;
      const y = v.low - (510 - row * 94) * v.vertical + Math.cos(i * 4) * 16;
      if (y > -60 && y < v.height + 60) drawCloud(ctx, x, y, night);
    }
  }
  ctx.restore();
}

export function drawIslands(ctx, islands, craft, v, screenX, screenY) {
  for (const island of islands) {
    const x = screenX(island.x, v);
    const y = screenY(island.y, v);
    if (x < -120 || x > v.width + 120 || y < -190 || y > v.height + 100) continue;
    ctx.save();
    const size = Math.min(1, v.houseScale);
    const offset = 38 * v.houseScale + 76 * size;
    ctx.translate(x, y + offset);
    ctx.scale(size, size);
    for (const dx of [-55, -28, 0, 28, 55]) {
      puff(ctx, dx, 5, 34 - Math.abs(dx) / 4, false);
    }
    ell(ctx, 0, -10, 72, 15, '#a6efd9', '#5488a3');
    for (const d of [-1, 1]) {
      drawBush(ctx, d * 56, -16, 11);
      for (const x of [49, 57, 63]) circ(ctx, x * d, -23 + x % 5, 3, x === 57 ? '#ff89a9' : '#ffeb62', null);
    }
    if (island.id === 'rainbow') {
      for (const [i, color] of ['#ff89a9', '#ffe276', '#82e7bd', '#86bafa'].entries()) {
        ctx.beginPath();
        ctx.arc(0, -13, 48 - 7 * i, Math.PI, 2 * Math.PI);
        ctx.lineWidth = 8;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
    } else if (island.id === 'whale') {
      ell(ctx, 35, -42, 18, 9, '#72b5f5');
      ell(ctx, -7, -32, 35, 23, '#72b5f5');
      ell(ctx, -10, -19, 24, 7, '#fff', null);
      circ(ctx, -25, -34, 3, '#323460', null);
      for (const dx of [-12, 0, 12]) circ(ctx, dx - 10, -70 + Math.abs(dx), 5, '#affaff', null);
    } else {
      star(ctx, 0, -40, 38, '#ffe270', '#e89857', 3);
      for (const dx of [-44, 44]) sparkle(ctx, dx, -40, 10, '#fff3ab');
    }
    ctx.restore();
    if (Math.hypot(craft.x - island.x, craft.y - island.y) < 340) {
      text(ctx, island.name, x, Math.min(v.height - 92, y + offset + 46 * size + 12), { size: 15, stroke: '#fff' });
    }
  }
}

export function drawAltitude(ctx, y, top, bottom) {
  const h = Math.max(12, Math.min(116, bottom - top - 60));
  const start = top + 44 + Math.max(0, bottom - top - h - 60) * 0.25;
  box(ctx, 7, start - 34, 94, 24, 12, '#343769df', null);
  text(ctx, layerName(y), 54, start - 22, { size: 13, color: '#fff' });
  box(ctx, 9, start - 7, 16, h + 14, 8, '#343769bb', null);
  for (let i = 0; i <= 6; i++) line(ctx, 13, start + h * i / 6, i % 2 ? 17 : 21, start + h * i / 6, '#fff', 2);
  circ(ctx, 17, start + h * (1 - y / FLIGHT_HEIGHT), 6, '#ffce54', '#fff', 2);
}

// A cloud badge at the edge of the screen with a pointer towards something further away.
export function drawPuffArrow(ctx, target, from, area, t) {
  const angle = Math.atan2(target.y - from.y, target.x - from.x);
  const x = Math.max(area.left, Math.min(area.right, target.x));
  const y = Math.max(area.top, Math.min(area.bottom, target.y));
  ctx.save();
  ctx.translate(x + Math.cos(angle) * Math.sin(t * 5) * 4, y + Math.sin(angle) * Math.sin(t * 5) * 4);
  ctx.save();
  ctx.rotate(angle);
  poly(ctx, [[20, -15], [38, 0], [20, 15]], '#ffce54', OUT, 2.5);
  ctx.restore();
  circ(ctx, 0, 0, 25, '#fffaf0', OUT, 2.5);
  drawIcon(ctx, 'puffs', 0, 0, 34);
  ctx.restore();
}
