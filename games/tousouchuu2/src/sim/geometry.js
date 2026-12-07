export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const angleDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export function normalized(x, y) {
  const length = Math.hypot(x, y);
  return length > 0 ? { x: x / length, y: y / length } : { x: 0, y: 0 };
}

// Signed distance to the actual rounded outline, rather than its bounding box.
export function shapeDistance(x, y, shape) {
  if (shape.shape === "circle") return Math.hypot(x - shape.x, y - shape.y) - shape.radius;
  const r = shape.corner ?? 0;
  const dx = Math.abs(x - shape.x) - shape.width / 2 + r;
  const dy = Math.abs(y - shape.y) - shape.height / 2 + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function segmentCircle(a, b, x, y, radius) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(a.x + dx * t - x, a.y + dy * t - y) <= radius;
}

function segmentBox(a, b, x, y, halfWidth, halfHeight) {
  let low = 0;
  let high = 1;
  for (const [start, delta, min, max] of [
    [a.x, b.x - a.x, x - halfWidth, x + halfWidth],
    [a.y, b.y - a.y, y - halfHeight, y + halfHeight],
  ]) {
    if (Math.abs(delta) < 1e-10) {
      if (start < min || start > max) return false;
      continue;
    }
    const t1 = (min - start) / delta;
    const t2 = (max - start) / delta;
    low = Math.max(low, Math.min(t1, t2));
    high = Math.min(high, Math.max(t1, t2));
    if (low > high) return false;
  }
  return true;
}

export function segmentHits(a, b, shape, padding = 0) {
  if (shape.shape === "circle") return segmentCircle(a, b, shape.x, shape.y, shape.radius + padding);
  const corner = shape.corner ?? 0;
  const hx = shape.width / 2 - corner;
  const hy = shape.height / 2 - corner;
  const r = corner + padding;
  if (segmentBox(a, b, shape.x, shape.y, hx + r, hy)) return true;
  if (segmentBox(a, b, shape.x, shape.y, hx, hy + r)) return true;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      if (segmentCircle(a, b, shape.x + sx * hx, shape.y + sy * hy, r)) return true;
    }
  }
  return false;
}
