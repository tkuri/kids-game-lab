import { difficulties } from "../data/difficulty.js";
import { characterFor } from "../data/characters.js";
import { getStage } from "../data/stages.js";
import { createActor, dash, hop, stepActor, stepActorTimers } from "./actors.js";
import { stepCapture, stepRescue } from "./capture.js";
import { scheduleEvent, stepEvents } from "./events.js";
import { clamp } from "./geometry.js";
import { hunterInput } from "./hunter-ai.js";
import { initItems, stepItems, useItem } from "./items.js";
import { stepMissions } from "./missions.js";
import { detectStall } from "./nav.js";
import { createRng } from "./rng.js";
import { runnerInput } from "./runner-ai.js";
import { updateObservations } from "./vision.js";
import { createWorld, stepWorld } from "./world.js";

export const DT = 1 / 60;

function integer(value, fallback, min, max) {
  return Number.isFinite(value) ? clamp(Math.round(value), min, max) : fallback;
}

export function normalizeConfig(options = {}) {
  if (!options || typeof options !== "object") options = {};
  const mode = ["runner", "hunter", "party", "free"].includes(options.mode) ? options.mode : "runner";
  const role =
    mode === "hunter"
      ? "hunter"
      : mode === "runner"
        ? "runner"
        : options.role === "hunter"
          ? "hunter"
          : "runner";
  return {
    mode,
    role,
    stageId: getStage(options.stageId).id,
    durationSec: mode === "free" ? 0 : integer(options.durationSec, 180, 0, 900),
    difficulty: Object.hasOwn(difficulties, options.difficulty) ? options.difficulty : "futsuu",
    runnerCount: integer(options.runnerCount, role === "runner" ? 5 : 6, role === "runner" ? 1 : 1, 12),
    hunterCount: integer(
      options.hunterCount,
      mode === "free" && role === "runner" ? 0 : 2,
      role === "hunter" ? 1 : 0,
      6,
    ),
    events: typeof options.events === "boolean" ? options.events : true,
    missions: typeof options.missions === "boolean" ? options.missions : mode !== "free",
    seed: options.seed ?? 1,
    playerCharacter: characterFor(options.playerCharacter, role).id,
    autoplay: options.autoplay === true,
  };
}

export function createGame(options = {}) {
  const config = normalizeConfig(options);
  const game = {
    config,
    world: createWorld(config.stageId),
    rng: createRng(config.seed),
    difficulty: { ...difficulties[config.difficulty] },
    time: 0,
    tick: 0,
    timeLeft: config.durationSec === 0 ? null : config.durationSec,
    outcome: null,
    paused: false,
    accumulator: 0,
    actionHeld: false,
    helpHeld: false,
    pendingAction: false,
    actors: [],
    cages: [],
    items: [],
    projectiles: [],
    buds: [],
    mission: null,
    runnerMission: null,
    hunterMission: null,
    event: null,
    nextMissionT: 15,
    nextHunterMissionT: 15,
    nextEventT: 0,
    hunterBoostT: 0,
    teamMemory: {},
    events: [],
    eventSeq: 0,
    cageSeq: 0,
    itemSeq: 0,
    projectileSeq: 0,
    missionSeq: 0,
    stats: {
      captures: 0,
      rescues: 0,
      fairyRescues: 0,
      stalls: 0,
      itemHits: 0,
      dodges: 0,
      missionsStarted: 0,
      missionsFinished: 0,
      missionsSucceeded: 0,
      hunterMissionsStarted: 0,
      hunterMissionsFinished: 0,
      hunterMissionsSucceeded: 0,
      captureLog: [],
      missionLog: [],
      stallLog: [],
    },
  };
  game.emit = (type, source, detail = {}) => {
    game.events.push({
      seq: ++game.eventSeq,
      tick: game.tick,
      time: game.time,
      type,
      actorId: source?.id ?? null,
      x: source?.x ?? 0,
      y: source?.y ?? 0,
      ...detail,
    });
  };
  for (let i = 0; i < config.runnerCount; i++)
    game.actors.push(createActor(game, "runner", i, config.role === "runner" && i === 0));
  for (let i = 0; i < config.hunterCount; i++)
    game.actors.push(createActor(game, "hunter", i, config.role === "hunter" && i === 0));
  game.playerId = game.actors.find((actor) => actor.player).id;
  initItems(game);
  scheduleEvent(game);
  updateObservations(game);
  return game;
}

export function checkOutcome(game) {
  if (game.config.mode === "free" || game.outcome) return game.outcome;
  if (game.actors.filter((actor) => actor.role === "runner").every((actor) => actor.state === "caged"))
    game.outcome = "hunter";
  else if (game.timeLeft !== null && game.timeLeft <= 0) game.outcome = "runner";
  if (game.outcome)
    game.emit(
      "result",
      game.actors.find((actor) => actor.player),
      { winner: game.outcome },
    );
  return game.outcome;
}

function applyAction(game, actor, action) {
  if (!action || actor.inactive) return;
  if (actor.state === "caged") {
    actor.helpT = 5;
    actor.emote = "たすけて〜！";
    actor.emoteT = 2;
    game.emit("help", actor);
  } else if (actor.role === "hunter") dash(game, actor);
  else if (actor.item) useItem(game, actor);
  else hop(game, actor);
}

function fixedStep(game, inputs, playerAction) {
  game.tick++;
  game.time = game.tick * DT;
  game.timeLeft = game.config.durationSec === 0 ? null : Math.max(0, game.config.durationSec - game.time);
  game.hunterBoostT = Math.max(0, game.hunterBoostT - DT);
  stepWorld(game, DT);
  stepEvents(game, DT);
  for (const actor of game.actors) stepActorTimers(actor, DT);
  updateObservations(game);
  for (const actor of game.actors) {
    if (actor.inactive) continue;
    const input = actor.ai
      ? actor.role === "runner"
        ? runnerInput(game, actor, DT)
        : hunterInput(game, actor, DT)
      : actor.player
        ? inputs
        : {};
    applyAction(game, actor, actor.ai ? input.action : actor.player && playerAction);
    stepActor(game, actor, input, DT);
    if (actor.ai) detectStall(game, actor, input, DT);
  }
  stepItems(game, DT);
  stepCapture(game, DT);
  // All-caught wins immediately, before a rescue/fairy could undo the last capture.
  const allCaged = game.actors
    .filter((actor) => actor.role === "runner")
    .every((actor) => actor.state === "caged");
  if (allCaged && game.config.mode !== "free") {
    checkOutcome(game);
    return;
  }
  stepRescue(game, DT);
  stepMissions(game, DT);
  checkOutcome(game);
}

// dt is elapsed simulation time in seconds. Internally always exactly 1/60 s.
// Events are cleared once per call, retaining every substep's events for the UI.
// action/help accept held buttons; rising edges survive a sub-frame dt.
export function stepGame(game, inputs = {}, dt = DT) {
  game.events.length = 0;
  if (game.paused || game.outcome) return game;
  if (!Number.isFinite(dt) || dt < 0 || dt > 1) throw new RangeError("dt must be between 0 and 1 second");
  const pressed = Boolean(inputs.action || inputs.help);
  if (pressed && !game.actionHeld) game.pendingAction = true;
  game.actionHeld = pressed;
  game.accumulator += dt;
  let first = true;
  while (game.accumulator + 1e-10 >= DT && !game.outcome) {
    fixedStep(game, inputs, first && game.pendingAction);
    if (first) game.pendingAction = false;
    first = false;
    game.accumulator = Math.max(0, game.accumulator - DT);
  }
  return game;
}

export function simulate(config = {}, maxSeconds = config.durationSec || 180) {
  const game = createGame({ ...config, autoplay: true });
  for (let frame = 0; frame < maxSeconds * 60 && !game.outcome; frame++) stepGame(game);
  return game;
}

export { visibleToTeam } from "./vision.js";
