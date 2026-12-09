// Small helpers shared by the mini-games: backgrounds, buttons, speech bubbles, customers.
import { HAIR_STYLES, HAIR_COLORS, OUTFIT_COLORS } from '../data/world.js';
import { box, text, poly, OUT, shade } from '../render/paint.js';
import { pick } from '../sim/rng.js';

export function bg(ctx, w, h, top, bottom) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

export function hit(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

// A big rounded button drawn on the canvas.
export function uiButton(ctx, r, label, { fill = '#fff8ec', color = OUT, size = 20, on = false } = {}) {
  box(ctx, r.x, r.y + 4, r.w, r.h, 18, shade(fill, -0.25), null);
  box(ctx, r.x, r.y + (on ? 3 : 0), r.w, r.h, 18, on ? shade(fill, -0.08) : fill, OUT, on ? 4 : 3);
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + (on ? 3 : 0), { size, color });
}

// Speech bubble with its tail pointing down-left toward the speaker.
export function bubble(ctx, x, y, w, h) {
  box(ctx, x, y, w, h, 18, '#ffffff', OUT, 3);
  poly(ctx, [[x + 26, y + h - 2], [x + 14, y + h + 18], [x + 46, y + h - 2]], '#ffffff', null);
  ctx.beginPath();
  ctx.moveTo(x + 26, y + h);
  ctx.lineTo(x + 14, y + h + 18);
  ctx.lineTo(x + 46, y + h);
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 3;
  ctx.stroke();
}

export function emoji(ctx, ch, x, y, size) {
  ctx.font = `${size}px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000';
  ctx.fillText(ch, x, y);
}

const SKINS = ['#ffe0c8', '#f6d2b4', '#fde3d0', '#e9bf9b', '#c98d68'];

export function randomLook(rng) {
  return {
    hair: pick(rng, Object.keys(HAIR_STYLES)),
    hairColor: pick(rng, HAIR_COLORS),
    outfit: pick(rng, ['hoodie', 'dress', 'overall', 'jacket']),
    outfitColor: pick(rng, OUTFIT_COLORS),
    skin: pick(rng, SKINS),
    shoes: 'sneakers',
    acc: 'none',
  };
}

// The shop counter most job games share.
export function counter(ctx, w, y, color = '#e0b07a') {
  box(ctx, -10, y, w + 20, 30, 6, shade(color, 0.2));
  ctx.fillStyle = color;
  ctx.fillRect(0, y + 30, w, 400);
  ctx.fillStyle = shade(color, -0.12);
  for (let x = 30; x < w; x += 90) ctx.fillRect(x, y + 46, 50, 6);
}

// Layout scale: 1 on a typical laptop, smaller on phones.
export function unit(g) {
  return Math.max(0.6, Math.min(1.3, Math.min(g.w / 900, g.area.h / 600)));
}
