import { PLACES, TOWN_W } from '../sim/town.js';
import { drawLot, drawShopPeople, drawVisit, ownShopsKey } from './own-shop-view.js';
import { hash } from '../sim/rng.js';
import { isNight, requestFor, shopOpen } from '../sim/progress.js';
import { drawPerson } from './character.js';
import { drawFront } from './shop-front.js';
import { drawHouse, drawTree, drawCloud, drawBush, drawLantern, drawCrystalCluster, drawVine } from './scenery.js';
import { OUT, gradient, shade, box, circ, ell, line, poly, text, glow, sparkle } from './paint.js';

const layers = new Map();

// Scale includes device pixels and any enclosing camera (sky base, flight).
function stamp(ctx, key, x, y, w, h, draw) {
  // Far-away views share pictures between nearby zoom levels.
  const exact = ctx.getTransform().a;
  const scale = exact < 1 ? Math.ceil(exact * 4) / 4 : exact;
  const id = key + ':' + scale;
  let canvas = layers.get(id);
  if (canvas) {
    layers.delete(id);
  } else {
    canvas = document.createElement('canvas');
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    const c = canvas.getContext('2d');
    c.scale(canvas.width / w, canvas.height / h);
    c.translate(0, h);
    draw(c);
    if (layers.size >= 24) layers.delete(layers.keys().next().value);
  }
  layers.set(id, canvas);
  // Overlap one device pixel on either side at fractional camera scales.
  const bleed = key.startsWith('far') || key.startsWith('road') ? 1 / exact : 0;
  ctx.drawImage(canvas, x - bleed, y - h, w + 2 * bleed, h);
}

function lighting(s) {
  return isNight(s) ? 'night' : s.hour >= 16 && s.hour < 18 ? 'evening' : 'day';
}

export function drawTownSky(ctx, s, { width, groundY }) {
  const mode = lighting(s);
  const night = mode === 'night';
  const colors = {
    day: ['#368df4', '#85d8ff', '#fff5ce', '#fff4cb'],
    evening: ['#8972ce', '#ff9c88', '#ffdf86', '#fff2bd'],
    night: ['#171949', '#39418a', '#a47bb2', '#ffac90'],
  };
  ctx.fillStyle = gradient(ctx, 0, 0, 0, groundY, ...colors[mode]);
  ctx.fillRect(0, 0, width, groundY + 4);
  if (night) {
    for (let i = 0; i < 48; i++) sparkle(ctx, (i * 137) % width, (i * 71) % (groundY * 0.6), 1 + i % 3);
  }
  const y = mode === 'evening' ? groundY * 0.32 : 87;
  glow(ctx, width - 103, y, 118, '#fff5ba', 0.72);
  circ(ctx, width - 103, y, 29, '#fff6bf', null);
  for (let x = 36, i = 0; x < width + 90; x += 209, i++) {
    ctx.save();
    ctx.translate(x, 44 + hash(i, 16) % Math.max(95, Math.floor(groundY * 0.3)));
    ctx.scale(1 + (i % 3) * 0.46, 0.62 + (i % 2) * 0.4);
    ctx.globalAlpha = night ? 0.43 : 0.85;
    drawCloud(ctx, 0, 0, night);
    ctx.restore();
  }
}

function flags(c, x, y, span) {
  const point = i => y + 33 * Math.sin(i * Math.PI / 12);
  for (let i = 0; i < 12; i++) {
    const a = x + span * i / 12;
    const b = a + span / 12;
    line(c, a, point(i), b, point(i + 1), '#955338', 1.6);
    poly(c, [[a + 4, point(i)], [b - 4, point(i + 1)], [(a + b) / 2, point(i + 0.5) + 19]],
      ['#ff6972', '#ffdc51', '#41cdb4', '#fff2be'][i % 4], '#ffefd9', 1);
  }
}

function skyline(c, mode) {
  const night = mode === 'night';
  c.fillStyle = gradient(c, 0, -310, 0, 310, night ? '#525691' : '#b2df9c', night ? '#404676' : '#ffecb6');
  c.fillRect(0, -310, 720, 310);
  for (let i = 0; i <= 4; i++) {
    ell(c, i * 180, -304, 150, i % 2 ? 65 : 42, night ? '#505792' : '#a1d98d', null);
  }
  // Include neighbours in the same back-to-front order on both sides of the tile.
  for (let i = -1; i <= 10; i++) {
    const id = (i + 10) % 10;
    drawHouse(c, i * 72 + 36, -270 + hash(id, 22) % 32, id, night);
    drawBush(c, i * 72 + 36, -222, 32);
  }
  for (let i = -1; i <= 6; i++) {
    c.save();
    c.translate(60 + i * 120, -85);
    c.scale(1.55, 1.55);
    drawHouse(c, 0, 0, (i + 6) % 6 + 4, night);
    c.restore();
    drawTree(c, 120 * i + 30, -110);
    drawBush(c, 60 + i * 120, -66, 72);
  }
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = night ? '#25245899' : mode === 'evening' ? '#ffb48766' : '#d9f5ff59';
  c.fillRect(0, -430, 720, 430);
  c.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 2; i++) flags(c, i * 360, -333, 360);
}

export function drawTownFar(ctx, s, { camX, scale, groundY, width }) {
  const offset = camX * 0.3;
  const mode = lighting(s);
  ctx.save();
  ctx.translate(-offset * scale, groundY);
  ctx.scale(scale, scale);
  for (let x = Math.floor(offset / 720) * 720; x < offset + width / scale; x += 720) {
    stamp(ctx, 'far' + mode, x, 0, 720, 430, c => skyline(c, mode));
  }
  ctx.restore();
}

function flowerbed(c, x, y, n) {
  for (let i = 0; i < n; i++) {
    const cx = x + 22 * i;
    drawBush(c, cx, y - 11, 16);
    for (let j = 0; j < 3; j++) {
      const cy = y - 15 - hash(i, j) % 14;
      const fx = cx + j * 7 - 7;
      const color = ['#fff6df', '#ff7193', '#ffbf35', '#d495ff'][(i + j) % 4];
      for (let k = 0; k < 5; k++) circ(c, fx + Math.cos(k * 1.257) * 3, cy + Math.sin(k * 1.257) * 3, 2.6, color, null);
      circ(c, fx, cy, 1.9, '#ffe34e', null);
    }
  }
}

function park(c, night) {
  c.translate(280, 0);
  for (const d of [-1, 1]) {
    c.save();
    c.translate(d * 208, 0);
    c.scale(1.7, 1.85);
    drawTree(c, 0, 0);
    c.restore();
    const bx = d * 155;
    for (const dx of [-37, 37]) {
      line(c, bx + dx, -68, bx + dx, 0, '#423e4e', 6);
      circ(c, bx + dx, -69, 4, '#ffc354');
    }
    for (const y of [-65, -51, -32]) {
      box(c, bx - 48, y, 96, 12, 3, '#cc793b');
      line(c, bx - 45, y + 2, bx + 45, y + 2, '#ffcc7a', 2);
    }
    flowerbed(c, d * 237 - 22, 0, 3);
  }
  for (const [y, w] of [[-14, 103], [-83, 57], [-132, 28]]) {
    if (w < 100) box(c, -w / 3, y, w * 2 / 3, 60, 9, '#e7cfb4');
    ell(c, 0, y + 5, w, 15, '#cfb9ab');
    ell(c, 0, y, w, 13, '#fff7e6');
    ell(c, 0, y - 1, w - 5, 9, '#4bc8f3', '#94faff');
    if (night) glow(c, 0, y, w, '#77faff', 0.65);
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, y - 5);
      c.quadraticCurveTo(w * side * 0.55, y - 117, w * side * 0.85, y - 2);
      c.strokeStyle = '#62d5ff';
      c.lineWidth = 7;
      c.stroke();
      c.strokeStyle = '#ecffff';
      c.lineWidth = 3;
      c.stroke();
    }
  }
  box(c, -62, -242, 124, 38, 17, '#fff8ec', '#508842', 3);
  text(c, 'こうえん', 0, -222, { size: 20, color: '#427039' });
}

function hatch(c) {
  c.translate(150, 0);
  drawBush(c, 0, -120, 92);
  box(c, -90, -179, 180, 179, 68, '#492635');
  box(c, -87, -84, 174, 84, 0, '#492635', null);
  glow(c, 0, -54, 90, '#ff9a24', 0.7);
  for (let i = 0; i < 6; i++) {
    const w = 49 + i * 6;
    const y = -66 + i * 11;
    box(c, -w, y, 2 * w, 10, 2, shade('#cd8253', (i - 2) * 0.11), OUT, 1);
    line(c, -w, y, w, y, '#ffda8b', 3);
  }
  for (const d of [-1, 1]) {
    for (let j = 1; j <= 3; j++) box(c, d * 97 - 21, -j * 30, 42, 29, 5, '#aa8790');
    drawLantern(c, d * 70, -91);
    drawCrystalCluster(c, d * 116, -2, 38, d < 0 ? '#56e6ff' : '#b575ff');
  }
  for (let i = -5; i <= 5; i++) {
    c.save();
    c.translate(0, -90);
    c.rotate(i * Math.PI / 11);
    poly(c, [[-17, -118], [17, -118], [11, -76], [-11, -76]],
      gradient(c, 0, -118, 0, 42, '#f5c88d', '#b18d82', '#846579'));
    c.restore();
  }
  drawVine(c, -90, -161, 6);
  box(c, -75, -221, 150, 65, 14, '#85422a', '#492433', 4);
  box(c, -70, -216, 140, 55, 11, '#924a28', '#ffcf76', 2);
  text(c, 'ひみつきち', 0, -199, { size: 22, color: '#fff6cf' });
  text(c, '（ちか）', 0, -175, { size: 16, color: '#ffe8b5' });
}

function road(c, mode) {
  const night = mode === 'night';
  const colors = night ? ['#877b9f', '#67688f', '#737595', '#9183a5'] : ['#ebbb9d', '#ffdab3', '#f5c8af', '#e7ac94'];
  c.translate(0, -132);
  c.fillStyle = night ? '#48416d' : '#bc8678';
  c.fillRect(0, 0, 600, 132);
  let y = 0;
  for (const [row, count] of [15, 20, 15, 12, 10, 8].entries()) {
    const h = [13, 14, 17, 22, 29, 37][row];
    let x = 0;
    for (let i = 0; i < count; i++) {
      const seed = hash(row, i);
      const end = i === count - 1 ? 600 : (i + 1) * 600 / count + seed % 13 - 6;
      const color = colors[seed % 4];
      const rise = row ? (seed % 5) * 0.45 : 0;
      const bevel = gradient(c, 0, y, 0, h, shade(color, 0.16), color, shade(color, -0.11));
      box(c, x + 1, y + rise, end - x - 2, h - 1 - rise, 3 + seed % 7, bevel, null);
      line(c, x + 5, y + 2, end - 5, y + 2, '#fff6db65', 2);
      line(c, x + 6, y + h - 2, end - 6, y + h - 2, '#762d4e40', 2);
      x = end;
    }
    y += h;
  }
  box(c, 0, 10, 600, 8, 0, gradient(c, 0, 10, 0, 8, '#5127358c', '#51273500'), null);
  box(c, 0, 98, 600, 34, 0, gradient(c, 0, 98, 0, 34, '#739337', '#376b46'), null);
  for (let i = 0; i < 53; i++) {
    const x = i * 11.6;
    const y = 99 + hash(i, 91) % 13;
    poly(c, [[x - 5, y], [x - 7, y - 15], [x, y - 6], [x + 4, y - 20], [x + 6, y]], i % 2 ? '#8eb734' : '#72a533', null);
  }
  flowerbed(c, 41, 107, 6);
  flowerbed(c, 400, 101, 8);
  if (night) {
    c.fillStyle = gradient(c, 0, 75, 0, 25, '#27255e00', '#27255e66');
    c.fillRect(0, 75, 600, 57);
  }
}

function lightPool(c, x, y, r) {
  c.save();
  c.translate(x, y);
  c.scale(1, 0.42);
  glow(c, 0, 0, r, '#ffcd66', 0.74, 'screen');
  c.restore();
}

function lamp(c, mode) {
  c.translate(100, 0);
  line(c, 0, -2, 0, -154, '#383040', 8);
  line(c, -2, -4, -2, -148, '#b17b51', 2);
  box(c, -9, -28, 18, 27, 5, '#544054');
  for (const y of [-143, -134, -27, -9]) box(c, -8, y, 16, 5, 2, '#e4a951', OUT, 1);
  c.scale(1.6, 1.6);
  const night = mode === 'night';
  if (night) drawLantern(c, 0, -104);
  else {
    if (mode === 'evening') glow(c, 0, -104, 33, '#ffc555', 0.28);
    box(c, -7, -113, 14, 18, 5, '#ffe5a7', '#492536', 2);
    ell(c, -1, -105, 4, 7, '#fffada', null);
    for (const y of [-115, -97]) box(c, -8, y, 16, 4, 2, '#996141');
  }
  poly(c, [[-13, -114], [0, -125], [13, -114]], '#47374a');
  circ(c, 0, -126, 2.5, '#ffcb52');
  if (night) glow(c, 0, -104, 46, '#ffbd49', 0.26, 'screen');
}

function drawStreet(ctx, mode, view, left, right) {
  const { scale, groundY, height, grass } = view;
  if (height < groundY) return;
  const night = mode === 'night';
  const depth = (height - groundY) / scale;
  const colors = night ? ['#456779', '#20334b'] : ['#aeda66', '#438450'];
  ctx.fillStyle = gradient(ctx, 0, 130, 0, Math.max(1, depth - 130), ...colors);
  ctx.fillRect(left, 0, right - left, (height - groundY) / scale);
  for (let x = Math.floor(left / 600) * 600; x < right; x += 600) {
    if (grass && (x < 0 || x >= TOWN_W)) continue;
    if (depth > 132) {
      stamp(ctx, 'meadow' + mode, x, 236, 600, 124, c => {
        for (let i = 0; i < 15; i++) {
          drawBush(c, 20 + i * 40, -68 + hash(i, 2) % 27, 24 + hash(i, 4) % 16);
        }
        if (night) {
          c.globalCompositeOperation = 'source-atop';
          c.fillStyle = '#24205088';
          c.fillRect(0, -124, 600, 124);
        }
      });
    }
    stamp(ctx, 'road' + mode, x, 132, 600, 132, c => road(c, mode));
  }
}

function drawPlace(ctx, p, s, mode) {
  const night = mode === 'night';
  const locked = p.kind === 'shop' && !shopOpen(s, p.shop.id);
  const key = [p.shop?.id || p.kind, mode, locked].join('/');
  stamp(ctx, key, p.x, 0, p.w, 300, c => {
    c.save();
    if (p.kind === 'shop') drawFront(c, p.shop, night, locked);
    if (p.kind === 'hatch') hatch(c);
    if (p.kind === 'park') park(c, night);
    c.restore();
    if (mode !== 'day') {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = night ? '#261e591f' : '#ff794429';
      c.fillRect(0, -300, p.w, 300);
    }
  });
  const x = p.x + p.w / 2;
  if (night && !locked) lightPool(ctx, x, 8, p.kind === 'shop' ? 153 : 96);
}

function animatePlace(ctx, p, t) {
  const x = p.x + p.w / 2;
  if (p.kind === 'hatch') {
    const y = -110 + Math.sin(t * 4) * 5;
    poly(ctx, [[x - 10, y - 24], [x + 10, y - 24], [x + 10, y], [x + 22, y], [x, y + 22], [x - 22, y], [x - 10, y]], '#ffcf26', '#fff5a7', 3);
  }
  if (p.kind === 'park') {
    for (let i = 0; i < 16; i++) {
      const k = (t * 0.85 + i / 16) % 1;
      const dx = (i % 2 ? -1 : 1) * (21 + 76 * k);
      circ(ctx, x + dx, -138 + 122 * k - 77 * Math.sin(k * Math.PI), 3, '#e0ffff', '#67d4ff', 1);
    }
  }
}

const shopAt = (s, place) => s.ownShops.find((shop) => shop.lot === place.lot.id);

function buildings(ctx, s, view) {
  const { camX, scale, groundY, width } = view;
  const left = camX - width / 2 / scale;
  const right = camX + width / 2 / scale;
  const mode = lighting(s);
  ctx.save();
  ctx.translate(width / 2 - camX * scale, groundY);
  ctx.scale(scale, scale);
  drawStreet(ctx, mode, view, left, right);
  for (const p of PLACES) {
    if (p.kind === 'end' || p.x + p.w < left || p.x > right) continue;
    if (p.kind === 'lot') {
      drawLot(ctx, p, shopAt(s, p), mode === 'night');
      continue;
    }
    drawPlace(ctx, p, s, mode);
  }
  for (const p of PLACES) {
    const x = p.x;
    if (x < left - 100 || x > right + 100 || p.kind === 'hatch') continue;
    stamp(ctx, 'lamp' + mode, x - 100, 0, 200, 266, c => lamp(c, mode));
    if (mode === 'night') lightPool(ctx, x, 4, 81);
  }
  ctx.restore();
}

// Two strips move at different speeds. Leave a small margin so walking
// shifts the images without repainting every shop and streetlight.
const skyLayer = {};
const distant = {};
const street = {};

function scrollLayer(ctx, layer, key, view, speed, draw) {
  const { width, height, scale, camX } = view;
  const ratio = ctx.getTransform().a;
  const margin = speed ? Math.ceil(Math.min(width / 3, 216) * ratio) : 0;
  const offset = Math.round(camX * scale * speed * ratio);
  if (layer.key !== key || Math.abs(layer.offset - offset) > margin) {
    layer.canvas ??= document.createElement('canvas');
    const canvas = layer.canvas;
    canvas.width = Math.ceil(width * ratio) + margin * 2;
    canvas.height = Math.ceil(height * ratio);
    const c = canvas.getContext('2d', { alpha: layer !== skyLayer });
    c.scale(ratio, ratio);
    draw(c, { ...view, width: canvas.width / ratio }, margin / ratio);
    layer.key = key;
    layer.offset = offset;
  }
  ctx.save();
  ctx.scale(1 / ratio, 1 / ratio);
  ctx.drawImage(layer.canvas, layer.offset - offset - margin, 0);
  ctx.restore();
}

export function drawTown(ctx, s, view, options) {
  const { width, height, groundY, scale } = view;
  const key = [width, height, groundY, scale, ctx.getTransform().a, lighting(s)].join('/');
  const locks = PLACES.map(p => p.shop && !shopOpen(s, p.shop.id) ? 1 : 0).join('');
  scrollLayer(ctx, skyLayer, key, view, 0, c => drawTownSky(c, s, view));
  scrollLayer(ctx, distant, key, view, 0.3, (c, wide, margin) => {
    drawTownFar(c, s, { ...wide, camX: wide.camX - margin / (scale * 0.3) });
  });
  scrollLayer(ctx, street, `${key}${locks}/${ownShopsKey(s.ownShops)}`, view, 1, (c, wide) => buildings(c, s, wide));
  actors(ctx, s, view, options);
}

export function drawTownGround(ctx, s, view, options = {}) {
  buildings(ctx, s, view);
  actors(ctx, s, view, options);
}

function actors(ctx, s, view, { t = 0, reduced = false, people = [], sparkles = [], visits = [], behindPeople, foreground } = {}) {
  const { camX, scale, groundY, width } = view;
  if (reduced) t = 0;
  ctx.save();
  ctx.translate(width / 2 - camX * scale, groundY);
  ctx.scale(scale, scale);
  const left = camX - width / 2 / scale;
  const right = camX + width / 2 / scale;
  for (const p of PLACES) {
    if (p.x + p.w < left || p.x > right) continue;
    if (p.kind === 'park' || p.kind === 'hatch') animatePlace(ctx, p, t);
  }
  behindPeople?.(ctx);
  // Shopkeepers wave in their doorways.
  for (const p of PLACES) {
    const door = p.x + p.w * 0.77;
    if (p.kind !== 'shop' || door < left - 38 || door > right + 38 || !shopOpen(s, p.shop.id)) continue;
    const k = p.shop.keeper;
    const keeperLook = { hair: 'short', hairColor: k.hair, outfit: 'apron', apron: k.apron, outfitColor: '#fff', hat: k.hat, hatColor: k.hatColor, shoes: 'sneakers' };
    const wave = !reduced && Math.sin(t * 0.7 + p.x) > 0.85;
    drawPerson(ctx, door, 0, 0.95, keeperLook, { t: t + p.x, facing: 1, action: wave ? 'cheer' : 'idle', blink: (t + p.x) % 3.3 < 0.12, reduced });
  }
  for (const p of PLACES) {
    if (p.kind !== 'lot' || p.x + p.w < left || p.x > right) continue;
    const shop = shopAt(s, p);
    if (!shop) continue;
    drawShopPeople(ctx, p, shop, { t, reduced });
    for (const visit of visits) if (visit.shopId === shop.id) drawVisit(ctx, p, visit, { t, reduced });
  }
  for (const sp of sparkles) {
    if (sp.x < left - 30 || sp.x > right + 30) continue;
    const a = reduced ? 1 : 0.6 + 0.4 * Math.sin(t * 5 + sp.x);
    ctx.globalAlpha = a;
    glow(ctx, sp.x, -18, 30, sp.kind === 'map' ? '#ffb347' : '#fff6b0', 0.8);
    if (sp.kind === 'map') text(ctx, '✕', sp.x, -16, { size: 28, color: '#e5485f', stroke: '#fff' });
    else sparkle(ctx, sp.x, -18, 12, '#fff');
    ctx.globalAlpha = 1;
  }
  for (const n of people) {
    if (n.x < left - 42 || n.x > right + 42) continue;
    const req = requestFor(s, n.res.id);
    const look = { ...n.res.look, outfit: 'hoodie', outfitColor: n.res.look.top, shoes: 'sneakers', acc: 'none' };
    const walking = n.target !== null && n.wait <= 0;
    drawPerson(ctx, n.x, 0, 0.95, look, { t: n.t, facing: n.facing, action: n.cheer > 0 ? 'cheer' : walking ? 'walk' : 'idle', phase: n.phase, blink: n.t % 3.7 < 0.12, reduced });
    if (n.cheer > 0) text(ctx, '♥', n.x + 26, -92, { size: 24, color: '#ff5281', stroke: '#fff' });
    if (req) {
      box(ctx, n.x - 13, -118, 26, 28, 10, '#ffd84a', OUT, 2);
      text(ctx, '！', n.x, -104, { size: 18, color: '#6b4a35' });
    }
    text(ctx, n.res.name, n.x, 18, { size: 13, color: '#6b4a35', stroke: '#fff8ec' });
  }
  foreground?.(ctx);
  ctx.restore();
}
