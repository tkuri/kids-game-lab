import { achievements } from "../data/achievements.js";
import { characters, characterFor } from "../data/characters.js";
import { cosmetics } from "../data/cosmetics.js";
import { normalizeConfig } from "./game.js";
import { calculateRewards } from "./rewards.js";

export const catalog = [
  ...characters
    .filter((character) => character.price)
    .map((character) => ({
      id: character.id,
      price: character.price,
      slot: "character",
      role: character.role,
    })),
  ...cosmetics,
];
const initialUnlocks = characters.filter((character) => !character.price).map((character) => character.id);
const allUnlocks = new Set([...initialUnlocks, ...catalog.map((entry) => entry.id)]);
const counters = ["games", "wins", "rescues", "captures", "missions", "escapes", "hunterWins"];

function cleanNumber(value, max = 1_000_000_000) {
  return Number.isFinite(value) && value >= 0 ? Math.min(max, Math.floor(value)) : 0;
}

export function defaultProgress() {
  return {
    version: 1,
    stars: 0,
    unlocked: [...initialUnlocks],
    achievements: [],
    totals: Object.fromEntries(counters.map((key) => [key, 0])),
    selected: { runner: "piko", hunter: "gurasan" },
    names: {},
    looks: {},
    settings: {
      sound: true,
      reducedMotion: false,
      bgmVolume: 0.4,
      buttonSize: 1,
      defaultEvents: true,
      lastConfig: normalizeConfig(),
    },
  };
}

// Input can be the parsed storage value or a damaged JSON string. Never mutates it.
export function validateProgress(raw) {
  const result = defaultProgress();
  try {
    if (typeof raw === "string") raw = JSON.parse(raw);
    if (!raw || typeof raw !== "object" || Array.isArray(raw) || raw.version !== 1) return result;
    if (raw.names && typeof raw.names === "object" && !Array.isArray(raw.names)) {
      for (const { id } of characters) {
        if (!Object.hasOwn(raw.names, id)) continue;
        const name = cleanName(raw.names[id]);
        if (name) result.names[id] = name;
      }
    }
    result.stars = cleanNumber(raw.stars);
    if (Array.isArray(raw.unlocked))
      result.unlocked = [
        ...new Set([
          ...initialUnlocks,
          ...raw.unlocked.filter((id) => typeof id === "string" && allUnlocks.has(id)),
        ]),
      ];
    for (const key of counters) result.totals[key] = cleanNumber(raw.totals?.[key]);
    for (const role of ["runner", "hunter"]) {
      const id = raw.selected?.[role];
      if (typeof id === "string" && characterFor(id, role).id === id && result.unlocked.includes(id))
        result.selected[role] = id;
    }
    if (raw.looks && typeof raw.looks === "object") {
      for (const character of characters) {
        const saved = raw.looks[character.id];
        if (!saved || typeof saved !== "object") continue;
        const look = {};
        for (const cosmetic of cosmetics) {
          if (saved[cosmetic.slot] === cosmetic.value && result.unlocked.includes(cosmetic.id))
            look[cosmetic.slot] = cosmetic.value;
        }
        result.looks[character.id] = look;
      }
    }
    if (typeof raw.settings?.sound === "boolean") result.settings.sound = raw.settings.sound;
    if (typeof raw.settings?.reducedMotion === "boolean")
      result.settings.reducedMotion = raw.settings.reducedMotion;
    if (Number.isFinite(raw.settings?.bgmVolume))
      result.settings.bgmVolume = Math.max(0, Math.min(1, raw.settings.bgmVolume));
    if ([1, 1.2, 1.4].includes(raw.settings?.buttonSize))
      result.settings.buttonSize = raw.settings.buttonSize;
    if (typeof raw.settings?.defaultEvents === "boolean")
      result.settings.defaultEvents = raw.settings.defaultEvents;
    if (raw.settings?.lastConfig && typeof raw.settings.lastConfig === "object")
      result.settings.lastConfig = normalizeConfig(raw.settings.lastConfig);
    result.achievements = achievements
      .filter((entry) => result.totals[entry.stat] >= entry.goal)
      .map((entry) => entry.id);
    for (const achievement of achievements.filter((entry) => result.achievements.includes(entry.id))) {
      if (!result.unlocked.includes(achievement.unlock)) result.unlocked.push(achievement.unlock);
    }
    return result;
  } catch {
    return defaultProgress();
  }
}

export function purchase(raw, id) {
  const progress = validateProgress(raw);
  const entry = catalog.find((item) => item.id === id);
  if (!entry) return { progress, ok: false, reason: "unknown" };
  if (progress.unlocked.includes(id)) return { progress, ok: false, reason: "owned" };
  if (progress.stars < entry.price) return { progress, ok: false, reason: "stars" };
  progress.stars -= entry.price;
  progress.unlocked.push(id);
  return { progress, ok: true, reason: null };
}

export function equip(raw, characterId, cosmeticId) {
  const progress = validateProgress(raw);
  const character = characters.find((entry) => entry.id === characterId);
  if (!character || !progress.unlocked.includes(characterId)) return { progress, ok: false };
  if (cosmeticId === undefined) {
    progress.selected[character.role] = characterId;
    return { progress, ok: true };
  }
  const cosmetic = cosmetics.find((entry) => entry.id === cosmeticId);
  if (!cosmetic || !progress.unlocked.includes(cosmeticId)) return { progress, ok: false };
  progress.looks[characterId] = { ...progress.looks[characterId], [cosmetic.slot]: cosmetic.value };
  return { progress, ok: true };
}

export function applyResult(raw, summary) {
  const progress = validateProgress(raw);
  const rewards = calculateRewards(summary);
  if (!summary.completed || summary.mode === "free")
    return { progress, rewards, newUnlocks: [], newAchievements: [] };
  const count = (n) => cleanNumber(n, 10000);
  progress.stars += rewards.total;
  progress.totals.games++;
  if (summary.role === summary.outcome) progress.totals.wins++;
  progress.totals.rescues += count(summary.rescues);
  progress.totals.captures += count(summary.captures);
  progress.totals.missions += count(summary.role === "hunter" ? summary.hunterMissions : summary.missions);
  if (summary.escaped) progress.totals.escapes++;
  if (summary.role === "hunter" && summary.outcome === "hunter") progress.totals.hunterWins++;
  const next = validateProgress(progress);
  return {
    progress: next,
    rewards,
    newUnlocks: next.unlocked.filter((id) => !progress.unlocked.includes(id)),
    newAchievements: next.achievements.filter((id) => !progress.achievements.includes(id)),
  };
}

const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter("ja") : null;

export function cleanName(value, editing = false) {
  if (typeof value !== "string") return "";
  const text = value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "").trim().replace(/\s+/gu, " ");
  let name = "";
  let count = 0;
  for (const unit of segmenter?.segment(text) ?? text) {
    if (++count > 8) break;
    name += unit.segment ?? unit;
  }
  return editing && value.endsWith(" ") && count < 8 && name ? name + " " : name.trimEnd();
}

export function displayName(character, progress) {
  return progress.names?.[character.id] || character.name;
}
