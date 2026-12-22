// Draws the underground cross-section: earth, tunnels, rooms, connectors, furniture and people.
import { FURNITURE, LIGHTS } from '../data/catalog.js';
import { FLOORS_DEEP, BLOCK_TILES, TREASURES } from '../data/world.js';
import { colsOf, isOpen, roomIdAt, wallState, hintAt, rockAt, canDig, isVein, veinSpots } from '../sim/base.js';
import { skyExpandable, PUFF_COST } from '../sim/sky.js';
import { roomName } from '../sim/score.js';
import { shopOpen } from '../sim/progress.js';
import { drawItem } from './furniture.js';
import { drawPerson, drawPet } from './character.js';
import {
  OUT,
  TILE,
  shade,
  box,
  circ,
  ell,
  line,
  poly,
  paint,
  star,
  sparkle,
  glow,
  heart,
  text,
  hueColor,
  gemIcon,
} from './paint.js';
import { gradient } from './paint.js';
import { drawIcon, rainbowShard } from './icons.js';
import { drawLandscape, drawVine, drawLantern, drawRock, drawCrystalCluster, drawCloud, puff } from './scenery.js';
import { hash } from '../sim/rng.js';
import { drawTownFar, drawTownGround } from './town-view.js';

export const SURF = 210;
export const SLAB = 36;
export const ROOM_H = TILE * 3;
export const PITCH = ROOM_H + SLAB;
export const worldWidth = (base) => colsOf(base) * BLOCK_W;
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
  c.width = size * 2;
  c.height = size * 2;
  const g = c.getContext('2d');
  g.scale(2, 2);
  draw(g, size);
  const pat = ctx.createPattern(c, 'repeat');
  pat.setTransform(new DOMMatrix().scale(0.5));
  patternCache.set(key, pat);
  return pat;
}

const WALL_DRAW = {
  cream: (g, s) => {
    g.fillStyle = gradient(g, 0, 0, 0, s, '#ffe4c2', '#fff4de');
    g.fillRect(0, 0, s, s);
    line(g, 0, s - 1, s, s - 1, '#fff9eb', 2);
    for (const x of [8, 24]) sparkle(g, x, x, 3, '#f4c894');
  },
  pink_heart: (g, s) => {
    g.fillStyle = '#ffd9e6';
    g.fillRect(0, 0, s, s);
    heart(g, s / 4, s / 4, 4, '#ff9ebc', '#ffedf4', 0.8);
    sparkle(g, 23, 7, 2, '#fff');
    heart(g, (s * 3) / 4, (s * 3) / 4, 4, '#ffffff', null);
  },
  stripe_mint: (g, s) => {
    g.fillStyle = '#dff7ee';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#b8ecd9';
    g.fillRect(0, 0, s / 4, s);
    g.fillRect(s / 2, 0, s / 4, s);
    for (const x of [2, 18]) line(g, x, 0, x, s, '#ffffff99', 1.5);
  },
  dot_lavender: (g, s) => {
    g.fillStyle = '#ebe3ff';
    g.fillRect(0, 0, s, s);
    circ(g, s / 4, s / 4, 3, '#cdbcff', '#fff', 1);
    sparkle(g, 24, 8, 2, '#cba6ed');
    circ(g, (s * 3) / 4, (s * 3) / 4, 3, '#ffffff', null);
  },
  wood_panel(g, s) {
    for (let x = 0; x < s; x += 16) {
      g.fillStyle = gradient(g, x, 0, 16, 0, '#ae693e', '#ffd399', '#dda168');
      g.fillRect(x, 0, 16, s);
      for (let i = 0; i < 4; i++) {
        const y = hash(x, i) % 46;
        ell(g, x + 4 + i * 2.6, y, 1, 9, '#a25f382c', null);
      }
      ell(g, x + 8, 12 + x * 0.75, 2, 4, '#bc7544', '#ffdcaa', 0.8);
    }
  },
  brick(g, s) {
    g.fillStyle = '#fcd3af';
    g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) {
      for (let x = -(y % 32); x < s; x += 32) {
        const col = shade('#e68c69', ((hash((x + s) % s, y) % 7) - 3) * 0.04);
        box(g, x + 1, y + 1, 30, 14, 2, col, '#c9755b', 0.7);
        line(g, x + 3, y + 2, x + 28, y + 2, '#ffe2af99', 1);
      }
    }
  },
  cyber(g, s) {
    g.fillStyle = '#211847';
    g.fillRect(0, 0, s, s);
    box(g, 1, 1, 62, 62, 5, '#302563', '#63518b', 1);
    for (const d of [0, 32]) {
      const col = d ? '#ed66ff' : '#42deff';
      line(g, d, 0, d, 64, '#5379b2', 1);
      line(g, d, 40, d + 14, 26, col, 1);
      glow(g, d + 14, 26, 10, col, 0.55);
      circ(g, d + 14, 26, 2, col, null);
    }
  },
  metal: (g, s) => {
    const gr = g.createLinearGradient(0, 0, s, s);
    gr.addColorStop(0, '#d7dee9');
    gr.addColorStop(1, '#b9c4d4');
    g.fillStyle = gr;
    g.fillRect(0, 0, s, s);
    g.strokeStyle = '#9aa7ba';
    g.strokeRect(1, 1, s - 2, s - 2);
    for (const [x, y] of [
      [5, 5],
      [s - 5, 5],
      [5, s - 5],
      [s - 5, s - 5],
    ])
      circ(g, x, y, 1.5, '#8792a6', '#fff', 0.6);
  },
  starry: (g, s) => {
    g.fillStyle = '#2b2d6b';
    g.fillRect(0, 0, s, s);
    glow(g, 10, 10, 9, '#b899ff', 0.54);
    star(g, s * 0.3, s * 0.3, 3, '#fff6b0', null);
    circ(g, s * 0.75, s * 0.6, 1.5, '#ffffff', null);
    circ(g, s * 0.2, s * 0.8, 1, '#ffffff', null);
  },
  ocean: (g, s) => {
    g.fillStyle = '#9fdcf3';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = '#c8efff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, s / 2);
    g.quadraticCurveTo(s / 4, s / 2 - 6, s / 2, s / 2);
    g.quadraticCurveTo((s * 3) / 4, s / 2 + 6, s, s / 2);
    g.stroke();
    circ(g, s * 0.8, s * 0.2, 2.5, '#d3faff88', '#fff', 0.8);
    sparkle(g, 6, 24, 3);
  },
  forest: (g, s) => {
    g.fillStyle = '#d6f0c8';
    g.fillRect(0, 0, s, s);
    for (const [x, y, a] of [
      [s * 0.25, s * 0.3, 0.6],
      [s * 0.7, s * 0.7, -0.5],
    ]) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      ell(g, 0, 0, 4, 8, '#a8db92', '#82bf67', 0.7);
      line(g, 0, -5, 0, 7, '#f0f9c6', 1);
      g.restore();
    }
  },
  candy: (g, s) => {
    g.fillStyle = '#fff0f6';
    g.fillRect(0, 0, s, s);
    g.strokeStyle = '#ffc2da';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(-s, s);
    g.lineTo(s, -s);
    g.moveTo(0, s * 2);
    g.lineTo(s * 2, 0);
    g.moveTo(-s / 2, s * 1.5);
    g.lineTo(s * 1.5, -s / 2);
    g.stroke();
    g.strokeStyle = '#fff9f9';
    g.lineWidth = 1;
    g.stroke();
  },
  castle(g, s) {
    g.fillStyle = '#f3e6ff';
    g.fillRect(0, 0, s, s);
    poly(
      g,
      [
        [32, 0],
        [64, 32],
        [32, 64],
        [0, 32],
      ],
      '#f4eaff',
      '#d4b4e9',
      1,
    );
    for (let i = 0; i < 4; i++) {
      g.translate(32, 32);
      g.rotate(Math.PI / 2);
      g.translate(-32, -32);
      heart(g, 32, 19, 7, '#d2a9eb', null);
      ell(g, 24, 24, 2, 5, '#debff4', null);
    }
    sparkle(g, 32, 32, 7, '#dea345');
  },
  cloud(g, s) {
    g.fillStyle = '#cfe9ff';
    g.fillRect(0, 0, s, s);
    g.scale(0.27, 0.27);
    drawCloud(g, 58, 52, false);
    sparkle(g, 90, 93, 10);
  },
  cave(g, s) {
    g.fillStyle = '#996140';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5; i++) drawRock(g, 14 + (i % 3) * 18, 12 + i * 10, 13, 8, '#bf895e', i);
  },
  crystal(g, s) {
    g.fillStyle = '#43317c';
    g.fillRect(0, 0, s, s);
    drawCrystalCluster(g, 17, 55, 23, '#c68bff');
    drawCrystalCluster(g, 48, 28, 16, '#68d8ff');
    sparkle(g, 49, 46, 3);
  },
};

const FLOOR_COLORS = {
  wood: ['#c98d58', '#b47a47'],
  pink_tile: ['#ffc0d6', '#ffe0ec'],
  checker: ['#3c3f58', '#f4efe8'],
  carpet: ['#7fa0d8', '#6d8cc4'],
  metal: ['#aab6c8', '#8d99ad'],
  stone: ['#b9b0a2', '#a39a8b'],
  grass: ['#8fd47a', '#7bc266'],
  marble: ['#f2eee8', '#ddd6cc'],
  glow: ['#2b2950', '#3d3a6e'],
  cave: ['#a77f5b', '#94704f'],
};

function wallPattern(ctx, id) {
  return makePattern(
    ctx,
    `w:${id}`,
    ['wood_panel', 'brick', 'cyber', 'castle', 'crystal', 'cave'].includes(id) ? 64 : 32,
    WALL_DRAW[id] || WALL_DRAW.cream,
  );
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
  const x = run.b0 * BLOCK_W;
  const end = (run.b1 + 1) * BLOCK_W;
  const w = end - x;
  const y = roomTop(f);
  const foot = floorY(f);
  const left = !isOpen(base, f, run.b0 - 1);
  const right = !isOpen(base, f, run.b1 + 1);
  const underground = base.kind !== 'sky';
  const tunnel = run.v === -1;
  const room = tunnel ? { wall: 'cave', floor: 'cave', light: 'warm' } : base.rooms[run.v];
  const cool = ['blue', 'neon', 'stars'].includes(room.light);
  const color = lightColor(room.light, t);
  const trim = cool ? '#9386c8' : '#e89f61';
  function opening(d) {
    const l = left ? 27 + d : 0;
    const r = right ? 27 + d : 0;
    ctx.beginPath();
    ctx.roundRect(x - (left ? d : 0), y - d, w + (left ? d : 0) + (right ? d : 0), ROOM_H + 2 * d, [
      l,
      r,
      r * 0.54,
      l * 0.54,
    ]);
  }
  ctx.save();
  if (underground) {
    opening(12);
    paint(ctx, gradient(ctx, 0, y - 12, 0, ROOM_H + 24, '#402031', '#9c5940', '#47243a'), '#381d29', 2);
    opening(7);
    paint(ctx, gradient(ctx, 0, y, 0, ROOM_H, trim, '#985139', '#ffcb86'), null);
  } else {
    opening(7);
    paint(ctx, opts.night ? '#cedbff' : '#fffefa', '#99c6ef', 2);
    for (const edge of [left && x, right && end]) {
      if (edge === false) continue;
      for (let dy = 14; dy < ROOM_H; dy += 28) puff(ctx, edge, y + dy, 19, opts.night);
    }
  }
  opening(0);
  ctx.clip();
  ctx.fillStyle = wallPattern(ctx, room.wall);
  ctx.fillRect(x, y, w, ROOM_H);
  const tint = {
    ocean: '#448bd5',
    pink_heart: '#ea6598',
    stripe_mint: '#4fbaa8',
    dot_lavender: '#935cc7',
  }[room.wall] || (cool ? '#7562c8' : '#ce6a36');
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  const clear = tint + '00';
  ctx.fillStyle = gradient(ctx, 0, y, 0, ROOM_H, tint + '88', clear, clear, clear, tint + '70');
  ctx.fillRect(x, y, w, ROOM_H);
  for (const d of [-1, 1]) {
    if (d === -1 ? !left : !right) continue;
    const edge = d === -1 ? x : end;
    ctx.fillStyle = gradient(ctx, edge, 0, -d * 42, 0, tint + '70', clear);
    ctx.fillRect(edge, y, -d * 42, ROOM_H);
  }
  ctx.restore();
  for (const ty of [y + 6, foot - 36, foot - 19]) {
    ctx.fillStyle = gradient(ctx, 0, ty, 0, 6, '#fff5ca99', '#49193466', '#42132d00');
    ctx.fillRect(x, ty, w, 6);
  }
  if (room.light === 'stars') {
    for (let i = 0; i < w / 18; i++) {
      const h = hash(run.v, i);
      ctx.globalAlpha = opts.reduced ? 1 : 0.6 + 0.4 * Math.sin(t * 2 + i);
      sparkle(ctx, x + (h % w), y + 8 + ((h >>> 8) % (ROOM_H - 50)), 2 + (h % 3));
    }
    ctx.globalAlpha = 1;
  }
  if (tunnel) {
    ctx.fillStyle = '#33132677';
    ctx.fillRect(x, y, w, ROOM_H);
    for (let bx = x; bx < end; bx += BLOCK_W) {
      box(ctx, bx + 8, y, 11, ROOM_H, 3, '#ac6331');
      line(ctx, bx + 10, y, bx + 10, foot, '#ffc878', 2);
      line(ctx, bx + 14, y + 40, bx + 48, y + 6, '#733923', 12);
      box(ctx, bx, y, BLOCK_W, 13, 3, '#b57240');
      drawLantern(ctx, bx + BLOCK_W / 2, y + 32);
    }
  }
  const [a, b] = FLOOR_COLORS[room.floor] || FLOOR_COLORS.wood;
  ctx.fillStyle = gradient(ctx, 0, foot - 15, 0, 15, shade(a, -0.42), a, shade(a, 0.41));
  ctx.fillRect(x, foot - 15, w, 15);
  for (let u = x; u < end; u += 36) {
    const dx = (u - x - w / 2) * 0.055;
    poly(
      ctx,
      [
        [u - dx, foot - 14],
        [u + 34 - dx, foot - 14],
        [u + 35, foot],
        [u, foot],
      ],
      b + '99',
      '#3c183552',
      0.8,
    );
  }
  line(ctx, x, foot - 5, end, foot - 5, '#fff9d97a', 1);
  const count = Math.ceil(w / 186);
  for (let i = 0; i < count; i++) {
    const cx = x + (w * (i + 0.5)) / count;
    const tint = room.light === 'warm' ? '#ffb522' : color;
    glow(ctx, cx, y + 14, 108, tint, 0.6, 'screen');
    ctx.fillStyle = gradient(ctx, 0, y, 0, ROOM_H, tint, '#fff6d500');
    ctx.globalAlpha = 0.09;
    poly(
      ctx,
      [
        [cx - 10, y],
        [cx + 10, y],
        [cx + 93, foot],
        [cx - 93, foot],
      ],
      ctx.fillStyle,
      null,
    );
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(cx, foot - 6);
    ctx.scale(1, 0.26);
    glow(ctx, 0, 0, 84, tint, 0.98, 'screen');
    ctx.restore();
    if (underground && !tunnel) {
      box(ctx, cx - 17, y - 4, 34, 10, 4, '#564351');
      ell(ctx, cx, y + 6, 13, 3, color, null);
      glow(ctx, cx, y + 7, 34, tint, 0.72, 'screen');
    }
  }
  ctx.restore();
  ctx.fillStyle = gradient(ctx, 0, foot, 0, 12, shade(a, 0.54), b, shade(b, -0.51));
  ctx.fillRect(x, foot - 1, w, 12);
  for (let u = x + 35; u < end; u += 36) line(ctx, u, foot + 2, u - 2, foot + 10, '#36172f66', 1.4);
  if (!underground) {
    const inset = 15;
    for (let u = x + inset; u < end; u += 30) {
      const r = 15 + hash(f, u) % 5;
      puff(ctx, u, foot + 14, r, opts.night);
      ell(ctx, u - 2, foot + 10, r * 0.65, 4, '#ffffff85', null);
    }
    return;
  }
  const seed = hash(f, run.b0);
  if (left || right) {
    const vx = left ? x + 19 : end - 19;
    drawVine(ctx, vx, y + 1, 5 + (seed % 4));
    drawVine(ctx, vx + (left ? 11 : -11), y - 3, 4);
  }
  if (w >= 240) {
    const px = x + 45 + (seed % 40);
    box(ctx, px, y - 16, w - 120, 8, 4, '#695466', '#342335', 2);
    line(ctx, px + 3, y - 14, px + w - 125, y - 14, '#ffc996', 1.4);
    for (const u of [px + 9, px + w - 138]) box(ctx, u, y - 18, 8, 12, 2, '#9d7681', '#392339', 1);
  }
}

// The name plate above a room, in world pixels. Drawing and tapping share this shape.
export function roomPlate(state, run, f) {
  const x0 = run.b0 * BLOCK_W;
  const x1 = (run.b1 + 1) * BLOCK_W;
  const name = roomName(state, run.v);
  const w = Math.min(x1 - x0 - 12, name.length * 15 + 44);
  return { id: run.v, name, x: (x0 + x1) / 2 - w / 2, y: roomTop(f) - 29, w, h: 27 };
}

export function roomPlateAt(state, base, wx, wy) {
  const pad = 6;
  for (let f = 0; f < base.grid.length; f++) {
    for (const run of roomRuns(base, f)) {
      if (run.v <= 0) continue;
      const p = roomPlate(state, run, f);
      if (wx >= p.x - pad && wx <= p.x + p.w + pad && wy >= p.y - pad && wy <= p.y + p.h + pad) return p.id;
    }
  }
  return null;
}

function drawPencil(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  box(ctx, -2.5, -8, 5, 3, 1, '#ff8fb5', null);
  box(ctx, -2.5, -5, 5, 8, 0, '#ffb93d', null);
  poly(ctx, [[-2.5, 3], [2.5, 3], [0, 8]], '#6b4335', null);
  ctx.restore();
}

function drawRoomFront(ctx, state, base, run, f, t, opts) {
  const x0 = run.b0 * BLOCK_W;
  const x1 = (run.b1 + 1) * BLOCK_W;
  const top = roomTop(f);
  const bottom = floorY(f);
  if (run.v === -1) return;
  const room = base.rooms[run.v];
  if (room.floor === 'glow' && !opts.reduced) {
    for (const step of opts.trail || []) {
      if (step.f !== f || step.x < x0 || step.x > x1) continue;
      const a = Math.max(0, 1 - (t - step.t) / 3);
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      ell(ctx, step.x, bottom - 4, 6, 3, hueColor(step.t * 90), null);
      ctx.globalAlpha = 1;
    }
  }
  drawRoomPlate(ctx, roomPlate(state, run, f), room);
}

function drawRoomPlate(ctx, plate, room) {
  const { name, x, y, w } = plate;
  const edge = { neon: '#9044ee', blue: '#2777d8', pink: '#ee508d', stars: '#7053ca' }[room.light] || '#b7662a';
  box(ctx, x - 2, y, w + 4, 27, 14, '#fff5df', '#572b39', 2);
  box(ctx, x, y + 2, w, 23, 12, '#fff9eb', edge, 3);
  // The pencil tells the player that the plate can be tapped to rename the room.
  text(ctx, name, x + (w - 14) / 2, y + 14, { size: Math.min(15, (w - 28) / name.length), color: '#452235', weight: 900 });
  drawPencil(ctx, x + w - 14, y + 13);
}

function drawWallsAndDoors(ctx, base, f, opts) {
  const top = roomTop(f);
  const bottom = floorY(f);
  if (!visible(opts.view, 0, top - 5, worldWidth(base), ROOM_H + 10)) return;
  for (let b = 0; b <= colsOf(base); b++) {
    const x = b * BLOCK_W;
    const lOpen = isOpen(base, f, b - 1);
    const rOpen = isOpen(base, f, b);
    if (!lOpen || !rOpen || x < opts.view.x - 16 || x > opts.view.x + opts.view.w + 16) continue;
    const ws = wallState(base, f, b);
    const lv = base.grid[f][b - 1];
    const rv = base.grid[f][b];
    if (ws === 'none' || (lv === -1 && rv === -1)) continue;
    if (ws === 'secret') {
      // A bookshelf door. It slides when someone walks through.
      const progress = opts.doorAnim?.[`${f},${b}`] || 0;
      const open = opts.reduced ? Math.round(progress) : progress;
      box(ctx, x - 14, top + 4, 28, ROOM_H - 4, 3, '#8f6440');
      ctx.save();
      ctx.beginPath();
      ctx.rect(x - 15, top, 30, ROOM_H);
      ctx.clip();
      ctx.translate(0, -open * (ROOM_H - 20));
      box(ctx, x - 12, top + 6, 24, ROOM_H - 10, 3, '#b07a4c');
      for (let i = 0; i < 4; i++) {
        const sy = top + 30 + i * 28;
        box(ctx, x - 11, sy - 18, 22, 19, 2, '#592e30', null);
        for (let k = 0; k < 3; k++) {
          const u = x - 9 + k * 6;
          box(ctx, u, sy - 14 - k, 5, 14 + k, 1, ['#ee6267', '#5385d0', '#ffc83d'][(i + k) % 3], '#472031', 0.6);
          line(ctx, u + 1, sy - 4, u + 4, sy - 4, '#ffe89a', 1);
        }
        box(ctx, x - 12, sy, 24, 4, 1, '#e9a95e', OUT, 1);
      }
      circ(ctx, x + 9, top + 75, 3, '#ffdc4e');
      ctx.restore();
      continue;
    }
    box(ctx, x - 7, top - 4, 14, ROOM_H - 66, 3, '#ae7041');
    line(ctx, x - 4, top, x - 4, bottom - 73, '#ffcf83', 2);
    for (const y of [top, bottom - 76]) box(ctx, x - 11, y, 22, 7, 2, '#e5af70');
  }
}

function drawConnector(ctx, c, t, opts) {
  const x = c.x * TILE + TILE / 2;
  const top = c.top < 0 ? SURF - 40 : roomTop(c.top) + 4;
  const bottom = opts.base?.kind === 'sky' && c.fixed ? groundOfSky : floorY(c.bottom);
  if (!visible(opts.view, x - 26, top, 52, bottom - top)) return;
  switch (c.type) {
    case 'ladder':
      for (const u of [x - 11, x + 11]) {
        line(ctx, u, top, u, bottom, '#492137', 9);
        line(ctx, u, top, u, bottom, '#c47332', 6);
        line(ctx, u - 1.5, top, u - 1.5, bottom, '#ffcb69', 2);
      }
      for (let y = top + 10; y < bottom; y += 16) {
        line(ctx, x - 10, y, x + 10, y, '#6b321c', 6);
        line(ctx, x - 10, y - 1, x + 10, y - 1, '#f4a348', 3.6);
        line(ctx, x - 9, y - 2, x + 9, y - 2, '#fff0a4', 1.2);
      }
      break;
    case 'pole':
      line(ctx, x, top, x, bottom, '#8e4b30', 10);
      line(ctx, x, top, x, bottom, '#ffd84a', 6);
      line(ctx, x - 2, top, x - 2, bottom, '#fff4b8', 1.5);
      break;
    case 'slide': {
      ctx.save();
      ctx.lineWidth = 16;
      ctx.strokeStyle = '#82345a';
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
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#ff76a3';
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
      box(
        ctx,
        x - 22,
        top,
        44,
        bottom - top,
        6,
        magic ? 'rgba(200,170,255,.35)' : 'rgba(80,90,120,.35)',
        magic ? '#b79cff' : '#6c7894',
        3,
      );
      ctx.fillStyle = gradient(ctx, x - 22, 0, 44, 0, '#28203fa8', '#e0ffff99', '#43406ca8', '#30214baa', '#fffacd66');
      ctx.fillRect(x - 22, top, 44, bottom - top);
      for (const d of [-1, 1]) {
        const u = x + 21 * d;
        line(ctx, u, top, u, bottom, '#3f3653', 6);
        line(ctx, u - 1, top, u - 1, bottom, '#ffeac5', 2);
        const y = d < 0 ? top + 22 : bottom - 22;
        glow(ctx, x, y, 23, '#ffae33', 1, 'screen');
        poly(
          ctx,
          [
            [x - 10, y],
            [x, y + 11 * d],
            [x + 10, y],
            [x + 4, y],
            [x + 4, y - 8 * d],
            [x - 4, y - 8 * d],
            [x - 4, y],
          ],
          '#ffda33',
          '#fff6c6',
          1,
        );
      }
      // The cabin moves up and down on its own; riders use the real ride position.
      const span = bottom - top - 66;
      const pos = opts.ride?.uid === c.uid ? opts.ride.y - top - 66 : span * (0.5 + 0.5 * Math.sin(t * 0.6 + c.x));
      const cy = top + Math.max(0, Math.min(span, pos));
      box(ctx, x - 19, cy, 38, 64, 10, magic ? '#f3eaff' : '#fff5dd', OUT, 2);
      box(ctx, x - 13, cy + 8, 26, 30, 6, magic ? 'rgba(180,150,255,.5)' : 'rgba(255,215,140,.6)', OUT, 1.2);
      for (const y of [cy + 3, cy + 55]) box(ctx, x - 20, y, 40, 8, 3, '#837e9d');
      line(ctx, x - 9, cy + 13, x - 9, cy + 32, '#fff', 2);
      if (magic) for (let i = 0; i < 3; i++) sparkle(ctx, x - 18 + i * 18, cy - 6 - ((t * 20 + i * 8) % 20), 3, '#e3d0ff');
      break;
    }
    default:
      break;
  }
}

function drawSkySection(ctx, state, base, { night, view }) {
  const width = worldWidth(base);
  const g = ctx.createLinearGradient(0, 0, 0, SKY_WORLD_H);
  g.addColorStop(0, night ? '#202e67' : '#68bdf3');
  g.addColorStop(1, night ? '#776da8' : '#eaf6ff');
  ctx.fillStyle = g;
  ctx.fillRect(view.x - 1, view.y - 1, view.w + 2, view.h + 2);
  if (night) {
    circ(ctx, width * 0.72, 101, 37, '#fff0b8', null);
    circ(ctx, width * 0.72 + 15, 89, 32, '#2b3a75', null);
    for (let i = 0; i < 55; i++)
      sparkle(ctx, hash(1, i) % width, 24 + (hash(2, i) % (groundOfSky - 100)), 2 + (i % 4), '#fff1ca');
  }

  const scale = 0.46;
  const camX = state.sky.x + (view.x + view.w / 2 - width / 2) / scale;
  const town = { camX, scale, groundY: groundOfSky, width: view.w + 2, height: view.y + view.h + 2, grass: true };
  ctx.save();
  ctx.translate(view.x - 1, 0);
  drawTownFar(ctx, state, { ...town, camX: state.sky.x + view.x / (scale * 0.3) });
  drawTownGround(ctx, state, town, { reduced: true });
  ctx.restore();

  const top = roomTop(0);
  const bottom = floorY(3);
  const shadow = night ? '#9cadd8' : '#c3e9fa';
  const white = night ? '#d8e4ff' : '#f8fdff';
  box(ctx, 16, top - 25, width - 32, bottom - top + 54, 66, shadow, null);
  box(ctx, 12, top - 27, width - 24, bottom - top + 43, 62, night ? '#bdccef' : '#deefff', null);
  for (let x = 47, i = 0; x < width; x += 66, i++) {
    const r = 37 + (hash(i, 13) % 18);
    puff(ctx, x, top - 19, r, night);
  }
  for (let f = 0; f < base.grid.length - 1; f++) {
    const y = floorY(f);
    const gap = roomTop(f + 1) - y;
    box(ctx, 18, y - 8, width - 36, gap + 16, 18,
      gradient(ctx, 0, y, 0, gap, white, shadow, night ? '#8195ca' : '#9ecafa'), null);
    for (let x = 25; x < width; x += 36) {
      const r = 21 + hash(f, x) % 8;
      puff(ctx, x, y + gap * 0.32, r, night);
    }
  }
  // Paint each whole layer first so adjacent puffs cannot cover one another's shadow.
  const count = Math.floor((width - 88) / 63);
  for (const color of [shadow, white]) {
    for (let i = 0; i <= count; i++) {
      const x = 44 + (i * (width - 88)) / count;
      const distance = Math.min(i, count - i);
      const r = 36 + (hash(distance, 37) % 9);
      if (color === shadow) circ(ctx, x, bottom + 9, r, shadow, null);
      else puff(ctx, x, bottom + 3, r, night);
    }
  }
  for (let y = top + 27; y < bottom; y += 58) {
    for (const x of [35, width - 35]) puff(ctx, x, y, 42, night);
  }
  for (let f = 0; f < base.grid.length; f++) {
    for (let b = 0; b < colsOf(base); b++) {
      if (isOpen(base, f, b)) continue;
      const x = b * BLOCK_W + BLOCK_W / 2;
      const y = roomTop(f) + ROOM_H / 2;
      puff(ctx, x - 36, y + 4, 28, night);
      puff(ctx, x + 36, y + 4, 28, night);
      puff(ctx, x, y - 6, 40, night);
    }
    text(ctx, `${base.grid.length - f}かい`, 30, roomTop(f) + 21, { size: 18, color: '#375986', align: 'left' });
  }
}

// ---------- the whole scene ----------

/**
 * opts: t, night, reduced, mode ('play'|'edit'|'build'), selected (uid), ghost {def,f,x,y,ok,color},
 * actors [{kind:'person'|'pet', ...}], trail, ride, digTarget, hoverBlock
 */
function visible(view, x, y, w, h) {
  return x + w >= view.x && y + h >= view.y && x <= view.x + view.w && y <= view.y + view.h;
}

// The scenery behind the furniture is painted once, with a small margin for walking.
// While the camera zooms, the last picture is stretched; it is repainted sharply once the zoom rests.
const BACKDROP_MARGIN = 96;
const BACKDROP_PIXELS = 7200000;
const ZOOM_REST = 160;
const ZOOM_SPARE = 1.6;
let backdrop;
let lastScale = 0;
let zoomedAt = -Infinity;

// The deeper the rock, the harder it looks: brown soil, grey stone, dark slabs, then rainbow-tinted rock.
const STRATA = [
  null,
  { tint: '#b9c3dc', line: '#e3e9f6', flake: '#8d97b3' },
  { tint: '#8d86bb', line: '#b9b0e6', flake: '#5a5388' },
  { tint: '#c79bf0', line: '#ffd9fb', flake: '#8b6cd0' },
];

function drawStrata(ctx, area) {
  const wave = (x, y) => y + Math.sin(x / 61) * 9 + Math.sin(x / 23) * 4;
  for (let f = 0; f < FLOORS_DEEP; f++) {
    const look = STRATA[rockAt(f).tier];
    if (!look) continue;
    const y = SURF + f * PITCH + SLAB / 2;
    const deepest = f === FLOORS_DEEP - 1;
    const bottom = deepest ? area.y + area.h + 20 : y + PITCH;
    if (bottom < area.y || y > area.y + area.h + 20) continue;
    const newLayer = rockAt(f - 1).tier !== rockAt(f).tier;
    const top = new Path2D();
    for (let x = area.x - 20; x <= area.x + area.w + 20; x += 12) top.lineTo(x, newLayer ? wave(x, y) : y);
    const band = new Path2D(top);
    // The next layer's wavy edge is cut out of this one, so tints never overlap.
    const nextLayer = !deepest && rockAt(f + 1).tier !== rockAt(f).tier;
    for (let x = area.x + area.w + 20; x >= area.x - 20; x -= 12) band.lineTo(x, nextLayer ? wave(x, bottom) : bottom);
    band.closePath();
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = look.tint;
    ctx.fill(band);
    ctx.restore();
    if (newLayer) {
      ctx.strokeStyle = look.line;
      ctx.lineWidth = 5;
      ctx.stroke(top);
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 1.5;
      ctx.stroke(top);
    }
    // Flat stones only: anything shiny here would look like something to dig up.
    for (let x = Math.floor(area.x / 71) * 71; x < area.x + area.w; x += 71) {
      const n = Math.abs(Math.sin(x * 12.9 + f * 78.2) * 43758) % 1;
      ctx.globalAlpha = 0.4;
      ell(ctx, x + n * 50, y + 30 + n * (PITCH - 60), 7 + n * 9, 4 + n * 4, look.flake, null);
      ctx.globalAlpha = 1;
    }
  }
}

function backdropKey(state, base, { night, reduced }) {
  const key = [base.kind, night, reduced, ...base.grid.map((row) => row.join(','))];
  for (const room of Object.values(base.rooms)) {
    if (room) key.push(room.wall, room.light, room.floor);
  }
  // The town below the sky base changes with the time of day and the house's position.
  if (base.kind === 'sky') key.push(state.hour, state.sky.x, shopOpen(state, 'himitsu'));
  return key.join('|');
}

function drawBackdrop(ctx, state, base, t, opts) {
  const { view, night, reduced } = opts;
  const sky = base.kind === 'sky';
  const scale = Math.abs(ctx.getTransform().a);
  const now = performance.now();
  if (scale !== lastScale) zoomedAt = now;
  lastScale = scale;
  const zooming = now - zoomedAt < ZOOM_REST;
  const signature = backdropKey(state, base, opts);
  const screen = `${Math.round(view.w * scale)}x${Math.round(view.h * scale)}`;
  const dynamic = (run) => !reduced && ['stars', 'rainbow'].includes(base.rooms[run.v]?.light);

  const usable = backdrop
    && backdrop.signature === signature
    && backdrop.screen === screen
    && view.x >= backdrop.x
    && view.y >= backdrop.y
    && view.x + view.w <= backdrop.x + backdrop.w
    && view.y + view.h <= backdrop.y + backdrop.h;
  if (!usable || (backdrop.scale !== scale && !zooming)) {
    const sameScene = backdrop?.signature === signature && backdrop.screen === screen;
    const spare = zooming && sameScene ? ZOOM_SPARE : 1;
    const fullWidth = Math.ceil(view.w * scale) + BACKDROP_MARGIN * 2;
    const fullHeight = Math.ceil(view.h * scale) + BACKDROP_MARGIN * 2;
    const shrink = Math.min(1, Math.sqrt(BACKDROP_PIXELS / (fullWidth * fullHeight)));
    const width = Math.floor(fullWidth * shrink);
    const height = Math.floor(fullHeight * shrink);
    const canvas = backdrop?.canvas || document.createElement('canvas');
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const w = (fullWidth / scale) * spare;
    const h = (fullHeight / scale) * spare;
    const x = view.x + view.w / 2 - w / 2;
    const y = view.y + view.h / 2 - h / 2;
    const area = { x, y, w, h };
    const rooms = [];
    const target = canvas.getContext('2d', { alpha: false });
    const pixels = width / w;
    target.setTransform(pixels, 0, 0, pixels, -x * pixels, -y * pixels);
    if (sky) drawSkySection(target, state, base, { night, view: area });
    else {
      drawLandscape(target, area, SURF, night, 13.5 * TILE);
      drawStrata(target, area);
    }
    for (let f = 0; f < base.grid.length; f++) {
      if (!visible(area, 0, roomTop(f) - SLAB, worldWidth(base), PITCH + 14)) continue;
      for (const run of roomRuns(base, f)) {
        const left = run.b0 * BLOCK_W - 14;
        if (!visible(area, left, roomTop(f) - SLAB, (run.b1 - run.b0 + 1) * BLOCK_W + 28, PITCH + 14)) continue;
        rooms.push({ run, f });
        if (!dynamic(run)) drawRoomBack(target, base, run, f, t, opts);
      }
    }
    // A spare-sized picture never counts as sharp, so it is replaced when the zoom rests.
    backdrop = { canvas, signature, screen, scale: spare === 1 ? scale : 0, x, y, w, h, rooms };
  }
  ctx.drawImage(backdrop.canvas, backdrop.x, backdrop.y, backdrop.w, backdrop.h);
  for (const { run, f } of backdrop.rooms) {
    if (dynamic(run)) drawRoomBack(ctx, base, run, f, t, opts);
  }
  return backdrop.rooms;
}

// Cache only opaque, static designs. Lights need the actual wall for screen blending.
const staticDesigns = new Set([
  'curtain', 'bookshelf', 'shelf', 'bed', 'bed_bunk', 'bed_princess',
  'sofa', 'chair', 'plant', 'plant_big', 'hanging_plant', 'plush_bear',
  'plush_bunny', 'plush_big', 'kitchen', 'cafe_counter', 'fridge',
]);
const sprites = new Map();

function drawStaticItem(ctx, def, color, x, y, flip) {
  const scale = Math.min(3, Math.ceil(Math.abs(ctx.getTransform().a) * 2) / 2);
  const key = [def.id, color, scale, flip].join('/');
  const w = def.w * TILE;
  const h = def.h * TILE;
  const pad = 8;
  let canvas = sprites.get(key);
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.width = (w + 2 * pad) * scale;
    canvas.height = (h + 2 * pad) * scale;
    const c = canvas.getContext('2d');
    c.scale(scale, scale);
    drawItem(c, def, color, pad, pad, w, h, { flip, reduced: true });
    if (sprites.size >= 48) sprites.delete(sprites.keys().next().value);
    sprites.set(key, canvas);
  }
  ctx.drawImage(canvas, x - pad, y - pad, w + 2 * pad, h + 2 * pad);
}

// A mattress is drawn lower than one tile, so cushions and toys sink to meet it.
const MATTRESS_DROP = 13;

function dropOf(base, it) {
  if (it.y === 0 || FURNITURE[it.id].layer !== 'main') return 0;
  const onBed = base.items.some((o) => {
    const def = FURNITURE[o.id];
    return def.surface && def.tags.includes('bed') && o.f === it.f && o.y + def.h === it.y
      && it.x >= o.x && it.x < o.x + def.w;
  });
  return onBed ? MATTRESS_DROP : 0;
}

export function drawBase(ctx, state, opts) {
  const t = opts.reduced ? 0 : opts.t || 0;
  const base = opts.base || state.base;
  const view = opts.view || { x: 0, y: 0, w: worldWidth(base), h: WORLD_H };
  opts = { ...opts, view, base };
  const rooms = drawBackdrop(ctx, state, base, t, opts);
  const byLayer = (layer) => base.items.filter((it) => FURNITURE[it.id].layer === layer);
  const drawIt = (it) => {
    const def = FURNITURE[it.id];
    const px = it.x * TILE;
    const py = floorY(it.f) - (it.y + def.h) * TILE + dropOf(base, it);
    if (!visible(view, px - 32, py - 32, def.w * TILE + 64, def.h * TILE + 64)) return;
    if (def.layer === 'main' && it.y === 0) {
      const mid = px + (def.w * TILE) / 2;
      ell(ctx, mid, floorY(it.f) - 1, def.w * TILE * 0.52, 4, '#40133144', null);
      ell(ctx, mid, floorY(it.f) - 2, def.w * TILE * 0.43, 2, '#3c122b44', null);
    }
    if (staticDesigns.has(def.draw || def.id)) {
      drawStaticItem(ctx, def, it.color, px, py, it.flip);
    } else {
      drawItem(ctx, def, it.color, px, py, def.w * TILE, def.h * TILE, {
        t,
        on: it.on,
        flip: it.flip,
        reduced: opts.reduced,
        garden: state.garden[it.uid],
      });
    }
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
  byLayer('main')
    .sort((a, b) => a.y - b.y)
    .forEach(drawIt);
  byLayer('ceil').forEach(drawIt);
  for (const { run, f } of rooms) drawRoomFront(ctx, state, base, run, f, t, opts);
  // Actors: pets first so the heroine stays in front.
  for (const a of (opts.actors || []).filter((a) => a.kind === 'pet')) drawPet(ctx, a.px, a.py, 1, a.pet, a.pose);
  for (const a of (opts.actors || []).filter((a) => a.kind === 'person')) {
    drawPerson(ctx, a.px, a.py, 1, a.look, a.pose);
    if (a.bubble) drawBubble(ctx, a.px, a.py - 92, a.bubble);
  }
  if (base.kind !== 'sky') drawVeins(ctx, state, t, opts);
  if (opts.mode === 'build') drawBuildOverlay(ctx, state, base, opts, t);
  else if (base.kind !== 'sky') drawHints(ctx, state, base, t, opts);
  if (opts.goal) drawGoal(ctx, opts.goal, t);
  if (base.kind !== 'sky') drawFloorSigns(ctx, base, view);
  if (opts.ghost) drawGhost(ctx, opts.ghost, t);
}

// Rainbow veins shine through the rock from anywhere, unlike other finds: the rainbow drill cannot be made without them.
function drawVeins(ctx, state, t, opts) {
  const zoom = Math.abs(ctx.getTransform().a) / (window.devicePixelRatio || 1);
  // Seen from far away the crystals are drawn larger, so they stay visible in the overview.
  const size = Math.max(24, Math.min(50, 13 / zoom));
  for (const { f, b } of veinSpots(state)) {
    if (!visible(opts.view, b * BLOCK_W, roomTop(f), BLOCK_W, ROOM_H)) continue;
    const x = (b + 0.5) * BLOCK_W;
    const y = roomTop(f) + ROOM_H / 2 - 14;
    const beat = opts.reduced ? 0.9 : 0.85 + 0.15 * Math.sin(t * 2.4 + b);
    glow(ctx, x, y, size * 2.9 * beat, '#ff9ee0', 0.55, 'screen');
    glow(ctx, x, y, size * 2.1 * beat, '#9ff2ff', 0.7, 'screen');
    ctx.save();
    ctx.globalAlpha = 0.62;
    // Rainbow cracks running out of the middle.
    ['#ff8fa8', '#ffd36b', '#8fe8a8', '#7cc8ff', '#c7a0ff', '#ffa9dc'].forEach((color, i) => {
      const a = i * 1.047 + b;
      const r = 40 + (i % 3) * 9;
      line(ctx, x + Math.cos(a) * 18, y + Math.sin(a) * 18, x + Math.cos(a + 0.18) * r, y + Math.sin(a + 0.18) * r, color, 5);
    });
    ctx.restore();
    for (const [dx, dy, r, tilt] of [[-1.05, 0.42, 0.55, -0.5], [1.05, 0.38, 0.6, 0.45]]) {
      ctx.save();
      ctx.translate(x + dx * size * 0.75, y + dy * size);
      ctx.rotate(tilt);
      rainbowShard(ctx, 0, 0, size * r, t);
      ctx.restore();
    }
    rainbowShard(ctx, x, y, size, t);
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + (opts.reduced ? 0.6 : t * 0.7);
      sparkle(ctx, x + Math.cos(a) * size * 1.55, y + Math.sin(a) * size * 1.25, 5 + 2 * Math.sin(t * 5 + i), '#ffffff');
    }
  }
}

// The way to dig: straight down first, then sideways to the vein.
function drawGoal(ctx, goal, t) {
  const at = (f, b) => [(b + 0.5) * BLOCK_W, roomTop(f) + ROOM_H / 2 - 14];
  const [x0, y0] = at(goal.from.f, goal.from.b);
  const [x, y] = at(goal.f, goal.b);
  // Stop short of the crystals and the arrow above them.
  const endX = x === x0 ? x : x - Math.sign(x - x0) * 70;
  const endY = x === x0 ? Math.max(y0, y - 112) : y;
  ctx.save();
  ctx.setLineDash([4, 20]);
  ctx.lineDashOffset = -t * 30;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [color, width] of [['#7b3a57', 15], ['#fff3a0', 10]]) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0, endY);
    ctx.lineTo(endX, endY);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.restore();
  const hop = Math.abs(Math.sin(t * 4)) * 14;
  drawIcon(ctx, 'down', x, y - 66 - hop, 58);
}

// Which floor is which, always at the left edge of the screen.
function drawFloorSigns(ctx, base, view) {
  const zoom = Math.abs(ctx.getTransform().a) / (window.devicePixelRatio || 1);
  const k = Math.min(2.6, 1 / zoom);
  for (let f = 0; f < base.grid.length; f++) {
    const y = roomTop(f) + ROOM_H / 2;
    if (y < view.y || y > view.y + view.h) continue;
    ctx.save();
    ctx.translate(Math.max(view.x, 0) + 5 * k, y);
    ctx.scale(k, k);
    ctx.globalAlpha = 0.9;
    box(ctx, 0, -13, 44, 26, 8, '#fff4d7', '#72422c', 2);
    text(ctx, `ちか${f + 1}`, 22, 1, { size: 13, color: '#72422c' });
    ctx.restore();
  }
}

function drawHints(ctx, state, base, t, opts) {
  for (let f = 0; f < base.grid.length; f++) {
    for (let b = 0; b < colsOf(base); b++) {
      if (!visible(opts.view, b * BLOCK_W, roomTop(f), BLOCK_W, ROOM_H)) continue;
      const h = hintAt(state, f, b);
      if (!h || isVein(state, f, b)) continue;
      const cx = (b + 0.5) * BLOCK_W;
      const cy = roomTop(f) + ROOM_H / 2;
      glow(ctx, cx, cy, 40, '#ffca68', 0.55, 'screen');
      drawHintIcon(ctx, cx, cy, h, t, opts.reduced, 1);
    }
  }
}

export function drawHintIcon(ctx, cx, cy, h, t, reduced, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha * (reduced ? 0.9 : 0.85 + 0.14 * Math.sin(t * 3 + cx));
  ctx.translate(cx, cy);
  ctx.scale(1.55, 1.55);
  ctx.translate(-cx, -cy);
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
  } else if (h.kind === 'ancient') {
    drawIcon(ctx, 'coin', cx, cy, 20);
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
      if (!visible(opts.view, x - 20, y - 20, BLOCK_W + 40, ROOM_H + 40)) continue;
      const open = isOpen(base, f, b);
      if (!open && base.kind === 'sky') {
        if (skyExpandable(base, f, b)) {
          box(ctx, x + 6, y + 6, BLOCK_W - 12, ROOM_H - 12, 16, 'rgba(82,151,208,.22)', '#fff', 4);
          if (base.connectors.some((c) => c.fixed && c.top === f + 1 && Math.floor(c.x / BLOCK_TILES) === b)) {
            const cx = x + BLOCK_W / 2;
            for (const dx of [-9, 9]) line(ctx, cx + dx, y + 13, cx + dx, y + 43, '#945630', 4);
            for (let dy = 18; dy <= 38; dy += 10) line(ctx, cx - 9, y + dy, cx + 9, y + dy, '#b67440', 3);
          }
          drawIcon(ctx, 'cloudmore', x + BLOCK_W / 2, y + ROOM_H / 2 - 4, 46);
          text(ctx, `${PUFF_COST}こ`, x + BLOCK_W / 2, y + ROOM_H / 2 + 36, { size: 17, color: '#315e86' });
        }
      } else if (!open) {
        const check = canDig(state, f, b);
        if (check.ok) {
          ctx.save();
          ctx.setLineDash([8, 6]);
          box(ctx, x + 6, y + 6, BLOCK_W - 12, ROOM_H - 12, 12, 'rgba(255,255,255,.22)', '#fff', 3);
          ctx.restore();
          const h = hintAt(state, f, b);
          const vein = isVein(state, f, b);
          if (h && !vein) drawHintIcon(ctx, x + BLOCK_W / 2, y + ROOM_H / 2 - 18, h, t, opts.reduced);
          drawIcon(ctx, 'dig', x + BLOCK_W / 2, y + ROOM_H / 2 + (h ? 32 : 6), h ? 38 : 54);
        } else if (check.needTool && hintAt(state, f, b) !== undefined) {
          const near = isOpen(base, f - 1, b) || isOpen(base, f, b - 1) || isOpen(base, f, b + 1);
          if (near && !isVein(state, f, b)) drawIcon(ctx, 'lock', x + BLOCK_W / 2, y + ROOM_H / 2, 38);
        }
      } else if (base.grid[f][b] === -1) {
        box(ctx, x + 18, y + ROOM_H / 2 - 18, BLOCK_W - 36, 36, 18, 'rgba(255,250,240,.92)', '#ff9cc0', 2);
        drawIcon(ctx, 'home', x + 36, y + ROOM_H / 2 - 1, 24);
        text(ctx, 'へやに', x + BLOCK_W / 2 + 13, y + ROOM_H / 2, { size: 15, color: '#c2577f' });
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
  box(
    ctx,
    px - 2,
    py - 2,
    g.def.w * TILE + 4,
    g.def.h * TILE + 4,
    8,
    g.ok ? 'rgba(120,230,140,.18)' : 'rgba(255,110,110,.25)',
    g.ok ? '#3cc26b' : '#ff5f5f',
    3,
  );
  if (!g.ok && g.reason) {
    const w = g.reason.length * 13 + 24;
    box(ctx, px + (g.def.w * TILE) / 2 - w / 2, py - 34, w, 26, 13, '#fff', '#ff5f5f', 2);
    text(ctx, g.reason, px + (g.def.w * TILE) / 2, py - 21, { size: 12, color: '#d64545' });
  }
}

export function drawBubble(ctx, x, y, str) {
  const w = Math.max(60, Math.min(280, str.length * 14 + 28));
  box(ctx, x - w / 2, y - 30, w, 32, 14, '#fffdf7', OUT, 2);
  poly(
    ctx,
    [
      [x - 6, y + 1],
      [x + 6, y + 1],
      [x, y + 9],
    ],
    '#fffdf7',
    null,
  );
  text(ctx, str, x, y - 14, { size: 13, color: '#5b4033' });
}

export function tileFromWorld(wx, wy) {
  const f = Math.floor((wy - SURF) / PITCH);
  const tx = Math.floor(wx / TILE);
  const ty = Math.floor((floorY(f) - wy) / TILE);
  return { f, tx, ty, inRoom: wy >= roomTop(f) && wy <= floorY(f) };
}
