// Draws the underground cross-section: earth, tunnels, rooms, connectors, furniture and people.
import { FURNITURE, LIGHTS, CONNECTORS } from '../data/catalog.js';
import { COLS, FLOORS_DEEP, BLOCK_TILES, TILES, TREASURES } from '../data/world.js';
import { colsOf, isOpen, roomIdAt, wallState, hintAt, rockAt, canDig } from '../sim/base.js';
import { skyExpandable, PUFF_COST } from '../sim/sky.js';
import { roomName } from '../sim/score.js';
import { drawItem } from './furniture.js';
import { drawPerson, drawPet } from './character.js';
import { OUT, TILE, shade, box, circ, ell, line, poly, rr, paint, star, sparkle, glow, heart, text, hueColor, gemIcon } from './paint.js';
import { hash } from '../sim/rng.js';
import { drawTownFar, drawTownGround } from './town-view.js';

export const SURF = 210;
export const SLAB = 36;
export const ROOM_H = TILE * 3;
export const PITCH = ROOM_H + SLAB;
export const worldWidth = (base) => colsOf(base) * BLOCK_W;
const WORLD_W = TILES * TILE;
export const WORLD_H = SURF + FLOORS_DEEP * PITCH + 50;
export const BLOCK_W = BLOCK_TILES * TILE;

export const roomTop = (f) => SURF + f * PITCH + SLAB;
export const floorY = (f) => roomTop(f) + ROOM_H;
export const groundOfSky = floorY(3) + 245;
export const SKY_WORLD_H = groundOfSky + 45;

// ---------- patterns ----------

const patternCache = new Map();

function makePattern(ctx, key, size, draw) {
  if (patternCache.has(key)) return patternCache.get(key);
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  draw(g, size);
  const pat = ctx.createPattern(c, 'repeat');
  patternCache.set(key, pat);
  return pat;
}

const WALL_DRAW = {
  cream: (g, s) => { g.fillStyle = '#fff3df'; g.fillRect(0, 0, s, s); g.fillStyle = '#f8e7cc'; g.fillRect(0, s - 6, s, 6); },
  pink_heart: (g, s) => { g.fillStyle = '#ffd9e6'; g.fillRect(0, 0, s, s); heart(g, s / 4, s / 4, 4, '#ffb8d0', null); heart(g, (s * 3) / 4, (s * 3) / 4, 4, '#ffffff', null); },
  stripe_mint: (g, s) => { g.fillStyle = '#dff7ee'; g.fillRect(0, 0, s, s); g.fillStyle = '#b8ecd9'; g.fillRect(0, 0, s / 4, s); g.fillRect(s / 2, 0, s / 4, s); },
  dot_lavender: (g, s) => { g.fillStyle = '#ebe3ff'; g.fillRect(0, 0, s, s); circ(g, s / 4, s / 4, 3, '#cdbcff', null); circ(g, (s * 3) / 4, (s * 3) / 4, 3, '#ffffff', null); },
  wood_panel: (g, s) => { g.fillStyle = '#e7c49a'; g.fillRect(0, 0, s, s); g.strokeStyle = '#d0a676'; g.lineWidth = 2; for (let x = 0; x < s; x += s / 3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s); g.stroke(); } },
  brick: (g, s) => { g.fillStyle = '#e8a183'; g.fillRect(0, 0, s, s); g.strokeStyle = '#f6d0bd'; g.lineWidth = 2; for (let y = 0; y < s; y += s / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke(); const off = (y / (s / 4)) % 2 ? s / 4 : 0; for (let x = off; x < s; x += s / 2) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + s / 4); g.stroke(); } } },
  cyber: (g, s) => { g.fillStyle = '#251f4d'; g.fillRect(0, 0, s, s); g.strokeStyle = 'rgba(94,240,255,.45)'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, s - 1, s - 1); g.fillStyle = 'rgba(255,95,168,.6)'; g.fillRect(s / 2 - 1, s / 2 - 1, 3, 3); },
  metal: (g, s) => { const gr = g.createLinearGradient(0, 0, s, s); gr.addColorStop(0, '#d7dee9'); gr.addColorStop(1, '#b9c4d4'); g.fillStyle = gr; g.fillRect(0, 0, s, s); g.strokeStyle = '#9aa7ba'; g.strokeRect(1, 1, s - 2, s - 2); for (const [x, y] of [[5, 5], [s - 5, 5], [5, s - 5], [s - 5, s - 5]]) circ(g, x, y, 1.5, '#8792a6', null); },
  starry: (g, s) => { g.fillStyle = '#2b2d6b'; g.fillRect(0, 0, s, s); star(g, s * 0.3, s * 0.3, 3, '#fff6b0', null); circ(g, s * 0.75, s * 0.6, 1.5, '#ffffff', null); circ(g, s * 0.2, s * 0.8, 1, '#ffffff', null); },
  ocean: (g, s) => { g.fillStyle = '#9fdcf3'; g.fillRect(0, 0, s, s); g.strokeStyle = '#c8efff'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, s / 2); g.quadraticCurveTo(s / 4, s / 2 - 6, s / 2, s / 2); g.quadraticCurveTo((s * 3) / 4, s / 2 + 6, s, s / 2); g.stroke(); circ(g, s * 0.8, s * 0.2, 2.5, 'rgba(255,255,255,.7)', null); },
  forest: (g, s) => { g.fillStyle = '#d6f0c8'; g.fillRect(0, 0, s, s); for (const [x, y, a] of [[s * 0.25, s * 0.3, 0.6], [s * 0.7, s * 0.7, -0.5]]) { g.save(); g.translate(x, y); g.rotate(a); ell(g, 0, 0, 4, 8, '#a8db92', null); g.restore(); } },
  candy: (g, s) => { g.fillStyle = '#fff0f6'; g.fillRect(0, 0, s, s); g.strokeStyle = '#ffc2da'; g.lineWidth = 6; g.beginPath(); g.moveTo(-s, s); g.lineTo(s, -s); g.moveTo(0, s * 2); g.lineTo(s * 2, 0); g.moveTo(-s / 2, s * 1.5); g.lineTo(s * 1.5, -s / 2); g.stroke(); },
  castle: (g, s) => { g.fillStyle = '#f3e6ff'; g.fillRect(0, 0, s, s); g.strokeStyle = '#e2cdfa'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(s / 2, 4); g.quadraticCurveTo(s - 6, s / 2, s / 2, s - 4); g.quadraticCurveTo(6, s / 2, s / 2, 4); g.stroke(); circ(g, s / 2, s / 2, 2, '#e6c160', null); },
  cloud: (g, s) => { g.fillStyle = '#cfe9ff'; g.fillRect(0, 0, s, s); for (const [x, y] of [[s * 0.3, s * 0.35], [s * 0.42, s * 0.3], [s * 0.54, s * 0.36]]) circ(g, x, y, 6, '#ffffff', null); },
  cave: (g, s) => { g.fillStyle = '#c99d74'; g.fillRect(0, 0, s, s); circ(g, s * 0.3, s * 0.4, 5, '#b88a62', null); circ(g, s * 0.75, s * 0.75, 3, '#d6ad85', null); circ(g, s * 0.8, s * 0.2, 2, '#b88a62', null); },
  crystal: (g, s) => { g.fillStyle = '#5b4a96'; g.fillRect(0, 0, s, s); poly(g, [[s * 0.2, s * 0.9], [s * 0.3, s * 0.5], [s * 0.4, s * 0.9]], '#9b85e8', null); poly(g, [[s * 0.6, s * 0.4], [s * 0.7, s * 0.1], [s * 0.8, s * 0.4]], '#c8b6ff', null); circ(g, s * 0.5, s * 0.6, 1.5, '#fff', null); },
};

const FLOOR_COLORS = {
  wood: ['#c98d58', '#b47a47'], pink_tile: ['#ffc0d6', '#ffe0ec'], checker: ['#3c3f58', '#f4efe8'], carpet: ['#7fa0d8', '#6d8cc4'],
  metal: ['#aab6c8', '#8d99ad'], stone: ['#b9b0a2', '#a39a8b'], grass: ['#8fd47a', '#7bc266'], marble: ['#f2eee8', '#ddd6cc'],
  glow: ['#2b2950', '#3d3a6e'], cave: ['#a77f5b', '#94704f'],
};

function wallPattern(ctx, id) {
  return makePattern(ctx, `w:${id}`, 32, WALL_DRAW[id] || WALL_DRAW.cream);
}

// ---------- earth ----------

const EARTH = ['#c99a6b', '#c08f60', '#a8988a', '#9a8a7d', '#8a7d8f', '#7d7088', '#8b78a8', '#7c6aa0'];

function drawEarth(ctx, base) {
  for (let f = 0; f < base.grid.length; f++) {
    const y0 = SURF + f * PITCH;
    ctx.fillStyle = EARTH[f];
    ctx.fillRect(0, y0, WORLD_W, PITCH);
    // pebbles and roots, stable per block
    for (let b = 0; b < COLS; b++) {
      const h = hash(f, b, 3);
      for (let i = 0; i < 4; i++) {
        const px = b * BLOCK_W + ((h >> (i * 5)) % BLOCK_W);
        const py = y0 + 10 + ((h >> (i * 3 + 2)) % (PITCH - 20));
        ell(ctx, px, py, 5 + (i % 3) * 2, 3 + (i % 2) * 2, shade(EARTH[f], i % 2 ? -0.08 : 0.08), null);
      }
      if (f >= 6 && (h % 3 === 0)) sparkle(ctx, b * BLOCK_W + (h % 120) + 10, y0 + 40 + (h % 80), 3, hueColor(h % 360, 80, 80));
    }
  }
  // Layer labels on the left
  for (let f = 0; f < base.grid.length; f++) {
    text(ctx, `B${f + 1}`, 14, roomTop(f) + 14, { size: 14, color: 'rgba(255,255,255,.85)', align: 'left', stroke: 'rgba(80,50,30,.5)' });
  }
}

function drawSurface(ctx, state, t, night) {
  const g = ctx.createLinearGradient(0, 0, 0, SURF);
  g.addColorStop(0, night ? '#2c3570' : '#8fd2ff');
  g.addColorStop(1, night ? '#6a5aa8' : '#d9f1ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, WORLD_W, SURF);
  if (night) for (let i = 0; i < 30; i++) sparkle(ctx, (hash(i, 1) % WORLD_W), (hash(i, 2) % 120) + 10, 2.5);
  else for (let i = 0; i < 5; i++) {
    const cx = ((hash(i, 5) % WORLD_W) + t * 6 * (i % 2 ? 1 : 0.6)) % (WORLD_W + 200) - 100;
    const cy = 40 + (hash(i, 6) % 60);
    for (const [dx, r] of [[0, 18], [20, 24], [44, 16]]) circ(ctx, cx + dx, cy, r, 'rgba(255,255,255,.9)', null);
  }
  // Town silhouette far away
  for (let i = 0; i < 16; i++) {
    const w = 70 + (hash(i, 9) % 60);
    const h = 50 + (hash(i, 10) % 70);
    const x = i * 115 - 20;
    box(ctx, x, SURF - 40 - h, w, h + 10, 6, night ? '#4b4785' : ['#f6c7d6', '#c9e1f7', '#fbe2b0', '#d6c9f5'][i % 4], null);
    for (let wy = SURF - 30 - h; wy < SURF - 50; wy += 18) box(ctx, x + 12, wy, 10, 10, 2, night ? '#ffe38a' : '#ffffff', null);
  }
  // Grass and ground
  ctx.fillStyle = '#86cf6a';
  ctx.fillRect(0, SURF - 34, WORLD_W, 34);
  ctx.fillStyle = '#9edc7f';
  for (let x = 0; x < WORLD_W; x += 22) {
    ctx.beginPath();
    ctx.arc(x, SURF - 34, 13, Math.PI, 0);
    ctx.fill();
  }
  // Trees and flowers
  for (const tx of [120, 700, 1180, 1560]) {
    box(ctx, tx - 6, SURF - 84, 12, 54, 4, '#a0703f');
    circ(ctx, tx, SURF - 96, 30, '#79c96a');
    circ(ctx, tx - 22, SURF - 80, 20, '#8fd47a');
    circ(ctx, tx + 22, SURF - 82, 20, '#6fbf5e');
  }
  for (let i = 0; i < 28; i++) {
    const fx = (hash(i, 21) % WORLD_W);
    circ(ctx, fx, SURF - 26, 4, ['#ff9cc0', '#ffe27a', '#ffffff', '#b9a3ef'][i % 4], OUT, 1);
  }
  // The hatch entrance above the first ladder.
  const hx = 13 * TILE + TILE / 2;
  box(ctx, hx - 44, SURF - 58, 88, 30, 12, '#b98a5a');
  ctx.beginPath();
  ctx.arc(hx, SURF - 30, 40, Math.PI, 0);
  ctx.closePath();
  paint(ctx, '#d7a56e');
  box(ctx, hx - 26, SURF - 62, 52, 34, 14, '#5a3a24');
  glow(ctx, hx, SURF - 40, 40, '#fff1b0', 0.5);
  box(ctx, hx + 50, SURF - 92, 80, 34, 8, '#fff7e6');
  text(ctx, 'ひみつきち', hx + 90, SURF - 75, { size: 15, color: '#8a5a3c' });
  line(ctx, hx + 90, SURF - 58, hx + 90, SURF - 30, '#8a5a3c', 4);
}

// ---------- rooms and tunnels ----------

function roomRuns(base, f) {
  const runs = [];
  let cur = null;
  for (let b = 0; b < colsOf(base); b++) {
    const v = base.grid[f][b];
    if (cur && v === cur.v && v !== 0) cur.b1 = b;
    else {
      if (cur && cur.v !== 0) runs.push(cur);
      cur = { v, b0: b, b1: b };
    }
  }
  if (cur && cur.v !== 0) runs.push(cur);
  return runs;
}

function lightColor(light, t) {
  const c = LIGHTS[light]?.color || '#ffd9a0';
  if (c === 'rainbow') return hueColor(t * 40, 90, 75);
  return c;
}

function drawRoomBack(ctx, base, run, f, t, opts) {
  const x0 = run.b0 * BLOCK_W;
  const x1 = (run.b1 + 1) * BLOCK_W;
  const top = roomTop(f);
  const bottom = floorY(f);
  if (run.v === -1) {
    // Tunnel: earthy walls with beams and a lantern.
    box(ctx, x0, top, x1 - x0, ROOM_H, 0, '#e0b98f', null);
    ctx.fillStyle = '#d2a87c';
    for (let x = x0 + 10; x < x1; x += 40) ctx.fillRect(x, top + 20, 18, 8);
    for (let b = run.b0; b <= run.b1; b++) {
      const bx = b * BLOCK_W;
      line(ctx, bx + 10, top, bx + 10, bottom, '#9a6a3c', 7);
      line(ctx, bx + 6, top + 6, bx + BLOCK_W - 6, top + 6, '#9a6a3c', 7);
      glow(ctx, bx + BLOCK_W / 2, top + 34, 40, '#ffd27a', 0.5);
      line(ctx, bx + BLOCK_W / 2, top + 6, bx + BLOCK_W / 2, top + 22, OUT, 1.5);
      box(ctx, bx + BLOCK_W / 2 - 7, top + 22, 14, 16, 4, '#ffd27a');
    }
    ctx.fillStyle = '#b98a5f';
    ctx.fillRect(x0, bottom - 10, x1 - x0, 10);
    return;
  }
  const room = base.rooms[run.v];
  ctx.fillStyle = wallPattern(ctx, room.wall);
  ctx.fillRect(x0, top, x1 - x0, ROOM_H);
  // Wainscot and ceiling trim give a dollhouse feel.
  ctx.fillStyle = 'rgba(255,255,255,.25)';
  ctx.fillRect(x0, top, x1 - x0, 10);
  ctx.fillStyle = 'rgba(90,60,40,.12)';
  ctx.fillRect(x0, bottom - 30, x1 - x0, 4);
  if (room.light === 'stars') {
    ctx.fillStyle = 'rgba(30,30,90,.55)';
    ctx.fillRect(x0, top, x1 - x0, ROOM_H);
    for (let i = 0; i < (x1 - x0) / 18; i++) {
      const h = hash(run.v, i);
      const tw = opts.reduced ? 1 : 0.6 + 0.4 * Math.sin(t * 2 + i);
      ctx.globalAlpha = tw;
      sparkle(ctx, x0 + (h % (x1 - x0)), top + 8 + ((h >> 8) % (ROOM_H - 50)), 2 + (h % 3));
      ctx.globalAlpha = 1;
    }
  }
}

function drawRoomFront(ctx, state, base, run, f, t, opts) {
  const x0 = run.b0 * BLOCK_W;
  const x1 = (run.b1 + 1) * BLOCK_W;
  const top = roomTop(f);
  const bottom = floorY(f);
  if (run.v === -1) return;
  const room = base.rooms[run.v];
  // Floor strip
  const [c1, c2] = FLOOR_COLORS[room.floor] || FLOOR_COLORS.wood;
  ctx.fillStyle = c1;
  ctx.fillRect(x0, bottom - 8, x1 - x0, 12);
  ctx.fillStyle = c2;
  for (let x = x0; x < x1; x += 24) ctx.fillRect(x, bottom - 8, 12, 4);
  if (room.floor === 'glow') {
    for (const step of opts.trail || []) {
      if (step.f !== f || step.x < x0 || step.x > x1) continue;
      const a = Math.max(0, 1 - (t - step.t) / 3);
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      ell(ctx, step.x, bottom - 4, 6, 3, hueColor(step.t * 90), null);
      ctx.globalAlpha = 1;
    }
  }
  // Light tint
  const lc = lightColor(room.light, t);
  ctx.save();
  ctx.globalAlpha = room.light === 'warm' ? 0.08 : 0.14;
  ctx.fillStyle = lc;
  ctx.fillRect(x0, top, x1 - x0, ROOM_H);
  ctx.restore();
  // Room label
  if (opts.labels) {
    const name = roomName(state, run.v);
    const w = Math.min(x1 - x0 - 12, name.length * 15 + 26);
    box(ctx, x0 + (x1 - x0) / 2 - w / 2, top - 30, w, 24, 12, 'rgba(255,250,240,.95)', OUT, 1.5);
    text(ctx, name, x0 + (x1 - x0) / 2, top - 18, { size: 13, color: '#6b4a35' });
  }
}

function drawWallsAndDoors(ctx, base, f, opts) {
  const top = roomTop(f);
  const bottom = floorY(f);
  for (let b = 0; b <= colsOf(base); b++) {
    const x = b * BLOCK_W;
    const lOpen = isOpen(base, f, b - 1);
    const rOpen = isOpen(base, f, b);
    if (lOpen !== rOpen) {
      // Outer earth edge of a room or tunnel.
      ctx.fillStyle = 'rgba(80,50,30,.35)';
      ctx.fillRect(lOpen ? x - 6 : x, top, 6, ROOM_H);
      continue;
    }
    if (!lOpen) continue;
    const ws = wallState(base, f, b);
    const lv = base.grid[f][b - 1];
    const rv = base.grid[f][b];
    if (ws === 'none' || (lv === -1 && rv === -1)) continue;
    if (ws === 'secret') {
      // A bookshelf door. It slides when someone walks through.
      const open = opts.doorAnim?.[`${f},${b}`] || 0;
      box(ctx, x - 14, top + 4, 28, ROOM_H - 4, 3, '#8f6440');
      ctx.save();
      ctx.translate(0, -open * (ROOM_H - 20));
      box(ctx, x - 12, top + 6, 24, ROOM_H - 10, 3, '#b07a4c');
      for (let i = 0; i < 4; i++) {
        line(ctx, x - 10, top + 30 + i * 28, x + 10, top + 30 + i * 28, '#7a5232', 2);
        for (let k = 0; k < 3; k++) box(ctx, x - 9 + k * 6, top + 16 + i * 28, 5, 13, 1, ['#ec6f6f', '#5b7fe0', '#f7d56b'][(i + k) % 3], null);
      }
      ctx.restore();
      continue;
    }
    // A wall with a doorway between two different spaces.
    ctx.fillStyle = '#e9d6bd';
    ctx.fillRect(x - 6, top, 12, ROOM_H - 70);
    box(ctx, x - 7, top, 14, ROOM_H - 70, 2, '#f2e2c9', 'rgba(91,64,51,.6)', 1.5);
    box(ctx, x - 12, top + ROOM_H - 72, 24, 6, 2, '#c08a5a', null);
  }
}

function drawSlabs(ctx, base) {
  // Floors between levels: thin edges under open spaces so rooms read like a dollhouse.
  for (let f = 0; f < base.grid.length; f++) {
    for (let b = 0; b < colsOf(base); b++) {
      if (!isOpen(base, f, b)) continue;
      const x = b * BLOCK_W;
      ctx.fillStyle = 'rgba(90,60,40,.35)';
      ctx.fillRect(x, floorY(f) + 4, BLOCK_W, 5);
      ctx.fillStyle = 'rgba(90,60,40,.25)';
      ctx.fillRect(x, roomTop(f) - 5, BLOCK_W, 5);
    }
  }
}

// ---------- connectors ----------

function drawConnector(ctx, c, t, opts) {
  const x = c.x * TILE + TILE / 2;
  const top = c.top < 0 ? SURF - 40 : roomTop(c.top) + 4;
  const bottom = opts.base?.kind === 'sky' && c.fixed ? groundOfSky : floorY(c.bottom);
  switch (c.type) {
    case 'ladder':
      line(ctx, x - 10, top, x - 10, bottom, '#a8743f', 4);
      line(ctx, x + 10, top, x + 10, bottom, '#a8743f', 4);
      for (let y = top + 10; y < bottom; y += 16) line(ctx, x - 10, y, x + 10, y, '#c98d58', 3);
      break;
    case 'pole':
      line(ctx, x, top, x, bottom, '#ffd84a', 6);
      line(ctx, x - 2, top, x - 2, bottom, '#fff4b8', 1.5);
      break;
    case 'slide': {
      ctx.save();
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#ff9cc0';
      ctx.lineCap = 'round';
      ctx.beginPath();
      const turns = (bottom - top) / 60;
      for (let i = 0; i <= 40; i++) {
        const k = i / 40;
        const yy = top + k * (bottom - top - 8);
        const xx = x + Math.sin(k * turns * Math.PI) * 16;
        if (i) ctx.lineTo(xx, yy);
        else ctx.moveTo(xx, yy);
      }
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffd6e6';
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'elevator':
    case 'magic_elevator': {
      const magic = c.type === 'magic_elevator';
      box(ctx, x - 22, top, 44, bottom - top, 6, magic ? 'rgba(200,170,255,.35)' : 'rgba(80,90,120,.35)', magic ? '#b79cff' : '#6c7894', 3);
      line(ctx, x, top, x, bottom, magic ? '#e3d0ff' : '#9aa7ba', 2);
      // The cabin moves up and down on its own; riders use the real ride position.
      const span = bottom - top - 66;
      const pos = opts.ride?.uid === c.uid ? opts.ride.y - top - 66 : span * (0.5 + 0.5 * Math.sin(t * 0.6 + c.x));
      const cy = top + Math.max(0, Math.min(span, pos));
      box(ctx, x - 19, cy, 38, 64, 10, magic ? '#f3eaff' : '#fff5dd', OUT, 2);
      box(ctx, x - 13, cy + 8, 26, 30, 6, magic ? 'rgba(180,150,255,.5)' : 'rgba(255,215,140,.6)', OUT, 1.2);
      if (magic) for (let i = 0; i < 3; i++) sparkle(ctx, x - 18 + i * 18, cy - 6 - ((t * 20 + i * 8) % 20), 3, '#e3d0ff');
      break;
    }
    default:
      break;
  }
}

function drawSkySection(ctx, state, base, t, { night, reduced, view }) {
  const width = worldWidth(base);
  const g = ctx.createLinearGradient(0, 0, 0, SKY_WORLD_H);
  g.addColorStop(0, night ? '#202e67' : '#68bdf3');
  g.addColorStop(1, night ? '#776da8' : '#eaf6ff');
  ctx.fillStyle = g;
  ctx.fillRect(view.x - 1, view.y - 1, view.w + 2, view.h + 2);
  if (night) {
    circ(ctx, width * 0.72, 101, 37, '#fff0b8', null);
    circ(ctx, width * 0.72 + 15, 89, 32, '#2b3a75', null);
    for (let i = 0; i < 55; i++) sparkle(ctx, hash(1, i) % width, 24 + hash(2, i) % (groundOfSky - 100), 2 + i % 4, '#fff1ca');
  }

  const scale = 0.34;
  const camX = state.sky.x + (view.x + view.w / 2 - width / 2) / scale;
  const town = { camX, scale, groundY: groundOfSky, width: view.w + 2, height: view.y + view.h + 2, grass: true };
  ctx.save();
  ctx.translate(view.x - 1, 0);
  drawTownFar(ctx, state, { ...town, camX: state.sky.x + view.x / (scale * 0.3) });
  drawTownGround(ctx, state, town, { t, reduced });
  ctx.restore();

  const top = roomTop(0);
  const bottom = floorY(3);
  const shadow = night ? '#9cadd8' : '#c3e9fa';
  const white = night ? '#d8e4ff' : '#f8fdff';
  box(ctx, 16, top - 25, width - 32, bottom - top + 54, 66, shadow, null);
  box(ctx, 12, top - 27, width - 24, bottom - top + 43, 62, night ? '#bdccef' : '#deefff', null);
  for (let x = 47, i = 0; x < width; x += 66, i++) {
    const bob = reduced ? 0 : Math.sin(t * 0.8 + i * 0.8) * 4;
    const r = 37 + hash(i, 13) % 18;
    circ(ctx, x, top - 19 + bob, r, white, null);
  }
  // Paint each whole layer first so adjacent puffs cannot cover one another's shadow.
  const count = Math.floor((width - 88) / 63);
  for (const color of [shadow, white]) {
    for (let i = 0; i <= count; i++) {
      const x = 44 + i * (width - 88) / count;
      const distance = Math.min(i, count - i);
      const r = 36 + hash(distance, 37) % 9;
      const bob = reduced ? 0 : Math.sin(t * 0.8) * 2;
      circ(ctx, x, bottom + bob + (color === shadow ? 11 : 3), r, color, null);
    }
  }
  for (let y = top + 27; y < bottom; y += 58) {
    for (const x of [35, width - 35]) circ(ctx, x, y, 42, white, null);
  }
  for (let f = 0; f < base.grid.length; f++) {
    for (let b = 0; b < colsOf(base); b++) {
      if (isOpen(base, f, b)) continue;
      const x = b * BLOCK_W + BLOCK_W / 2;
      const y = roomTop(f) + ROOM_H / 2;
      const bob = reduced ? 0 : Math.sin(t + b + f) * 3;
      for (const color of [shadow, white]) {
        const lift = color === shadow ? 8 : 0;
        circ(ctx, x - 36, y + bob + lift + 4, 28, color, null);
        circ(ctx, x + 36, y + bob + lift + 4, 28, color, null);
        circ(ctx, x, y + bob + lift - 6, 40, color, null);
      }
    }
    text(ctx, `${base.grid.length - f}かい`, 30, roomTop(f) + 21, { size: 18, color: '#375986', align: 'left' });
  }
}

// ---------- the whole scene ----------

/**
 * opts: t, night, reduced, labels, mode ('play'|'edit'|'build'), selected (uid), ghost {def,f,x,y,ok,color},
 * actors [{kind:'person'|'pet', ...}], trail, ride, digTarget, hoverBlock
 */
export function drawBase(ctx, state, opts) {
  const t = opts.t || 0;
  const base = opts.base || state.base;
  if (base.kind === 'sky') {
    drawSkySection(ctx, state, base, t, opts);
  } else {
    drawSurface(ctx, state, t, opts.night);
    drawEarth(ctx, base);
  }
  for (let f = 0; f < base.grid.length; f++) for (const run of roomRuns(base, f)) drawRoomBack(ctx, base, run, f, t, opts);
  drawSlabs(ctx, base);
  const byLayer = (layer) => base.items.filter((it) => FURNITURE[it.id].layer === layer);
  const drawIt = (it) => {
    const def = FURNITURE[it.id];
    const px = it.x * TILE;
    const py = floorY(it.f) - (it.y + def.h) * TILE;
    drawItem(ctx, def, it.color, px, py, def.w * TILE, def.h * TILE, { t, on: it.on, flip: it.flip, reduced: opts.reduced, garden: state.garden[it.uid] });
    if (opts.selected === it.uid) {
      ctx.save();
      ctx.setLineDash([6, 4]);
      box(ctx, px - 2, py - 2, def.w * TILE + 4, def.h * TILE + 4, 8, null, '#ff5fa8', 3);
      ctx.restore();
    }
  };
  byLayer('back').forEach(drawIt);
  for (let f = 0; f < base.grid.length; f++) drawWallsAndDoors(ctx, base, f, opts);
  byLayer('rug').forEach(drawIt);
  for (const c of base.connectors) drawConnector(ctx, c, t, opts);
  byLayer('main').sort((a, b) => a.y - b.y).forEach(drawIt);
  byLayer('ceil').forEach(drawIt);
  for (let f = 0; f < base.grid.length; f++) for (const run of roomRuns(base, f)) drawRoomFront(ctx, state, base, run, f, t, opts);
  // Actors: pets first so the heroine stays in front.
  for (const a of (opts.actors || []).filter((a) => a.kind === 'pet')) drawPet(ctx, a.px, a.py, 1, a.pet, a.pose);
  for (const a of (opts.actors || []).filter((a) => a.kind === 'person')) {
    drawPerson(ctx, a.px, a.py, 1, a.look, a.pose);
    if (a.bubble) drawBubble(ctx, a.px, a.py - 92, a.bubble);
  }
  if (opts.mode === 'build') drawBuildOverlay(ctx, state, base, opts, t);
  else if (base.kind !== 'sky') drawHints(ctx, state, base, t, opts);
  if (opts.ghost) drawGhost(ctx, opts.ghost, t);
}

function drawHints(ctx, state, base, t, opts) {
  for (let f = 0; f < base.grid.length; f++) {
    for (let b = 0; b < colsOf(base); b++) {
      const h = hintAt(state, f, b);
      if (!h) continue;
      drawHintIcon(ctx, b * BLOCK_W + BLOCK_W / 2, roomTop(f) + ROOM_H / 2, h, t, opts.reduced, 0.75);
    }
  }
}

export function drawHintIcon(ctx, cx, cy, h, t, reduced, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha * (reduced ? 0.9 : 0.6 + 0.3 * Math.sin(t * 3 + cx));
  if (['gem', 'material'].includes(h.kind)) gemIcon(ctx, cx, cy, 10, h.color, t);
  else if (h.kind === 'fossil') {
    line(ctx, cx - 10, cy + 6, cx + 10, cy - 6, '#f4ecd8', 6);
    circ(ctx, cx - 10, cy + 6, 4, '#f4ecd8', null);
    circ(ctx, cx + 10, cy - 6, 4, '#f4ecd8', null);
  } else if (h.kind === 'plant') {
    glow(ctx, cx, cy, 16, '#9cf2a8', 0.8);
    circ(ctx, cx, cy, 5, '#9cf2a8', OUT, 1);
  } else if (h.kind === 'chest') {
    box(ctx, cx - 11, cy - 7, 22, 15, 4, '#e6b35a');
    line(ctx, cx - 11, cy - 1, cx + 11, cy - 1, '#a8743f', 2);
  } else if (h.kind === 'blueprint') {
    box(ctx, cx - 10, cy - 10, 20, 20, 3, '#6aa6ff');
    line(ctx, cx - 6, cy - 3, cx + 6, cy - 3, '#fff', 1.5);
    line(ctx, cx - 6, cy + 3, cx + 3, cy + 3, '#fff', 1.5);
  } else if (h.kind === 'cave') {
    text(ctx, '〜？', cx, cy, { size: 18, color: '#fff', stroke: 'rgba(80,50,30,.6)' });
  }
  ctx.restore();
}

function drawBuildOverlay(ctx, state, base, opts, t) {
  for (let f = 0; f < base.grid.length; f++) {
    for (let b = 0; b < colsOf(base); b++) {
      const x = b * BLOCK_W;
      const y = roomTop(f);
      const open = isOpen(base, f, b);
      if (!open && base.kind === 'sky') {
        if (skyExpandable(base, f, b)) {
          box(ctx, x + 6, y + 6, BLOCK_W - 12, ROOM_H - 12, 16, 'rgba(82,151,208,.22)', '#fff', 4);
          if (base.connectors.some((c) => c.fixed && c.top === f + 1 && Math.floor(c.x / BLOCK_TILES) === b)) {
            const cx = x + BLOCK_W / 2;
            for (const dx of [-9, 9]) line(ctx, cx + dx, y + 13, cx + dx, y + 43, '#945630', 4);
            for (let dy = 18; dy <= 38; dy += 10) line(ctx, cx - 9, y + dy, cx + 9, y + dy, '#b67440', 3);
          }
          text(ctx, '☁ ひろげる', x + BLOCK_W / 2, y + ROOM_H / 2 - 8, { size: 19, color: '#315e86' });
          text(ctx, `（かけら${PUFF_COST}）`, x + BLOCK_W / 2, y + ROOM_H / 2 + 16, { size: 15, color: '#315e86' });
        }
      } else if (!open) {
        const check = canDig(state, f, b);
        if (check.ok) {
          ctx.save();
          ctx.setLineDash([8, 6]);
          box(ctx, x + 6, y + 6, BLOCK_W - 12, ROOM_H - 12, 12, 'rgba(255,255,255,.22)', '#fff', 3);
          ctx.restore();
          const h = hintAt(state, f, b);
          if (h) drawHintIcon(ctx, x + BLOCK_W / 2, y + ROOM_H / 2 - 16, h, t, opts.reduced);
          text(ctx, '⛏ ほる', x + BLOCK_W / 2, y + ROOM_H / 2 + 18, { size: 15, color: '#fff', stroke: 'rgba(80,50,30,.7)' });
        } else if (check.needTool && hintAt(state, f, b) !== undefined) {
          const near = isOpen(base, f - 1, b) || isOpen(base, f, b - 1) || isOpen(base, f, b + 1);
          if (near) text(ctx, '🔒', x + BLOCK_W / 2, y + ROOM_H / 2, { size: 22 });
        }
      } else if (base.grid[f][b] === -1) {
        box(ctx, x + 18, y + ROOM_H / 2 - 18, BLOCK_W - 36, 36, 18, 'rgba(255,250,240,.92)', '#ff9cc0', 2);
        text(ctx, '🏠 へやにする', x + BLOCK_W / 2, y + ROOM_H / 2, { size: 13, color: '#c2577f' });
      }
      // Wall toggles between blocks of rooms.
      if (b > 0) {
        const ws = wallState(base, f, b);
        if (ws) {
          circ(ctx, x, y + 26, 15, ws === 'none' ? 'rgba(255,255,255,.9)' : '#ffe0ec', '#c2577f', 2);
          text(ctx, ws === 'none' ? '｜' : '✕', x, y + 27, { size: 14, color: '#c2577f' });
        }
      }
    }
  }
  void TREASURES;
}

function drawGhost(ctx, g, t) {
  const px = g.x * TILE;
  const py = floorY(g.f) - (g.y + g.def.h) * TILE;
  ctx.save();
  ctx.globalAlpha = 0.75;
  drawItem(ctx, g.def, g.color, px, py, g.def.w * TILE, g.def.h * TILE, { t, flip: g.flip });
  ctx.restore();
  box(ctx, px - 2, py - 2, g.def.w * TILE + 4, g.def.h * TILE + 4, 8, g.ok ? 'rgba(120,230,140,.18)' : 'rgba(255,110,110,.25)', g.ok ? '#3cc26b' : '#ff5f5f', 3);
  if (!g.ok && g.reason) {
    const w = g.reason.length * 13 + 24;
    box(ctx, px + (g.def.w * TILE) / 2 - w / 2, py - 34, w, 26, 13, '#fff', '#ff5f5f', 2);
    text(ctx, g.reason, px + (g.def.w * TILE) / 2, py - 21, { size: 12, color: '#d64545' });
  }
}

export function drawBubble(ctx, x, y, str) {
  const w = Math.max(60, Math.min(280, str.length * 14 + 28));
  box(ctx, x - w / 2, y - 30, w, 32, 14, '#fffdf7', OUT, 2);
  poly(ctx, [[x - 6, y + 1], [x + 6, y + 1], [x, y + 9]], '#fffdf7', null);
  text(ctx, str, x, y - 14, { size: 13, color: '#5b4033' });
}

export function tileFromWorld(wx, wy) {
  const f = Math.floor((wy - SURF) / PITCH);
  const tx = Math.floor(wx / TILE);
  const ty = Math.floor((floorY(f) - wy) / TILE);
  return { f, tx, ty, inRoom: wy >= roomTop(f) && wy <= floorY(f) };
}
