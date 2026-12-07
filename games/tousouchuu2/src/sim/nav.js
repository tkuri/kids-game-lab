import { distance, normalized } from "./geometry.js";
import { isWalkable, lineClear, safePoint, traversalLinks } from "./world.js";

export const CELL = 0.5;
const cache = new WeakMap();

export function navigationMap(world, role) {
  let maps = cache.get(world);
  if (!maps || maps.revision !== world.revision) {
    maps = { revision: world.revision };
    cache.set(world, maps);
  }
  if (maps[role]) return maps[role];
  const radius = role === "runner" ? 0.38 : 0.45;
  const width = world.stage.width * 2 + 1;
  const height = world.stage.height * 2 + 1;
  const walkable = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++)
      walkable[y * width + x] = Number(isWalkable(world, x * CELL, y * CELL, radius + 0.035));
  }
  const map = { width, height, walkable, radius, links: traversalLinks(world, role), edges: new Map() };
  for (const link of map.links) {
    const start = nearestCell(map, link.from);
    const end = nearestCell(map, link.to);
    const edges = map.edges.get(start) ?? [];
    edges.push({ end, cost: link.duration * 4.6 + 0.3, link });
    map.edges.set(start, edges);
  }
  maps[role] = map;
  return map;
}

function cellPoint(map, index) {
  return { x: (index % map.width) * CELL, y: Math.floor(index / map.width) * CELL };
}

function nearestCell(map, point) {
  let best = -1;
  let gap = Infinity;
  const cx = Math.round(point.x / CELL);
  const cy = Math.round(point.y / CELL);
  for (let r = 0; r < 20; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (r > 0 && Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= map.width || y >= map.height) continue;
        const index = y * map.width + x;
        if (!map.walkable[index]) continue;
        const d = distance(point, cellPoint(map, index));
        if (d < gap) {
          gap = d;
          best = index;
        }
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

class MinHeap {
  entries = [];
  push(index, score) {
    const entry = { index, score };
    let i = this.entries.length;
    this.entries.push(entry);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.entries[parent].score <= score) break;
      this.entries[i] = this.entries[parent];
      i = parent;
    }
    this.entries[i] = entry;
  }
  pop() {
    const first = this.entries[0];
    const last = this.entries.pop();
    if (this.entries.length) {
      let i = 0;
      while (i * 2 + 1 < this.entries.length) {
        let child = i * 2 + 1;
        if (child + 1 < this.entries.length && this.entries[child + 1].score < this.entries[child].score)
          child++;
        if (this.entries[child].score >= last.score) break;
        this.entries[i] = this.entries[child];
        i = child;
      }
      this.entries[i] = last;
    }
    return first;
  }
}

// Relaxed distances through all special links make the A* heuristic admissible.
function heuristicFor(map, goal) {
  const costs = map.links.map((link) => distance(link.to, goal) + link.duration * 4.6 + 0.3);
  for (let pass = 0; pass < map.links.length; pass++) {
    map.links.forEach((link, i) => {
      map.links.forEach((next, j) => {
        costs[i] = Math.min(costs[i], link.duration * 4.6 + 0.3 + distance(link.to, next.from) + costs[j]);
      });
    });
  }
  return (point) =>
    Math.min(distance(point, goal), ...map.links.map((link, i) => distance(point, link.from) + costs[i]));
}

export function findPath(world, role, from, destination) {
  const map = navigationMap(world, role);
  const goal = safePoint(world, destination, map.radius + 0.04);
  if (lineClear(world, from, goal, map.radius + 0.025)) return [goal];
  const start = nearestCell(map, from);
  const end = nearestCell(map, goal);
  if (start < 0 || end < 0) return [];
  const scores = new Float64Array(map.walkable.length).fill(Infinity);
  const parents = new Int32Array(scores.length).fill(-1);
  const usedLinks = new Map();
  const heap = new MinHeap();
  const heuristic = heuristicFor(map, cellPoint(map, end));
  scores[start] = 0;
  heap.push(start, heuristic(from));
  const closed = new Uint8Array(scores.length);
  while (heap.entries.length) {
    const { index } = heap.pop();
    if (closed[index]) continue;
    closed[index] = 1;
    if (index === end) break;
    const x = index % map.width;
    const y = Math.floor(index / map.width);
    const neighbors = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || y + dy < 0 || x + dx >= map.width || y + dy >= map.height) continue;
        const next = index + dy * map.width + dx;
        if (!map.walkable[next]) continue;
        if (dx && dy && (!map.walkable[index + dx] || !map.walkable[index + dy * map.width])) continue;
        neighbors.push({ end: next, cost: CELL * Math.hypot(dx, dy) });
      }
    }
    neighbors.push(...(map.edges.get(index) ?? []));
    for (const edge of neighbors) {
      const score = scores[index] + edge.cost;
      if (score >= scores[edge.end]) continue;
      scores[edge.end] = score;
      parents[edge.end] = index;
      if (edge.link) usedLinks.set(edge.end, edge.link);
      else usedLinks.delete(edge.end);
      heap.push(edge.end, score + heuristic(cellPoint(map, edge.end)));
    }
  }
  if (!Number.isFinite(scores[end])) return [];
  const raw = [];
  for (let index = end; index !== start; index = parents[index]) {
    const link = usedLinks.get(index);
    raw.push({ ...cellPoint(map, index), ...(link ? { link } : {}) });
  }
  raw.reverse();
  const path = [];
  let anchor = from;
  for (let i = 0; i < raw.length;) {
    if (raw[i].link) {
      const link = raw[i].link;
      path.push({ ...link.from, activate: link }, { ...link.to });
      anchor = link.to;
      i++;
      continue;
    }
    let last = i;
    while (
      last + 1 < raw.length &&
      !raw[last + 1].link &&
      lineClear(world, anchor, raw[last + 1], map.radius + 0.025)
    )
      last++;
    path.push(raw[last]);
    anchor = raw[last];
    i = last + 1;
  }
  if (lineClear(world, anchor, goal, map.radius + 0.025)) path.push(goal);
  return path;
}

export function steerTo(game, actor, target, dt) {
  const nav = actor.nav;
  const gap = distance(actor, target);
  if (gap < 0.12) {
    actor.navLink = null;
    return { moveX: 0, moveY: 0 };
  }
  if (lineClear(game.world, actor, target, actor.radius + 0.025)) {
    actor.navLink = null;
    nav.path = [];
    nav.goal = { x: target.x, y: target.y };
    const direction = normalized(target.x - actor.x, target.y - actor.y);
    const throttle = Math.min(1, gap / 0.65);
    return { moveX: direction.x * throttle, moveY: direction.y * throttle };
  }
  nav.replanT -= dt;
  if (
    !nav.goal ||
    distance(nav.goal, target) > 1.2 ||
    nav.revision !== game.world.revision ||
    (!nav.path.length && nav.replanT <= 0)
  ) {
    nav.path = findPath(game.world, actor.role, actor, target);
    nav.goal = { x: target.x, y: target.y };
    nav.revision = game.world.revision;
    nav.replanT = 0.6;
  }
  while (nav.path.length && distance(actor, nav.path[0]) < 0.22 && !nav.path[0].activate) nav.path.shift();
  const waypoint = nav.path[0];
  actor.navLink = waypoint?.activate ?? null;
  if (!waypoint) return { moveX: 0, moveY: 0 };
  const direction = normalized(waypoint.x - actor.x, waypoint.y - actor.y);
  return { moveX: direction.x, moveY: direction.y };
}

export function detectStall(game, actor, intended, dt) {
  const nav = actor.nav;
  const wantsMove = Math.hypot(intended.moveX ?? 0, intended.moveY ?? 0) > 0.5;
  nav.intentT = wantsMove && actor.state !== "caged" && actor.stunT <= 0 ? (nav.intentT ?? 0) + dt : 0;
  nav.checkT += dt;
  if (nav.checkT < 1) return;
  const moved = actor.stats.distance - (nav.lastDistance ?? 0);
  const farFromGoal = actor.aiState.target && distance(actor, actor.aiState.target) > 0.8;
  if (
    nav.intentT >= 0.9 &&
    farFromGoal &&
    moved < 0.2 &&
    !actor.travel &&
    actor.state !== "caged" &&
    actor.stunT <= 0
  ) {
    nav.stuckT += nav.checkT;
    if (nav.stuckT >= 1) {
      game.stats.stalls++;
      game.stats.stallLog.push({
        time: game.time,
        actorId: actor.id,
        x: actor.x,
        y: actor.y,
        task: actor.aiState.task,
        target: actor.aiState.target,
        waypoint: nav.path[0],
      });
      actor.stats.stalls++;
      nav.path = [];
      nav.goal = null;
      actor.aiState.target = safePoint(
        game.world,
        { x: actor.x + Math.cos(actor.facing + 1.8) * 2, y: actor.y + Math.sin(actor.facing + 1.8) * 2 },
        actor.radius,
      );
      actor.aiState.nextThink = game.time + 0.6;
      nav.stuckT = 0;
    }
  } else nav.stuckT = 0;
  nav.last = { x: actor.x, y: actor.y };
  nav.lastDistance = actor.stats.distance;
  nav.checkT = 0;
}
