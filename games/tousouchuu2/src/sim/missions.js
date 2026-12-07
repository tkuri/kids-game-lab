import { hunterMissions, missions } from "../data/missions.js";
import { rules } from "../data/difficulty.js";
import { distance } from "./geometry.js";
import { choose, random, range, weighted } from "./rng.js";
import { itemRain, hitHunter } from "./items.js";
import { lineClear, openGate, showBridge } from "./world.js";

export function startMission(game, id = null) {
  const candidates = missions.filter(
    (mission) =>
      mission.id !== game.lastMissionId &&
      (mission.id !== "rescue" || game.cages.some((cage) => !cage.open)) &&
      (mission.id !== "switches" || !game.world.gateOpen) &&
      (mission.id !== "gather" || game.actors.filter((actor) => actor.role === "runner").length >= 3),
  );
  const definition = missions.find((mission) => mission.id === id) ?? weighted(game.rng, candidates);
  const points =
    definition.id === "rescue"
      ? game.cages.filter((cage) => !cage.open)
      : (game.world.stage.missionPoints[definition.id] ?? []);
  const targets = points.map((point, index) => ({
    x: point.x,
    y: point.y,
    id: definition.id === "rescue" ? point.id : `${definition.id}${index}`,
    done: false,
    carrierId: null,
    radius: definition.id === "gather" ? 2.5 : definition.id === "flower" ? 2 : 0.9,
  }));
  game.runnerMission = {
    ...definition,
    serial: ++game.missionSeq,
    progress: 0,
    timeLeft: range(game.rng, 40, 60),
    targets,
    rescueBase: game.stats.rescues - game.stats.fairyRescues,
    contributors: [],
    status: "active",
  };
  const interest = { brave: 0.5, careful: 0.35, curious: 0.6, caring: 0.25 };
  for (const actor of game.actors.filter((candidate) => candidate.role === "runner")) {
    actor.missionRestUntil = 0;
    actor.missionInterested = random(game.rng) < interest[actor.personality];
  }
  game.lastMissionId = definition.id;
  game.stats.missionsStarted++;
  if (game.config.role !== "hunter") game.mission = game.runnerMission;
  else if (!game.hunterMission || game.hunterMission.status !== "active") startHunterMission(game);
  game.emit("missionStart", targets[0] ?? game.actors[0], { missionId: definition.id, role: "runner" });
  return game.runnerMission;
}

export function startHunterMission(game, id = null) {
  const team = game.actors.filter((actor) => actor.role === "hunter" && !actor.inactive);
  const candidates = hunterMissions.filter(
    (mission) =>
      mission.id !== game.lastHunterMissionId &&
      (mission.id !== "together" || team.length > 1) &&
      (mission.id !== "stop" || game.runnerMission?.status === "active"),
  );
  const definition = hunterMissions.find((mission) => mission.id === id) ?? choose(game.rng, candidates);
  game.hunterMission = {
    ...definition,
    progress: 0,
    timeLeft: definition.duration ?? game.runnerMission?.timeLeft ?? 45,
    targets: [],
    status: "active",
    captureBase: game.stats.captures,
    dodgeBase: game.stats.dodges,
    startedAt: game.time,
    runnerResult: null,
    linkedMissionSeq: game.runnerMission?.serial,
  };
  game.lastHunterMissionId = definition.id;
  game.mission = game.hunterMission;
  game.stats.hunterMissionsStarted++;
  game.emit(
    "missionStart",
    game.actors.find((actor) => actor.player),
    { missionId: definition.id, role: "hunter" },
  );
}

function rewardMission(game, mission) {
  const runners = game.actors.filter((actor) => actor.role === "runner");
  if (mission.reward === "items") itemRain(game);
  if (mission.reward === "gate") openGate(game.world);
  if (mission.reward === "bridge") showBridge(game.world, 60);
  if (mission.reward === "sleep") {
    for (const hunter of game.actors.filter((actor) => actor.role === "hunter"))
      hitHunter(game, hunter, "sleeping", 5, "mission");
  }
  if (mission.reward === "speed") {
    for (const runner of runners) runner.teamBoostT = 10;
  }
  if (mission.reward === "barrier") {
    for (const runner of runners) runner.barrierT = 20;
  }
}

export function finishMission(game, success) {
  const mission = game.runnerMission;
  if (!mission || mission.status !== "active") return;
  mission.status = success ? "success" : "failed";
  game.stats.missionsFinished++;
  game.stats.missionLog.push({ id: mission.id, success, time: game.time });
  if (success) {
    game.stats.missionsSucceeded++;
    rewardMission(game, mission);
    for (const runner of game.actors.filter((actor) => actor.role === "runner")) runner.stats.missions++;
  } else if (!["nonbiri", "kantan"].includes(game.config.difficulty)) game.hunterBoostT = 10;
  if (game.hunterMission?.status === "active" && game.hunterMission.linkedMissionSeq === mission.serial)
    game.hunterMission.runnerResult = success;
  game.nextMissionT = game.time + 8;
  for (const actor of game.actors) actor.missionCarryId = null;
  game.emit(success ? "missionSuccess" : "missionFail", mission.targets[0] ?? game.actors[0], {
    missionId: mission.id,
    role: "runner",
  });
}

function touchTargets(game, mission, runners, dt) {
  for (const target of mission.targets) {
    if (target.done) continue;
    const inside = runners.filter(
      (actor) => distance(actor, target) <= target.radius && lineClear(game.world, actor, target),
    );
    for (const runner of inside) {
      if (!mission.contributors.includes(runner.id)) mission.contributors.push(runner.id);
    }
    if (["collect", "touch"].includes(mission.kind) && inside.length) {
      target.done = true;
      mission.progress++;
      for (const runner of inside) runner.missionRestUntil = game.time + rules.missionRestSec;
    }
    if (mission.kind === "stay") mission.progress += inside.length * dt;
    if (mission.kind === "gather") mission.progress = inside.length >= 3 ? mission.progress + dt : 0;
    if (mission.kind === "deliver" && !target.carrierId) {
      const carrier = inside.find((actor) => !actor.missionCarryId);
      if (carrier) {
        target.carrierId = carrier.id;
        carrier.missionCarryId = target.id;
      }
    }
    if (mission.kind === "deliver" && target.carrierId) {
      const carrier = game.actors.find((actor) => actor.id === target.carrierId);
      if (carrier.state === "caged") {
        target.x = carrier.x;
        target.y = carrier.y;
        target.carrierId = null;
        carrier.missionCarryId = null;
      } else if (distance(carrier, game.world.stage.missionPoints.delivery[0]) < 1.2) {
        target.done = true;
        carrier.missionCarryId = null;
        mission.progress++;
        carrier.missionRestUntil = game.time + rules.missionRestSec;
      }
    }
  }
}

function stepHunterMission(game, dt) {
  const mission = game.hunterMission;
  if (!mission || mission.status !== "active") return;
  mission.timeLeft = Math.max(0, mission.timeLeft - dt);
  if (mission.kind === "capture") mission.progress = game.stats.captures - mission.captureBase;
  if (mission.kind === "dodge") mission.progress = game.stats.dodges - mission.dodgeBase;
  if (mission.kind === "cooperate") {
    const ids = new Set(
      game.stats.captureLog
        .filter((capture) => capture.time >= mission.startedAt)
        .map((capture) => capture.hunterId),
    );
    mission.progress = ids.size >= 2 ? 1 : 0;
  }
  if (mission.kind === "prevent" && mission.runnerResult === false) mission.progress = 1;
  const success = mission.progress >= mission.goal;
  if (!success && mission.timeLeft > 0 && !(mission.kind === "prevent" && mission.runnerResult === true))
    return;
  mission.status = success ? "success" : "failed";
  game.nextHunterMissionT = game.time + 8;
  game.stats.hunterMissionsFinished++;
  if (success) {
    game.stats.hunterMissionsSucceeded++;
    if (mission.kind === "prevent") game.hunterBoostT = 10;
  }
  game.emit(
    success ? "missionSuccess" : "missionFail",
    game.actors.find((actor) => actor.player),
    { missionId: mission.id, role: "hunter" },
  );
}

export function stepMissions(game, dt) {
  if (!game.config.missions) return;
  if ((!game.runnerMission || game.runnerMission.status !== "active") && game.time >= game.nextMissionT)
    startMission(game);
  const mission = game.runnerMission;
  if (mission?.status === "active") {
    mission.timeLeft = Math.max(0, mission.timeLeft - dt);
    if (mission.kind === "rescue")
      mission.targets = game.cages
        .filter((cage) => !cage.open)
        .map((cage) => ({ id: cage.id, x: cage.x, y: cage.y, radius: 1.5, done: false }));
    const runners = game.actors.filter(
      (actor) => actor.role === "runner" && actor.state !== "caged" && !actor.travel,
    );
    touchTargets(game, mission, runners, dt);
    if (mission.kind === "rescue")
      mission.progress = game.stats.rescues - game.stats.fairyRescues - mission.rescueBase;
    if (mission.progress >= mission.goal - 1e-8) finishMission(game, true);
    else if (mission.timeLeft <= 0) finishMission(game, false);
  }
  if (
    game.config.role === "hunter" &&
    game.runnerMission &&
    game.hunterMission?.status !== "active" &&
    game.time >= game.nextHunterMissionT
  )
    startHunterMission(game);
  stepHunterMission(game, dt);
}

export function missionTargetsFor(game, actor) {
  const mission = game.runnerMission;
  if (!mission || mission.status !== "active" || mission.kind === "rescue") return [];
  if (actor.missionCarryId) return game.world.stage.missionPoints.delivery;
  if (actor.missionInterested === false) return [];
  if (game.time < (actor.missionRestUntil ?? 0)) return [];
  return mission.targets.filter((target) => !target.done && !target.carrierId);
}
