// Shared mutable presentation state. Simulation state remains in app.game.
export const app = {
  game: undefined,
  screen: "title",
  mode: "runner",
  difficulty: 0,
  abilities: ["dash", "search"],
  hunterType: "normal",
  paused: false,
  last: 0,
  accumulator: 0,
  lastHud: 0,
  seenEvent: 0,
  bannerUntil: 0,
  toastUntil: 0,
  spectator: null,
  shopRole: "runner",
  resultData: null,
  coinAnimation: null,
  keyboard: new Set(),
  joystick: null,
  touchVector: { x: 0, y: 0 },
  action: false,
  activePointer: null,
  lastDanger: false,
};
export const params = new URLSearchParams(location.search);
export const debug = params.get("debug") === "1";
