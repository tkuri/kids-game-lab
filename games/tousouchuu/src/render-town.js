// The residential stage: baked ground plus depth-sorted buildings and plants.
import {
  TILE,
  Y,
  SKEW,
  INK,
  TAU,
  LEAF_TONES,
  project,
  hash,
  makeCanvas,
  box,
  oval,
  poly,
  line,
  gradient,
  glow,
  label,
  foliage,
} from "./render-paint.js";
import { drawStreetProps, drawLamp } from "./render-art.js";

export const GROUND_MARGIN = 160;
export const LAWN = "#5fa654";
const STONES = ["#e3cbc3", "#ddc0ba", "#ead6c8", "#d6bbbc", "#e7cdbd", "#dcc6c8"];
const TILE_H = TILE * Y;
const WALL = 76;

// After this transform one unit is one tile, so ground art is drawn in map coordinates.
const toTiles = (ctx) =>
  ctx.transform(TILE, 0, SKEW * TILE, TILE_H, 0, 0);

function drawPaving(ctx, stage) {
  ctx.fillStyle = "#a88f9c";
  ctx.fillRect(1, 1, stage.width - 2, stage.height - 2);
  let n = 1;
  for (let row = 2; row < (stage.height - 1) * 2; row++) {
    let x = 1 - hash(row * 3.1) * 0.5;
    while (x < stage.width - 1) {
      const w = 0.36 + hash(n) * 0.42;
      const left = Math.max(1, x);
      const right = Math.min(stage.width - 1, x + w);
      x += w;
      n++;
      if (right - left < 0.08) continue;
      const y = row / 2;
      box(ctx, left + 0.018, y + 0.022, right - left - 0.036, 0.456, STONES[Math.floor(hash(n * 1.7) * STONES.length)], 0.07);
      // A thin lit edge and an occasional chip keep the stones from looking printed.
      ctx.fillStyle = "#fff5e855";
      ctx.fillRect(left + 0.06, y + 0.045, right - left - 0.12, 0.035);
      if (hash(n * 4.3) > 0.86) {
        ctx.fillStyle = "#8c728333";
        ctx.fillRect(left + 0.1, y + 0.25, 0.12, 0.03);
      }
    }
  }
}

// Stone rings mark the fountain as the middle of the town.
function drawPlaza(ctx, solid) {
  const cx = solid.x + solid.w / 2;
  const cy = solid.y + solid.h / 2;
  const rings = [
    [3.1, 2.78, "#b9a0b4"],
    [2.74, 2.36, "#f0dccb"],
    [2.32, 1.94, "#cfb3bd"],
    [1.9, 1.2, "#f0dccb"],
  ];
  for (const [outer, inner, color] of rings) {
    const count = Math.round(outer * 11);
    for (let i = 0; i < count; i++) {
      const from = (i / count) * TAU + 0.012;
      const to = ((i + 1) / count) * TAU - 0.012;
      ctx.beginPath();
      ctx.arc(cx, cy, outer, from, to);
      ctx.arc(cx, cy, inner, to, from, true);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      if (i % 3 === 0) {
        ctx.fillStyle = "#7d5f7a18";
        ctx.fill();
      }
    }
  }
}

function drawLawn(ctx, x, y, w, h, seed) {
  ctx.fillStyle = LAWN;
  ctx.fillRect(x, y, w, h);
  const count = Math.round(w * h * 9);
  for (let i = 0; i < count; i++) {
    const px = x + hash(seed + i * 3) * w;
    const py = y + hash(seed + i * 3 + 1) * h;
    const size = 0.05 + hash(seed + i * 3 + 2) * 0.09;
    oval(ctx, px, py, size, size * 0.6, i % 3 ? "#72b95c" : "#4c9250");
  }
}

function drawGrassTile(ctx, x, y) {
  // Ragged tufts spill over the paving instead of ending in a hard square.
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * TAU;
    const px = x + 0.5 + Math.max(-0.5, Math.min(0.5, Math.cos(angle) * 0.75));
    const py = y + 0.5 + Math.max(-0.5, Math.min(0.5, Math.sin(angle) * 0.75));
    oval(ctx, px, py, 0.1 + hash(x * 31 + y * 17 + i) * 0.08, 0.12, "#4b9148");
  }
  ctx.fillStyle = "#4b9148";
  ctx.fillRect(x, y, 1, 1);
}

function drawGap(ctx, stage, x, y) {
  // Children crawl through here: a sandy path with chevrons along the way out.
  const vertical = stage.grid[y][x - 1] === 1 && stage.grid[y][x + 1] === 1;
  ctx.save();
  ctx.translate(x + 0.5, y + 0.5);
  if (vertical) ctx.rotate(Math.PI / 2);
  box(ctx, -0.62, -0.42, 1.24, 0.84, "#c89b62", 0.2);
  box(ctx, -0.58, -0.37, 1.16, 0.74, "#eccb8b", 0.18);
  for (const at of [-0.3, 0.02, 0.34]) {
    line(ctx, [[at - 0.1, -0.2], [at + 0.08, 0], [at - 0.1, 0.2]], "#ffffff", 0.09);
    line(ctx, [[at - 0.1, -0.2], [at + 0.08, 0], [at - 0.1, 0.2]], "#3aa66a", 0.055);
  }
  ctx.restore();
}

function drawFootprint(ctx, solid) {
  const { x, y, w, h } = solid;
  if (solid.kind === "house") {
    // Sun comes from the upper left, so every building shades the street to its right.
    poly(ctx, [[x + w, y + 0.2], [x + w + 0.75, y + 0.75], [x + w + 0.75, y + h + 0.42], [x + 0.35, y + h + 0.42], [x, y + h]], "#4b356333");
    box(ctx, x - 0.14, y - 0.14, w + 0.28, h + 0.3, "#8d7d92", 0.1);
    box(ctx, x - 0.1, y - 0.12, w + 0.2, h + 0.22, "#d9cbd0", 0.08);
  } else if (solid.kind === "tree") {
    oval(ctx, x + 0.72, y + 0.75, 0.86, 0.66, "#4b356330");
    oval(ctx, x + 0.5, y + 0.6, 0.58, 0.5, "#93808f");
    oval(ctx, x + 0.5, y + 0.57, 0.52, 0.44, "#e5d5cf");
    oval(ctx, x + 0.5, y + 0.57, 0.42, 0.34, "#6f5140");
    oval(ctx, x + 0.5, y + 0.55, 0.39, 0.3, "#5ea052");
  } else if (solid.kind === "hedge") {
    box(ctx, x + 0.12, y + 0.15, w + 0.18, h + 0.12, "#4b35632e", 0.2);
  }
}

// Trees and bushes beyond the walls close the town off without a hard map edge.
function drawOutskirts(ctx, stage) {
  const crowd = [];
  for (let i = 0; i < stage.width + 6; i += 1.25) {
    crowd.push([i - 3, -0.5 - hash(i) * 0.9]);
    crowd.push([i - 3, stage.height + 2.6 + hash(i * 2) * 0.8]);
  }
  for (let i = 0; i < stage.height; i += 1.2) {
    crowd.push([-1.4 - hash(i * 5) * 0.8, i]);
    crowd.push([stage.width + 0.9 + hash(i * 7) * 0.8, i]);
  }
  crowd.sort((a, b) => a[1] - b[1]);
  crowd.forEach(([x, y], i) => {
    const at = project(x, y);
    foliage(
      ctx,
      [
        [at.x - 17, at.y - 18, 19, 0.3],
        [at.x + 17, at.y - 20, 20, 0.35],
        [at.x, at.y - 38, 23, 0.75],
      ],
      i % 9 === 4 ? LEAF_TONES.blossom : LEAF_TONES.tree,
      i,
      0.6,
    );
  });
}

export function lampPositions(stage) {
  return stage.solids
    .filter((o) => o.kind === "house")
    .map((o) => ({ x: o.x + o.w + 0.05, y: o.y + o.h + 0.1 }));
}

export function makeGround(stage, scale) {
  const width = (stage.width + stage.height * SKEW) * TILE + GROUND_MARGIN * 2;
  const height = stage.height * TILE_H + GROUND_MARGIN * 2;
  const { canvas, ctx } = makeCanvas(width, height, scale);
  ctx.fillStyle = LAWN;
  ctx.fillRect(0, 0, width, height);
  ctx.translate(GROUND_MARGIN, GROUND_MARGIN);
  ctx.save();
  toTiles(ctx);
  drawLawn(ctx, -4, -4, stage.width + 8, stage.height + 8, 5);
  drawPaving(ctx, stage);
  for (const o of stage.solids) if (o.kind === "fountain") drawPlaza(ctx, o);
  for (let y = 1; y < stage.height - 1; y++) {
    for (let x = 1; x < stage.width - 1; x++) {
      if (stage.grid[y][x] === 3) drawGrassTile(ctx, x, y);
    }
  }
  for (const o of stage.solids) drawFootprint(ctx, o);
  for (let y = 1; y < stage.height - 1; y++) {
    for (let x = 1; x < stage.width - 1; x++) {
      if (stage.grid[y][x] === 2) drawGap(ctx, stage, x, y);
    }
  }
  ctx.restore();
  // Warm window and lamp light pools on the stones.
  for (const o of stage.solids) {
    if (o.kind !== "house") continue;
    const at = project(o.x + o.w / 2, o.y + o.h + 0.35);
    glow(ctx, at.x, at.y, o.w * 30, 34, "#ffd98a99");
  }
  for (const lamp of lampPositions(stage)) {
    const at = project(lamp.x, lamp.y);
    glow(ctx, at.x, at.y, 88, 46, "#ffe49aa8");
  }
  // Fallen petals and leaves break up the open streets.
  for (let i = 0; i < 420; i++) {
    const x = 1 + hash(i * 2.3) * (stage.width - 2);
    const y = 1 + hash(i * 5.9) * (stage.height - 2);
    if (stage.grid[Math.floor(y)][Math.floor(x)] !== 0) continue;
    const at = project(x, y);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(hash(i) * TAU);
    oval(ctx, 0, 0, 3.2, 1.6, ["#f7a9c0", "#8cc56a", "#f4c96f"][i % 3]);
    ctx.restore();
  }
  drawOutskirts(ctx, stage);
  return canvas;
}

const HOUSES = [
  { wall: ["#fff0cf", "#f3cf9d"], side: "#d4a37c", roof: ["#7fb4e6", "#4a80c4", "#34609f"], trim: "#e2566a", sign: "パンや" },
  { wall: ["#ffeedd", "#f4c8ad"], side: "#d2977f", roof: ["#ff9d7c", "#e0614f", "#b2453f"], trim: "#3a9ec7", sign: "おはな" },
  { wall: ["#eef4ff", "#bcd3ee"], side: "#94a9d0", roof: ["#b39be8", "#8064c4", "#60489e"], trim: "#8d64c6", sign: "カフェ" },
  { wall: ["#fff1ea", "#f3c3bf"], side: "#cd9299", roof: ["#79d2b6", "#38a18c", "#28796f"], trim: "#f08a4b", sign: "おみせ" },
];

function litWindow(ctx, x, y, w, h, trim = "#fff8e6") {
  box(ctx, x - 3, y - 3, w + 6, h + 6, trim, 4, INK, 2);
  box(ctx, x, y, w, h, gradient(ctx, 0, y, 0, y + h, "#fff3b4", "#ffc561"), 2);
  poly(ctx, [[x + 3, y + h - 2], [x + w * 0.45, y + 2], [x + w * 0.68, y + 2], [x + w * 0.26, y + h - 2]], "#ffffff70");
  line(ctx, [[x + w / 2, y], [x + w / 2, y + h]], trim, 2.5);
  line(ctx, [[x, y + h * 0.5], [x + w, y + h * 0.5]], trim, 2);
}

function flowerBox(ctx, x, y, w, seed) {
  box(ctx, x, y, w, 7, "#a7684c", 2, INK, 1.5);
  for (let i = 0; i < w / 4.5; i++) {
    const px = x + 3 + i * 4.4;
    oval(ctx, px, y - 1, 3.2, 2.8, "#3f8f4c");
    oval(ctx, px, y - 3 - hash(seed + i) * 2, 2.3, 2.3, ["#ff7fa6", "#ffe07a", "#ffffff"][(i + seed) % 3]);
  }
}

function door(ctx, x, h, color) {
  box(ctx, x - 3, h - 49, 36, 49, "#fff8e6", [16, 16, 0, 0], INK, 2);
  box(ctx, x, h - 46, 30, 46, gradient(ctx, x, 0, x + 30, 0, color, "#6b4350"), [14, 14, 0, 0]);
  box(ctx, x + 6, h - 40, 18, 16, "#ffe08a", [8, 8, 2, 2], INK, 1.5);
  line(ctx, [[x + 7, h - 17], [x + 23, h - 17]], "#00000026", 2);
  oval(ctx, x + 25, h - 20, 2, 2, "#ffe28b");
  box(ctx, x - 6, h - 4, 42, 6, "#cdbfc6", 2, INK, 1.5);
}

function awning(ctx, x, y, w, color) {
  const count = Math.round(w / 12);
  const step = w / count;
  poly(ctx, [[x + 5, y], [x + w - 5, y], [x + w + 4, y + 17], [x - 4, y + 17]], "#fff7e8", INK, 2);
  for (let i = 0; i < count; i++) {
    const top = x + 5 + (i * (w - 10)) / count;
    const low = x - 4 + (i * (w + 8)) / count;
    const fill = i % 2 ? "#fff7e8" : color;
    poly(ctx, [[top, y + 1], [top + (w - 10) / count, y + 1], [low + (w + 8) / count, y + 17], [low, y + 17]], fill);
    ctx.beginPath();
    ctx.arc(low + (w + 8) / count / 2, y + 17, step / 2 + 0.6, 0, Math.PI);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = "#2f315077";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  poly(ctx, [[x + 5, y], [x + w - 5, y], [x + w - 3, y + 5], [x + 3, y + 5]], "#ffffff55");
}

function signBoard(ctx, x, y, w, value, color) {
  box(ctx, x, y + 2, w, 21, "#2f315055", 7);
  box(ctx, x, y, w, 21, gradient(ctx, 0, y, 0, y + 21, "#9a6550", "#744659"), 7, INK, 2);
  box(ctx, x + 3, y + 3, w - 6, 15, null, 5, color, 1.5);
  label(ctx, value, x + w / 2, y + 15.5, "#fff3c4", 13, "#472c3f");
}

function wallTexture(ctx, w, seed) {
  // Stone foot, sparse exposed bricks and a soft shade below the eaves.
  box(ctx, 0, WALL - 13, w, 13, "#b6a2ad");
  for (let i = 0; i < w / 20; i++) {
    box(ctx, i * 20 + 1, WALL - 12, 18, 10, i % 2 ? "#cbbac0" : "#bfabb5", 2);
  }
  for (let i = 0; i < w / 22; i++) {
    const bx = hash(seed + i * 2) * (w - 16);
    const by = 12 + hash(seed + i * 2 + 1) * (WALL - 34);
    box(ctx, bx, by, 11, 5, "#a86f5a2e", 1.5);
  }
  ctx.fillStyle = gradient(ctx, 0, 0, 0, 20, "#4b356377", "#4b356300");
  ctx.fillRect(0, 0, w, 20);
}

function drawWalls(ctx, o, look, gable) {
  const w = o.w * TILE;
  const h = o.h * TILE_H;
  const sk = o.h * SKEW * TILE;
  const side = [[0, 0], [sk, h], [sk, h - WALL], [0, -WALL]];
  if (gable) side.splice(3, 0, [sk / 2, h / 2 - WALL - gable]);
  poly(ctx, side, gradient(ctx, 0, 0, sk, 0, look.side, "#8f6f8a"), INK, 2);
  // Side window, foreshortened with the wall.
  ctx.save();
  ctx.transform(sk / h, 1, 0, 1, 0, -WALL);
  box(ctx, h * 0.38, 22, h * 0.24, 26, "#ffd579", 2, INK, 1.5);
  ctx.restore();
  ctx.save();
  ctx.translate(sk, h - WALL);
  box(ctx, 0, 0, w, WALL, gradient(ctx, 0, 0, 0, WALL, ...look.wall), 0, INK, 2.5);
  wallTexture(ctx, w, o.x * 7 + o.y);
  ctx.restore();
  return { w, h, sk };
}

function drawHome(ctx, o, look) {
  const rise = 46;
  const { w, h, sk } = drawWalls(ctx, o, look, rise);
  const mid = sk + w / 2;
  door(ctx, mid - 15, h, look.trim);
  for (const x of [sk + 20, sk + w - 50]) {
    litWindow(ctx, x, h - 52, 30, 25);
    flowerBox(ctx, x - 4, h - 23, 38, o.x + o.y);
  }
  if (o.w > 4) {
    litWindow(ctx, sk + 72, h - 50, 22, 22);
    litWindow(ctx, sk + w - 94, h - 50, 22, 22);
  }
  const ridge = h / 2 - WALL - rise;
  poly(ctx, [[-9, -WALL - 1], [w + 6, -WALL - 1], [w + sk / 2 + 7, ridge], [sk / 2 - 9, ridge]], look.roof[2], INK, 2.5);
  // Tiles are laid on the front slope in its own (across, down) coordinates.
  const slope = h - WALL + 7 - ridge;
  const lean = (sk / 2) / slope;
  ctx.save();
  ctx.transform(1, 0, lean, 1, sk / 2 - 9, ridge);
  const span = w + 17;
  box(ctx, 0, 0, span, slope + 6, look.roof[2], 3, INK, 2.5);
  ctx.beginPath();
  ctx.rect(0, 0, span, slope);
  ctx.clip();
  const rows = Math.ceil(slope / 13);
  for (let row = rows; row >= 0; row--) {
    for (let col = -1; col < span / 15 + 1; col++) {
      const x = col * 15 + (row % 2) * 7.5;
      const y = row * 13 - 4;
      const tone = hash(row * 13 + col * 7 + o.x);
      box(ctx, x + 0.5, y, 14.2, 18, look.roof[2], [0, 0, 7, 7]);
      box(ctx, x + 0.5, y, 14.2, 16, tone > 0.8 ? look.roof[0] : look.roof[1], [0, 0, 7, 7]);
      box(ctx, x + 3, y + 5, 4, 7, "#ffffff24", 2);
    }
  }
  ctx.fillStyle = gradient(ctx, 0, 0, span * 0.5, slope, "#fff6c84a", "#ffffff00", "#3b2a6533");
  ctx.fillRect(0, 0, span, slope);
  ctx.restore();
  line(ctx, [[sk / 2 - 9, ridge], [sk - 9, h - WALL + 9]], INK, 7);
  line(ctx, [[sk / 2 - 9, ridge], [sk - 9, h - WALL + 9]], "#fff2dc", 3.5);
  box(ctx, sk / 2 - 13, ridge - 5, w + 24, 9, look.roof[0], 4, INK, 2);
  // Chimney
  const cx = w * 0.76 + sk * 0.5;
  box(ctx, cx, ridge - 20, 22, 34, gradient(ctx, cx, 0, cx + 22, 0, "#e9b8a2", "#b67f80"), 2, INK, 2);
  box(ctx, cx - 3, ridge - 25, 28, 8, "#f8e6d4", 3, INK, 2);
  // Dormer window sits on the front slope.
  const dx = w * 0.3 + sk * 0.72;
  const dy = ridge + slope * 0.32;
  poly(ctx, [[dx, dy + 34], [dx, dy + 12], [dx + 19, dy - 5], [dx + 38, dy + 12], [dx + 38, dy + 34]], look.wall[0], INK, 2);
  litWindow(ctx, dx + 11, dy + 14, 16, 15);
  line(ctx, [[dx - 5, dy + 15], [dx + 19, dy - 7], [dx + 43, dy + 15]], INK, 8);
  line(ctx, [[dx - 5, dy + 15], [dx + 19, dy - 7], [dx + 43, dy + 15]], look.roof[0], 4.5);
  signBoard(ctx, mid - 33, h - WALL + 5, 66, look.sign, look.trim);
}

function drawShop(ctx, o, look) {
  const { w, h, sk } = drawWalls(ctx, o, look, 0);
  // Display window with goods, then the door to its right.
  const shopW = w * 0.52;
  const left = sk + 16;
  box(ctx, left - 4, h - 47, shopW + 8, 39, "#fff8e6", 4, INK, 2);
  box(ctx, left, h - 43, shopW, 31, gradient(ctx, 0, h - 43, 0, h - 12, "#fff6c8", "#ffc460"), 2);
  for (let i = 0; i < shopW / 16 - 1; i++) {
    const gx = left + 11 + i * 16;
    const color = ["#e98b4e", "#f6d26b", "#ef7f9a", "#7dbb6b"][(i + o.color) % 4];
    oval(ctx, gx, h - 17, 6, 5, color, "#7a4b4b", 1.3);
    oval(ctx, gx - 2, h - 19, 2, 1.2, "#ffffff90");
  }
  poly(ctx, [[left + 8, h - 13], [left + 28, h - 42], [left + 40, h - 42], [left + 20, h - 13]], "#ffffff5c");
  door(ctx, sk + w - 58, h, look.trim);
  awning(ctx, left - 6, h - 61, shopW + 12, look.trim);
  // Flat roof terrace enclosed by a parapet.
  const top = -WALL - 12;
  poly(ctx, [[-5, top], [w + 5, top], [w + sk + 5, h + top], [sk - 5, h + top]], look.roof[0], INK, 2.5);
  poly(ctx, [[6, top + 8], [w - 4, top + 8], [w + sk - 7, h + top - 7], [sk + 7, h + top - 7]], gradient(ctx, 0, top, 0, h + top, "#c8b6c4", "#e9dad6"), "#2f315066", 1.5);
  ctx.save();
  ctx.transform(1, 0, sk / h, 1, 0, top);
  for (let i = 1; i < 5; i++) line(ctx, [[10, (h * i) / 5], [w - 8, (h * i) / 5]], "#94809438", 1.5);
  for (let i = 1; i < w / 34; i++) line(ctx, [[i * 34, 10], [i * 34, h - 9]], "#94809438", 1.5);
  ctx.restore();
  // Rooftop garden, parasol and air conditioner.
  const roofAt = (u, v) => [u * w + v * sk, v * h + top];
  for (const [u, v] of [[0.1, 0.3], [0.13, 0.72]]) {
    const [x, y] = roofAt(u, v);
    box(ctx, x - 13, y - 5, 30, 12, "#b5735a", 3, INK, 1.8);
    foliage(ctx, [[x - 5, y - 9, 8, 0.5], [x + 8, y - 10, 9, 0.6], [x + 1, y - 16, 8, 0.9]], LEAF_TONES.tree, o.x + v * 10);
  }
  const [px, py] = roofAt(0.48, 0.62);
  oval(ctx, px + 7, py + 4, 27, 10, "#4b356333");
  box(ctx, px - 1.5, py - 38, 3, 40, "#fff3dd", 1, INK, 1.2);
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(px, py - 50);
    ctx.ellipse(px, py - 32, 32, 13, 0, (i / 8) * TAU, ((i + 1) / 8) * TAU);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? "#fff7e8" : look.trim;
    ctx.fill();
  }
  ctx.beginPath();
  ctx.moveTo(px - 32, py - 32);
  ctx.quadraticCurveTo(px - 12, py - 44, px, py - 50);
  ctx.quadraticCurveTo(px + 12, py - 44, px + 32, py - 32);
  ctx.ellipse(px, py - 32, 32, 13, 0, 0, Math.PI);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  const [ax, ay] = roofAt(0.84, 0.4);
  box(ctx, ax - 17, ay - 20, 36, 28, "#dfe6ee", 4, INK, 2);
  oval(ctx, ax - 3, ay - 6, 10, 10, "#8c9bb2", INK, 1.5);
  line(ctx, [[ax - 10, ay - 6], [ax + 4, ay - 6]], "#dfe6ee", 2);
  line(ctx, [[ax - 3, ay - 13], [ax - 3, ay + 1]], "#dfe6ee", 2);
  // The front parapet carries the shop sign.
  box(ctx, sk - 6, h + top - 1, w + 12, 16, gradient(ctx, 0, h + top, 0, h + top + 16, look.roof[0], look.roof[1]), 3, INK, 2.5);
  box(ctx, sk - 3, h + top + 1, w + 6, 3, "#ffffff55", 1);
  signBoard(ctx, sk + w * 0.29 - 26, h + top - 5, 80, look.sign, look.trim);
}

export function drawHouse(ctx, o) {
  const look = HOUSES[o.color];
  const at = project(o.x, o.y);
  const w = o.w * TILE;
  const h = o.h * TILE_H;
  const sk = o.h * SKEW * TILE;
  ctx.save();
  ctx.translate(at.x, at.y);
  if ((o.x + o.y) % 2) drawShop(ctx, o, look);
  else drawHome(ctx, o, look);
  drawStreetProps(ctx, sk + 6, h + 3, 3);
  drawStreetProps(ctx, sk + w - 27, h + 2, (o.x + o.y * 3) % 3);
  drawLamp(ctx, sk + w + 2, h + 4);
  ctx.restore();
}

// Hedge pieces join their neighbours; exposed sides get their own shaded clumps.
export function drawHedge(ctx, links, seed) {
  const height = 34;
  const x0 = links.w ? 0 : 0.1;
  const x1 = links.e ? 1 : 0.9;
  const y0 = links.n ? 0 : 0.14;
  const y1 = links.s ? 1 : 0.88;
  const at = (x, y, z) => {
    const p = project(x, y);
    return [p.x, p.y - z];
  };
  // Stone planter
  if (!links.w) {
    poly(ctx, [at(x0 - 0.03, y0, 0), at(x0 - 0.03, y1, 0), at(x0 - 0.03, y1, 13), at(x0 - 0.03, y0, 13)], "#8f7f95", INK, 1.5);
  }
  if (!links.s) {
    const [left, base] = at(x0 - 0.03, y1, 0);
    const [right] = at(x1 + 0.03, y1, 0);
    box(ctx, left, base - 13, right - left, 13, "#cfc0c9", 1, INK, 1.5);
    box(ctx, left, base - 13, right - left, 4, "#efe3e2", 1);
    for (let i = 1; i < 3; i++) {
      const px = left + ((right - left) * i) / 3;
      line(ctx, [[px, base - 8], [px, base - 1]], "#8f7f9599", 1.5);
    }
  }
  const blobs = [];
  const across = 4;
  const joinedAcross = (i) => (i === 0 && links.w) || (i === across - 1 && links.e);
  for (let i = 0; i < across; i++) {
    const x = x0 + 0.12 + ((x1 - x0 - 0.24) * i) / (across - 1);
    if (!links.s) {
      blobs.push([...at(x, y1 - 0.06, 19), 8.5, 0.15, joinedAcross(i)]);
      blobs.push([...at(x, y1 - 0.08, 30), 8.5, 0.34, joinedAcross(i)]);
    }
    for (let j = 0; j < 4; j++) {
      const y = y0 + 0.12 + ((y1 - y0 - 0.2) * j) / 3;
      const bump = hash(seed * 5 + i * 3 + j) * 4;
      blobs.push([...at(x, y, height + 4 + bump), 8.6, 0.72 + hash(seed + i + j * 4) * 0.2, joinedAcross(i) || (j === 0 && links.n)]);
    }
  }
  if (!links.w) {
    for (let j = 0; j < 3; j++) {
      blobs.unshift([...at(x0 + 0.1, y0 + 0.14 + j * 0.3, 21), 8.5, 0.2]);
    }
  }
  foliage(ctx, blobs, LEAF_TONES.hedge, seed + 3, 0.95);
  if (seed % 3 === 1) {
    for (let i = 0; i < 4; i++) {
      const [fx, fy] = at(x0 + 0.15 + hash(seed + i) * 0.65, y0 + 0.2 + hash(seed * 2 + i) * 0.6, height + 7);
      for (let p = 0; p < 5; p++) {
        oval(ctx, fx + Math.cos((p / 5) * TAU) * 2.6, fy + Math.sin((p / 5) * TAU) * 2.3, 2, 2, "#ffc6d9");
      }
      oval(ctx, fx, fy, 1.5, 1.5, "#ffe27c");
    }
  }
}

export function drawTree(ctx, o) {
  const at = project(o.x + 0.5, o.y + 0.72);
  const tones = [LEAF_TONES.tree, LEAF_TONES.blossom, LEAF_TONES.tree, LEAF_TONES.amber][(o.x + o.y) % 4];
  const { x, y } = at;
  ctx.beginPath();
  ctx.moveTo(x - 11, y + 2);
  ctx.quadraticCurveTo(x - 5, y - 20, x - 7, y - 58);
  ctx.lineTo(x + 8, y - 58);
  ctx.quadraticCurveTo(x + 6, y - 20, x + 13, y + 2);
  ctx.quadraticCurveTo(x + 1, y + 6, x - 11, y + 2);
  ctx.fillStyle = gradient(ctx, x - 9, 0, x + 12, 0, "#b98056", "#7a4d49");
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  line(ctx, [[x - 2, y - 12], [x - 1, y - 34]], "#6d444466", 2);
  foliage(
    ctx,
    [
      [x - 28, y - 58, 18, 0.18],
      [x + 28, y - 58, 18, 0.12],
      [x, y - 54, 21, 0.14],
      [x - 32, y - 78, 18, 0.55],
      [x + 32, y - 78, 18, 0.4],
      [x, y - 78, 24, 0.5],
      [x - 19, y - 99, 20, 0.86],
      [x + 18, y - 98, 19, 0.7],
      [x - 1, y - 110, 18, 0.98],
    ],
    tones,
    o.x + o.y * 3,
    1.15,
  );
}

export function drawFountainBase(ctx, o) {
  const { x, y } = project(o.x + o.w / 2, o.y + o.h / 2);
  oval(ctx, x + 9, y + 24, 97, 55, "#4b356333");
  oval(ctx, x, y + 16, 93, 53, "#a593a8", INK, 2.5);
  oval(ctx, x, y + 4, 93, 53, "#f2e4dc", INK, 2.5);
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * TAU;
    line(ctx, [[x + Math.cos(angle) * 78, y + 4 + Math.sin(angle) * 44], [x + Math.cos(angle) * 91, y + 4 + Math.sin(angle) * 51.5]], "#a593a8aa", 1.5);
  }
  oval(ctx, x, y + 5, 77, 43, "#3d6f9c", INK, 2);
  const g = ctx.createRadialGradient(x - 14, y, 6, x, y + 8, 78);
  g.addColorStop(0, "#c9fbff");
  g.addColorStop(0.35, "#63d8ee");
  g.addColorStop(1, "#2a93cf");
  ctx.beginPath();
  ctx.ellipse(x, y + 9, 74, 38, 0, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
}

export function drawFountainWater(ctx, o, time) {
  const { x, y } = project(o.x + o.w / 2, o.y + o.h / 2);
  // Ripples
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const t = (time * 0.45 + i / 3) % 1;
    ctx.beginPath();
    ctx.ellipse(x, y + 9, 24 + t * 44, 11 + t * 23, 0, 0, TAU);
    ctx.strokeStyle = `rgba(240,255,255,${0.75 * (1 - t)})`;
    ctx.stroke();
  }
  // Two stone tiers
  box(ctx, x - 9, y - 24, 18, 32, gradient(ctx, x - 9, 0, x + 9, 0, "#fff4ea", "#b9a6b8"), 4, INK, 2);
  oval(ctx, x, y - 23, 31, 12, "#d9c8cf", INK, 2);
  oval(ctx, x, y - 26, 28, 9, "#6fdcf0");
  box(ctx, x - 5, y - 46, 10, 20, "#efe1df", 3, INK, 1.8);
  oval(ctx, x, y - 46, 13, 5, "#d9c8cf", INK, 1.8);
  // Jets
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * TAU + 0.2;
    const dx = Math.cos(angle) * 50;
    const dy = Math.sin(angle) * 24;
    const lift = 84 + Math.sin(time * 5 + i * 1.7) * 4;
    ctx.beginPath();
    ctx.moveTo(x, y - 48);
    ctx.quadraticCurveTo(x + dx * 0.55, y - lift, x + dx, y + 8 + dy);
    ctx.strokeStyle = "#bff2ffcc";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();
    const t = (time * 1.5 + i * 0.37) % 1;
    oval(ctx, x + dx, y + 8 + dy, 3 + t * 6, 1.5 + t * 3, `rgba(255,255,255,${0.8 * (1 - t)})`);
  }
  for (let i = 0; i < 10; i++) {
    const t = (time * 0.9 + i * 0.21) % 1;
    const side = Math.sin(i * 2.4) * 17;
    oval(ctx, x + side * t * 1.6, y - 60 - Math.sin(t * Math.PI) * 27, 2.2, 2.6, "#f4feff");
  }
}

// Standing blades drawn in depth order, so children really disappear into the grass.
export function drawTallGrass(ctx, seed) {
  const tones = ["#2f7a44", "#3f9349", "#58ab4c", "#7ec552", "#a9dc62"];
  for (let i = 0; i < 46; i++) {
    const layer = Math.floor(i / 10);
    const x = 2 + hash(seed * 50 + i) * 58;
    const h = 17 + hash(seed * 90 + i) * 15 - layer * 1.5;
    const bend = (hash(seed * 70 + i) - 0.4) * 13;
    const base = 38 + layer * 0.7;
    ctx.beginPath();
    ctx.moveTo(x - 2.6, base);
    ctx.quadraticCurveTo(x - 1.5 + bend * 0.2, base - h * 0.6, x + bend, base - h);
    ctx.quadraticCurveTo(x + 2 + bend * 0.3, base - h * 0.5, x + 2.6, base);
    ctx.closePath();
    ctx.fillStyle = tones[Math.min(4, layer)];
    ctx.fill();
  }
  if (seed % 2) {
    for (let i = 0; i < 2; i++) {
      const x = 14 + hash(seed + i * 9) * 34;
      const y = 13 + hash(seed * 3 + i) * 8;
      for (let p = 0; p < 5; p++) {
        oval(ctx, x + Math.cos((p / 5) * TAU) * 2.8, y + Math.sin((p / 5) * TAU) * 2.8, 2.1, 2.1, i ? "#fff" : "#ffd1e2");
      }
      oval(ctx, x, y, 1.7, 1.7, "#ffd95e");
    }
  }
}

/** Creates every static drawable with its depth and screen bounds for culling. */
export function makeScenery(stage, scale) {
  const scenery = [];
  const add = (depth, x, y, w, h, extra) =>
    scenery.push({ depth, x, y, w, h, ...extra });
  const hedges = new Map();
  const grasses = [0, 1, 2, 3].map((seed) => {
    const { canvas, ctx } = makeCanvas(62, 44, scale);
    drawTallGrass(ctx, seed);
    return canvas;
  });
  const isHedge = new Set();
  for (const o of stage.solids) {
    if (o.kind !== "hedge") continue;
    for (let y = o.y; y < o.y + o.h; y++) {
      for (let x = o.x; x < o.x + o.w; x++) {
        if (stage.grid[y][x] === 1) isHedge.add(`${x},${y}`);
      }
    }
  }
  // The town wall uses the same hedge. The south side stays low to keep the street visible.
  for (let x = 0; x < stage.width; x++) isHedge.add(`${x},0`);
  for (let y = 0; y < stage.height; y++) {
    isHedge.add(`0,${y}`);
    isHedge.add(`${stage.width - 1},${y}`);
  }
  for (const key of isHedge) {
    const [x, y] = key.split(",").map(Number);
    const links = {
      n: isHedge.has(`${x},${y - 1}`),
      s: isHedge.has(`${x},${y + 1}`),
      w: isHedge.has(`${x - 1},${y}`),
      e: isHedge.has(`${x + 1},${y}`),
    };
    const seed = (x * 5 + y * 3) % 4;
    const id = `${+links.n}${+links.s}${+links.w}${+links.e}${seed}`;
    if (!hedges.has(id)) {
      const { canvas, ctx } = makeCanvas(110, 120, scale);
      ctx.translate(20, 62);
      drawHedge(ctx, links, seed + 1);
      hedges.set(id, canvas);
    }
    const at = project(x, y);
    const image = hedges.get(id);
    add(y + 0.9, at.x - 20, at.y - 62, 110, 120, { image });
  }
  for (let y = 0; y < stage.height; y++) {
    for (let x = 0; x < stage.width; x++) {
      if (stage.grid[y][x] !== 3) continue;
      for (const row of [0.52, 1]) {
        const at = project(x, y + row);
        const image = grasses[(x * 3 + y * 5 + (row === 1 ? 1 : 0)) % 4];
        add(y + row, at.x - 3, at.y - 41, 62, 44, { image, sway: x * 0.7 + y });
      }
    }
  }
  for (const d of stage.decor) {
    const { canvas, ctx } = makeCanvas(80, 70, scale);
    ctx.translate(40, 56);
    drawStreetProps(ctx, 0, 0, d.kind === "flowers" ? 3 : 2);
    const at = project(d.x, d.y);
    add(d.y, at.x - 40, at.y - 56, 80, 70, { image: canvas });
  }
  for (const o of stage.solids) {
    if (o.kind === "hedge") continue;
    const at = project(o.x, o.y);
    const w = (o.w + o.h * SKEW) * TILE + 160;
    const h = o.h * TILE_H + 190;
    const { canvas, ctx } = makeCanvas(w, h, scale);
    ctx.translate(70 - at.x, 150 - at.y);
    const place = { image: canvas };
    if (o.kind === "house") {
      drawHouse(ctx, o);
      place.cover = {
        left: at.x - 10,
        right: at.x + (o.w + o.h * SKEW) * TILE + 10,
        top: at.y - WALL - 20,
        bottom: at.y + o.h * TILE_H,
      };
    } else if (o.kind === "fountain") {
      drawFountainBase(ctx, o);
      place.after = (target, time) => drawFountainWater(target, o, time);
    } else {
      drawTree(ctx, o);
      const tree = project(o.x + 0.5, o.y + 0.72);
      place.cover = { left: tree.x - 45, right: tree.x + 45, top: tree.y - 125, bottom: tree.y };
    }
    add(o.y + o.h - (o.kind === "fountain" ? 0.3 : 0), at.x - 70, at.y - 150, w, h, place);
  }
  return scenery;
}
