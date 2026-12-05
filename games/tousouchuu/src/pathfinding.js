import { walkable, lineClear } from "./stage.js";
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
/** A*, separate hunter map; waypoints are smoothed only through traversable space. */
export function findPath(stage, from, to, role = "runner") {
  const start = { x: Math.floor(from.x), y: Math.floor(from.y) },
    end = { x: Math.floor(to.x), y: Math.floor(to.y) };
  if (!walkable(stage, end.x + 0.5, end.y + 0.5, role)) return [];
  if (lineClear(stage, from, to, role)) return [{ x: to.x, y: to.y }];
  const key = (p) => p.y * stage.width + p.x,
    sk = key(start),
    ek = key(end),
    open = [sk],
    came = new Map(),
    g = new Map([[sk, 0]]),
    f = new Map([[sk, distance(start, end)]]),
    closed = new Set();
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++)
      if (f.get(open[i]) < f.get(open[bi])) bi = i;
    const current = open.splice(bi, 1)[0];
    if (current === ek) {
      const raw = [{ x: to.x, y: to.y }];
      let at = current;
      while (at !== sk) {
        raw.push({
          x: (at % stage.width) + 0.5,
          y: Math.floor(at / stage.width) + 0.5,
        });
        at = came.get(at);
      }
      raw.reverse();
      const result = [];
      let anchor = from;
      for (let i = 0; i < raw.length;) {
        let j = i;
        while (j + 1 < raw.length && lineClear(stage, anchor, raw[j + 1], role))
          j++;
        result.push(raw[j]);
        anchor = raw[j];
        i = j + 1;
      }
      return result;
    }
    closed.add(current);
    const cx = current % stage.width,
      cy = Math.floor(current / stage.width);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = cx + dx,
        y = cy + dy,
        k = y * stage.width + x;
      if (!walkable(stage, x + 0.5, y + 0.5, role) || closed.has(k)) continue;
      const tentative = g.get(current) + 1;
      if (tentative < (g.get(k) ?? Infinity)) {
        came.set(k, current);
        g.set(k, tentative);
        f.set(k, tentative + distance({ x, y }, end));
        if (!open.includes(k)) open.push(k);
      }
    }
  }
  return [];
}
