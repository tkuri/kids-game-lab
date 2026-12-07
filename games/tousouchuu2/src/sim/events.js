import { events } from "../data/events.js";
import { createActor } from "./actors.js";
import { itemRain } from "./items.js";
import { choose, random, range } from "./rng.js";
import { showBridge } from "./world.js";

export function scheduleEvent(game) {
  game.nextEventT =
    game.time + (game.config.mode === "party" ? range(game.rng, 35, 50) : range(game.rng, 70, 100));
}

export function startEvent(game, id = null) {
  if (game.event) endEvent(game);
  const candidates = events.filter(
    (event) => (!event.partyOnly || game.config.mode === "party") && event.id !== game.lastEventId,
  );
  const definition =
    events.find((event) => event.id === id && (!event.partyOnly || game.config.mode === "party")) ??
    choose(game.rng, candidates);
  game.event = {
    ...definition,
    timeLeft: range(game.rng, 10, 12),
    direction: range(game.rng, -Math.PI, Math.PI),
    affected: [],
  };
  game.lastEventId = definition.id;
  if (definition.id === "items") itemRain(game, 12);
  if (definition.id === "rainbow") showBridge(game.world, game.event.timeLeft);
  if (definition.id === "moreHunters") {
    const index = game.actors.filter((actor) => actor.role === "hunter").length;
    const hunter = createActor(game, "hunter", index);
    hunter.temporary = true;
    game.actors.push(hunter);
    game.event.affected.push(hunter.id);
  }
  if (definition.id === "lessHunters") {
    const hunter = game.actors.findLast(
      (actor) => actor.role === "hunter" && !actor.player && !actor.inactive,
    );
    if (hunter) {
      hunter.inactive = true;
      game.event.affected.push(hunter.id);
    }
  }
  game.emit("eventStart", game.actors[0], { eventId: definition.id });
  scheduleEvent(game);
  return game.event;
}

export function endEvent(game) {
  const event = game.event;
  if (!event) return;
  for (const actor of game.actors) {
    if (event.affected.includes(actor.id) && !actor.temporary) actor.inactive = false;
  }
  game.actors = game.actors.filter((actor) => !actor.temporary || !event.affected.includes(actor.id));
  game.emit("eventEnd", game.actors[0], { eventId: event.id });
  game.event = null;
}

export function stepEvents(game, dt) {
  if (game.event) {
    game.event.timeLeft = Math.max(0, game.event.timeLeft - dt);
    if (game.event.timeLeft === 0) endEvent(game);
  }
  if (!game.config.events || game.time < game.nextEventT) return;
  if (game.config.mode === "party" || random(game.rng) < 0.4) startEvent(game);
  else scheduleEvent(game);
}
