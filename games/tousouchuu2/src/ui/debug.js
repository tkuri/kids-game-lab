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
    ...config, mode, role: mode === "hunter" ? "hunter" : "runner",
    stageId: options.stage === "okashi" ? "candy" : options.stage ?? config.stageId,
    seed: options.seed ?? 42,
    runnerCount: options.view === "cage" ? Math.max(2, config.runnerCount) : config.runnerCount,
    hunterCount: options.view === "cage" ? Math.max(1, config.hunterCount) : mode === "free" ? 0 : config.hunterCount,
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
    captureActor(game, hunter, runner);
    game.cages.at(-1).progress = 0.58;
    game.cages.at(-1).helpers = [player.id];
    player.emote = "いま たすけるよ！";
    player.emoteT = 10;
    Object.assign(hunter, { x: 22, y: 18 });
    game.presentationFrozen = true;
  }
  if (options.view === "items") {
    player.item = "ball";
    ["ball", "wand", "shoes", "barrier", "hammer", "cookie", "decoy"].forEach((kind, i) => dropItem(game, { x: player.x + (i % 3) * 1.5, y: player.y + 2 + Math.floor(i / 3) * 1.5 }, kind));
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
  return game;
}
