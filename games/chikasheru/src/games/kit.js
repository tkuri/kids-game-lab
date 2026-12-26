// Small helpers shared by the mini-games: backgrounds, buttons, speech bubbles, customers.
import { HAIR_STYLES, HAIR_COLORS, OUTFIT_COLORS } from '../data/world.js';
import { FURNITURE } from '../data/catalog.js';
import { drawItem } from '../render/furniture.js';
import { drawBush, drawCloud, drawLantern, drawVine } from '../render/scenery.js';
import { circ, rr, gradient, line, glow, box, text, poly, OUT, shade } from '../render/paint.js';
import { pick } from '../sim/rng.js';

export function bg(ctx, w, h, top, bottom) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

const stock = {
  zakka: ['ribbon', 'clock', 'heart_mirror'],
  techno: ['speaker', 'neon', 'robot_deco'],
  dougu: ['bookshelf', 'chair', 'clock'],
  himitsu: ['candy_lamp', 'teaset', 'neon'],
  toy: ['robot_deco', 'plush_bear', 'plush_bunny'],
  kuruma: ['robot_deco', 'speaker', 'clock'],
  pan: ['bread_basket', 'bread_basket', 'cake_stand'],
  cafe: ['coffee_machine', 'teaset', 'cake_stand'],
  konbini: ['bread_basket', 'teaset', 'plush_bear'],
  ice: ['candy_lamp', 'cake_stand', 'ice_sofa'],
  pet: ['pet_bowl', 'plush_bunny', 'plush_bear'],
  fuku: ['ribbon', 'heart_mirror', 'dresser'],
  kagu: ['chair', 'clock', 'bookshelf'],
  game: ['speaker', 'neon', 'arcade'],
  toys: ['plush_bear', 'robot_deco', 'plush_bunny'],
};

let backdrop;
let backdropKey;

// A single cached wall for the current scene, softened behind the order and controls.
export function shopWall(ctx, g, shop, top, bottom) {
  const { w, h, area } = g;
  const key = [w, h, area.y, shop].join('/');
  if (key !== backdropKey) {
    backdrop = document.createElement('canvas');
    backdrop.width = w;
    backdrop.height = h;
    const c = backdrop.getContext('2d');
    bg(c, w, h, top, bottom);
    const dark = shop === 'game';
    const wood = dark ? '#8865cd' : '#be7749';
    const unitSize = Math.max(0.62, Math.min(1.35, area.h / 400));
    c.translate(0, area.y);
    c.scale(unitSize, unitSize);
    const width = w / unitSize;
    const height = (h - area.y) / unitSize;
    for (let row = 0; row < height / 24; row++) {
      for (let x = row % 2 ? -32 : 0; x < width; x += 64) {
        box(c, x, row * 24, 62, 22, 4, row % 3 ? '#ffffff49' : '#9f674a12', null);
      }
    }
    const n = Math.max(2, Math.round(width / 205));
    const bay = width / n;
    for (let i = 0; i < n; i++) {
      const x = i * bay;
      // Leave open brickwork behind the active play area.
      if (i === Math.floor(n / 2) && n > 2) continue;
      if (!dark && n > 2 && i % 3 === 1) {
        c.save();
        rr(c, x + 10, 15, bay - 20, 178, 35);
        c.clip();
        c.fillStyle = gradient(c, 0, 15, 0, 178, '#72c8fa', '#fff8ce');
        c.fillRect(x, 10, bay, 192);
        drawCloud(c, x + bay * 0.45, 73, false);
        for (let u = 0; u < bay; u += 36) drawBush(c, x + u, 180, 31);
        line(c, x + bay / 2, 15, x + bay / 2, 193, wood, 6);
        line(c, x, 109, x + bay, 109, wood, 6);
        c.restore();
        box(c, x + 10, 15, bay - 20, 178, 35, null, wood, 6);
        drawVine(c, x + 20, 0, 13);
        continue;
      }
      box(c, x + 9, 12, bay - 18, 200, 20, dark ? '#191735' : '#bc76452e', wood, 4);
      for (const y of [91, 190]) {
        box(c, x + 4, y, bay - 8, 13, 4, gradient(c, 0, y, 0, 13, '#ffe4a2', wood, shade(wood, -0.4)), OUT, 1);
        for (let j = 0; j < 3; j++) {
          if (shop === 'hana') {
            const fx = x + bay * (j + 0.5) / 3;
            for (let k = 0; k < 5; k++) {
              const tx = fx + (k - 2) * 6;
              const ty = y - 32 - (k * 13 + j * 7) % 23;
              line(c, fx, y - 12, tx, ty, '#53963a', 3);
              circ(c, tx, ty, 8, ['#e55f77', '#ffd53c', '#ae74ff'][j], null);
              circ(c, tx, ty, 3, '#fff6ba', null);
            }
            box(c, fx - 14, y - 22, 28, 22, 5, '#fffbdf');
            continue;
          }
          const id = stock[shop][(i + j + (y === 91 ? 0 : 1)) % 3];
          const def = FURNITURE[id];
          const size = Math.min(1.45, 68 / (48 * def.h), (bay - 30) / (144 * def.w));
          c.save();
          c.translate(x + 15 + (j + 0.5) * (bay - 30) / 3, y);
          c.scale(size, size);
          drawItem(c, def, def.colors[0], -24 * def.w, -48 * def.h, 48 * def.w, 48 * def.h, { reduced: true });
          c.restore();
        }
      }
      if (shop === 'hana' || shop === 'cafe') drawVine(c, x + 18, 0, 10);
      if (dark) glow(c, x, 46, 80, '#71faff', 0.6);
      else {
        line(c, x, 0, x, 36, OUT, 3);
        drawLantern(c, x, 36);
      }
    }
    if (!dark) {
      for (const d of [-1, 1]) {
        const x = width / 2 + d * Math.min(width * 0.28, bay * 0.52);
        line(c, x, 0, x, 40, wood, 3);
        drawLantern(c, x, 40);
      }
    }
    c.fillStyle = gradient(c, 0, 0, 0, 240, top + '66', top + 'a6', bottom + 'de');
    c.fillRect(0, 0, width, height);
    backdropKey = key;
  }
  ctx.drawImage(backdrop, 0, 0, w, h);
}

export function hit(p, r) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
}

// A big rounded button drawn on the canvas.
export function uiButton(ctx, r, label, { fill = '#fff8ec', color = OUT, size = 20, on = false } = {}) {
  box(ctx, r.x, r.y + 4, r.w, r.h, 18, shade(fill, -0.25), null);
  box(ctx, r.x, r.y + (on ? 3 : 0), r.w, r.h, 18, on ? shade(fill, -0.08) : fill, OUT, on ? 4 : 3);
  line(ctx, r.x + 15, r.y + 5, r.x + r.w - 15, r.y + 5, '#ffffffa8', 3);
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
    outfit: pick(rng, ['hoodie', 'dress', 'overall', 'jacket', 'tee', 'border', 'jersey', 'sailor', 'frill', 'strawberry']),
    outfitColor: pick(rng, OUTFIT_COLORS),
    skin: pick(rng, SKINS),
    shoes: 'sneakers',
    acc: 'none',
  };
}

// The shop counter most job games share.
export function counter(ctx, w, y, color = '#e0b07a') {
  box(ctx, -10, y, w + 20, 30, 6, shade(color, 0.2));
  line(ctx, 0, y + 4, w, y + 4, '#fff5cdcc', 4);
  line(ctx, 0, y + 24, w, y + 24, shade(color, -0.16), 7);
  const depth = ctx.canvas.height;
  ctx.fillStyle = gradient(ctx, 0, y + 30, 0, 150, shade(color, -0.26), color, shade(color, 0.17));
  ctx.fillRect(0, y + 30, w, depth);
  for (let x = 0; x < w; x += 90) {
    line(ctx, x, y + 30, x, y + depth, '#592e2428', 2);
    line(ctx, x + 2, y + 30, x + 2, y + depth, '#fff5c638', 2);
  }
  ctx.fillStyle = shade(color, -0.12);
  for (let x = 30; x < w; x += 90) ctx.fillRect(x, y + 46, 50, 6);
}

// Layout scale: 1 on a typical laptop, smaller on phones.
export function unit(g) {
  return Math.max(0.6, Math.min(1.3, Math.min(g.w / 900, g.area.h / 600)));
}
