import { characterFor, hunters, personalities, runners } from "../data/characters.js";
import { difficulties, rules } from "../data/difficulty.js";
import { clamp } from "./geometry.js";
import { isWalkable, moveActor, safePoint, stepMechanisms } from "./world.js";

export function createActor(game, role, index, player = false) {
  const choices = role === "runner" ? runners : hunters;
  const spawns = role === "runner" ? game.world.stage.runnerSpawns : game.world.stage.hunterSpawns;
  const radius = role === "runner" ? rules.runnerRadius : rules.hunterRadius;
  const spawn = safePoint(game.world, spawns[index % spawns.length], radius);
  const selected = game.config.role === role ? characterFor(game.config.playerCharacter, role) : null;
  const free = choices.filter((entry) => !entry.price && entry !== selected);
  const friendIndex = selected ? index - 1 : index;
  const character = player ? selected : free[friendIndex % free.length];
  return {
    id: `${role}${index}`,
    role,
    character: { ...character },
    player,
    ai: !player || game.config.autoplay,
    personality: personalities[index % personalities.length],
    ...spawn,
    vx: 0,
    vy: 0,
    radius,
    facing: role === "hunter" ? Math.PI : 0,
    state: "free",
    timer: 0,
    speed01: 0,
    jumpZ: 0,
    reachT: 0,
    mood: "happy",
    emote: null,
    emoteT: 0,
    animPhase: index,
    item: null,
    barrierT: 0,
    invulnT: 0,
    boostT: 0,
    teamBoostT: 0,
    transformT: 0,
    stunT: 0,
    itemGuardT: 0,
    dashT: 0,
    dashCooldown: 0,
    hopT: 0,
    hopCooldown: 0,
    mechanismCooldown: 0,
    travel: null,
    navLink: null,
    helpT: 0,
    inactive: false,
    lastSeenT: 0,
    nextHintT: 0,
    searchHint: null,
    observed: [],
    memory: {},
    aiState: {
      nextThink: 0,
      target: null,
      task: "wander",
      targetId: null,
      patrolIndex: index,
      reactionUntil: 0,
    },
    nav: { path: [], goal: null, revision: -1, replanT: 0, last: { ...spawn }, checkT: 0, stuckT: 0 },
    stats: {
      captures: 0,
      rescues: 0,
      missions: 0,
      itemsUsed: 0,
      dodges: 0,
      stalls: 0,
      distance: 0,
      cagedSec: 0,
      cageStreaks: [],
    },
  };
}

const timers = [
  "barrierT",
  "invulnT",
  "boostT",
  "teamBoostT",
  "transformT",
  "itemGuardT",
  "dashT",
  "dashCooldown",
  "hopT",
  "hopCooldown",
  "mechanismCooldown",
  "helpT",
  "emoteT",
];

export function stepActorTimers(actor, dt) {
  for (const timer of timers) actor[timer] = Math.max(0, actor[timer] - dt);
  if (actor.emoteT === 0) actor.emote = null;
  if (actor.stunT > 0) {
    actor.stunT = Math.max(0, actor.stunT - dt);
    actor.timer = actor.stunT;
    if (actor.stunT === 0) {
      actor.state = "free";
      actor.itemGuardT = 2;
    }
  }
}

export function actorSpeed(game, actor) {
  let speed = rules.runnerSpeed;
  const hunterMode = game.config.role === "hunter";
  if (actor.role === "hunter")
    speed *= hunterMode ? (actor.player ? 1.08 : rules.hunterAllySpeed) : game.difficulty.speed;
  else if (hunterMode) speed *= (game.difficulty.speed / difficulties.futsuu.speed) * rules.hunterRunnerSpeed;
  if (actor.boostT > 0) speed *= 1.55;
  if (actor.teamBoostT > 0) speed *= 1.15;
  if (actor.dashT > 0) speed *= rules.dashMultiplier;
  if (actor.hopT > 0) speed *= rules.hopMultiplier;
  if (actor.transformT > 0) speed *= 0.3;
  if (game.hunterBoostT > 0 && actor.role === "hunter") speed *= 1.1;
  speed *= game.event?.speed ?? 1;
  for (const zone of game.world.stage.slowZones) {
    if (Math.abs(actor.x - zone.x) < zone.width / 2 && Math.abs(actor.y - zone.y) < zone.height / 2)
      speed *= zone.multiplier;
  }
  return speed;
}

export function hop(game, actor) {
  if (actor.hopCooldown > 0 || actor.travel) return false;
  actor.hopT = game.event?.id === "float" ? 0.7 : rules.hopSec;
  actor.hopDuration = actor.hopT;
  actor.hopCooldown = rules.hopCooldown;
  game.emit("jump", actor);
  return true;
}

export function dash(game, actor) {
  if (actor.dashCooldown > 0 || actor.stunT > 0) return false;
  actor.dashT = rules.dashSec;
  actor.dashCooldown = rules.dashCooldown + rules.dashSec;
  if (game.event?.id === "float") hop(game, actor);
  game.emit("dash", actor);
  return true;
}

export function stepActor(game, actor, input, dt) {
  if (actor.inactive || actor.state === "caged" || actor.stunT > 0) {
    actor.vx = 0;
    actor.vy = 0;
    actor.speed01 = 0;
    return;
  }
  if (stepMechanisms(game, actor, dt)) return;
  const airborne = game.event?.id === "float" && actor.hopT > 0;
  if (!isWalkable(game.world, actor.x, actor.y, actor.radius, airborne)) {
    Object.assign(actor, safePoint(game.world, actor, actor.radius));
    actor.nav.path = [];
  }
  const x = clamp(Number.isFinite(input.moveX) ? input.moveX : 0, -1, 1);
  const y = clamp(Number.isFinite(input.moveY) ? input.moveY : 0, -1, 1);
  const length = Math.max(1, Math.hypot(x, y));
  const speed = actorSpeed(game, actor);
  const response = Math.min(1, dt / (x || y ? rules.accelerationSec : rules.brakingSec));
  actor.vx += ((x / length) * speed - actor.vx) * response;
  actor.vy += ((y / length) * speed - actor.vy) * response;
  if (game.event?.id === "wind" && (x || y)) {
    actor.vx += Math.cos(game.event.direction) * dt * 4;
    actor.vy += Math.sin(game.event.direction) * dt * 4;
  }
  const before = { x: actor.x, y: actor.y };
  moveActor(game.world, actor, actor.vx * dt, actor.vy * dt, airborne);
  const moved = Math.hypot(actor.x - before.x, actor.y - before.y);
  actor.stats.distance += moved;
  actor.speed01 = Math.min(1, moved / dt / rules.runnerSpeed);
  if (Math.hypot(actor.vx, actor.vy) > 0.1) actor.facing = Math.atan2(actor.vy, actor.vx);
  actor.animPhase += moved * 2.5;
  actor.jumpZ =
    actor.hopT > 0
      ? Math.sin((actor.hopT / actor.hopDuration) * Math.PI) * (game.event?.id === "float" ? 1.5 : 0.5)
      : 0;
  actor.timer = actor.hopT;
  actor.state = actor.hopT > 0 ? "jumping" : "free";
  if (
    actor.role === "runner" &&
    actor.hopT <= 0 &&
    game.world.stage.mechanisms.some(
      (mechanism) =>
        mechanism.kind === "hide" &&
        Math.hypot(actor.x - mechanism.x, actor.y - mechanism.y) < mechanism.radius,
    )
  )
    actor.state = "hidden";
}
