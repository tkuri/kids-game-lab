import { storage } from "../../../shared/storage.js";
import { ACHIEVEMENTS, SKINS } from "./data.js";
import { player, calculateReward } from "./simulation.js";
const emptyStats = () => ({ matches: 0, wins: 0, best: 0, clears: [] });
export const defaults = () => ({
  coins: 0,
  owned: ["runner:default", "hunter:default"],
  equipped: { runner: "default", hunter: "default" },
  achievements: [],
  title: "",
  records: { runner: emptyStats(), hunter: emptyStats() },
  settings: { volume: 0.35, effects: true, music: true, buttonSize: 1 },
});
const save = storage("tousouchuu");
export function loadProgress() {
  const base = defaults(),
    raw = save.load(base);
  base.coins = Number.isFinite(raw.coins)
    ? Math.max(0, Math.floor(raw.coins))
    : 0;
  base.owned = Array.isArray(raw.owned)
    ? [
        ...new Set([
          ...base.owned,
          ...raw.owned.filter((x) => typeof x === "string"),
        ]),
      ]
    : base.owned;
  base.achievements = Array.isArray(raw.achievements)
    ? raw.achievements.filter((id) => ACHIEVEMENTS.some((a) => a[0] === id))
    : [];
  for (const role of ["runner", "hunter"]) {
    const skin = raw.equipped?.[role];
    if (
      SKINS[role].some((s) => s[0] === skin) &&
      base.owned.includes(role + ":" + skin)
    )
      base.equipped[role] = skin;
    const stats = raw.records?.[role];
    if (stats) {
      for (const key of ["matches", "wins", "best"])
        base.records[role][key] = Number.isFinite(stats[key])
          ? Math.max(0, Math.floor(stats[key]))
          : 0;
      base.records[role].clears = Array.isArray(stats.clears)
        ? stats.clears.filter((n) => Number.isInteger(n) && n >= 0 && n <= 4)
        : [];
    }
  }
  if (base.achievements.includes(raw.title)) base.title = raw.title;
  for (const key of ["effects", "music"])
    if (typeof raw.settings?.[key] === "boolean")
      base.settings[key] = raw.settings[key];
  if (Number.isFinite(raw.settings?.volume))
    base.settings.volume = Math.max(0, Math.min(1, raw.settings.volume));
  if ([0.85, 1, 1.2].includes(raw.settings?.buttonSize))
    base.settings.buttonSize = raw.settings.buttonSize;
  return base;
}
export const persist = (progress) => save.save(progress);
export function completeMatch(progress, s) {
  const p = player(s),
    won = s.winner === s.mode,
    reward = calculateReward(s),
    stats = progress.records[s.mode],
    before = new Set(progress.achievements);
  progress.coins += reward;
  stats.matches++;
  stats.wins += Number(won);
  stats.best = Math.max(stats.best, reward);
  const add = (id) => {
    if (!progress.achievements.includes(id)) progress.achievements.push(id);
  };
  if (won) {
    stats.clears = [...new Set([...stats.clears, s.difficulty])];
    add("level-" + s.difficulty);
    if (s.difficulty === 4) add("legend");
  }
  if (s.secretFound) add("secret");
  if (p.status === "escaped") {
    add("runner-win");
    if (p.used === 0) add("no-items");
    if (!p.seen) add("unseen");
    if (
      s.actors
        .filter((a) => a.role === "runner")
        .every((a) => a.status === "escaped")
    )
      add("all");
  }
  if (won && s.mode === "hunter") {
    add("hunter-win");
    if (s.totalRescues === 0) add("no-rescues");
    if (s.reason === "complete") {
      if (s.time - s.prep <= 60) add("fast");
      if (!p.used) add("no-abilities");
    }
  }
  for (const role of ["runner", "hunter"])
    for (const skin of SKINS[role])
      if (
        skin[4] &&
        progress.achievements.includes(skin[4]) &&
        !progress.owned.includes(role + ":" + skin[0])
      )
        progress.owned.push(role + ":" + skin[0]);
  return {
    reward,
    newAchievements: progress.achievements.filter((a) => !before.has(a)),
    saved: persist(progress),
  };
}
export function buySkin(progress, role, id) {
  const skin = SKINS[role]?.find((s) => s[0] === id);
  if (!skin) return false;
  const key = role + ":" + id;
  if (!progress.owned.includes(key)) {
    if (skin[4] || progress.coins < skin[3]) return false;
    progress.coins -= skin[3];
    progress.owned.push(key);
  }
  progress.equipped[role] = id;
  persist(progress);
  return true;
}
