// Shared projection and paint helpers for every canvas drawing in this game.
export const TILE = 56;
export const Y = 0.76;
export const SKEW = 0.2;
export const INK = "#2f3150";
export const FONT = '"Hiragino Maru Gothic ProN","Meiryo",sans-serif';
export const TAU = Math.PI * 2;

export const project = (x, y) => ({
  x: (x + y * SKEW) * TILE,
  y: y * TILE * Y,
});

// Stable pseudo-random value in 0..1. Scenery must look the same on every visit.
export function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function makeCanvas(width, height, scale = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(width * scale);
  canvas.height = Math.ceil(height * scale);
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  return { canvas, ctx };
}

function finish(ctx, fill, stroke, width) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

export function box(ctx, x, y, w, h, fill, radius = 0, stroke = null, width = 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  finish(ctx, fill, stroke, width);
}

export function oval(ctx, x, y, rx, ry, fill, stroke = null, width = 2) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  finish(ctx, fill, stroke, width);
}

export function poly(ctx, points, fill, stroke = null, width = 2) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  finish(ctx, fill, stroke, width);
}

export function line(ctx, points, color, width = 2) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function gradient(ctx, x0, y0, x1, y1, ...colors) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  return g;
}

export function glow(ctx, x, y, rx, ry, color, alpha = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, color);
  g.addColorStop(1, `${color.slice(0, 7)}00`);
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = g;
  ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
  ctx.restore();
}

export function label(ctx, value, x, y, color = "#fff", size = 13, edge = "#203346cc") {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, size * 0.2);
  ctx.strokeStyle = edge;
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}

// Overlapping leaf clumps share one outline, so foliage reads as a single soft mass.
// blobs: [x, y, radius, light 0..1, joined]. Joined blobs touch a neighbour and get no outline.
export function foliage(ctx, blobs, tones, seed = 1, density = 1) {
  for (const [x, y, r, , joined] of blobs) if (!joined) oval(ctx, x, y, r + 2, r + 2, tones.edge);
  for (const [x, y, r, light] of blobs) {
    oval(ctx, x, y, r, r, light > 0.66 ? tones.mid : light > 0.33 ? tones.base : tones.dark);
  }
  let n = seed * 97;
  for (const [x, y, r, light] of blobs) {
    const count = Math.round(r * 1.5 * density);
    for (let i = 0; i < count; i++) {
      const angle = hash(n++) * TAU;
      const reach = Math.sqrt(hash(n++)) * r;
      const lx = Math.cos(angle) * reach;
      const ly = Math.sin(angle) * reach;
      // Leaves facing the upper-left sun are brighter.
      const lit = light + (-lx * 0.35 - ly) / r / 2.4 + (hash(n++) - 0.5) * 0.35;
      const color =
        lit > 1 ? tones.shine : lit > 0.7 ? tones.light : lit > 0.4 ? tones.mid : lit > 0.12 ? tones.base : tones.dark;
      ctx.save();
      ctx.translate(x + lx, y + ly);
      ctx.rotate(hash(n++) * TAU);
      oval(ctx, 0, 0, 3.4, 1.9, color);
      ctx.restore();
    }
  }
}

export const LEAF_TONES = {
  hedge: { edge: "#1f4b3c", dark: "#276845", base: "#35834a", mid: "#4fa24d", light: "#7cc455", shine: "#b5e36b" },
  tree: { edge: "#21503c", dark: "#2b7549", base: "#3b914c", mid: "#5cb04f", light: "#92d058", shine: "#cdee7c" },
  blossom: { edge: "#8c4368", dark: "#c0608e", base: "#dd7ea7", mid: "#f29fbd", light: "#ffc1d2", shine: "#ffe6ea" },
  amber: { edge: "#7d4a2d", dark: "#b86a35", base: "#d98a3c", mid: "#f0a946", light: "#ffc95f", shine: "#ffe79a" },
};
