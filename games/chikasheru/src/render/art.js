// Turns the child's drawing (a list of steps, see sim/art.js) into a picture.
// The same steps always give the same picture, so the paint bucket never leaks after a reload.
import { ART_COLORS } from '../data/own-shop.js';
import { ART_SIZE, decodePoints } from '../sim/art.js';
import { box, circ, ell, heart, line, poly, shape, star, OUT } from './paint.js';

// Twice as fine as the drawing grid, so a big shop still looks sharp.
export const ART_SCALE = 2;
const WOOD = '#b9774a';

// ---------- templates (したがき) ----------
const BASE_ART = {
  house(c) {
    box(c, 52, 128, 280, 188, 6, '#ffe9c4', OUT, 5);
    poly(c, [[20, 138], [80, 40], [304, 40], [364, 138]], '#f27a72', OUT, 5);
    box(c, 156, 206, 74, 110, 8, WOOD, OUT, 5);
    circ(c, 216, 264, 5, '#ffd84a', OUT, 2);
    for (const x of [76, 256]) {
      box(c, x, 178, 56, 60, 6, '#bdeaff', OUT, 5);
      line(c, x + 28, 180, x + 28, 236, OUT, 4);
    }
  },
  tent(c) {
    box(c, 56, 150, 272, 166, 4, '#fff4d9', OUT, 5);
    for (let i = 0; i < 6; i++) {
      poly(c, [[192 + (i - 3) * 26, 34], [192 + (i - 2) * 26, 34], [192 + (i - 2) * 56, 150], [192 + (i - 3) * 56, 150]], i % 2 ? '#ffffff' : '#ff8aa8', OUT, 4);
      c.beginPath();
      c.arc(192 + (i - 2.5) * 56, 150, 28, 0, Math.PI);
      c.fillStyle = i % 2 ? '#ffffff' : '#ff8aa8';
      c.fill();
      c.strokeStyle = OUT;
      c.lineWidth = 4;
      c.stroke();
    }
    box(c, 80, 236, 224, 26, 5, WOOD, OUT, 5);
    line(c, 192, 34, 192, 10, OUT, 5);
    poly(c, [[192, 8], [228, 18], [192, 28]], '#ffd84a', OUT, 4);
  },
  castle(c) {
    box(c, 84, 138, 216, 178, 2, '#e9e4f7', OUT, 5);
    for (let x = 84; x < 290; x += 54) box(c, x, 112, 34, 32, 2, '#e9e4f7', OUT, 5);
    for (const x of [30, 278]) {
      box(c, x, 122, 76, 194, 2, '#d6cdf0', OUT, 5);
      poly(c, [[x - 10, 124], [x + 38, 28], [x + 86, 124]], '#8f7be0', OUT, 5);
      box(c, x + 24, 166, 28, 42, 14, '#5b4b9c', OUT, 4);
    }
    shape(c, 'M150 314 L150 246 Q192 186 234 246 L234 314Z', WOOD, OUT, 5);
    line(c, 192, 222, 192, 312, OUT, 4);
  },
};

// ---------- stamps ----------
// Each stamp fits a 100 × 100 box centred on (0, 0).
const STAMP_ART = {
  heart: (c, color, edge) => heart(c, 0, 0, 42, color, edge, 5),
  star: (c, color, edge) => star(c, 0, 3, 48, color, edge, 5),
  flower(c, color, edge) {
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4 - Math.PI / 2;
      circ(c, Math.cos(a) * 26, Math.sin(a) * 26, 20, color, edge, 5);
    }
    circ(c, 0, 0, 15, '#ffd84a', edge, 4);
  },
  window(c, color, edge) {
    box(c, -42, -42, 84, 84, 10, color, edge, 5);
    box(c, -30, -30, 60, 60, 5, '#c9f0ff', edge, 4);
    line(c, 0, -30, 0, 30, edge, 4);
    line(c, -30, 0, 30, 0, edge, 4);
  },
  door(c, color, edge) {
    shape(c, 'M-30 48 L-30 -20 Q0 -66 30 -20 L30 48Z', color, edge, 5);
    circ(c, 18, 8, 5, '#ffd84a', edge, 3);
  },
  ribbon(c, color, edge) {
    poly(c, [[-4, 0], [-44, -28], [-44, 28]], color, edge, 5);
    poly(c, [[4, 0], [44, -28], [44, 28]], color, edge, 5);
    circ(c, 0, 0, 13, color, edge, 5);
  },
  eye(c, color) {
    ell(c, 0, 0, 27, 42, '#ffffff', OUT, 5);
    ell(c, 0, 6, 18, 28, color, null);
    circ(c, -6, -8, 8, '#ffffff', null);
  },
  smile(c, color, edge) {
    circ(c, 0, 0, 44, color, edge, 5);
    for (const x of [-15, 15]) ell(c, x, -9, 5, 9, edge, null);
    shape(c, 'M-21 11 Q0 37 21 11', null, edge, 5);
  },
  cloud(c, color, edge) {
    const lobes = [[-26, 8, 18], [-4, -10, 24], [24, 6, 20], [0, 12, 20]];
    for (const [x, y, r] of lobes) circ(c, x, y, r, null, edge, 9);
    for (const [x, y, r] of lobes) circ(c, x, y, r, color, null);
  },
};

export function drawStamp(c, id, color, x, y, w) {
  c.save();
  c.translate(x, y);
  c.scale(w / 100, w / 100);
  STAMP_ART[id]?.(c, color, color === '#000000' || color === '#303279' ? '#8f8fb0' : OUT);
  c.restore();
}

// ---------- pen and eraser ----------
// Curves run through the middle of neighbouring points, which hides the coarse grid.
export function strokePath(c, points) {
  c.beginPath();
  c.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    c.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  const last = points.at(-1);
  // The tiny extra step makes a single tap leave a round dot.
  c.lineTo(last.x + 0.01, last.y);
}

export function drawStroke(c, points, width, color) {
  if (!points.length) return;
  c.save();
  // Erasing leaves the paper see-through, so the town shows behind the shop.
  if (!color) c.globalCompositeOperation = 'destination-out';
  c.strokeStyle = color || '#000000';
  c.lineWidth = width;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  strokePath(c, points);
  c.stroke();
  c.restore();
}

// ---------- paint bucket ----------
function bucket(c, x0, y0, hex) {
  const { width: w, height: h } = c.canvas;
  const image = c.getImageData(0, 0, w, h);
  const px = image.data;
  const start = (Math.min(h - 1, y0 * ART_SCALE) * w + Math.min(w - 1, x0 * ART_SCALE)) * 4;
  const [r0, g0, b0, a0] = px.slice(start, start + 4);
  const n = parseInt(hex.slice(1), 16);
  const paint = [n >> 16, (n >> 8) & 255, n & 255];
  const same = (i) => {
    const da = Math.abs(px[i + 3] - a0);
    // Colour means nothing where the paper is empty.
    if (a0 < 8) return da < 110;
    return da < 110 && Math.abs(px[i] - r0) + Math.abs(px[i + 1] - g0) + Math.abs(px[i + 2] - b0) < 120;
  };
  const inside = new Uint8Array(w * h);
  const stack = [start / 4];
  while (stack.length) {
    let p = stack.pop();
    const row = p - (p % w);
    while (p > row && !inside[p - 1] && same((p - 1) * 4)) p--;
    let above = false;
    let below = false;
    for (; p < row + w && !inside[p] && same(p * 4); p++) {
      inside[p] = 1;
      const up = p - w;
      const down = p + w;
      const upOk = up >= 0 && !inside[up] && same(up * 4);
      const downOk = down < w * h && !inside[down] && same(down * 4);
      if (upOk && !above) stack.push(up);
      if (downOk && !below) stack.push(down);
      above = upOk;
      below = downOk;
    }
  }
  for (let p = 0; p < inside.length; p++) {
    const i = p * 4;
    if (inside[p]) {
      px[i] = paint[0];
      px[i + 1] = paint[1];
      px[i + 2] = paint[2];
      px[i + 3] = 255;
      continue;
    }
    // Slide the paint under the soft edge of a line, or a pale ring would remain.
    const alpha = px[i + 3] / 255;
    if (alpha === 1 || !(inside[p - 1] || inside[p + 1] || inside[p - w] || inside[p + w])) continue;
    for (let k = 0; k < 3; k++) px[i + k] = px[i + k] * alpha + paint[k] * (1 - alpha);
    px[i + 3] = 255;
  }
  c.putImageData(image, 0, 0);
}

// Draws one step. The context is scaled so that one unit is one grid step.
export function applyOp(c, op) {
  if (op.t === 'base') BASE_ART[op.s]?.(c);
  if (op.t === 'pen') drawStroke(c, decodePoints(op.p), op.w, ART_COLORS[op.c]);
  if (op.t === 'erase') drawStroke(c, decodePoints(op.p), op.w, null);
  if (op.t === 'stamp') drawStamp(c, op.s, ART_COLORS[op.c], op.x, op.y, op.w);
  if (op.t === 'fill') bucket(c, op.x, op.y, ART_COLORS[op.c]);
}

export function artCanvas(kind) {
  const { w, h } = ART_SIZE[kind];
  const canvas = document.createElement('canvas');
  canvas.width = w * ART_SCALE;
  canvas.height = h * ART_SCALE;
  canvas.getContext('2d', { willReadFrequently: true }).scale(ART_SCALE, ART_SCALE);
  return canvas;
}

export function paintArt(canvas, ops) {
  const c = canvas.getContext('2d');
  const { width, height } = canvas;
  c.clearRect(0, 0, width, height);
  for (const op of ops) applyOp(c, op);
}

// The part that has paint on it.
function paintedPart(canvas) {
  const { width: w, height: h } = canvas;
  const px = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  let [x0, y0, x1, y1] = [w, h, -1, -1];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] < 24) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      y1 = y;
    }
  }
  return x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// A finished drawing is an unchanging object, so it is painted once and then reused.
// Empty paper is cut off: goods then stand on the ground instead of floating above it.
const pictures = new WeakMap();
let pictureCount = 0;

function picture(art, kind) {
  let found = pictures.get(art);
  if (!found) {
    const full = artCanvas(kind);
    paintArt(full, art.ops);
    const part = paintedPart(full);
    const canvas = document.createElement('canvas');
    canvas.width = part.w;
    canvas.height = part.h;
    canvas.getContext('2d').drawImage(full, -part.x, -part.y);
    found = { canvas, id: ++pictureCount };
    pictures.set(art, found);
  }
  return found;
}

export const artId = (art, kind) => picture(art, kind).id;

// Draws the picture inside a box, standing on its bottom edge. `stretch` fills the box completely.
export function drawArt(ctx, art, kind, x, y, w, h, { stretch = false } = {}) {
  const { canvas } = picture(art, kind);
  const k = Math.min(w / canvas.width, h / canvas.height);
  const dw = stretch ? w : canvas.width * k;
  const dh = stretch ? h : canvas.height * k;
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, x + (w - dw) / 2, y + h - dh, dw, dh);
  ctx.restore();
}

// The whole drawing as a small picture for buttons and lists.
export function artThumb(art, kind, w, h) {
  const canvas = document.createElement('canvas');
  const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  canvas.className = 'art-thumb';
  canvas.style.cssText = `width:${w}px;height:${h}px`;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  drawArt(ctx, art, kind, 3, 3, w - 6, h - 6);
  return canvas;
}

export function templateThumb(id, w = 120, h = 100) {
  return artThumb({ v: 1, ops: id ? [{ t: 'base', s: id }] : [] }, 'shop', w, h);
}

// Kept here so the editor can show a stamp on its button.
export function stampThumb(id, color, size = 40) {
  const canvas = document.createElement('canvas');
  canvas.width = size * 2;
  canvas.height = size * 2;
  canvas.style.cssText = `width:${size}px;height:${size}px`;
  const c = canvas.getContext('2d');
  c.scale(2, 2);
  drawStamp(c, id, color, size / 2, size / 2, size * 0.92);
  return canvas;
}
