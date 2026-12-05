// Saved progress apart from settings: money, purchases, records and titles.
// Every loader tolerates broken or hostile data and falls back to defaults.
import { achievements } from "../data/achievements.js";
import { catalogue, findItem } from "../data/shop.js";
import { GP_WIN_BONUS, racePrize } from "./rewards.js";

export const MAX_MONEY = 9999999;
const COURSE_IDS = ["town", "candy", "snow", "sky"];
const STAT_KEYS = ["races", "wins", "podiums", "miniturbos", "mathCorrect", "mathTotal", "coins", "rings"];

export function defaultProgress() {
  return {
    money: 0,
    owned: { machine: ["balloon"], skin: ["normal"], balloon: ["round"] },
    equipped: { machine: "balloon", skin: "normal", balloon: "round" },
    bestTimes: {},
    goldTimes: [],
    achievements: [],
    trophies: [],
    courseWins: [],
    stats: Object.fromEntries(STAT_KEYS.map((key) => [key, 0])),
  };
}

const wholeNumber = (value, max = MAX_MONEY) =>
  Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;

const idList = (value, allowed) =>
  Array.isArray(value) ? [...new Set(value.filter((id) => allowed.includes(id)))] : [];

// Rebuilds progress from whatever was stored, keeping only known values.
export function sanitizeProgress(raw) {
  const progress = defaultProgress();
  if (!raw || typeof raw !== "object") return progress;
  progress.money = wholeNumber(raw.money);
  for (const kind of Object.keys(catalogue)) {
    const ids = catalogue[kind].map((entry) => entry.id);
    const owned = idList(raw.owned?.[kind], ids);
    progress.owned[kind] = [...new Set([...progress.owned[kind], ...owned])];
    const equipped = raw.equipped?.[kind];
    if (progress.owned[kind].includes(equipped)) progress.equipped[kind] = equipped;
  }
  for (const course of COURSE_IDS) {
    const time = raw.bestTimes?.[course];
    if (Number.isFinite(time) && time > 10) progress.bestTimes[course] = time;
  }
  progress.goldTimes = idList(raw.goldTimes, COURSE_IDS);
  progress.achievements = idList(raw.achievements, achievements.map((entry) => entry.id));
  progress.courseWins = idList(raw.courseWins, COURSE_IDS);
  progress.trophies = Array.isArray(raw.trophies)
    ? raw.trophies
      .filter((trophy) => trophy && Number.isInteger(trophy.difficulty) && trophy.difficulty >= 0 && trophy.difficulty <= 4)
      .map((trophy) => ({ cup: "rainbow", difficulty: trophy.difficulty, math: Boolean(trophy.math) }))
      .slice(0, 20)
    : [];
  for (const key of STAT_KEYS) progress.stats[key] = wholeNumber(raw.stats?.[key]);
  return progress;
}

export function canBuy(progress, kind, id) {
  const item = findItem(kind, id);
  if (!item) return { ok: false, reason: "missing" };
  if (progress.owned[kind].includes(id)) return { ok: false, reason: "owned" };
  if (progress.money < item.price) return { ok: false, reason: "money", need: item.price - progress.money };
  return { ok: true, item };
}

// Buys and equips an item. Returns the same shape as canBuy.
export function buy(progress, kind, id) {
  const result = canBuy(progress, kind, id);
  if (!result.ok) return result;
  progress.money -= result.item.price;
  progress.owned[kind].push(id);
  progress.equipped[kind] = id;
  return result;
}

export function equip(progress, kind, id) {
  if (!progress.owned[kind]?.includes(id)) return false;
  progress.equipped[kind] = id;
  return true;
}

function addMoney(progress, amount) {
  progress.money = Math.min(MAX_MONEY, progress.money + amount);
}

// Applies one finished race (or time attack run) to progress.
// `race` fields: mode, course, difficulty, position, racers, worstPosition, time,
// coins, itemsUsed, mathCorrect, mathTotal, miniturbos, ringsPassed, ringTotal,
// secretsFound, skinId, goldTime (time attack only), gpWon.
export function applyRaceResult(progress, race) {
  const summary = { ...race };
  if (race.mode === "ta" && Number.isFinite(race.time)) {
    const best = progress.bestTimes[race.course];
    summary.newBest = !best || race.time < best;
    if (summary.newBest) progress.bestTimes[race.course] = race.time;
    summary.firstGold = Number.isFinite(race.goldTime) && race.time <= race.goldTime
      && !progress.goldTimes.includes(race.course);
    if (summary.firstGold) progress.goldTimes.push(race.course);
  }
  const prize = racePrize(summary);
  addMoney(progress, prize.total);

  const stats = progress.stats;
  if (race.mode !== "free") stats.races += 1;
  // Wins and podiums only count against rivals (time attack is solo).
  if (["keisan", "normal", "gp"].includes(race.mode) && (race.racers ?? 8) > 1) {
    stats.wins += race.position === 1 ? 1 : 0;
    stats.podiums += race.position <= 3 ? 1 : 0;
  }
  stats.miniturbos += wholeNumber(race.miniturbos);
  stats.mathCorrect += wholeNumber(race.mathCorrect);
  stats.mathTotal += wholeNumber(race.mathTotal);
  stats.coins += wholeNumber(race.coins);
  stats.rings += wholeNumber(race.ringsPassed);
  if (race.position === 1 && ["keisan", "normal", "gp"].includes(race.mode)
    && COURSE_IDS.includes(race.course) && !progress.courseWins.includes(race.course)) {
    progress.courseWins.push(race.course);
  }

  const unlocked = unlockAchievements(progress, summary);
  return { prize, unlocked, summary };
}

// Free drive and time attack have no rivals, so position-based titles skip them.
function unlockAchievements(progress, summary) {
  const unlocked = [];
  const ranked = ["keisan", "normal", "gp"].includes(summary.mode);
  for (const entry of achievements) {
    if (progress.achievements.includes(entry.id)) continue;
    const raceView = ranked ? summary : { ...summary, position: 99 };
    if (!entry.check(raceView, progress.stats, progress)) continue;
    progress.achievements.push(entry.id);
    addMoney(progress, entry.bonus);
    unlocked.push(entry);
  }
  return unlocked;
}

// Records the end of a grand prix. Winning pays the cup bonus and a trophy.
export function applyGrandPrix(progress, { won, difficulty, math }) {
  if (!won) return { bonus: 0, trophy: null, unlocked: [] };
  addMoney(progress, GP_WIN_BONUS);
  const trophy = { cup: "rainbow", difficulty, math: Boolean(math) };
  const exists = progress.trophies.some((entry) => entry.difficulty === difficulty && entry.math === trophy.math);
  if (!exists) progress.trophies.push(trophy);
  const unlocked = unlockAchievements(progress, { mode: "gp", gpWon: true, position: 99 });
  return { bonus: GP_WIN_BONUS, trophy, unlocked };
}

export function earnedTitles(progress) {
  return achievements.filter((entry) => progress.achievements.includes(entry.id));
}
