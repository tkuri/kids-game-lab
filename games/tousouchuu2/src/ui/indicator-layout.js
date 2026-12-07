// Place badges near their edge direction while keeping faces and controls separate.
export function placeBadge(point, verticalEdge, width, height, zones, occupied) {
  const radius = 29;
  const candidates = [];
  for (let lane = 0; lane < 3; lane++) {
    for (let step = -12; step <= 12; step++) {
      const inward = lane * 62;
      const x = verticalEdge ? point.x + (point.x < width / 2 ? inward : -inward) : point.x + step * 62;
      const y = verticalEdge ? point.y + step * 62 : point.y + (point.y < height / 2 ? inward : -inward);
      if (x < radius || x > width - radius || y < radius || y > height - radius) continue;
      const overlaps = zones.some(
        (rect) =>
          x + radius > rect.left - 4 &&
          x - radius < rect.right + 4 &&
          y + radius > rect.top - 4 &&
          y - radius < rect.bottom + 4,
      );
      if (overlaps || occupied.some((other) => Math.hypot(other.x - x, other.y - y) < 60)) continue;
      candidates.push({ x, y, cost: Math.hypot(x - point.x, y - point.y) + lane * 20 });
    }
  }
  candidates.sort((a, b) => a.cost - b.cost);
  return candidates[0] ?? point;
}
