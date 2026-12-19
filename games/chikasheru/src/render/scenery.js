import { TILES } from '../data/world.js';
import { TILE } from './paint.js';
import { hash } from '../sim/rng.js';
import { box, circ, ell, line, poly, gradient, glow, sparkle, shade, text, hueColor } from './paint.js';

export function drawRock(c, x, y, w, h, color, seed) {
  c.save();
  c.translate(x, y);
  c.rotate(((seed % 13) - 6) * 0.049);
  if (seed % 2) c.scale(-1, 1);
  c.scale(w, h);
  const crown = 0.54 + ((seed >>> 8) % 40) / 100;
  ell(c, 0, 0.54, 1.06, 0.65, '#210f244d', null);
  c.beginPath();
  c.moveTo(-0.98, 0.25);
  c.quadraticCurveTo(-0.9, -crown, -0.32, -0.94);
  c.quadraticCurveTo(0.6, -1.18, 0.83, -0.39);
  c.quadraticCurveTo(1.3, 0.66, 0.48, 0.84);
  c.quadraticCurveTo(-1, 1.22, -0.98, 0.25);
  c.fillStyle = gradient(c, 0, -1, 0, 2, shade(color, 0.18), color, shade(color, -0.32));
  c.fill();
  c.strokeStyle = '#36192b99';
  c.lineWidth = 1.6 / h;
  c.stroke();
  poly(
    c,
    [
      [-0.89, -0.19],
      [-0.64, -0.74],
      [-0.1, -0.92],
      [0.47, -0.73],
      [-0.39, -0.57],
    ],
    '#ffcb844f',
    null,
  );
  poly(
    c,
    [
      [0.14, 0.77],
      [0.74, -0.19],
      [0.91, 0.32],
      [0.63, 0.66],
    ],
    '#31192c33',
    null,
  );
  ell(c, -0.49, -0.27, 0.12, 0.07, '#ffe3ad40', null);
  c.restore();
}

export function drawCrystalCluster(c, x, y, size, color) {
  glow(c, x, y - size / 2, size * 1.7, color, 0.55, 'screen');
  for (const i of [-1, 1, 0]) {
    c.save();
    c.translate(x + i * size * 0.18, y);
    c.rotate(i * 0.56);
    const h = size * (i ? 0.62 : 1);
    const w = h * 0.23;
    poly(
      c,
      [
        [-w, 0],
        [-w, -h * 0.69],
        [0, -h],
        [w, -h * 0.7],
        [w, 0],
      ],
      gradient(c, 0, -h, 0, h, '#fff', color, '#6339bd'),
      '#fff6ef',
      0.8,
    );
    poly(
      c,
      [
        [-w, -h * 0.69],
        [0, -h * 0.6],
        [0, 0],
      ],
      '#ffffffa8',
      null,
    );
    poly(
      c,
      [
        [w, -h * 0.7],
        [0, -h * 0.6],
        [0, -h],
      ],
      '#6431b378',
      null,
    );
    c.restore();
  }
  sparkle(c, x, y - size, size / 4);
}

export function drawVine(c, x, y, count) {
  for (let i = 0; i < count; i++) {
    const a = i % 2 ? 1 : -1;
    line(c, x, y, x + a, y + 6, '#566227', 2);
    c.save();
    c.translate(x + a * 4, y + 4);
    c.rotate(-a * 0.69);
    ell(c, 0, 0, 3.6, 6, ['#88b427', '#ccda38', '#67a32d'][i % 3], '#455325', 0.8);
    line(c, 0, -4, 0, 1, '#faff9477', 1);
    c.restore();
    y += 5;
    x += a;
  }
}

export function drawLantern(c, x, y) {
  line(c, x, y - 19, x, y, '#432e32', 2);
  glow(c, x, y, 57, '#ff971d', 0.88, 'screen');
  box(c, x - 7, y - 9, 14, 18, 5, '#ffcb39', '#492536', 2);
  ell(c, x, y, 4, 7, '#ffffda', null);
  for (const d of [-9, 9]) box(c, x - 8, y + d - 2, 16, 4, 2, '#996141');
  glow(c, x, y, 17, '#ffdc36', 0.85, 'screen');
}

// Clouds appear by the dozen, so each picture is painted once and then stamped.
const stamps = new Map();

function stamped(key, w, h, draw) {
  let canvas = stamps.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d'));
    stamps.set(key, canvas);
  }
  return canvas;
}

function paintPuff(c, x, y, r, night) {
  const colors = night ? ['#d0d8ff', '#94a8ea', '#6164ad'] : ['#fffefa', '#e9f8ff', '#9ecafa'];
  const g = c.createRadialGradient(x - r * 0.32, y - r * 0.5, r * 0.28, x, y, r * 1.12);
  g.addColorStop(0, colors[0]);
  g.addColorStop(0.62, colors[1]);
  g.addColorStop(1, colors[2]);
  circ(c, x, y, r, g, null);
}

export function puff(c, x, y, r, night) {
  const picture = stamped(`puff${Boolean(night)}`, 260, 260, (g) => paintPuff(g, 130, 130, 128, night));
  const half = (r * 130) / 128;
  c.drawImage(picture, x - half, y - half, half * 2, half * 2);
}

export function drawCloud(c, x, y, night) {
  const picture = stamped(`cloud${Boolean(night)}`, 360, 210, (g) => {
    g.scale(3, 3);
    g.translate(60, 40);
    ell(g, 0, 10, 55, 12, night ? '#656bb2' : '#c2e2ff', null);
    for (const [dx, dy, r] of [[-34, 2, 16], [28, -2, 20], [-6, -8, 27], [11, 6, 17], [-21, 9, 14], [41, 8, 11]]) {
      paintPuff(g, dx, dy, r, night);
    }
  });
  c.drawImage(picture, x - 60, y - 40, 120, 70);
}

export function drawBush(c, x, y, r) {
  for (const [dx, dy, color] of [
    [0, 0, '#236647'],
    [-0.54, -0.22, '#449542'],
    [0.52, -0.31, '#5ba432'],
    [0, -0.74, '#93c830'],
  ]) {
    circ(
      c,
      x + dx * r,
      y + dy * r,
      r * 0.72,
      gradient(c, 0, y + (dy - 0.72) * r, 0, r * 1.3, shade(color, 0.18), color, shade(color, -0.22)),
      null,
    );
  }
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4;
    ell(
      c,
      x + Math.cos(a) * r * 0.93,
      y - r * (0.52 + Math.sin(a) * 0.68),
      r * 0.14,
      r * 0.1,
      i % 3 ? '#dcf44288' : '#fff49baa',
      null,
    );
  }
}

export function drawTree(c, x, y) {
  line(c, x, y, x, y - 69, '#744336', 14);
  line(c, x - 3, y, x - 3, y - 68, '#c6884c', 5);
  for (const d of [-1, 1]) {
    line(c, x, y - 32, x + d * 29, y - 67, '#885039', 8);
    drawBush(c, x + d * 24, y - 64, 27);
  }
  drawBush(c, x, y - 90, 32);
}

export function drawHouse(c, x, y, i, night) {
  const tower = i % 6 === 2;
  const w = tower ? 22 : 34;
  const top = y - (tower ? 99 : 42 + (hash(i, 42) % 32));
  const roof = ['#e96750', '#6388bf', '#ed8340', '#c76285'][i % 4];
  box(c, x - w, top, w * 2, y - top, 2, ['#ffe7b9', '#ffc9a2', '#fff1cd'][i % 3], '#b17970', 1);
  poly(
    c,
    [
      [x - w - 6, top],
      [x - 6, top - 23],
      [x + 6, top - 23],
      [x + w + 6, top],
    ],
    roof,
    '#955460',
    1.5,
  );
  line(c, x - w, top + 2, x + w, top + 2, '#fff1ce', 3);
  if (tower) {
    circ(c, x, top + 21, 15, '#fff8d7', '#b77642', 3);
    line(c, x, top + 21, x, top + 11);
    line(c, x, top + 21, x + 7, top + 25);
    line(c, x, top - 24, x, top - 40);
    poly(
      c,
      [
        [x, top - 40],
        [x + 18, top - 35],
        [x, top - 30],
      ],
      '#ff5755',
      null,
    );
  }
  for (let j = -1; j <= 1; j++) {
    const u = x + j * w * 0.64;
    box(c, u - 5, y - 37, 10, 20, 4, night ? '#ffdb72' : '#6baacf', '#fff5da', 2);
    line(c, u - 4, y - 31, u + 4, y - 31, '#fff9e2', 1);
  }
  for (let k = 0; k < 8; k++) box(c, x - w + (k * w) / 4, y - 18, w / 4, 9, 2, k % 2 ? roof : '#fff8e6', null);
}

// Two repeating strips at 2x. Only the skyline changes at sunset.
const width = 1152;
const depth = 1540;
const earth = ['#904c30', '#82432e', '#724439', '#674245', '#583a4b', '#503554', '#462d58', '#392457', '#30204e'];
let rocks;
let skyline;
let lastNight;

function strip(ctx, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  draw(c);
  const pattern = ctx.createPattern(canvas, 'repeat-x');
  pattern.setTransform(new DOMMatrix().scale(0.5));
  return pattern;
}

function terrain(c) {
  c.fillStyle = gradient(c, 0, 0, 0, 1440, ...earth);
  c.fillRect(0, 0, width, depth);
  for (let i = 0; i < 5200; i++) {
    const h = hash(i, 37, i * 127);
    const x = h % width;
    const y = (h >>> 11) % depth;
    ell(c, x, y, 1 + (h % 5), 1 + (h % 3), i % 3 ? '#34172b33' : '#ffc37e36', null);
  }
  for (let i = 0; i < 310; i++) {
    const h = hash(i, 73, i * 47);
    const cx = h % width;
    const y = (h >>> 11) % (depth - 30);
    const layer = Math.min(7, Math.floor(y / 180));
    for (const x of [cx, cx < width / 2 ? cx + width : cx - width]) {
      if (x < -110 || x > width + 110) continue;
      for (let k = 0; k < 5; k++) {
        const n = hash(i, k, 78);
        const r = k ? 5 + (n % 17) : 22 + (n % 31);
        const color = shade(earth[layer], [0.03, 0.09, 0.14, -0.07][n % 4]);
        drawRock(
          c,
          x + (k ? ((n >>> 8) % 106) - 53 : 0),
          y + (k ? ((n >>> 17) % 50) - 20 : 0),
          r,
          r * (0.46 + (n % 5) * 0.08),
          color,
          n,
        );
      }
      if (y < 95) {
        c.beginPath();
        c.moveTo(x, 0);
        c.bezierCurveTo(x + 35, 24, x - 25, 38, x + 6, 64);
        c.strokeStyle = '#542c26';
        c.lineWidth = 4;
        c.stroke();
        line(c, x + 6, 24, x + 22, 38, '#542c26', 2);
      } else if (layer >= 6 && i % 4 === 0) {
        sparkle(c, x, y, 1.8, '#ffe2ab99');
      }
    }
  }
  c.fillStyle = gradient(c, 0, depth - 90, 0, 90, '#30204e00', '#30204e');
  c.fillRect(0, depth - 90, width, 90);
}

function village(c, night) {
  c.fillStyle = gradient(c, 0, 0, 0, 180, ...(night ? ['#202858', '#9775b6'] : ['#499efb', '#90dfff', '#fff5ce']));
  c.fillRect(0, 0, width, 197);
  for (let i = 0; i < 8; i++) drawCloud(c, 68 + i * 144, 38 + (hash(i, 17) % 48), night);
  if (night) for (let i = 0; i < 60; i++) sparkle(c, hash(i, 3) % width, hash(i, 4) % 100, 2);
  c.save();
  c.beginPath();
  c.rect(0, 0, width, 197);
  c.clip();
  for (let i = -1; i <= 5; i++) ell(c, i * 288, 174, 211, 78, '#83c594', null);
  for (let i = 0; i < 12; i++) drawHouse(c, 48 + i * 96, 172, i, night);
  for (let i = 0; i < 32; i++) drawBush(c, 18 + i * 36, 167, 19);
  c.restore();
  c.fillStyle = gradient(c, 0, 165, 0, 40, '#7dc438', '#d8f158', '#669729');
  c.fillRect(0, 165, width, 36);
  for (const [x, scale] of [
    [90, 1.12],
    [370, 0.77],
    [505, 1.04],
    [882, 0.66],
    [1060, 1.18],
  ]) {
    c.save();
    c.translate(x, 178);
    c.scale(scale, scale);
    drawTree(c, 0, 0);
    c.restore();
  }
  for (let i = 0; i < 96; i++) {
    const x = i * 12 + 6;
    const y = 201 + (hash(i, 9) % 10);
    ell(c, x, y, 9, 6 + (i % 4), '#42621e', null);
    ell(c, x, y - 4, 9, 7, '#86b82a', null);
    ell(c, x, y - 7, 8, 4, '#c3e840', null);
    if (i % 2) {
      poly(
        c,
        [
          [x - 5, y - 7],
          [x - 10, y - 16],
          [x, y - 11],
          [x + 6, y - 20],
          [x + 5, y - 8],
        ],
        '#cbec3d',
        null,
      );
    }
    if (i % 3) {
      const fy = 172 + (hash(3, i) % 23);
      line(c, x, fy, x, fy + 7, '#5f9729', 2);
      for (let j = 0; j < 5; j++)
        circ(c, x + 3 * Math.cos(j * 1.26), fy + 3 * Math.sin(j * 1.26), 2.6, i % 2 ? '#fffced' : '#ff8bac', null);
      circ(c, x, fy, 2.2, '#ffb328', null);
    }
  }
  if (night) {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = '#19185865';
    c.fillRect(0, 0, width, 224);
  }
}

export function drawLandscape(ctx, view, surf, night, hatch) {
  const { x, y, w, h } = view;
  ctx.save();
  ctx.translate(0, surf);
  if (y + h >= surf) {
    rocks ??= strip(ctx, depth, terrain);
    const start = Math.max(0, y - surf - 1);
    ctx.fillStyle = rocks;
    ctx.fillRect(x - 1, start, w + 2, h + 2);
    // Keep decorative gems out of the repeating, diggable terrain.
    for (const side of [-1, 1]) {
      const edge = side < 0 ? 0 : TILES * TILE;
      if (side < 0 ? x >= edge : x + w <= edge) continue;
      for (let i = 0; i < 18; i++) {
        const seed = hash(i, side);
        const cx = edge + side * (52 + seed % 300);
        const cy = 100 + i * 73;
        if (cx < x - 45 || cx > x + w + 45 || cy < start - 45 || cy > start + h + 45) continue;
        drawCrystalCluster(ctx, cx, cy, 14 + seed % 14, hueColor(seed));
      }
    }
    if (y + h >= surf + depth - 1) {
      ctx.fillStyle = '#30204e';
      ctx.fillRect(x - 1, depth - 1, w + 2, y + h - surf - depth + 3);
    }
  }
  if (y < surf + 15) {
    if (!skyline || lastNight !== night) {
      skyline = strip(ctx, 224, (c) => village(c, night));
      lastNight = night;
    }
    ctx.translate(0, -210);
    if (y < surf - 210) {
      ctx.fillStyle = night ? '#202858' : '#499efb';
      ctx.fillRect(x - 1, y - surf + 209, w + 2, surf - 208 - y);
    }
    ctx.fillStyle = '#693420';
    ctx.fillRect(x - 1, 194, w + 2, 17);
    ctx.fillStyle = skyline;
    ctx.fillRect(x - 1, 0, w + 2, 224);
    if (x < hatch + 146 && x + w > hatch - 54) {
      box(ctx, hatch - 36, 138, 72, 73, 35, '#412334');
      for (let i = 0; i <= 10; i++) {
        const a = (Math.PI * i) / 10;
        drawRock(ctx, hatch + 38 * Math.cos(a), 177 - 38 * Math.sin(a), 10, 10, i % 2 ? '#b47e56' : '#dab480', i);
      }
      glow(ctx, hatch, 177, 35, '#ffb338', 0.85, 'screen');
      line(ctx, hatch + 92, 150, hatch + 92, 185, '#754231', 6);
      box(ctx, hatch + 48, 130, 88, 28, 12, '#fff2ce');
      text(ctx, 'ひみつきち', hatch + 92, 144, { size: 15 });
    }
  }
  ctx.restore();
}
