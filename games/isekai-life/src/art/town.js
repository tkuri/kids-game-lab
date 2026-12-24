import { TAU, shade, oval, poly, stroke, roundBox, starPoints, sparkle, fillShape } from './paint.js';

// Screen-space painters for the town. Callers project world positions and pass
// the ground point (sx, sy) and the pixel size of one unit (s).

const INK = '#3f3442';

// Deterministic 0..1 noise so scenery never flickers between frames.
export function noise(a, b = 0, c = 0) {
  const value = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return value - Math.floor(value);
}

// ---------- Sky and distant scenery ----------

function cloud(ctx, x, y, size, night) {
  const body = night ? '#7d8bb5' : '#ffffff';
  const belly = night ? '#5f6d99' : '#dcebf7';
  oval(ctx, x, y + size * .28, size * 1.5, size * .42, belly);
  for (const [dx, dy, r] of [[-.9, .05, .55], [-.35, -.3, .72], [.35, -.42, .8], [.95, -.05, .58], [0, .08, .7]]) {
    oval(ctx, x + dx * size, y + dy * size, r * size, r * size * .86, body);
  }
  oval(ctx, x - size * .25, y - size * .55, size * .35, size * .2, night ? '#9aa6cc' : '#ffffffcc');
}

function ridge(width, baseY, amp, step, seed) {
  const points = [[-40, baseY]];
  for (let x = -40, i = 0; x <= width + step; x += step, i++) {
    const peak = noise(i, seed) > .5;
    points.push([x, baseY - amp * (peak ? .75 + noise(i, seed, 1) * .25 : .3 + noise(i, seed, 2) * .25)]);
  }
  points.push([width + 40, baseY]);
  return points;
}

function mountains(ctx, width, height, night) {
  const far = ridge(width, height * .47, height * .3, 130, 3);
  poly(ctx, far, night ? '#34466f' : '#a9c8e6');
  // Snow caps sit on the tallest far peaks.
  for (let i = 1; i < far.length - 1; i++) {
    const [px, py] = far[i];
    if (py > height * .47 - height * .3 * .8) continue;
    poly(ctx, [[px - 22, py + 16], [px, py], [px + 22, py + 16], [px + 8, py + 11], [px, py + 18], [px - 9, py + 12]], night ? '#8b9bc6' : '#f4f9ff');
  }
  const near = ridge(width, height * .5, height * .17, 95, 8);
  poly(ctx, near, night ? '#2f4f5f' : '#8cc3a4');
  for (let i = 1; i < near.length - 1; i += 2) {
    const [px, py] = near[i];
    oval(ctx, px - 14, py + 18, 12, 9, night ? '#2b4756' : '#78b493');
    oval(ctx, px + 10, py + 22, 10, 8, night ? '#2b4756' : '#78b493');
  }
}

export function paintFloatingIsland(ctx, cx, cy, r, options = {}) {
  const night = options.night;
  const rock = night ? '#5b5470' : '#a58569';
  poly(ctx, [[cx - r, cy], [cx + r, cy], [cx + r * .62, cy + r * .38], [cx + r * .2, cy + r * .95], [cx - r * .12, cy + r * .7], [cx - r * .55, cy + r * .42]], rock, shade(rock, -.35), 1);
  poly(ctx, [[cx - r, cy], [cx - r * .2, cy + r * .1], [cx - r * .12, cy + r * .7], [cx - r * .55, cy + r * .42]], shade(rock, .16));
  stroke(ctx, [[cx - r * .8, cy + r * .2], [cx + r * .6, cy + r * .25]], shade(rock, -.2), 1.2);
  stroke(ctx, [[cx - r * .4, cy + r * .45], [cx + r * .4, cy + r * .5]], shade(rock, -.2), 1.2);
  if (options.waterfall) {
    const fall = ctx.createLinearGradient(0, cy, 0, cy + r * 2.4);
    fall.addColorStop(0, night ? '#a6b7e6' : '#e9fbff');
    fall.addColorStop(1, '#e9fbff00');
    ctx.fillStyle = fall;
    ctx.fillRect(cx + r * .32, cy, r * .16, r * 2.4);
  }
  oval(ctx, cx, cy, r, r * .3, night ? '#3f6a5a' : '#7fc96b', shade(night ? '#3f6a5a' : '#7fc96b', -.35), 1);
  oval(ctx, cx - r * .15, cy - r * .06, r * .7, r * .16, night ? '#4c7a66' : '#9bdb7c');
  for (let i = 0; i < 4; i++) {
    const tx = cx + (i - 1.5) * r * .48;
    oval(ctx, tx, cy - r * .08 - 5, 7, 7, night ? '#305a4b' : '#4fa35a');
  }
  if (options.castle) {
    const wall = night ? '#b6bbd8' : '#fbf6ec';
    const roof = night ? '#3e5592' : '#4d78c9';
    for (const [dx, h, w] of [[-.42, 26, 9], [.42, 26, 9], [-.18, 36, 11], [.18, 36, 11], [0, 50, 14]]) {
      const tx = cx + dx * r;
      const base = cy - r * .05;
      ctx.fillStyle = wall;
      ctx.fillRect(tx - w / 2, base - h, w, h);
      ctx.strokeStyle = shade(wall, -.35);
      ctx.lineWidth = 1;
      ctx.strokeRect(tx - w / 2, base - h, w, h);
      poly(ctx, [[tx - w / 2 - 2, base - h], [tx, base - h - w * 1.5], [tx + w / 2 + 2, base - h]], roof, shade(roof, -.35), 1);
      ctx.fillStyle = night ? '#ffe39a' : '#7fa6d6';
      ctx.fillRect(tx - 1.5, base - h * .7, 3, 5);
    }
    ctx.fillStyle = wall;
    ctx.fillRect(cx - r * .45, cy - r * .05 - 16, r * .9, 16);
  }
}

export function paintSky(ctx, width, height, night, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  if (night) {
    sky.addColorStop(0, '#16224a');
    sky.addColorStop(.45, '#2f3f72');
    sky.addColorStop(.75, '#4d5b8c');
    sky.addColorStop(1, '#69739c');
  } else {
    sky.addColorStop(0, '#4aa3e6');
    sky.addColorStop(.38, '#8fd0f3');
    sky.addColorStop(.62, '#d4f0f2');
    sky.addColorStop(1, '#fbf3dc');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  if (night) {
    for (let i = 0; i < 60; i++) {
      const size = noise(i, 4) > .85 ? 2.2 : 1;
      oval(ctx, noise(i, 1) * width, noise(i, 2) * height * .5, size, size, '#fff6cf');
    }
    oval(ctx, width * .82, height * .1, 20, 20, '#fff3c4');
    oval(ctx, width * .82 + 8, height * .1 - 5, 17, 17, '#2a3966');
  } else {
    const sun = ctx.createRadialGradient(width * .84, height * .06, 0, width * .84, height * .06, Math.max(width, height) * .32);
    sun.addColorStop(0, '#fffbe6ee');
    sun.addColorStop(.2, '#fff3c466');
    sun.addColorStop(1, '#fff3c400');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, width, height);
  }
  mountains(ctx, width, height, night);
  // Faraway floating islands: one with a white castle, like the town's dream goal.
  paintFloatingIsland(ctx, width * .14, height * .17, 62, { castle: true, waterfall: true, night });
  paintFloatingIsland(ctx, width * .52, height * .08, 30, { night });
  paintFloatingIsland(ctx, width * .78, height * .2, 44, { waterfall: true, night });
  for (let i = 0; i < 4; i++) {
    const x = ((i * 331 + 120 + time * 3) % (width + 260)) - 130;
    cloud(ctx, x, 40 + i * 31 + (i % 2) * 18, 26 + (i % 3) * 8, night);
  }
  // A sea of clouds lies below the floating town.
  for (let i = 0; i < 14; i++) {
    const x = (i / 13) * (width + 120) - 60;
    const y = height * (.78 + noise(i, 9) * .12);
    cloud(ctx, x, y, 48 + noise(i, 11) * 26, night);
  }
}

// ---------- Plants ----------

const TREE_PALETTES = {
  spring: { leaf: '#6cbf5a', light: '#a6e07a', dot: ['#ffd0e0', '#ffb3cc', '#fff4f8'] },
  summer: { leaf: '#3fa452', light: '#7fd468', dot: ['#d8f59a', '#b6ea7c', '#eaffb8'] },
  autumn: { leaf: '#e08a3c', light: '#f4c35a', dot: ['#ffe08a', '#f3a24f', '#d96b3a'] },
  winter: { leaf: '#6f9f8a', light: '#a6c9b6', dot: ['#ffffff', '#eef7ff', '#ffffff'] },
};

export function paintTree(ctx, sx, sy, s, season, seed = 0) {
  const palette = TREE_PALETTES[season] || TREE_PALETTES.spring;
  const leaf = seed > .5 ? palette.leaf : shade(palette.leaf, .08);
  const dark = shade(leaf, -.3);
  oval(ctx, sx + 4 * s, sy + 1 * s, 21 * s, 7.5 * s, '#2f4a2a33');
  poly(ctx, [[sx - 4.5 * s, sy], [sx - 3 * s, sy - 30 * s], [sx + 3 * s, sy - 30 * s], [sx + 4.5 * s, sy], [sx + 7 * s, sy + 1.5 * s], [sx - 7 * s, sy + 1.5 * s]], '#8a5b3a', INK, s);
  stroke(ctx, [[sx - 1.6 * s, sy - 3 * s], [sx - 1.2 * s, sy - 26 * s]], '#b17f55', 1.6 * s);
  const blobs = [[-11, -33, 14], [11, -34, 13], [0, -40, 15], [-6, -49, 13], [7, -50, 12]];
  for (const [dx, dy, r] of blobs) oval(ctx, sx + dx * s, sy + dy * s, (r + 1.3) * s, (r + 1.1) * s, INK);
  for (const [dx, dy, r] of blobs) oval(ctx, sx + dx * s, sy + dy * s, r * s, r * s * .95, dark);
  for (const [dx, dy, r] of blobs) oval(ctx, sx + (dx - 1.5) * s, sy + (dy - 2.4) * s, r * .82 * s, r * .76 * s, leaf);
  for (const [dx, dy, r] of blobs.slice(2)) oval(ctx, sx + (dx - 3.5) * s, sy + (dy - 4.5) * s, r * .38 * s, r * .3 * s, palette.light);
  for (let i = 0; i < 9; i++) {
    const px = sx + (noise(seed * 10, i) - .5) * 34 * s;
    const py = sy - (31 + noise(i, seed * 10) * 24) * s;
    const r = (season === 'spring' ? 2.3 : 1.8) * s;
    oval(ctx, px, py, r, r, palette.dot[i % 3]);
  }
  if (season === 'winter') {
    oval(ctx, sx - 4 * s, sy - 58 * s, 13 * s, 5 * s, '#ffffff');
    oval(ctx, sx + 9 * s, sy - 44 * s, 8 * s, 3.5 * s, '#ffffff');
    oval(ctx, sx - 14 * s, sy - 41 * s, 8 * s, 3.5 * s, '#ffffff');
  }
}

export function paintPine(ctx, sx, sy, s, season) {
  const green = season === 'autumn' ? '#4f8f5a' : season === 'winter' ? '#557f70' : '#3f8f5c';
  oval(ctx, sx + 4 * s, sy + 1 * s, 15 * s, 6 * s, '#2f4a2a33');
  ctx.fillStyle = '#7c5236';
  ctx.fillRect(sx - 2.5 * s, sy - 10 * s, 5 * s, 11 * s);
  for (const [top, half, bottom] of [[-30, 17, -6], [-44, 14, -22], [-58, 10, -37]]) {
    poly(ctx, [[sx, sy + top * s], [sx + half * s, sy + bottom * s], [sx - half * s, sy + bottom * s]], green, INK, s);
    poly(ctx, [[sx, sy + top * s], [sx + half * s, sy + bottom * s], [sx + half * .2 * s, sy + bottom * s]], shade(green, -.22));
    if (season === 'winter') poly(ctx, [[sx, sy + top * s], [sx + half * .45 * s, sy + (top + (bottom - top) * .45) * s], [sx - half * .45 * s, sy + (top + (bottom - top) * .45) * s]], '#ffffff');
  }
}

export function paintFlowerBed(ctx, sx, sy, s, color, amount = 7) {
  oval(ctx, sx, sy + s, 18 * s, 7 * s, '#4f8f3f', shade('#4f8f3f', -.3), s * .8);
  oval(ctx, sx - 2 * s, sy - .5 * s, 14 * s, 4.6 * s, '#6db14e');
  for (let i = 0; i < amount; i++) {
    const px = sx + Math.cos(i * 2.4) * (4 + i * 1.3) * s;
    const py = sy + Math.sin(i * 2.4) * 3.6 * s;
    const petal = i % 3 === 0 ? '#fff4c4' : color;
    stroke(ctx, [[px, py], [px, py - 6 * s]], '#3f7a3c', s);
    for (let p = 0; p < 5; p++) {
      const angle = p * TAU / 5;
      oval(ctx, px + Math.cos(angle) * 2.2 * s, py - 7.5 * s + Math.sin(angle) * 1.9 * s, 2.1 * s, 2 * s, petal);
    }
    oval(ctx, px, py - 7.5 * s, 1.2 * s, 1.2 * s, '#f6c54d');
  }
}

export function paintCrystal(ctx, sx, sy, s, tint = '#9fd8f0') {
  const dark = shade(tint, -.3);
  poly(ctx, [[sx - 9 * s, sy - 5 * s], [sx - 7 * s, sy - 26 * s], [sx, sy - 39 * s], [sx + 10 * s, sy - 22 * s], [sx + 8 * s, sy]], tint, INK, s);
  poly(ctx, [[sx, sy - 39 * s], [sx + 10 * s, sy - 22 * s], [sx + 8 * s, sy], [sx + 1 * s, sy - 7 * s]], dark);
  poly(ctx, [[sx - 13 * s, sy], [sx - 15 * s, sy - 12 * s], [sx - 9 * s, sy - 20 * s], [sx - 6 * s, sy - 3 * s]], shade(tint, .2), INK, s * .8);
  stroke(ctx, [[sx - 4.5 * s, sy - 22 * s], [sx, sy - 33 * s]], '#ffffffcc', 2 * s);
  sparkle(ctx, sx + 7 * s, sy - 33 * s, 4 * s);
}

// ---------- Town fixtures ----------

export function paintLamp(ctx, sx, sy, s, night) {
  const iron = '#344559';
  oval(ctx, sx + 6 * s, sy + 2 * s, 11 * s, 4 * s, '#24402a30');
  roundBox(ctx, sx - 5 * s, sy - 5 * s, 10 * s, 6 * s, 2 * s, iron);
  stroke(ctx, [[sx, sy - 3 * s], [sx, sy - 46 * s]], iron, 3.2 * s);
  stroke(ctx, [[sx, sy - 40 * s], [sx + 6 * s, sy - 44 * s], [sx + 5 * s, sy - 48 * s]], iron, 1.6 * s);
  if (night) {
    const glow = ctx.createRadialGradient(sx, sy - 52 * s, 0, sx, sy - 52 * s, 50 * s);
    glow.addColorStop(0, '#ffe7a0aa');
    glow.addColorStop(1, '#ffe7a000');
    oval(ctx, sx, sy - 52 * s, 50 * s, 50 * s, glow);
    oval(ctx, sx, sy + 2 * s, 26 * s, 9 * s, '#ffe7a044');
  }
  poly(ctx, [[sx - 6.5 * s, sy - 59 * s], [sx + 6.5 * s, sy - 59 * s], [sx + 4.5 * s, sy - 45 * s], [sx - 4.5 * s, sy - 45 * s]], night ? '#fff0a8' : '#ffe4a0', iron, 1.4 * s);
  stroke(ctx, [[sx, sy - 58 * s], [sx, sy - 46 * s]], iron, s);
  poly(ctx, [[sx - 9 * s, sy - 59 * s], [sx, sy - 66 * s], [sx + 9 * s, sy - 59 * s]], iron);
  oval(ctx, sx, sy - 67 * s, 1.8 * s, 1.8 * s, '#e8c060');
}

export function paintFountain(ctx, sx, sy, s, time, reduced) {
  const stone = '#d6d8e2';
  const stoneDark = '#9fa6b8';
  oval(ctx, sx + 4 * s, sy + 4 * s, 50 * s, 20 * s, '#30503033');
  oval(ctx, sx, sy + 2 * s, 46 * s, 19 * s, stoneDark, INK, s);
  oval(ctx, sx, sy - 4 * s, 46 * s, 19 * s, stone, INK, s);
  const water = ctx.createLinearGradient(0, sy - 18 * s, 0, sy + 10 * s);
  water.addColorStop(0, '#3ea6d6');
  water.addColorStop(1, '#8fe0ef');
  oval(ctx, sx, sy - 4 * s, 38.5 * s, 14.5 * s, water);
  for (let i = 0; i < 3; i++) {
    const phase = reduced ? i / 3 : (time * .5 + i / 3) % 1;
    ctx.beginPath();
    ctx.ellipse(sx, sy - 4 * s, (8 + phase * 28) * s, (3 + phase * 10) * s, 0, 0, TAU);
    ctx.strokeStyle = `rgba(255,255,255,${.5 - phase * .45})`;
    ctx.lineWidth = 1.2 * s;
    ctx.stroke();
  }
  poly(ctx, [[sx - 6 * s, sy - 6 * s], [sx - 4 * s, sy - 30 * s], [sx + 4 * s, sy - 30 * s], [sx + 6 * s, sy - 6 * s]], stone, INK, s);
  poly(ctx, [[sx + 1.5 * s, sy - 6 * s], [sx + 2 * s, sy - 30 * s], [sx + 4 * s, sy - 30 * s], [sx + 6 * s, sy - 6 * s]], stoneDark);
  oval(ctx, sx, sy - 31 * s, 19 * s, 7 * s, stone, INK, s);
  oval(ctx, sx, sy - 32 * s, 15 * s, 4.6 * s, '#6cc8e8');
  // Water arcs fall from the upper bowl into the basin.
  for (let i = 0; i < 6; i++) {
    const angle = i / 6 * TAU + .3;
    const ex = sx + Math.cos(angle) * 28 * s;
    const ey = sy - 4 * s + Math.sin(angle) * 10 * s;
    const bx = sx + Math.cos(angle) * 16 * s;
    const by = sy - 31 * s + Math.sin(angle) * 5 * s;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.quadraticCurveTo(sx + Math.cos(angle) * 26 * s, by - 6 * s, ex, ey);
    ctx.strokeStyle = '#e8fbffcc';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
    const drop = reduced ? .5 : (time * 1.4 + i * .37) % 1;
    oval(ctx, bx + (ex - bx) * drop, by + (ey - by) * drop - Math.sin(drop * Math.PI) * 6 * s, 1.3 * s, 1.3 * s, '#ffffff');
  }
  const glow = ctx.createRadialGradient(sx, sy - 46 * s, 0, sx, sy - 46 * s, 22 * s);
  glow.addColorStop(0, '#fff3b0aa');
  glow.addColorStop(1, '#fff3b000');
  oval(ctx, sx, sy - 46 * s, 22 * s, 22 * s, glow);
  poly(ctx, starPoints(sx, sy - 46 * s + Math.sin(time * 2) * 1.5 * s, 11 * s, 5 * s), '#ffd95a', '#c68f2a', 1.2 * s);
  sparkle(ctx, sx + 13 * s, sy - 55 * s, (2.5 + Math.sin(time * 3) * 1) * s);
}

export function paintGate(ctx, sx, sy, s, time, reduced) {
  const stone = '#c4c3d6';
  oval(ctx, sx, sy + 4 * s, 40 * s, 15 * s, '#9796ad', INK, s);
  oval(ctx, sx, sy, 40 * s, 15 * s, '#dddcea', INK, s);
  oval(ctx, sx, sy - 4 * s, 30 * s, 11 * s, '#c8c7da', INK, s);
  const cy = sy - 45 * s;
  // Swirling portal interior.
  const portal = ctx.createRadialGradient(sx, cy, 2 * s, sx, cy, 30 * s);
  portal.addColorStop(0, '#fffdf2');
  portal.addColorStop(.35, '#c6b8ff');
  portal.addColorStop(.75, '#6f6be0');
  portal.addColorStop(1, '#3e3f9e');
  oval(ctx, sx, cy, 22 * s, 36 * s, portal);
  for (let i = 0; i < 3; i++) {
    const turn = (reduced ? 0 : time * .9) + i * TAU / 3;
    ctx.beginPath();
    ctx.ellipse(sx, cy, (8 + i * 5) * s, (14 + i * 8) * s, 0, turn, turn + 2.2);
    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = 1.6 * s;
    ctx.stroke();
  }
  // Ring of carved stones with a star keystone.
  ctx.beginPath();
  ctx.ellipse(sx, cy, 26 * s, 40 * s, 0, 0, TAU);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10.5 * s;
  ctx.stroke();
  ctx.strokeStyle = stone;
  ctx.lineWidth = 8 * s;
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const angle = i / 12 * TAU;
    const inner = [sx + Math.cos(angle) * 22 * s, cy + Math.sin(angle) * 36 * s];
    const outer = [sx + Math.cos(angle) * 30 * s, cy + Math.sin(angle) * 44 * s];
    stroke(ctx, [inner, outer], '#8f8ea8', 1.2 * s);
  }
  poly(ctx, starPoints(sx, cy - 41 * s, 9 * s, 4 * s), '#ffd95a', '#b9872a', 1.2 * s);
  for (const side of [-1, 1]) {
    const px = sx + side * 33 * s;
    roundBox(ctx, px - 4 * s, sy - 28 * s, 8 * s, 26 * s, 2 * s, '#b4b3c9', INK, s);
    paintCrystal(ctx, px, sy - 27 * s, .45 * s, side < 0 ? '#c3a6ff' : '#8fe3f0');
  }
  for (let i = 0; i < 6; i++) {
    const phase = reduced ? i / 6 : (time * .4 + i / 6) % 1;
    sparkle(ctx, sx + Math.sin(i * 2.1 + time) * 30 * s, cy + 30 * s - phase * 70 * s, (1.5 + (i % 2)) * s, '#fff6c2');
  }
}

export function paintCave(ctx, sx, sy, s) {
  const rock = '#9a93ad';
  oval(ctx, sx, sy + 2 * s, 56 * s, 18 * s, '#2f402f33');
  for (const [dx, dy, rx, ry, tone] of [[-32, -12, 24, 20, -.1], [30, -14, 26, 22, -.15], [0, -34, 40, 30, 0], [-18, -46, 20, 16, .08], [18, -48, 22, 16, .05]]) {
    oval(ctx, sx + dx * s, sy + dy * s, rx * s, ry * s, shade(rock, tone), INK, s);
  }
  for (const [dx, dy, rx] of [[-18, -60, 14], [14, -62, 16], [-2, -64, 10]]) oval(ctx, sx + dx * s, sy + dy * s, rx * s, 5 * s, '#77c062');
  fillShape(ctx, () => {
    ctx.moveTo(sx - 20 * s, sy - 2 * s);
    ctx.bezierCurveTo(sx - 22 * s, sy - 46 * s, sx + 22 * s, sy - 46 * s, sx + 20 * s, sy - 2 * s);
    ctx.closePath();
  }, '#2b2840', INK, s);
  const glow = ctx.createRadialGradient(sx, sy - 10 * s, 1, sx, sy - 10 * s, 22 * s);
  glow.addColorStop(0, '#9be7ff66');
  glow.addColorStop(1, '#9be7ff00');
  oval(ctx, sx, sy - 12 * s, 20 * s, 22 * s, glow);
  // Wooden frame tells children this is an entrance, not just a rock.
  stroke(ctx, [[sx - 19 * s, sy], [sx - 17 * s, sy - 34 * s]], '#7c5236', 4 * s);
  stroke(ctx, [[sx + 19 * s, sy], [sx + 17 * s, sy - 34 * s]], '#7c5236', 4 * s);
  stroke(ctx, [[sx - 21 * s, sy - 34 * s], [sx + 21 * s, sy - 34 * s]], '#8d6040', 4.5 * s);
  paintCrystal(ctx, sx - 36 * s, sy + 2 * s, .8 * s, '#c3a6ff');
  paintCrystal(ctx, sx + 38 * s, sy, .7 * s, '#8fe3f0');
  paintCrystal(ctx, sx + 26 * s, sy + 6 * s, .45 * s, '#ffc2e0');
}

export function paintChest(ctx, sx, sy, s, color, options = {}) {
  const gold = '#f2c14e';
  const dark = shade(color, -.28);
  oval(ctx, sx + 4 * s, sy + 3 * s, 26 * s, 8 * s, '#2f402f40');
  // Body: front and right faces in a soft isometric box.
  poly(ctx, [[sx - 18 * s, sy - 18 * s], [sx + 12 * s, sy - 18 * s], [sx + 12 * s, sy + 2 * s], [sx - 18 * s, sy + 2 * s]], color, INK, 1.2 * s);
  poly(ctx, [[sx + 12 * s, sy - 18 * s], [sx + 21 * s, sy - 24 * s], [sx + 21 * s, sy - 4 * s], [sx + 12 * s, sy + 2 * s]], dark, INK, 1.2 * s);
  // Curved lid.
  fillShape(ctx, () => {
    ctx.moveTo(sx - 18 * s, sy - 18 * s);
    ctx.bezierCurveTo(sx - 18 * s, sy - 31 * s, sx + 12 * s, sy - 31 * s, sx + 12 * s, sy - 18 * s);
    ctx.closePath();
  }, shade(color, .1), INK, 1.2 * s);
  fillShape(ctx, () => {
    ctx.moveTo(sx + 12 * s, sy - 18 * s);
    ctx.bezierCurveTo(sx + 12 * s, sy - 31 * s, sx + 21 * s, sy - 37 * s, sx + 21 * s, sy - 24 * s);
    ctx.closePath();
  }, dark, INK, 1.2 * s);
  fillShape(ctx, () => {
    ctx.moveTo(sx - 3 * s, sy - 27.5 * s);
    ctx.bezierCurveTo(sx + 3 * s, sy - 33 * s, sx + 16 * s, sy - 36 * s, sx + 16.5 * s, sy - 31 * s);
    ctx.lineTo(sx + 12 * s, sy - 27.5 * s);
    ctx.closePath();
  }, shade(color, .25));
  for (const bx of [-12, 6]) {
    stroke(ctx, [[sx + bx * s, sy + 1.5 * s], [sx + bx * s, sy - 18 * s]], gold, 3.4 * s);
    ctx.beginPath();
    ctx.moveTo(sx + bx * s, sy - 18 * s);
    ctx.quadraticCurveTo(sx + (bx + 1) * s, sy - 28 * s, sx + (bx + 5) * s, sy - 29 * s);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3.4 * s;
    ctx.stroke();
  }
  stroke(ctx, [[sx - 18 * s, sy - 18 * s], [sx + 12 * s, sy - 18 * s], [sx + 21 * s, sy - 24 * s]], gold, 2.4 * s);
  roundBox(ctx, sx - 7.5 * s, sy - 15 * s, 9 * s, 10 * s, 2 * s, gold, INK, s);
  poly(ctx, starPoints(sx - 3 * s, sy - 10 * s, 3.4 * s, 1.5 * s), '#fff4c2');
  sparkle(ctx, sx + 20 * s, sy - 38 * s, 3 * s);
  sparkle(ctx, sx - 22 * s, sy - 26 * s, 2.2 * s);
  if (options.crystals) {
    paintCrystal(ctx, sx - 22 * s, sy + 4 * s, .5 * s, options.crystals);
    paintCrystal(ctx, sx + 26 * s, sy + 2 * s, .42 * s, shade(options.crystals, .2));
  }
  if (options.arch) {
    ctx.beginPath();
    ctx.ellipse(sx + 1 * s, sy - 12 * s, 30 * s, 34 * s, 0, Math.PI, TAU);
    ctx.strokeStyle = '#8a7cbe';
    ctx.lineWidth = 4 * s;
    ctx.stroke();
    poly(ctx, starPoints(sx + 1 * s, sy - 47 * s, 5 * s), '#ffe48a', INK, s * .8);
  }
}

// ---------- Shops ----------

// Each shop gets a building style, so the street reads like a real shopping lane.
export const SHOP_LOOKS = {
  basic: { wall: 'wood' },
  luxury: { wall: 'marble', style: 'castle' },
  garden: { wall: 'plant' },
  magic: { wall: 'crystal', roof: 'dome' },
  market: {},
  food: { wall: 'brick' },
  medicine: {},
  pets: { wall: 'wood' },
  treasure: { wall: 'stone' },
  equipment: { wall: 'brick', roof: 'flat' },
  furniture: { wall: 'timber' },
};

const ICONS = {
  basic(ctx, x, y, r) {
    stroke(ctx, [[x - r * .5, y + r * .55], [x + r * .25, y - r * .2]], '#8a5b3a', r * .28);
    roundBox(ctx, x - r * .05, y - r * .65, r * .8, r * .38, r * .08, '#8a9bb0', INK, r * .08);
  },
  luxury(ctx, x, y, r) {
    poly(ctx, [[x - r * .6, y - r * .2], [x - r * .3, y - r * .55], [x + r * .3, y - r * .55], [x + r * .6, y - r * .2], [x, y + r * .6]], '#8fe3f0', INK, r * .08);
    poly(ctx, [[x - r * .3, y - r * .55], [x, y - r * .2], [x + r * .3, y - r * .55]], '#ffffff99');
  },
  garden(ctx, x, y, r) {
    for (let p = 0; p < 5; p++) {
      const angle = p * TAU / 5;
      oval(ctx, x + Math.cos(angle) * r * .36, y - r * .1 + Math.sin(angle) * r * .36, r * .3, r * .3, '#f08fb0', INK, r * .06);
    }
    oval(ctx, x, y - r * .1, r * .2, r * .2, '#ffd65a');
  },
  magic(ctx, x, y, r) {
    stroke(ctx, [[x - r * .45, y + r * .55], [x + r * .2, y - r * .1]], '#7a4fa8', r * .18);
    poly(ctx, starPoints(x + r * .25, y - r * .25, r * .42, r * .18), '#ffd95a', INK, r * .07);
  },
  market(ctx, x, y, r) {
    oval(ctx, x, y + r * .05, r * .5, r * .48, '#e9473f', INK, r * .08);
    stroke(ctx, [[x, y - r * .4], [x + r * .1, y - r * .62]], '#6b4a2a', r * .1);
    oval(ctx, x + r * .25, y - r * .5, r * .18, r * .1, '#5fb04a');
  },
  food(ctx, x, y, r) {
    oval(ctx, x, y, r * .62, r * .42, '#e0a24e', INK, r * .08);
    for (const dx of [-.25, 0, .25]) stroke(ctx, [[x + (dx - .08) * r, y - r * .2], [x + (dx + .08) * r, y + r * .12]], '#fbe0a6', r * .08);
  },
  medicine(ctx, x, y, r) {
    roundBox(ctx, x - r * .14, y - r * .62, r * .28, r * .3, r * .05, '#e8e3d8', INK, r * .06);
    oval(ctx, x, y + r * .12, r * .44, r * .44, '#7fd6a8', INK, r * .08);
    stroke(ctx, [[x - r * .18, y + r * .12], [x + r * .18, y + r * .12]], '#ffffff', r * .1);
    stroke(ctx, [[x, y - r * .06], [x, y + r * .3]], '#ffffff', r * .1);
  },
  pets(ctx, x, y, r) {
    oval(ctx, x, y + r * .15, r * .32, r * .27, '#c9718f');
    for (const [dx, dy] of [[-.36, -.2], [-.12, -.42], [.12, -.42], [.36, -.2]]) oval(ctx, x + dx * r, y + dy * r, r * .12, r * .14, '#c9718f');
  },
  treasure(ctx, x, y, r) {
    for (const [dx, dy] of [[-.25, .2], [.25, .2], [0, -.12]]) {
      oval(ctx, x + dx * r, y + dy * r, r * .3, r * .3, '#f2c14e', INK, r * .07);
      oval(ctx, x + dx * r, y + dy * r, r * .14, r * .14, '#ffe48a');
    }
  },
  equipment(ctx, x, y, r) {
    stroke(ctx, [[x - r * .45, y + r * .5], [x + r * .45, y - r * .55]], '#d6dde8', r * .16);
    stroke(ctx, [[x - r * .42, y + r * .12], [x - r * .08, y + r * .48]], '#8a5b3a', r * .14);
    oval(ctx, x + r * .2, y + r * .15, r * .32, r * .38, '#5f7ec9', INK, r * .07);
  },
  furniture(ctx, x, y, r) {
    roundBox(ctx, x - r * .35, y - r * .55, r * .7, r * .5, r * .08, '#c48a52', INK, r * .07);
    roundBox(ctx, x - r * .45, y - r * .08, r * .9, r * .22, r * .06, '#e0a86a', INK, r * .07);
    stroke(ctx, [[x - r * .35, y + r * .14], [x - r * .35, y + r * .55]], '#8a5b3a', r * .1);
    stroke(ctx, [[x + r * .35, y + r * .14], [x + r * .35, y + r * .55]], '#8a5b3a', r * .1);
  },
};

// A round sign hangs from an iron bracket, painted with the shop's icon.
export function paintShopSign(ctx, sx, sy, s, id, color) {
  stroke(ctx, [[sx - 10 * s, sy - 4 * s], [sx + 6 * s, sy - 4 * s]], '#3a3a48', 1.8 * s);
  stroke(ctx, [[sx + 1 * s, sy - 4 * s], [sx + 1 * s, sy]], '#3a3a48', s);
  oval(ctx, sx + 1 * s, sy + 9 * s, 10.5 * s, 10.5 * s, '#fff3d6', INK, 1.3 * s);
  ctx.beginPath();
  ctx.ellipse(sx + 1 * s, sy + 9 * s, 8.6 * s, 8.6 * s, 0, 0, TAU);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();
  (ICONS[id] || ICONS.luxury)(ctx, sx + 1 * s, sy + 9.5 * s, 7.5 * s);
}

function crate(ctx, x, y, s, fill) {
  poly(ctx, [[x - 8 * s, y - 9 * s], [x + 5 * s, y - 9 * s], [x + 5 * s, y], [x - 8 * s, y]], '#c08a55', INK, s);
  poly(ctx, [[x + 5 * s, y - 9 * s], [x + 9 * s, y - 12 * s], [x + 9 * s, y - 3 * s], [x + 5 * s, y]], '#9a6a40', INK, s);
  stroke(ctx, [[x - 8 * s, y - 4.5 * s], [x + 5 * s, y - 4.5 * s]], '#8a5b3a', s);
  for (let i = 0; i < 5; i++) oval(ctx, x - 5 * s + (i % 3) * 4.5 * s + (i > 2 ? 2 * s : 0), y - (10.5 + (i > 2 ? 2 : 0)) * s, 2.6 * s, 2.4 * s, fill, INK, .6 * s);
}

function potion(ctx, x, y, s, fill) {
  oval(ctx, x, y - 4 * s, 4 * s, 4.2 * s, fill, INK, s * .8);
  roundBox(ctx, x - 1.5 * s, y - 11 * s, 3 * s, 4 * s, s * .5, '#e8f4f6', INK, s * .7);
  oval(ctx, x - 1.4 * s, y - 5.4 * s, 1.1 * s, 1.1 * s, '#ffffffbb');
}

// Small goods in front of each shop say what it sells without reading.
export function paintWares(ctx, id, a, b, s, time = 0) {
  const [ax, ay] = a;
  const [bx, by] = b;
  switch (id) {
    case 'basic':
      for (const [dx, dy] of [[-6, 0], [2, 0], [-2, -5.5]]) {
        oval(ctx, ax + dx * s, ay + dy * s, 4.2 * s, 3 * s, '#b07a48', INK, s * .8);
        oval(ctx, ax + (dx + 3) * s, ay + dy * s, 2.6 * s, 3 * s, '#e8c48a', INK, s * .8);
      }
      roundBox(ctx, bx - 7 * s, by - 9 * s, 13 * s, 9 * s, s, '#b5b9c4', INK, s);
      roundBox(ctx, bx - 3 * s, by - 15 * s, 9 * s, 6 * s, s, '#c96f4f', INK, s);
      break;
    case 'luxury':
      roundBox(ctx, ax - 5 * s, ay - 12 * s, 10 * s, 12 * s, s, '#f3efe8', INK, s);
      poly(ctx, [[ax - 5 * s, ay - 21 * s], [ax, ay - 26 * s], [ax + 5 * s, ay - 21 * s], [ax, ay - 13 * s]], '#8fe3f0', INK, s);
      sparkle(ctx, ax + 6 * s, ay - 26 * s, 3 * s);
      roundBox(ctx, bx - 7 * s, by - 6 * s, 14 * s, 6 * s, s, '#f2c14e', INK, s);
      break;
    case 'garden':
      for (const [x, y, color] of [[ax, ay, '#f08fb0'], [bx, by, '#ffd65a'], [(ax + bx) / 2, (ay + by) / 2 + 3 * s, '#b49cf0']]) {
        poly(ctx, [[x - 5 * s, y - 8 * s], [x + 5 * s, y - 8 * s], [x + 3.5 * s, y], [x - 3.5 * s, y]], '#d0784e', INK, s);
        oval(ctx, x, y - 12 * s, 6 * s, 4.5 * s, '#5faa4a', INK, s * .7);
        for (let p = 0; p < 3; p++) oval(ctx, x + (p - 1) * 3.5 * s, y - 14 * s - (p % 2) * 2 * s, 2.2 * s, 2.2 * s, color);
      }
      break;
    case 'magic':
      paintCrystal(ctx, ax, ay, .42 * s, '#c3a6ff');
      oval(ctx, bx, by - 5 * s, 8 * s, 6 * s, '#4a3f5e', INK, s);
      oval(ctx, bx, by - 10 * s, 7 * s, 2.4 * s, '#a6f07a');
      for (let i = 0; i < 2; i++) oval(ctx, bx + (i * 4 - 2) * s, by - (14 + ((time * 6 + i * 3) % 6)) * s, 1.6 * s, 1.6 * s, '#d6ffb8');
      break;
    case 'market':
      crate(ctx, ax, ay, s, '#e9473f');
      crate(ctx, bx, by, s, '#f6a13a');
      break;
    case 'food':
      oval(ctx, ax, ay - 4 * s, 9 * s, 5 * s, '#c48a52', INK, s);
      for (const dx of [-4, 0, 4]) oval(ctx, ax + dx * s, ay - 8 * s, 3.4 * s, 2.4 * s, '#e8b062', INK, s * .6);
      roundBox(ctx, bx - 5 * s, by - 13 * s, 10 * s, 13 * s, 3 * s, '#a3683e', INK, s);
      stroke(ctx, [[bx - 5 * s, by - 9 * s], [bx + 5 * s, by - 9 * s]], '#5e4a3a', s);
      stroke(ctx, [[bx - 5 * s, by - 4 * s], [bx + 5 * s, by - 4 * s]], '#5e4a3a', s);
      break;
    case 'medicine':
      roundBox(ctx, ax - 10 * s, ay - 9 * s, 20 * s, 3 * s, s, '#c48a52', INK, s);
      stroke(ctx, [[ax - 8 * s, ay - 6 * s], [ax - 8 * s, ay]], '#8a5b3a', 1.4 * s);
      stroke(ctx, [[ax + 8 * s, ay - 6 * s], [ax + 8 * s, ay]], '#8a5b3a', 1.4 * s);
      potion(ctx, ax - 5 * s, ay - 9 * s, s, '#ef6b7a');
      potion(ctx, ax + 1 * s, ay - 9 * s, s, '#6fd09a');
      potion(ctx, ax + 6.5 * s, ay - 9 * s, s, '#6fa8f0');
      break;
    case 'pets':
      oval(ctx, ax, ay - 2 * s, 9 * s, 4.5 * s, '#e07fa2', INK, s);
      oval(ctx, ax, ay - 3 * s, 6 * s, 2.6 * s, '#fbe3ec');
      roundBox(ctx, bx - 1 * s, by - 10 * s, 2 * s, 10 * s, s, '#8a5b3a');
      oval(ctx, bx, by - 13 * s, 5 * s, 4 * s, '#fff3d6', INK, s);
      ICONS.pets(ctx, bx, by - 13 * s, 4 * s);
      break;
    case 'treasure':
      for (let i = 0; i < 6; i++) oval(ctx, ax + ((i % 3) - 1) * 4 * s, ay - (1.5 + Math.floor(i / 3) * 2.6) * s, 3.4 * s, 1.6 * s, '#f2c14e', INK, s * .6);
      sparkle(ctx, ax + 6 * s, ay - 9 * s, 2.6 * s);
      paintChest(ctx, bx, by, .4 * s, '#b86a3c');
      break;
    case 'equipment':
      stroke(ctx, [[ax - 8 * s, ay], [ax - 8 * s, ay - 16 * s]], '#8a5b3a', 2 * s);
      stroke(ctx, [[ax + 8 * s, ay], [ax + 8 * s, ay - 16 * s]], '#8a5b3a', 2 * s);
      stroke(ctx, [[ax - 9 * s, ay - 14 * s], [ax + 9 * s, ay - 14 * s]], '#8a5b3a', 2 * s);
      stroke(ctx, [[ax - 3 * s, ay - 2 * s], [ax - 3 * s, ay - 20 * s]], '#dfe6ef', 2.2 * s);
      stroke(ctx, [[ax - 6 * s, ay - 6 * s], [ax, ay - 6 * s]], '#c9a04a', 1.8 * s);
      oval(ctx, bx, by - 8 * s, 7 * s, 8 * s, '#5f7ec9', INK, s);
      poly(ctx, starPoints(bx, by - 8 * s, 3.4 * s), '#ffd95a');
      break;
    case 'furniture':
      ICONS.furniture(ctx, ax, ay - 7 * s, 12 * s);
      stroke(ctx, [[bx, by], [bx, by - 15 * s]], '#6a5a4a', 1.6 * s);
      poly(ctx, [[bx - 5 * s, by - 15 * s], [bx + 5 * s, by - 15 * s], [bx + 3 * s, by - 22 * s], [bx - 3 * s, by - 22 * s]], '#f6d98a', INK, s);
      break;
    default:
      break;
  }
}
