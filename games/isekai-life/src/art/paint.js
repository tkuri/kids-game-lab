// Small canvas helpers shared by the art modules. Every function takes the
// context explicitly, so sprites can be painted into cache canvases too.

export const TAU = Math.PI * 2;

// Mix a #rrggbb color toward black (amount < 0) or white (amount > 0).
export function shade(hex, amount) {
  const value = hex.replace('#', '').slice(0, 6);
  const target = amount < 0 ? 0 : 255;
  const t = Math.abs(amount);
  const channel = (index) => {
    const c = parseInt(value.slice(index, index + 2), 16);
    return Math.round(c + (target - c) * t).toString(16).padStart(2, '0');
  };
  return `#${channel(0)}${channel(2)}${channel(4)}`;
}

export function fillShape(ctx, draw, fill, stroke, width = 1) {
  ctx.beginPath();
  draw();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function oval(ctx, x, y, rx, ry, fill, stroke, width) {
  fillShape(ctx, () => ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU), fill, stroke, width);
}

export function poly(ctx, points, fill, stroke, width) {
  fillShape(ctx, () => {
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
  }, fill, stroke, width);
}

export function stroke(ctx, points, color, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

export function roundBox(ctx, x, y, w, h, r, fill, line, width) {
  fillShape(ctx, () => ctx.roundRect(x, y, w, h, r), fill, line, width);
}

export function starPoints(cx, cy, outer, inner = outer * .45, spikes = 5) {
  return Array.from({ length: spikes * 2 }, (_, i) => {
    const angle = -Math.PI / 2 + i * Math.PI / spikes;
    const radius = i % 2 ? inner : outer;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
  });
}

// A four-point twinkle used for sparkles on gems, gates and the chest.
export function sparkle(ctx, x, y, size, color = '#fffbe0') {
  poly(ctx, [[x, y - size], [x + size * .25, y - size * .25], [x + size, y], [x + size * .25, y + size * .25], [x, y + size], [x - size * .25, y + size * .25], [x - size, y], [x - size * .25, y - size * .25]], color);
}
