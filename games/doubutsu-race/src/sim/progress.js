// Save data, rewards, shop and achievements. Pure functions so they can be tested in Node.

import { STARTER_ANIMALS, ALL_ANIMALS } from "./animals.js";
import { COURSE_ORDER } from "./courses.js";
import { cleanName } from "./player-name.js";

export const SHOP = [
  ...[
    ["rabbit", "alt1", "ミルクティー"], ["rabbit", "alt2", "ラベンダー"],
    ["lion", "alt1", "ひまわり"], ["lion", "alt2", "ホワイト"],
    ["cheetah", "alt1", "ゆきいろ"], ["cheetah", "alt2", "ピーチ"],
    ["dog", "alt1", "しろくろ"], ["dog", "alt2", "チョコ"],
    ["cat", "alt1", "オレンジ"], ["cat", "alt2", "くろねこ"],
    ["squirrel", "alt1", "グレー"], ["squirrel", "alt2", "ゆめいろ"],
  ].map(([animal, value, name]) => ({ id: `color:${animal}:${value}`, type: "color", animal, value, name, price: 600 })),
  { id: "hat:ribbon", type: "hat", value: "ribbon", name: "リボン", icon: "🎀", price: 500 },
  { id: "hat:cap", type: "hat", value: "cap", name: "ぼうし", icon: "🧢", price: 500 },
  { id: "hat:flower", type: "hat", value: "flower", name: "おはな", icon: "🌼", price: 600 },
  { id: "hat:leaf", type: "hat", value: "leaf", name: "はっぱ", icon: "🍃", price: 400 },
  { id: "hat:party", type: "hat", value: "party", name: "パーティー", icon: "🎉", price: 800 },
  { id: "hat:glasses", type: "hat", value: "glasses", name: "サングラス", icon: "🕶️", price: 900 },
  { id: "hat:tophat", type: "hat", value: "tophat", name: "シルクハット", icon: "🎩", price: 1200 },
  { id: "hat:crown", type: "hat", value: "crown", name: "おうかん", icon: "👑", price: 2000 },
  { id: "trail:stars", type: "trail", value: "stars", name: "ほしの あしあと", icon: "⭐", price: 1000 },
  { id: "trail:hearts", type: "trail", value: "hearts", name: "ハートの あしあと", icon: "💗", price: 1000 },
  { id: "trail:bubbles", type: "trail", value: "bubbles", name: "あわの あしあと", icon: "🫧", price: 1000 },
  { id: "trail:rainbow", type: "trail", value: "rainbow", name: "にじの あしあと", icon: "🌈", price: 2200 },
  { id: "dance:spin", type: "dance", value: "spin", name: "くるくる ダンス", icon: "💫", price: 700 },
  { id: "dance:wave", type: "dance", value: "wave", name: "ばんざい ダンス", icon: "🙌", price: 700 },
  { id: "animal:squirrel", type: "animal", value: "squirrel", name: "リス", icon: "🐿️", price: 4000 },
];

export const ACHIEVEMENTS = [
  { id: "firstGoal", name: "はじめての ゴール", icon: "🏁" },
  { id: "firstWin", name: "はじめての 1い", icon: "🥇" },
  { id: "noFall", name: "いちども おちずに ゴール", icon: "🛡️" },
  { id: "comeback", name: "さいかいから ぎゃくてん 1い", icon: "🔥" },
  { id: "rabbitJump", name: "うさぎで たかい だんだんを ジャンプ", icon: "🐰" },
  { id: "catShortcut", name: "ねこで ひみつの ちかみち", icon: "🐱" },
  { id: "cheetahJump", name: "チーターで だいジャンプ", icon: "🐆" },
  { id: "lion5", name: "ライオンで 5ひき ぱっくん", icon: "🦁" },
  { id: "dogAll", name: "いぬで ライバル ぜんいん すやすや", icon: "🐶" },
  { id: "allWin", name: "5しゅるい ぜんぶで 1い", icon: "🏆" },
  { id: "allCourses", name: "ぜんぶの コースを クリア", icon: "🗺️" },
  { id: "gpWin", name: "グランプリ ゆうしょう", icon: "👑" },
  { id: "survivor", name: "いきのこりバトルで のこった", icon: "💪" },
  { id: "changeAll", name: "チェンジレースで 5しゅるいに へんしん", icon: "🔄" },
  { id: "cannon", name: "びっくりたいほうで とんだ", icon: "💥" },
  { id: "plaza", name: "アニマルひろばで あそんだ", icon: "🌳" },
  { id: "shopper", name: "はじめての おかいもの", icon: "🛍️" },
  { id: "knight", name: "ふわふわソードで ナイトを たおした", icon: "🗡️" },
  { id: "snowman", name: "ゆきだるまを つくった", icon: "⛄" },
  { id: "allEvents", name: "ぜんぶいり アスレチックを かんそう", icon: "🎪" },
  { id: "skyGoal", name: "とんで こいで アスレチックを かんそう", icon: "🚲" },
  { id: "bowling", name: "でんぐりがえしで ピンを 10ぽん", icon: "🎳" },
  { id: "recordTA", name: "タイムアタックで じこベスト", icon: "⏱️" },
];

const PLACE_COINS = [500, 300, 200, 100, 100, 100, 50, 50];
export const DIFF_BONUS = { nonbiri: 0.6, kantan: 0.8, futsuu: 1, muzukashii: 1.3, gekimuzu: 1.6 };

export function defaultProgress() {
  const equipped = {};
  for (const id of ALL_ANIMALS) equipped[id] = { color: "base", hat: "none", trail: "none", dance: "hop" };
  return {
    version: 1,
    playerName: "",
    coins: 0,
    owned: [],
    equipped,
    records: {},
    timeRecords: {},
    achievements: {},
    trophies: {},
    stats: { races: 0, wins: 0, eats: 0, sleeps: 0, falls: 0, winsBy: {}, changed: [] },
    settings: { sound: true, music: 0.5, interference: true, assist: false, quality: "auto", camera: "normal", reducedMotion: false, difficulty: "kantan" },
    last: { animal: "rabbit", course: "wakuwaku" },
    seenHelp: false,
  };
}

// Merges stored data over the defaults so old or partial saves always load.
export function loadProgress(raw) {
  const base = defaultProgress();
  if (!raw || typeof raw !== "object") return base;
  const p = { ...base, ...raw };
  p.playerName = cleanName(raw.playerName);
  p.coins = Number.isFinite(raw.coins) ? Math.max(0, Math.floor(raw.coins)) : 0;
  p.owned = Array.isArray(raw.owned) ? raw.owned.filter((id) => typeof id === "string") : [];
  p.equipped = { ...base.equipped };
  for (const id of ALL_ANIMALS) p.equipped[id] = { ...base.equipped[id], ...(raw.equipped?.[id] || {}) };
  p.settings = { ...base.settings, ...(raw.settings || {}) };
  p.stats = { ...base.stats, ...(raw.stats || {}) };
  p.last = { ...base.last, ...(raw.last || {}) };
  for (const key of ["records", "timeRecords", "achievements", "trophies"]) p[key] = raw[key] && typeof raw[key] === "object" ? raw[key] : {};
  return p;
}

export function owns(progress, id) {
  return progress.owned.includes(id);
}

export function animalUnlocked(progress, animal) {
  return STARTER_ANIMALS.includes(animal) || owns(progress, `animal:${animal}`);
}

export function buy(progress, id) {
  const item = SHOP.find((s) => s.id === id);
  if (!item) return { ok: false, reason: "ないよ" };
  if (owns(progress, id)) return { ok: false, reason: "もう もっているよ" };
  if (progress.coins < item.price) return { ok: false, reason: "コインが たりないよ" };
  progress.coins -= item.price;
  progress.owned.push(id);
  const unlocked = [];
  if (!progress.achievements.shopper) {
    progress.achievements.shopper = true;
    unlocked.push("shopper");
  }
  return { ok: true, item, unlocked };
}

// Equips an owned look item (or "base"/"none"/"hop", which are always available).
export function equip(progress, animal, type, value) {
  const free = { color: "base", hat: "none", trail: "none", dance: "hop" };
  const id = type === "color" ? `color:${animal}:${value}` : `${type}:${value}`;
  if (value !== free[type] && !owns(progress, id)) return false;
  progress.equipped[animal][type] = value;
  return true;
}

// Builds the reward summary for a finished race and applies it to the save data.
// `summary`: { mode, course, difficulty, animal, place, racers, time, finished, stats, gpWin, survived, changedTo }
export function applyResult(progress, summary) {
  const lines = [];
  const unlocked = [];
  const award = (id) => {
    if (!progress.achievements[id]) {
      progress.achievements[id] = true;
      unlocked.push(id);
    }
  };
  const bonus = DIFF_BONUS[summary.difficulty] ?? 1;
  const { mode, place, stats } = summary;
  let coins = 0;
  if (mode === "race" || mode === "change" || mode === "gp") {
    const base = Math.round((PLACE_COINS[place - 1] ?? 50) * bonus);
    lines.push({ label: `${place}い`, coins: base });
    coins += base;
    if (stats.falls === 0) {
      lines.push({ label: "いちども おちなかった", coins: 100 });
      coins += 100;
    }
    if (stats.shortcuts.length) {
      const c = stats.shortcuts.length * 50;
      lines.push({ label: "ちかみち はっけん", coins: c });
      coins += c;
    }
  } else if (mode === "survival") {
    const base = Math.round([400, 250, 150, 100, 80, 60, 50, 50][place - 1] * bonus);
    lines.push({ label: summary.survived ? "さいごまで のこった！" : `${place}い`, coins: base });
    coins += base;
  } else if (mode === "time") {
    lines.push({ label: "ゴール", coins: 100 });
    coins += 100;
  }

  // Records per course and animal.
  if (summary.course && (mode === "race" || mode === "gp" || mode === "change")) {
    const course = (progress.records[summary.course] ||= {});
    const rec = (course[summary.animal] ||= { plays: 0, wins: 0, bestPlace: 99, bestTime: null });
    rec.plays++;
    if (place === 1) rec.wins++;
    rec.bestPlace = Math.min(rec.bestPlace, place);
    if (summary.finished && (rec.bestTime == null || summary.time < rec.bestTime)) rec.bestTime = summary.time;
  }
  let newRecord = false;
  if (mode === "time" && summary.finished) {
    const course = (progress.timeRecords[summary.course] ||= {});
    const prev = course[summary.animal];
    if (prev == null || summary.time < prev) {
      course[summary.animal] = summary.time;
      newRecord = prev != null;
      if (prev != null) {
        lines.push({ label: "じこベスト こうしん！", coins: 200 });
        coins += 200;
        award("recordTA");
      }
    }
  }

  // Lifetime stats.
  progress.stats.races++;
  progress.stats.eats += stats.eats || 0;
  progress.stats.sleeps += stats.sleeps || 0;
  progress.stats.falls += stats.falls || 0;
  if (place === 1 && mode !== "time") {
    progress.stats.wins++;
    progress.stats.winsBy[summary.animal] = (progress.stats.winsBy[summary.animal] || 0) + 1;
  }

  // Achievements.
  if (summary.finished) award("firstGoal");
  if (place === 1 && (mode === "race" || mode === "gp" || mode === "change")) award("firstWin");
  if (summary.finished && stats.falls === 0 && mode !== "time") award("noFall");
  if (place === 1 && summary.racers >= 6 && stats.worstRank >= summary.racers) award("comeback");
  const found = (animal) => (stats.shortcutAnimals || []).includes(animal);
  if (summary.animal === "rabbit" && found("rabbit")) award("rabbitJump");
  if (summary.animal === "cat" && found("cat")) award("catShortcut");
  if (summary.animal === "cheetah" && found("cheetah")) award("cheetahJump");
  if (stats.shortcuts.includes("びっくり たいほう")) award("cannon");
  if (stats.knights > 0) award("knight");
  if (stats.snowmen > 0) award("snowman");
  if (summary.finished && summary.course === "zenbu") award("allEvents");
  if (summary.finished && summary.course === "tonde") award("skyGoal");
  if (stats.pins >= 10) award("bowling");
  if (progress.stats.eats >= 5) award("lion5");
  if (summary.animal === "dog" && summary.racers >= 4 && stats.maxSleepAtOnce >= summary.racers - 1) award("dogAll");
  if (STARTER_ANIMALS.every((a) => progress.stats.winsBy[a])) award("allWin");
  if (COURSE_ORDER.every((c) => Object.values(progress.records[c] || {}).some((r) => r.bestTime != null))) award("allCourses");
  if (summary.gpWin) award("gpWin");
  if (mode === "survival" && summary.survived) award("survivor");
  if (mode === "change") {
    const set = new Set([...(progress.stats.changed || []), ...(summary.changedTo || [])]);
    progress.stats.changed = [...set];
    if (STARTER_ANIMALS.every((a) => set.has(a))) award("changeAll");
  }

  progress.coins += coins;
  return { coins, lines, unlocked, newRecord };
}

export function recordFor(progress, course, animal) {
  return progress.records[course]?.[animal] || null;
}
