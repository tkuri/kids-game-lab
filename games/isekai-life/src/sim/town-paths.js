import { PLACES } from '../data/content.js';
import { WORLD_W, WORLD_H } from './land.js';

const cellKey = (x, y) => `${x},${y}`;
const cache = new WeakMap();

// Navigation follows the same footprints as the town renderer, including rotated water.
export function townObstacles(state, homes = []) {
  const blocked = new Set();
  function rectangle(x, y, w, h) {
    for (let row = Math.floor(y); row < Math.ceil(y + h); row++) {
      for (let col = Math.floor(x); col < Math.ceil(x + w); col++) blocked.add(cellKey(col, row));
    }
  }
  for (const place of PLACES) {
    if (!['gate', 'sign'].includes(place.type)) rectangle(place.x, place.y, 2, 2);
  }
  rectangle(13, 7, 2, 1);
  const homeWidth = state.jobs + state.adventures >= 6 ? 3 : 2;
  for (const home of homes) rectangle(...home, homeWidth, 2);
  for (const building of state.buildings) {
    if (['path', 'bridge', 'flower'].includes(building.recipe)) continue;
    const w = building.rotation % 2 ? building.h : building.w;
    const h = building.rotation % 2 ? building.w : building.h;
    rectangle(8 + building.x, 10 + building.y, w, h);
  }
  rectangle(0, 26, 13, 2);
  rectangle(15, 26, WORLD_W - 15, 2);
  return blocked;
}

export function gridRoute(blocked, from, to) {
  const free = (x, y) => x >= 0 && y >= 0 && x < WORLD_W && y < WORLD_H && !blocked.has(cellKey(x, y));
  const distance = (point, target) => Math.abs(point[0] + .5 - target[0]) + Math.abs(point[1] + .5 - target[1]);
  const cells = [];
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) if (free(x, y)) cells.push([x, y]);
  }
  const start = cells.sort((a, b) => distance(a, from) - distance(b, from))[0];
  if (!start) return [];
  const queue = [start];
  const previous = new Map([[cellKey(...start), null]]);
  let closest = start;
  for (const point of queue) {
    if (distance(point, to) < distance(closest, to)) closest = point;
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const next = [point[0] + dx, point[1] + dy];
      const id = cellKey(...next);
      if (!free(...next) || previous.has(id)) continue;
      previous.set(id, point);
      queue.push(next);
    }
  }
  // An enclosed destination resolves to the nearest reachable doorstep, never a straight shortcut.
  const route = [];
  for (let point = closest; point; point = previous.get(cellKey(...point))) route.unshift(point.map((n) => n + .5));
  return route;
}

export function townRoute(state, homes, from, to) {
  let entry = cache.get(state.buildings);
  const layout = JSON.stringify([homes, state.jobs + state.adventures >= 6]);
  if (!entry || entry.layout !== layout) {
    const blocked = townObstacles(state, homes);
    // Keep every stop on the plaza's connected network. Sealed courtyards must not
    // become the next journey's start after an unreachable facility visit.
    const reachable = new Set(['12,8']);
    const queue = [[12, 8]];
    for (const [x, y] of queue) {
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const id = cellKey(nx, ny);
        if (nx < 0 || ny < 0 || nx >= WORLD_W || ny >= WORLD_H || blocked.has(id) || reachable.has(id)) continue;
        reachable.add(id);
        queue.push([nx, ny]);
      }
    }
    for (let y = 0; y < WORLD_H; y++) {
      for (let x = 0; x < WORLD_W; x++) if (!reachable.has(cellKey(x, y))) blocked.add(cellKey(x, y));
    }
    entry = { blocked, routes: new Map(), layout };
    cache.set(state.buildings, entry);
  }
  const id = JSON.stringify([from, to]);
  if (!entry.routes.has(id)) {
    const endpoints = [from, to].map((target) => {
      let nearest = [12.5, 8.5];
      let best = Infinity;
      for (let y = 0; y < WORLD_H; y++) {
        for (let x = 0; x < WORLD_W; x++) {
          const distance = Math.abs(x + .5 - target[0]) + Math.abs(y + .5 - target[1]);
          if (entry.blocked.has(cellKey(x, y)) || distance >= best) continue;
          nearest = [x + .5, y + .5];
          best = distance;
        }
      }
      return nearest;
    });
    entry.routes.set(id, gridRoute(entry.blocked, ...endpoints));
    if (entry.routes.size > 128) entry.routes.delete(entry.routes.keys().next().value);
  }
  return entry.routes.get(id);
}

export function routePosition(route, fraction) {
  const progress = Math.max(0, Math.min(1, fraction)) * Math.max(0, route.length - 1);
  const index = Math.floor(progress);
  const start = route[index] || [1.5, 1.5];
  const end = route[Math.min(index + 1, route.length - 1)] || start;
  return { x: start[0] + (end[0] - start[0]) * (progress - index), y: start[1] + (end[1] - start[1]) * (progress - index) };
}
