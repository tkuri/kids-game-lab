import { getStage } from "../data/stages.js";
import { clamp, distance, normalized, segmentHits, shapeDistance } from "./geometry.js";

const shapeCache = new WeakMap();

export function createWorld(stageId) {
  return { stage: structuredClone(getStage(stageId)), gateOpen: false, bridgeT: 0, revision: 0 };
}

export function solidShapes(world, opaqueOnly = false, airborne = false) {
  let cache = shapeCache.get(world);
  if (
    !cache ||
    cache.revision !== world.revision ||
    cache.source !== world.stage.obstacles ||
    cache.length !== world.stage.obstacles.length
  ) {
    cache = {
      revision: world.revision,
      source: world.stage.obstacles,
      length: world.stage.obstacles.length,
      lists: {},
    };
    shapeCache.set(world, cache);
  }
  const key = `${opaqueOnly}:${airborne}`;
  if (cache.lists[key]) return cache.lists[key];
  const shapes = world.stage.obstacles
    .flatMap((shape) => {
      if (shape.gate && world.gateOpen) return [];
      if (opaqueOnly && shape.opaque === false) return [];
      if (airborne && shape.low) return [];
      if (shape.bridge && world.bridgeT > 0) {
        const bridge = world.stage.mechanisms.find((mechanism) => mechanism.kind === "bridge");
        const halfGap = (bridge?.height ?? 2) / 2;
        const bankHeight = shape.height / 2 - halfGap;
        return [-1, 1].map((sign) => ({
          ...shape,
          y: shape.y + sign * (halfGap + bankHeight / 2),
          height: bankHeight,
          corner: Math.min(0.4, bankHeight / 2),
          bridge: false,
        }));
      }
      return [shape];
    })
    .filter(Boolean);
  cache.lists[key] = shapes;
  return shapes;
}

export function isWalkable(world, x, y, radius = 0.45, airborne = false) {
  const stage = world.stage;
  if (x < radius || y < radius || x > stage.width - radius || y > stage.height - radius) return false;
  return solidShapes(world, false, airborne).every((shape) => shapeDistance(x, y, shape) >= radius - 1e-7);
}

export function lineClear(world, a, b, padding = 0, opaqueOnly = false) {
  return !solidShapes(world, opaqueOnly).some((shape) => segmentHits(a, b, shape, padding));
}

export function safePoint(world, point, radius = 0.45) {
  point = {
    x: clamp(
      Number.isFinite(point.x) ? point.x : world.stage.width / 2,
      radius + 0.01,
      world.stage.width - radius - 0.01,
    ),
    y: clamp(
      Number.isFinite(point.y) ? point.y : world.stage.height / 2,
      radius + 0.01,
      world.stage.height - radius - 0.01,
    ),
  };
  if (isWalkable(world, point.x, point.y, radius)) return { x: point.x, y: point.y };
  for (let ring = 1; ring <= 40; ring++) {
    for (let i = 0; i < 16; i++) {
      const angle = (i * Math.PI) / 8;
      const x = point.x + Math.cos(angle) * ring * 0.25;
      const y = point.y + Math.sin(angle) * ring * 0.25;
      if (isWalkable(world, x, y, radius)) return { x, y };
    }
  }
  throw new Error("Stage has no safe landing near point");
}

// Substeps prevent tunneling, projection gives smooth motion along curved walls.
export function moveActor(world, actor, dx, dy, airborne = false) {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.15));
  const shapes = solidShapes(world, false, airborne);
  for (let step = 0; step < steps; step++) {
    let x = actor.x + dx / steps;
    let y = actor.y + dy / steps;
    for (let pass = 0; pass < 3; pass++) {
      for (const shape of shapes) {
        const gap = shapeDistance(x, y, shape);
        if (gap >= actor.radius) continue;
        const epsilon = 0.0001;
        const normal = normalized(
          shapeDistance(x + epsilon, y, shape) - shapeDistance(x - epsilon, y, shape),
          shapeDistance(x, y + epsilon, shape) - shapeDistance(x, y - epsilon, shape),
        );
        x += normal.x * (actor.radius - gap + 0.00001);
        y += normal.y * (actor.radius - gap + 0.00001);
      }
    }
    x = clamp(x, actor.radius, world.stage.width - actor.radius);
    y = clamp(y, actor.radius, world.stage.height - actor.radius);
    if (isWalkable(world, x, y, actor.radius, airborne)) {
      actor.x = x;
      actor.y = y;
    }
  }
}

export function openGate(world) {
  if (world.gateOpen) return;
  world.gateOpen = true;
  world.revision++;
}

export function showBridge(world, seconds) {
  if (world.bridgeT <= 0) world.revision++;
  world.bridgeT = Math.max(world.bridgeT, seconds);
}

export function stepWorld(game, dt) {
  const world = game.world;
  if (world.bridgeT > 0) {
    world.bridgeT = Math.max(0, world.bridgeT - dt);
    if (world.bridgeT === 0) {
      world.revision++;
      for (const actor of game.actors) {
        if (!isWalkable(world, actor.x, actor.y, actor.radius))
          Object.assign(actor, safePoint(world, actor, actor.radius));
      }
      // A cage on a temporary bridge must remain reachable when the bridge fades.
      for (const cage of game.cages) {
        if (cage.open) continue;
        Object.assign(cage, safePoint(world, cage, 0.45));
        Object.assign(
          game.actors.find((actor) => actor.id === cage.actorId),
          { x: cage.x, y: cage.y },
        );
      }
    }
  }
}

export function traversalLinks(world, role) {
  const links = [];
  for (const mechanism of world.stage.mechanisms) {
    if (!mechanism.to || (mechanism.role && mechanism.role !== role)) continue;
    const link = { ...mechanism, from: { x: mechanism.x, y: mechanism.y } };
    links.push(link);
    if (mechanism.bidirectional) links.push({ ...link, id: `${link.id}:back`, from: link.to, to: link.from });
  }
  return links;
}

export function beginTraversal(game, actor, link) {
  if (actor.travel || actor.mechanismCooldown > 0 || (link.role && link.role !== actor.role)) return false;
  let destination = link.to;
  if (link.kind === "bounce" && !actor.navLink) {
    destination = { x: actor.x + Math.cos(actor.facing) * 4, y: actor.y + Math.sin(actor.facing) * 4 };
  }
  const to = safePoint(game.world, destination, actor.radius);
  actor.travel = {
    from: { x: actor.x, y: actor.y },
    to,
    elapsed: 0,
    duration: link.duration,
    kind: link.kind,
  };
  actor.state = { tunnel: "tunnel", bounce: "jumping", slide: "sliding" }[link.kind];
  actor.vx = 0;
  actor.vy = 0;
  game.emit(link.kind === "bounce" ? "jump" : link.kind, actor, { mechanism: link.id });
  return true;
}

export function stepMechanisms(game, actor, dt) {
  if (actor.travel) {
    const travel = actor.travel;
    const before = { x: actor.x, y: actor.y };
    travel.elapsed += dt;
    const t = Math.min(1, travel.elapsed / travel.duration);
    actor.x = travel.from.x + (travel.to.x - travel.from.x) * t;
    actor.y = travel.from.y + (travel.to.y - travel.from.y) * t;
    actor.stats.distance += distance(before, actor);
    actor.timer = travel.duration - travel.elapsed;
    actor.jumpZ = travel.kind === "bounce" ? Math.sin(t * Math.PI) * 2 : 0;
    if (t >= 1) {
      actor.travel = null;
      actor.state = "free";
      actor.jumpZ = 0;
      actor.mechanismCooldown = 1.5;
      actor.nav.path = [];
      actor.navLink = null;
    }
    return true;
  }
  if (actor.mechanismCooldown <= 0 && (actor.navLink || Math.hypot(actor.vx, actor.vy) > 0.1)) {
    const planned =
      actor.navLink && distance(actor, actor.navLink.from) < actor.navLink.radius ? actor.navLink : null;
    const link =
      planned ??
      traversalLinks(game.world, actor.role).find(
        (candidate) => distance(actor, candidate.from) < candidate.radius,
      );
    if (link) return beginTraversal(game, actor, link);
  }
  return false;
}
