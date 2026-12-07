import { distance, normalized } from "./geometry.js";
import { choose, random, range } from "./rng.js";
import { missionTargetsFor } from "./missions.js";
import { steerTo } from "./nav.js";
import { isWalkable, lineClear, safePoint } from "./world.js";

function knownHunters(game, actor) {
  const memories = new Map(Object.values(game.teamMemory).map((memory) => [memory.id, memory]));
  for (const seen of actor.observed) memories.set(seen.id, seen);
  return [...memories.values()].map((memory) => {
    const age = Math.min(0.6, game.time - memory.time);
    return { ...memory, x: memory.x + memory.vx * age, y: memory.y + memory.vy * age };
  });
}

function dangerAt(point, threats) {
  return Math.min(30, ...threats.map((hunter) => distance(point, hunter)));
}

function escapeTarget(game, actor, threats) {
  const nearest = threats.toSorted((a, b) => distance(actor, a) - distance(actor, b))[0];
  const away = Math.atan2(actor.y - nearest.y, actor.x - nearest.x);
  const candidates = [];
  for (let i = -5; i <= 5; i++) {
    const angle = away + (i * Math.PI) / 7;
    const point = { x: actor.x + Math.cos(angle) * 4.5, y: actor.y + Math.sin(angle) * 4.5 };
    if (!isWalkable(game.world, point.x, point.y, actor.radius + 0.1)) continue;
    if (!lineClear(game.world, actor, point, actor.radius + 0.03)) continue;
    candidates.push(point);
  }
  for (const mechanism of game.world.stage.mechanisms) {
    if (["tunnel", "hide", "bounce"].includes(mechanism.kind) && distance(actor, mechanism) < 5)
      candidates.push({ x: mechanism.x, y: mechanism.y, mechanism });
  }
  if (!candidates.length)
    return safePoint(
      game.world,
      { x: actor.x + Math.cos(away + 1.4) * 2, y: actor.y + Math.sin(away + 1.4) * 2 },
      actor.radius,
    );
  let best = candidates[0];
  let bestScore = -Infinity;
  for (const point of candidates) {
    const boundary = Math.min(
      point.x,
      point.y,
      game.world.stage.width - point.x,
      game.world.stage.height - point.y,
    );
    let score = dangerAt(point, threats) + Math.min(6, boundary) * 0.9;
    if (!lineClear(game.world, nearest, point, 0, true)) score += 0.8;
    if (point.mechanism?.kind === "tunnel") score += 2;
    if (point.mechanism?.kind === "hide") score += 0.4;
    if (actor.aiState.target) score -= distance(point, actor.aiState.target) * 0.12;
    score += random(game.rng) * 0.3;
    if (score > bestScore) {
      bestScore = score;
      best = point;
    }
  }
  return best;
}

function assignedOthers(game, actor, task, targetId) {
  return game.actors.filter(
    (other) =>
      other.id !== actor.id &&
      other.role === "runner" &&
      other.state !== "caged" &&
      other.aiState.task === task &&
      other.aiState.targetId === targetId,
  ).length;
}

function chooseTask(game, actor, threats) {
  const options = [];
  const danger = dangerAt(actor, threats);
  if (threats.length && danger < 5.5)
    options.push({
      task: "flee",
      target: escapeTarget(game, actor, threats),
      score: (5.5 - danger) * 2.5 + 3,
    });
  for (const cage of game.cages.filter((candidate) => !candidate.open)) {
    if (assignedOthers(game, actor, "rescue", cage.id) >= 2) continue;
    const prisoner = game.actors.find((other) => other.id === cage.actorId);
    const safety = dangerAt(cage, threats);
    let score = 7 - distance(actor, cage) * 0.16 + Math.min(3, cage.age * 0.09);
    if (prisoner.player) score += 1.5;
    if (prisoner.helpT > 0) score += 2;
    if (actor.personality === "caring") score += 1;
    if (safety < 3 && actor.invulnT <= 0) score -= 6;
    if (actor.item === "hammer") score += 3;
    options.push({ task: "rescue", target: cage, targetId: cage.id, score });
  }
  if (!actor.item) {
    for (const item of game.items) {
      options.push({
        task: "item",
        target: item,
        targetId: item.id,
        score: 3.5 - distance(actor, item) * 0.18 - (dangerAt(item, threats) < 3 ? 3 : 0),
      });
    }
  }
  for (const target of missionTargetsFor(game, actor)) {
    const count = assignedOthers(game, actor, "mission", target.id);
    const gathering = ["stay", "gather"].includes(game.runnerMission.kind);
    const penalty = gathering ? count * 0.2 : count * 4;
    options.push({
      task: "mission",
      target,
      targetId: target.id,
      score: 4.5 - distance(actor, target) * 0.12 - penalty - (dangerAt(target, threats) < 3 ? 4 : 0),
    });
  }
  const player = game.actors.find(
    (other) => other.player && other.role === "runner" && other.id !== actor.id && other.state !== "caged",
  );
  if (player && distance(actor, player) > 4 && distance(actor, player) < 10)
    options.push({ task: "follow", target: player, score: 1.2 });
  options.sort((a, b) => b.score - a.score);
  if (options[0]?.score > 0) return options[0];
  if (actor.aiState.task === "wander" && actor.aiState.target && distance(actor, actor.aiState.target) > 1)
    return { task: "wander", target: actor.aiState.target };
  return { task: "wander", target: choose(game.rng, game.world.stage.patrol) };
}

function actionFor(actor, threats) {
  const gap = dangerAt(actor, threats);
  if (actor.item === "barrier") return true;
  if (["ball", "wand"].includes(actor.item)) return gap < 3.1;
  if (["shoes", "cookie", "decoy"].includes(actor.item)) return gap < 4;
  return !actor.item && gap < 1.7 && actor.hopCooldown <= 0;
}

export function runnerInput(game, actor, dt) {
  if (actor.state === "caged") return { moveX: 0, moveY: 0 };
  const threats = knownHunters(game, actor);
  if (game.time >= actor.aiState.nextThink) {
    const choice = chooseTask(game, actor, threats);
    actor.aiState.task = choice.task;
    actor.aiState.targetId = choice.targetId ?? null;
    actor.aiState.target = { x: choice.target.x, y: choice.target.y };
    const reaction = game.config.role === "hunter" ? game.difficulty.reaction / 0.3 : 1;
    actor.aiState.nextThink = game.time + range(game.rng, 0.2, 0.4) * reaction;
  }
  const target = actor.aiState.target;
  const action = actionFor(actor, threats);
  if (!target) return { moveX: 0, moveY: 0, action };
  const stopRadius =
    actor.aiState.task === "rescue"
      ? 1.15
      : actor.aiState.task === "mission"
        ? 0.45
        : actor.aiState.task === "follow"
          ? 3
          : 0.25;
  if (distance(actor, target) < stopRadius) return { moveX: 0, moveY: 0, action };
  const input = steerTo(game, actor, target, dt);
  if (actor.aiState.task === "flee" && distance(actor, target) < 0.4) {
    const direction = normalized(target.x - actor.x, target.y - actor.y);
    input.moveX = direction.x;
    input.moveY = direction.y;
  }
  return { ...input, action };
}
