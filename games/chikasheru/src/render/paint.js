// Small drawing helpers shared by every picture. Soft outlines and rounded shapes keep one style.

export const OUT = '#5b4033';
export const TILE = 48;

const shades = new Map();

export function gradient(ctx, x, y, dx, dy, ...colors) {
  const g = ctx.createLinearGradient(x, y, x + dx, y + dy);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

function model(ctx, fill, stroke, y, h) {
  if (!stroke || h < 7 || typeof fill !== 'string' || !/^#[\da-f]{6}$/i.test(fill)) return fill;
  return gradient(ctx, 0, y, 0, h, shade(fill, 0.14), shade(fill, -0.12));
}

export function shade(hex, amt) {
  const key = hex + ':' + amt;
  if (shades.has(key)) return shades.get(key);
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  const result = `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
  shades.set(key, result);
  return result;
}

// Fills an SVG path string. Paths are cached because the same silhouettes are drawn every frame.
const silhouettes = new Map();

export function shape(ctx, d, fill, stroke = OUT, width = 1.8) {
  let path = silhouettes.get(d);
  if (!path) {
    path = new Path2D(d);
    if (silhouettes.size < 600) silhouettes.set(d, path);
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(path);
  }
  if (stroke) {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
}

export function rr(ctx, x, y, w, h, r = 6) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function paint(ctx, fill, stroke = OUT, lw = 2) {
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

export function box(ctx, x, y, w, h, r, fill, stroke = OUT, lw = 2) {
  rr(ctx, x, y, w, h, r);
  paint(ctx, model(ctx, fill, stroke, y, h), stroke, lw);
}

export function circ(ctx, cx, cy, r, fill, stroke = OUT, lw = 2) {
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(0.1, r), 0, Math.PI * 2);
  paint(ctx, model(ctx, fill, stroke, cy - r, r * 2), stroke, lw);
}

export function ell(ctx, cx, cy, rx, ry, fill, stroke = OUT, lw = 2) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  paint(ctx, model(ctx, fill, stroke, cy - ry, ry * 2), stroke, lw);
}

export function line(ctx, x1, y1, x2, y2, color = OUT, lw = 2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.stroke();
}

export function poly(ctx, pts, fill, stroke = OUT, lw = 2) {
  ctx.beginPath();
  let low = Infinity;
  let high = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    low = Math.min(low, y);
    high = Math.max(high, y);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
  paint(ctx, model(ctx, fill, stroke, low, high - low), stroke, lw);
}

export function heart(ctx, cx, cy, s, fill, stroke = OUT, lw = 1.5) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.9);
  ctx.bezierCurveTo(cx - s * 1.4, cy - s * 0.1, cx - s * 0.6, cy - s * 1.2, cx, cy - s * 0.4);
  ctx.bezierCurveTo(cx + s * 0.6, cy - s * 1.2, cx + s * 1.4, cy - s * 0.1, cx, cy + s * 0.9);
  ctx.closePath();
  paint(ctx, fill, stroke, lw);
}

export function star(ctx, cx, cy, r, fill, stroke = OUT, lw = 1.5, points = 5, inner = 0.48) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 ? r * inner : r;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.closePath();
  paint(ctx, fill, stroke, lw);
}

export function sparkle(ctx, cx, cy, r, color = '#fff') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.fill();
  ctx.restore();
}

export function glow(ctx, cx, cy, r, color, alpha = 0.5, blend = null) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, color);
  // Canvas normalizes CSS colors (including hsl and rgba) to hex or rgba.
  ctx.save();
  ctx.fillStyle = color;
  const css = ctx.fillStyle;
  const clear = css.startsWith('#') ? css + '00' : css.replace(/,[^,]+\)$/, ',0)');
  g.addColorStop(1, clear);
  if (blend) ctx.globalCompositeOperation = blend;
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function text(ctx, str, x, y, { size = 16, color = OUT, align = 'center', weight = 800, stroke = null, base = 'middle' } = {}) {
  ctx.font = `${weight} ${size}px "Hiragino Maru Gothic ProN", "Yu Gothic UI", "Meiryo", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  if (stroke) {
    ctx.lineWidth = Math.max(3, size / 4);
    ctx.strokeStyle = stroke;
    ctx.lineJoin = 'round';
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function hueColor(t, s = 85, l = 72) {
  return `hsl(${Math.floor(t) % 360} ${s}% ${l}%)`;
}

// Treasure / item icon used in lists, pop-ups and the dig mini-game.
export function gemIcon(ctx, cx, cy, r, color, t = 0) {
  const fill = color === 'rainbow' ? hueColor(t * 60) : color;
  poly(ctx, [[cx, cy - r], [cx + r * 0.85, cy - r * 0.25], [cx + r * 0.55, cy + r], [cx - r * 0.55, cy + r], [cx - r * 0.85, cy - r * 0.25]], fill, OUT, 1.6);
  poly(ctx, [[cx, cy - r], [cx + r * 0.35, cy - r * 0.25], [cx, cy + r], [cx - r * 0.35, cy - r * 0.25]], shade(fill.startsWith('#') ? fill : '#c9b4ff', 0.35), null);
  sparkle(ctx, cx - r * 0.3, cy - r * 0.35, r * 0.28);
}
