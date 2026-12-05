import { distance } from "./common.js";
import { tileAt, lineClear } from "../stage.js";

export function visibleEnemies(s, a) {
  return s.actors.filter(
    (b) => b.role !== a.role && b.status === "active" && canSee(s, a, b),
  );
}

export function canSee(s, a, b) {
  const d = distance(a, b);
  let range = a.role === "hunter" ? s.config.vision : 7;
  if (a.role === "hunter" && s.mode === "hunter" && s.difficulty === 0)
    range = 7.5;
  if (a.type === "search" && a.role === "hunter") range += 2;
  if (a.type === "speed" && a.role === "hunter") range -= 1.7;
  if (a.role === "runner" && b.type === "stealth") range = 3.8;
  if (a.role === "hunter" && tileAt(s.stage, b.x, b.y) === 3) range = 1.7;
  if (d > range || !lineClear(s.stage, a, b)) return false;
  for (const smoke of s.smoke)
    if (
      smoke.until > s.time &&
      (distance(b, smoke) < smoke.radius ||
        segmentNear(a, b, smoke) < smoke.radius)
    )
      return d < 0.8;
  return true;
}

function segmentNear(a, b, p) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    t = Math.max(
      0,
      Math.min(
        1,
        ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1),
      ),
    );
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
}

export function remember(s, a, seen) {
  a.memory = a.memory.filter(
    (m) => s.time - m.time < (a.role === "hunter" ? 7 : 4),
  );
  for (const b of seen) {
    const m = { id: b.id, x: b.x, y: b.y, vx: b.vx, vy: b.vy, time: s.time };
    const i = a.memory.findIndex((m) => m.id === b.id);
    if (i < 0) a.memory.push(m);
    else a.memory[i] = m;
    if (a.role === "hunter") b.seen = true;
  }
}
