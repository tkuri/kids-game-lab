import { rules } from "../data/difficulty.js";
import { distance, normalized } from "./geometry.js";
import { canSee } from "./vision.js";
import { moveActor, lineClear } from "./world.js";

export function captureActor(game, hunter, runner) {
  if (runner.state === "caged" || runner.invulnT > 0 || runner.state === "tunnel" || runner.jumpZ > 0.3)
    return false;
  if (runner.barrierT > 0) {
    runner.barrierT = 0;
    runner.invulnT = 0.8;
    hunter.stunT = 0.65;
    hunter.state = "dizzy";
    const away = normalized(hunter.x - runner.x, hunter.y - runner.y);
    moveActor(game.world, hunter, away.x * 0.7, away.y * 0.7);
    game.emit("barrier", runner, { hunterId: hunter.id });
    return false;
  }
  runner.travel = null;
  runner.state = "caged";
  runner.mood = "surprised";
  runner.emote = "たすけて〜！";
  runner.emoteT = 2;
  runner.vx = 0;
  runner.vy = 0;
  runner.jumpZ = 0;
  const cage = {
    id: `cage${++game.cageSeq}`,
    actorId: runner.id,
    x: runner.x,
    y: runner.y,
    progress: 0,
    age: 0,
    open: false,
    helpers: [],
    camp: {},
    flowerT: 0,
  };
  game.cages.push(cage);
  hunter.stats.captures++;
  game.stats.captures++;
  game.stats.captureLog.push({
    hunterId: hunter.id,
    runnerId: runner.id,
    time: game.time,
    x: runner.x,
    y: runner.y,
  });
  hunter.emote = "やった！";
  hunter.emoteT = 1.2;
  game.emit("capture", runner, { hunterId: hunter.id, cageId: cage.id });
  return true;
}

export function stepCapture(game, dt) {
  const runners = game.actors.filter((actor) => actor.role === "runner" && actor.state !== "caged");
  const radius = rules.captureRadius * (game.event?.touch ?? 1);
  for (const hunter of game.actors.filter((actor) => actor.role === "hunter" && !actor.inactive)) {
    if (hunter.stunT > 0 || hunter.travel) {
      hunter.reachT = 0;
      hunter.reachTarget = null;
      continue;
    }
    const target = runners.find(
      (runner) =>
        runner.state !== "caged" &&
        runner.invulnT <= 0 &&
        distance(hunter, runner) <= radius &&
        canSee(game, hunter, runner),
    );
    if (!target) {
      hunter.reachT = 0;
      hunter.reachTarget = null;
      continue;
    }
    if (hunter.reachTarget !== target.id) {
      hunter.reachTarget = target.id;
      hunter.reachT = 0;
    }
    hunter.reachT += dt;
    if (hunter.reachT + 1e-8 >= rules.reachSec) {
      captureActor(game, hunter, target);
      hunter.reachT = 0;
    }
  }
}

export function rescueCage(game, cage, helpers = [], fairy = false) {
  if (cage.open) return false;
  const runner = game.actors.find((actor) => actor.id === cage.actorId);
  cage.open = true;
  cage.openT = 1.5;
  runner.state = "free";
  runner.invulnT = rules.invulnSec;
  runner.mood = "happy";
  runner.emote = "ありがとう！";
  runner.emoteT = 2;
  runner.nav.path = [];
  runner.aiState.nextThink = 0;
  runner.stats.cageStreaks.push(cage.age);
  game.stats.rescues++;
  if (fairy) game.stats.fairyRescues++;
  for (const helper of helpers) {
    helper.stats.rescues++;
    helper.emote = "ハート";
    helper.emoteT = 1.5;
    helper.aiState.nextThink = 0;
    if (helper.item === "hammer") helper.item = null;
  }
  game.emit(fairy ? "fairy" : "rescue", runner, {
    cageId: cage.id,
    helpers: helpers.map((helper) => helper.id),
  });
  return true;
}

function discourageCamping(game, cage, dt) {
  cage.flowerT = Math.max(0, cage.flowerT - dt);
  for (const hunter of game.actors.filter((actor) => actor.role === "hunter" && !actor.inactive)) {
    cage.camp[hunter.id] = distance(hunter, cage) < 2.5 ? (cage.camp[hunter.id] ?? 0) + dt : 0;
    if (cage.camp[hunter.id] < rules.campSec) continue;
    cage.camp[hunter.id] = 0;
    cage.flowerT = 1.5;
    const away = normalized(hunter.x - cage.x || 0.01, hunter.y - cage.y);
    moveActor(game.world, hunter, away.x * 3, away.y * 3);
    hunter.stunT = 0.8;
    hunter.state = "dizzy";
    hunter.aiState.avoidCage = { x: cage.x, y: cage.y, until: game.time + 6 };
    hunter.aiState.nextThink = 0;
    game.emit("cageFlower", cage, { hunterId: hunter.id });
  }
}

export function stepRescue(game, dt) {
  for (const cage of game.cages) {
    if (cage.open) {
      cage.openT -= dt;
      continue;
    }
    cage.age += dt;
    const runner = game.actors.find((actor) => actor.id === cage.actorId);
    runner.stats.cagedSec += dt;
    const helpers = game.actors.filter(
      (actor) =>
        actor.role === "runner" &&
        actor.state !== "caged" &&
        !actor.travel &&
        distance(actor, cage) <= rules.rescueRadius &&
        lineClear(game.world, actor, cage, 0, true),
    );
    cage.helpers = helpers.map((actor) => actor.id);
    if (helpers.some((actor) => actor.item === "hammer")) {
      rescueCage(game, cage, helpers);
      continue;
    }
    const rate = helpers.length >= 3 ? 2 : helpers.length === 2 ? 1.6 : 1;
    cage.progress = helpers.length
      ? Math.min(1, cage.progress + (dt * rate) / rules.rescueSec)
      : Math.max(0, cage.progress - dt * 0.25);
    if (cage.progress >= 1 - 1e-8) rescueCage(game, cage, helpers);
    else if (game.difficulty.fairy > 0 && cage.age + 1e-8 >= game.difficulty.fairy)
      rescueCage(game, cage, [], true);
    if (!cage.open) discourageCamping(game, cage, dt);
  }
  game.cages = game.cages.filter((cage) => !cage.open || cage.openT > 0);
}
