// Small drawing helpers shared by every picture. Soft outlines and rounded shapes keep one style.

export const OUT = '#5b4033';
export const TILE = 48;

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt))));
  const r = ch((n >> 16) & 255);
  const g = ch((n >> 8) & 255);
  const b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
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
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

export function box(ctx, x, y, w, h, r, fill, stroke = OUT, lw = 2) {
  rr(ctx, x, y, w, h, r);
  paint(ctx, fill, stroke, lw);
}

export function circ(ctx, cx, cy, r, fill, stroke = OUT, lw = 2) {
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(0.1, r), 0, Math.PI * 2);
  paint(ctx, fill, stroke, lw);
}

export function ell(ctx, cx, cy, rx, ry, fill, stroke = OUT, lw = 2) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  paint(ctx, fill, stroke, lw);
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
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  paint(ctx, fill, stroke, lw);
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

export function glow(ctx, cx, cy, r, color, alpha = 0.5) {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save();
  ctx.globalAlpha = alpha;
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
