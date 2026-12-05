// Public simulation API. All rules stay independent of DOM, Canvas and wall-clock time.
export { createGame, step, simulate } from "./sim/game.js";
export { distance, random, player } from "./sim/common.js";
export { visibleEnemies, canSee } from "./sim/vision.js";
export { capture, updateInteractions } from "./sim/rules.js";
export { collectItem, useSlot } from "./sim/items.js";
export { command } from "./sim/abilities.js";
export { calculateReward } from "./sim/rewards.js";
