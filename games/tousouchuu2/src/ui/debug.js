import { createGame, stepGame } from "../sim/game.js";
import { captureActor } from "../sim/capture.js";
import { dropItem } from "../sim/items.js";
import { startMission } from "../sim/missions.js";
import { startEvent } from "../sim/events.js";

// Query parameters have no effect unless explicitly enabled on this page.
export function debugOptions(search) {
  const params = new URLSearchParams(search);
  if (params.get("debug") !== "1") return null;
  return Object.fromEntries(params);
}

export function debugGame(options, config) {
  const mode = ["runner", "hunter", "party", "free"].includes(options.start) ? options.start : "runner";
  const game = createGame({
    ...config,
    mode,
    role: mode === "hunter" ? "hunter" : "runner",
    stageId: options.stage === "okashi" ? "candy" : (options.stage ?? config.stageId),
    seed: options.seed ?? 42,
    runnerCount:
      options.view === "cage"
        ? Math.max(2, config.runnerCount)
        : mode === "hunter"
          ? 6
          : config.runnerCount,
    hunterCount:
      options.view === "cage" ? Math.max(1, config.hunterCount) : mode === "free" ? 0 : config.hunterCount,
    durationSec: options.duration === undefined ? config.durationSec : Number(options.duration),
    autoplay: options.autoplay === "1",
  });
  const elapsed = Math.min(900, Math.max(0, Number(options.elapsed) || 0));
  for (let t = 0; t < elapsed && !game.outcome; t += 0.5) stepGame(game, {}, Math.min(0.5, elapsed - t));
  const player = game.actors.find((a) => a.player);
  if (options.view === "cage") {
    const runner = game.actors.find((a) => a.role === "runner" && !a.player);
    const hunter = game.actors.find((a) => a.role === "hunter");
    Object.assign(player, { x: 18, y: 17, facing: -0.2 });
    Object.assign(runner, { x: 19.3, y: 17, invulnT: 0, jumpZ: 0, barrierT: 0 });
    captureActor(game, hunter, player);
    game.cages.at(-1).progress = 0.58;
    game.cages.at(-1).helpers = [runner.id];
    runner.aiState.task = "rescue";
    runner.aiState.targetId = game.cages.at(-1).id;
    runner.emote = "";
    player.emote = "";
    Object.assign(hunter, { x: 22, y: 18 });
    game.presentationFrozen = true;
  }
  if (options.view === "items") {
    player.item = "ball";
    ["ball", "wand", "shoes", "barrier", "hammer", "cookie", "decoy"].forEach((kind, i) =>
      dropItem(game, { x: player.x + (i % 3) * 1.5, y: player.y + 2 + Math.floor(i / 3) * 1.5 }, kind),
    );
    const companion = game.actors.find((actor) => !actor.player);
    if (companion) Object.assign(companion, { x: 22, y: 21 });
    startMission(game, "stars");
    game.presentationFrozen = true;
  }
  if (options.view === "event") {
    startEvent(game, "rainbow");
    Object.assign(player, { x: 32, y: 14 });
    game.presentationFrozen = true;
  }
  if (options.view === "occlusion") {
    const tree = game.world.stage.decorations.find((o) => o.art === "tree" || o.art === "lollipopTree");
    Object.assign(player, { x: tree.x, y: tree.y - 1.6 });
    const hunter = game.actors.find((a) => a.role === "hunter");
    Object.assign(hunter, { x: tree.x + 0.7, y: tree.y - 2 });
    game.presentationFrozen = true;
  }
  if (options.view === "effects") {
    const hunter = game.actors.find((a) => a.role === "hunter");
    const effect = options.effect === "sleep" ? "sleeping" : "floating";
    Object.assign(hunter, { x: player.x + 2, y: player.y, state: effect });
    if (options.effect === "barrier" || options.effect === "rescue") {
      game.emit(options.effect, player);
      hunter.state = "free";
    } else game.emit("itemHit", hunter, { effect });
    game.presentationFrozen = true;
  }
  if (options.view === "danger") {
    const hunter = game.actors.find((a) => a.role === "hunter");
    Object.assign(hunter, { x: player.x + 3, y: player.y, facing: Math.PI });
    hunter.aiState.task = "chase";
    hunter.aiState.targetId = player.id;
    game.presentationFrozen = true;
  }
  if (options.view === "search") {
    player.searchHint = { angle: -0.65, time: game.time };
    game.presentationFrozen = true;
  }
  if (options.view === "mission") {
    startMission(game, "stars");
    if (options.effect === "success") {
      game.mission.status = "success";
      game.mission.progress = game.mission.goal;
      game.emit("missionSuccess", player);
    }
    game.presentationFrozen = true;
  }
  if (["village", "donuts"].includes(options.view) && game.world.stage.id === "candy") {
    Object.assign(player, options.view === "village" ? { x: 12, y: 8 } : { x: 33, y: 9 });
    game.presentationFrozen = true;
  }
  const views = { pond: [35, 14], house: [14, 11], edge: [3, 3], river: [22, 20] };
  if (Object.hasOwn(views, options.view)) {
    const [x, y] = views[options.view];
    Object.assign(player, { x, y });
    game.presentationFrozen = true;
  }
  return game;
}
