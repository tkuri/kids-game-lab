import { createGame, stepGame, DT } from "../src/sim/game.js";

export function fixture(options = {}) {
  const game = createGame({
    mode: "free",
    runnerCount: 3,
    hunterCount: 1,
    events: false,
    missions: false,
    ...options,
  });
  for (const actor of game.actors) {
    actor.ai = false;
    actor.x = actor.role === "hunter" ? 40 : 3 + Number(actor.id.slice(6)) * 2;
    actor.y = 31;
    actor.nav.last = { x: actor.x, y: actor.y };
  }
  return game;
}

export function advance(game, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepGame(game, input);
  return game;
}

export function pair(game, gap = 0.7) {
  const runner = game.actors.find((actor) => actor.role === "runner");
  const hunter = game.actors.find((actor) => actor.role === "hunter");
  Object.assign(runner, { x: 5, y: 20, facing: 0 });
  Object.assign(hunter, { x: 5 + gap, y: 20, facing: Math.PI });
  return { runner, hunter };
}
