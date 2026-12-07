export const difficulties = {
  nonbiri: { speed: 0.84, vision: 6, reaction: 0.6, predict: 0, fairy: 20, items: 5, dashChance: 0.3 },
  kantan: { speed: 0.87, vision: 6.5, reaction: 0.45, predict: 0, fairy: 28, items: 5, dashChance: 0.5 },
  futsuu: {
    speed: 0.94,
    vision: 9,
    runnerVision: 9,
    reaction: 0.16,
    predict: 0.75,
    fairy: 40,
    items: 4,
    dashChance: 1,
  },
  muzukashii: {
    speed: 0.94,
    vision: 9,
    reaction: 0.14,
    predict: 0.78,
    fairy: 0,
    items: 4,
    dashChance: 1,
  },
  mechamuzu: { speed: 0.94, vision: 9, reaction: 0.12, predict: 0.8, fairy: 0, items: 3, dashChance: 1 },
};

// Hunter teammates cover rescues while the child concentrates on tagging.
export const hunterTeamTuning = {
  vision: 9,
  reaction: 0.2,
  predict: 0.55,
  dashChance: 0.9,
  guardSec: 4.8,
};

export const rules = {
  runnerSpeed: 4.6,
  runnerRadius: 0.38,
  hunterRadius: 0.45,
  hunterAllySpeed: 1.04,
  hunterRunnerSpeed: 0.903,
  accelerationSec: 0.12,
  brakingSec: 0.08,
  dashSec: 1,
  dashMultiplier: 1.55,
  dashCooldown: 5,
  hopSec: 0.35,
  hopCooldown: 3,
  hopMultiplier: 1.25,
  captureRadius: 0.95,
  reachSec: 0.15,
  rescueRadius: 1.5,
  rescueSec: 2.6,
  invulnSec: 3,
  campSec: 6,
  searchSec: 20,
  memorySec: 3,
  missionRestSec: 22,
};
