import { rules, hunterTeamTuning } from "../data/difficulty.js";
import { angleDiff, distance } from "./geometry.js";
import { lineClear } from "./world.js";
import { range } from "./rng.js";

export function canSee(game, observer, target, radius) {
  if (
    observer.id === target.id ||
    observer.state === "caged" ||
    observer.inactive ||
    target.inactive ||
    target.state === "tunnel"
  )
    return false;
  const gap = distance(observer, target);
  const sight =
    radius ??
    (observer.role === "hunter"
      ? game.config.role === "hunter"
        ? hunterTeamTuning.vision
        : game.difficulty.vision
      : game.config.role === "hunter"
        ? (game.difficulty.runnerVision ?? game.difficulty.vision + 1.5)
        : 9);
  if (gap > sight) return false;
  const angle = Math.atan2(target.y - observer.y, target.x - observer.x);
  if (gap > 2.5 && Math.abs(angleDiff(angle, observer.facing)) > (Math.PI * 2) / 3) return false;
  if (observer.role === "hunter" && target.role === "runner") {
    if (target.state === "caged") return false;
    if (target.state === "hidden" && gap > 1.4) return false;
    if (target.transformT > 0 && gap > (Math.hypot(target.vx, target.vy) > 0.15 ? 3 : 2)) return false;
  }
  return lineClear(game.world, observer, target, 0, true);
}

export function observedOpponents(game, actor) {
  return game.actors
    .filter((other) => other.role !== actor.role && canSee(game, actor, other))
    .map((other) => ({
      id: other.id,
      role: other.role,
      x: other.x,
      y: other.y,
      vx: other.vx,
      vy: other.vy,
      state: other.state,
      invulnT: other.invulnT,
      time: game.time,
    }));
}

export function updateObservations(game) {
  const currentTeam = new Map();
  for (const actor of game.actors) {
    if (actor.inactive) continue;
    actor.observed = observedOpponents(game, actor);
    for (const seen of actor.observed) {
      actor.memory[seen.id] = { ...seen };
      if (actor.role === "runner") currentTeam.set(seen.id, { ...seen });
    }
    for (const [id, memory] of Object.entries(actor.memory)) {
      if (game.time - memory.time > (actor.role === "runner" ? rules.memorySec : 6)) delete actor.memory[id];
    }
    if (actor.role === "hunter") {
      if (actor.observed.length) {
        actor.lastSeenT = game.time;
        actor.searchHint = null;
      } else if (game.time - actor.lastSeenT >= rules.searchSec && game.time >= actor.nextHintT) {
        // Only this boundary may examine an unseen runner. No position/distance escapes it.
        const nearest = game.actors
          .filter((other) => other.role === "runner" && other.state !== "caged")
          .sort((a, b) => distance(actor, a) - distance(actor, b))[0];
        if (nearest)
          actor.searchHint = {
            angle:
              Math.atan2(nearest.y - actor.y, nearest.x - actor.x) +
              range(game.rng, -Math.PI / 6, Math.PI / 6),
            time: game.time,
          };
        actor.nextHintT = game.time + 3;
      }
    }
  }
  for (const [id, memory] of Object.entries(game.teamMemory)) {
    if (game.time - memory.time > rules.memorySec) delete game.teamMemory[id];
  }
  for (const [id, memory] of currentTeam) game.teamMemory[id] = memory;
}

// Current observations only: suitable for offscreen arrows and the minimap.
export function visibleToTeam(game) {
  const result = new Set();
  for (const runner of game.actors.filter((actor) => actor.role === "runner" && !actor.inactive)) {
    for (const hunter of game.actors.filter((actor) => actor.role === "hunter" && !actor.inactive)) {
      if (canSee(game, runner, hunter)) result.add(hunter.id);
    }
  }
  return result;
}
