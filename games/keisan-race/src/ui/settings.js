import { clamp } from "../sim/rng.js";

export function defaultSettings() {
  return {
    autoAccel: true, steerAssist: true, easyDrift: true,
    quality: "normal", music: 0.3, sound: 0.6, muted: false,
    laps: 3, difficulty: 1, championUnlocked: false,
  };
}

export function loadProgress(store) {
  const loaded = store.load({ money: 0, settings: defaultSettings() });
  const settings = defaultSettings();
  const source = loaded.settings || {};
  for (const key of ["autoAccel", "steerAssist", "easyDrift", "muted", "championUnlocked"]) {
    if (typeof source[key] === "boolean") settings[key] = source[key];
  }
  for (const key of ["music", "sound"]) {
    if (Number.isFinite(source[key])) settings[key] = clamp(source[key], 0, 1);
  }
  if (["low", "normal", "high"].includes(source.quality)) settings.quality = source.quality;
  if ([1, 2, 3].includes(source.laps)) settings.laps = source.laps;
  if (Number.isInteger(source.difficulty)) settings.difficulty = clamp(source.difficulty, 0, settings.championUnlocked ? 4 : 3);
  return {
    money: Number.isFinite(loaded.money) ? clamp(Math.floor(loaded.money), 0, 999999999) : 0,
    settings,
  };
}
