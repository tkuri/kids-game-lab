import { clamp } from "../sim/rng.js";
import { sanitizeProgress } from "../sim/progress.js";
import { courseOrder } from "../data/courses.js";

export function defaultSettings() {
  return {
    autoAccel: true, steerAssist: true, easyDrift: true,
    quality: "normal", music: 0.3, sound: 0.6, muted: false,
    laps: 3, difficulty: 1, championUnlocked: false,
    mathLevel: 1, thinkTime: 6, practice: "add", table: 7,
    course: "town", fairRace: false, gpMath: false,
  };
}

export function loadProgress(store) {
  const loaded = store.load({ money: 0, settings: defaultSettings() });
  const settings = defaultSettings();
  const source = loaded.settings || {};
  for (const key of ["autoAccel", "steerAssist", "easyDrift", "muted", "championUnlocked", "fairRace", "gpMath"]) {
    if (typeof source[key] === "boolean") settings[key] = source[key];
  }
  for (const key of ["music", "sound"]) {
    if (Number.isFinite(source[key])) settings[key] = clamp(source[key], 0, 1);
  }
  if (["low", "normal", "high"].includes(source.quality)) settings.quality = source.quality;
  if ([1, 2, 3].includes(source.laps)) settings.laps = source.laps;
  if ([1, 2, 3, 4, 5, 6, "practice"].includes(source.mathLevel)) settings.mathLevel = source.mathLevel;
  if ([4, 6, 8].includes(source.thinkTime)) settings.thinkTime = source.thinkTime;
  if (["add", "subtract", "times", "divide"].includes(source.practice)) settings.practice = source.practice;
  if (Number.isInteger(source.table) && source.table >= 1 && source.table <= 9) settings.table = source.table;
  if (Number.isInteger(source.difficulty)) settings.difficulty = clamp(source.difficulty, 0, settings.championUnlocked ? 4 : 3);
  if (courseOrder.includes(source.course)) settings.course = source.course;
  // Money, purchases and records are validated by the progress module.
  return { ...sanitizeProgress(loaded), settings };
}
