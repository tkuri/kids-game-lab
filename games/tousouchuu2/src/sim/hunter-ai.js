import { distance, normalized } from "./geometry.js";
import { hunterTeamTuning } from "../data/difficulty.js";
import { choose, random } from "./rng.js";
import { steerTo } from "./nav.js";
import { canSee } from "./vision.js";
import { isWalkable, safePoint } from "./world.js";

function selectObserved(game, actor) {
  const hunterMode = game.config.role === "hunter";
  const candidates = actor.observed.filter((seen) => !hunterMode || !(seen.invulnT > 0));
  const rescuePriority = (seen) =>
    hunterMode && game.cages.some((cage) => !cage.open && cage.age < 20 && distance(cage, seen) < 4) ? 3 : 0;
  return candidates.toSorted((a, b) => {
    const assigned = (target) =>
      game.actors.filter(
        (other) => other.id !== actor.id && other.role === "hunter" && other.aiState.targetId === target.id,
      ).length;
    return (
      distance(actor, a) +
      assigned(a) * 2 -
      rescuePriority(a) -
      distance(actor, b) -
      assigned(b) * 2 +
      rescuePriority(b)
    );
  })[0];
}

function chooseTarget(game, actor) {
  const decoy = game.projectiles.find(
    (projectile) => projectile.kind === "decoy" && canSee(game, actor, projectile),
  );
  if (decoy) return { task: "decoy", target: { x: decoy.x, y: decoy.y }, targetId: decoy.id };
  const seen = selectObserved(game, actor);
  if (game.config.role === "hunter") {
    const capture = game.stats.captureLog.findLast(
      (entry) => entry.hunterId === actor.id && game.time - entry.time < hunterTeamTuning.guardSec,
    );
    const cage = capture && game.cages.find((entry) => !entry.open && entry.actorId === capture.runnerId);
    if (cage && (!seen || distance(cage, seen) > 4)) {
      // Briefly cover our own tag. An approaching helper is still selected only from observations.
      const angle = seen ? Math.atan2(seen.y - cage.y, seen.x - cage.x) : actor.facing;
      return {
        task: "guard",
        target: safePoint(
          game.world,
          {
            x: cage.x + Math.cos(angle) * 1.2,
            y: cage.y + Math.sin(angle) * 1.2,
          },
          actor.radius,
        ),
      };
    }
  }
  if (seen) {
    const tuning = game.config.role === "hunter" ? hunterTeamTuning : game.difficulty;
    if (actor.aiState.targetId !== seen.id) actor.aiState.reactionUntil = game.time + tuning.reaction;
    if (game.time < actor.aiState.reactionUntil)
      return { task: "notice", target: { x: actor.x, y: actor.y }, targetId: seen.id };
    const predict = distance(actor, seen) < 2 ? 0 : tuning.predict;
    const target = { x: seen.x + seen.vx * predict, y: seen.y + seen.vy * predict };
    const partner = game.actors.find(
      (other) =>
        other.role === "hunter" &&
        other.id !== actor.id &&
        other.aiState.targetId === seen.id &&
        other.aiState.task === "chase",
    );
    if (
      game.config.role !== "hunter" &&
      game.difficulty.predict > 0 &&
      partner &&
      distance(actor, seen) > 3
    ) {
      const side = normalized(-seen.vy || 0.01, seen.vx);
      const sign = actor.id < partner.id ? -1 : 1;
      const flank = game.config.difficulty === "mechamuzu" ? 1.3 : game.difficulty.predict * 1.625;
      target.x += side.x * sign * flank;
      target.y += side.y * sign * flank;
    }
    return { task: "chase", target: safePoint(game.world, target, actor.radius), targetId: seen.id };
  }
  // The visible rescue bubble tells a hunter that a tag would not count yet.
  const memory = Object.values(actor.memory)
    .filter((seen) => game.config.role !== "hunter" || !(seen.invulnT > game.time - seen.time))
    .toSorted((a, b) => b.time - a.time)[0];
  if (memory) {
    const age = Math.min(1, game.time - memory.time);
    const target = safePoint(
      game.world,
      { x: memory.x + memory.vx * age, y: memory.y + memory.vy * age },
      actor.radius,
    );
    if (distance(actor, target) > 0.8) return { task: "search", target, targetId: memory.id };
  }
  if (actor.searchHint && game.time - actor.searchHint.time < 4) {
    return {
      task: "hint",
      target: safePoint(
        game.world,
        {
          x: actor.x + Math.cos(actor.searchHint.angle) * 6,
          y: actor.y + Math.sin(actor.searchHint.angle) * 6,
        },
        actor.radius,
      ),
    };
  }
  if (actor.aiState.target && actor.aiState.task === "patrol" && distance(actor, actor.aiState.target) > 1)
    return { task: "patrol", target: actor.aiState.target };
  return { task: "patrol", target: choose(game.rng, game.world.stage.patrol) };
}

function evadeProjectile(game, actor, input) {
  if (game.config.difficulty === "nonbiri") return input;
  const projectile = game.projectiles.find(
    (ball) =>
      ball.kind === "ball" &&
      distance(actor, ball) < 2.2 &&
      canSee(game, actor, { ...ball, role: "runner", state: "free" }),
  );
  if (!projectile) return input;
  const side = normalized(-projectile.vy, projectile.vx);
  const sign = (actor.x - projectile.x) * side.x + (actor.y - projectile.y) * side.y > 0 ? 1 : -1;
  if (isWalkable(game.world, actor.x + side.x * sign, actor.y + side.y * sign, actor.radius))
    return { moveX: side.x * sign, moveY: side.y * sign, action: input.action };
  return input;
}

export function hunterInput(game, actor, dt) {
  const tuning = game.config.role === "hunter" ? hunterTeamTuning : game.difficulty;
  if (game.time >= actor.aiState.nextThink) {
    const choice = chooseTarget(game, actor);
    const avoid = actor.aiState.avoidCage;
    if (avoid && game.time < avoid.until && distance(choice.target, avoid) < 3) {
      choice.target = safePoint(
        game.world,
        { x: actor.x + (actor.x - avoid.x) * 2, y: actor.y + (actor.y - avoid.y) * 2 },
        actor.radius,
      );
      choice.task = "leaveCage";
    }
    actor.aiState.task = choice.task;
    actor.aiState.targetId = choice.targetId ?? null;
    actor.aiState.target = choice.target;
    const seen = actor.observed.find((other) => other.id === choice.targetId);
    actor.aiState.dash = Boolean(
      seen &&
      distance(actor, seen) >= 2 &&
      distance(actor, seen) <= 4 &&
      random(game.rng) < tuning.dashChance,
    );
    actor.aiState.nextThink = game.time + Math.max(0.12, tuning.reaction);
  }
  if (!actor.aiState.target) return { moveX: 0, moveY: 0 };
  if (
    actor.aiState.task === "notice" ||
    (actor.aiState.task === "decoy" && distance(actor, actor.aiState.target) < 0.7)
  )
    return { moveX: 0, moveY: 0 };
  let input = steerTo(game, actor, actor.aiState.target, dt);
  input.action = actor.aiState.dash && actor.dashCooldown <= 0;
  input = evadeProjectile(game, actor, input);
  return input;
}
