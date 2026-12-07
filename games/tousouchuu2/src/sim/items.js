import { items, itemById } from "../data/items.js";
import { distance, normalized, segmentHits } from "./geometry.js";
import { weighted } from "./rng.js";
import { canSee } from "./vision.js";
import { lineClear, safePoint, solidShapes } from "./world.js";

export function initItems(game) {
  game.buds = game.world.stage.buds.map((bud) => ({ ...bud, cooldown: 0 }));
  replenishItems(game);
}

export function dropItem(game, position, kind = null, extra = {}) {
  const item = {
    id: `item${++game.itemSeq}`,
    kind: kind ?? weighted(game.rng, items).id,
    ...safePoint(game.world, position, 0.25),
    ...extra,
  };
  game.items.push(item);
  return item;
}

function replenishItems(game) {
  const max = game.difficulty.items;
  for (const bud of game.buds) {
    if (game.items.filter((item) => item.budId).length >= max) break;
    if (bud.cooldown > 0 || game.items.some((item) => item.budId === bud.id)) continue;
    dropItem(game, bud, null, { budId: bud.id });
  }
}

export function itemRain(game, count = 8) {
  for (let i = 0; i < count; i++) dropItem(game, game.buds[i % game.buds.length], null, { lifeT: 25 });
}

export function hitHunter(game, hunter, state, seconds, sourceId) {
  if (hunter.itemGuardT > 0 || hunter.stunT > 0 || hunter.inactive) return false;
  hunter.stunT = seconds;
  hunter.timer = seconds;
  hunter.state = state;
  hunter.reachT = 0;
  hunter.reachTarget = null;
  hunter.vx = 0;
  hunter.vy = 0;
  game.stats.itemHits++;
  game.emit("itemHit", hunter, { sourceId, effect: state });
  return true;
}

export function useItem(game, actor) {
  const definition = itemById[actor.item];
  if (!definition || actor.state === "caged" || actor.travel || actor.role !== "runner") return false;
  if (definition.id === "hammer") return false;
  const kind = actor.item;
  actor.item = null;
  actor.stats.itemsUsed++;
  const multiplier = game.event?.id === "giantItem" ? 2 : 1;
  if (kind === "ball") {
    const target = game.actors
      .filter(
        (other) =>
          other.role === "hunter" &&
          distance(actor, other) <= definition.range * multiplier &&
          canSee(game, actor, other, definition.range * multiplier),
      )
      .sort((a, b) => distance(actor, a) - distance(actor, b))[0];
    const direction = target
      ? normalized(target.x - actor.x, target.y - actor.y)
      : { x: Math.cos(actor.facing), y: Math.sin(actor.facing) };
    game.projectiles.push({
      id: `projectile${++game.projectileSeq}`,
      kind: "ball",
      x: actor.x,
      y: actor.y,
      vx: direction.x * 8,
      vy: direction.y * 8,
      radius: 0.22 * multiplier,
      ownerId: actor.id,
      targetId: target?.id ?? null,
      lifeT: 2.5,
      recoverable: !target,
      near: [],
      hit: false,
    });
  }
  if (kind === "wand") {
    for (const hunter of game.actors.filter((other) => other.role === "hunter")) {
      if (
        distance(actor, hunter) <= definition.range * multiplier &&
        lineClear(game.world, actor, hunter, 0, true)
      )
        hitHunter(game, hunter, "sleeping", definition.duration, actor.id);
    }
  }
  if (kind === "shoes") actor.boostT = definition.duration;
  if (kind === "barrier") actor.barrierT = definition.duration;
  if (kind === "cookie") actor.transformT = definition.duration;
  if (kind === "decoy") {
    game.projectiles.push({
      id: `decoy${++game.projectileSeq}`,
      kind: "decoy",
      role: "runner",
      x: actor.x,
      y: actor.y,
      facing: actor.facing,
      state: "free",
      vx: 0,
      vy: 0,
      character: { ...actor.character },
      lifeT: 5,
      ownerId: actor.id,
    });
  }
  game.emit("itemUse", actor, { item: kind });
  return true;
}

function countDodge(game, projectile, hunterId) {
  const hunter = game.actors.find((actor) => actor.id === hunterId);
  if (!hunter || projectile.hit) return;
  hunter.stats.dodges++;
  game.stats.dodges++;
  game.emit("dodge", hunter, { projectileId: projectile.id });
}

function stepBall(game, projectile, dt) {
  const owner = game.actors.find((actor) => actor.id === projectile.ownerId);
  const target = game.actors.find((actor) => actor.id === projectile.targetId);
  if (target && owner && canSee(game, owner, target, 10)) {
    const direction = normalized(target.x - projectile.x, target.y - projectile.y);
    // A low turn rate allows a sideways dash to evade the ball.
    const t = Math.min(1, dt * 1.1);
    const heading = normalized(
      projectile.vx * (1 - t) + direction.x * 8 * t,
      projectile.vy * (1 - t) + direction.y * 8 * t,
    );
    projectile.vx = heading.x * 8;
    projectile.vy = heading.y * 8;
  }
  const before = { x: projectile.x, y: projectile.y };
  const after = { x: projectile.x + projectile.vx * dt, y: projectile.y + projectile.vy * dt };
  if (solidShapes(game.world).some((shape) => segmentHits(before, after, shape, projectile.radius))) {
    projectile.lifeT = 0;
  } else {
    projectile.x = after.x;
    projectile.y = after.y;
    for (const hunter of game.actors.filter((actor) => actor.role === "hunter" && !actor.inactive)) {
      if (distance(projectile, hunter) < 2 && !projectile.near.includes(hunter.id))
        projectile.near.push(hunter.id);
      if (
        !segmentHits(
          before,
          after,
          { shape: "circle", x: hunter.x, y: hunter.y, radius: hunter.radius },
          projectile.radius,
        )
      )
        continue;
      if (hitHunter(game, hunter, "floating", 2.8, projectile.ownerId)) {
        projectile.hit = true;
        projectile.lifeT = 0;
        break;
      }
    }
  }
  if (
    projectile.x < 0.3 ||
    projectile.y < 0.3 ||
    projectile.x > game.world.stage.width - 0.3 ||
    projectile.y > game.world.stage.height - 0.3
  )
    projectile.lifeT = 0;
  if (projectile.lifeT <= 0) {
    for (const hunterId of projectile.near) countDodge(game, projectile, hunterId);
    if (projectile.recoverable && !projectile.hit) dropItem(game, before, "ball", { lifeT: 25 });
  }
}

export function stepItems(game, dt) {
  for (const bud of game.buds) bud.cooldown = Math.max(0, bud.cooldown - dt);
  for (const item of game.items) {
    if (item.lifeT !== undefined) item.lifeT -= dt;
    const runner = game.actors.find(
      (actor) =>
        actor.role === "runner" &&
        actor.state !== "caged" &&
        !actor.travel &&
        !actor.item &&
        distance(actor, item) < 0.85 &&
        lineClear(game.world, actor, item),
    );
    if (!runner) continue;
    runner.item = item.kind;
    item.taken = true;
    const bud = game.buds.find((candidate) => candidate.id === item.budId);
    if (bud) bud.cooldown = 8;
    game.emit("pickup", runner, { item: item.kind, itemId: item.id });
  }
  game.items = game.items.filter((item) => !item.taken && (item.lifeT === undefined || item.lifeT > 0));
  replenishItems(game);
  for (const projectile of game.projectiles) {
    projectile.lifeT -= dt;
    if (projectile.kind === "ball") stepBall(game, projectile, dt);
  }
  game.projectiles = game.projectiles.filter((projectile) => projectile.lifeT > 0);
}
