// Shop catalogue: machines change handling, skins add looks and an official
// "cheat skill", balloons are looks only. Prices follow the proposal.

// Star ratings (1-5) for the shop cards; the physics multipliers live in `mods`.
// Every machine sums to about the same total so no machine is simply better.
export const machines = [
  {
    id: "balloon",
    name: "バルーンカート",
    price: 0,
    note: "こどもが かいた マシン。なんでも できて、そらを とぶのが とくい！",
    stars: { speed: 3, accel: 3, turn: 3, drift: 3, fly: 5 },
    mods: { topSpeed: 1, accel: 1, steer: 1, drift: 1, flight: 1.2, weight: 1 },
  },
  {
    id: "gt",
    name: "ビュンビュンGT",
    price: 4000,
    note: "まっすぐが はやい。カーブは ドリフトで のりきろう。",
    stars: { speed: 5, accel: 2, turn: 2, drift: 4, fly: 2 },
    mods: { topSpeed: 1.045, accel: 0.9, steer: 0.88, drift: 1.08, flight: 0.85, weight: 1.05 },
  },
  {
    id: "mini",
    name: "ころころミニ",
    price: 4000,
    note: "すぐに はやくなって、くるっと まがれる。かるいので ぶつかると とばされる。",
    stars: { speed: 2, accel: 5, turn: 5, drift: 3, fly: 2 },
    mods: { topSpeed: 0.965, accel: 1.18, steer: 1.14, drift: 1, flight: 0.9, weight: 0.8 },
  },
  {
    id: "truck",
    name: "どっしりトラック",
    price: 6000,
    note: "おもくて おしまけない。アイテムに あたっても すぐ もどれる。",
    stars: { speed: 4, accel: 2, turn: 3, drift: 3, fly: 3 },
    mods: { topSpeed: 1.02, accel: 0.86, steer: 0.96, drift: 0.98, flight: 1, weight: 1.45 },
  },
];

// Cheat skills are passive or limited per lap. None of them raises the
// base top speed, so an expensive skin never wins every situation.
export const skins = [
  {
    id: "normal",
    name: "ノーマル",
    icon: "🏁",
    price: 0,
    colors: { body: "#ee4e50", accent: "#fff8df" },
    skill: null,
    skillText: "とくべつな ちからは ないけど、うでまえで しょうぶ！",
  },
  {
    id: "rainbow",
    name: "にじいろ",
    icon: "🌈",
    price: 1000,
    colors: { body: "#ff6fb5", accent: "#ffe45c" },
    skill: null,
    trail: "rainbow",
    skillText: "みための スキン。はしると にじの しっぽが でる。",
  },
  {
    id: "shark",
    name: "サメ",
    icon: "🦈",
    price: 1500,
    colors: { body: "#258bfa", accent: "#ffffff" },
    skill: null,
    skillText: "みための スキン。にっこり わらう うみの にんきもの。",
  },
  {
    id: "frog",
    name: "カエル",
    icon: "🐸",
    price: 1500,
    colors: { body: "#93dc32", accent: "#ffed86" },
    skill: null,
    skillText: "みための スキン。おおきな めで みちを みつけよう。",
  },
  {
    id: "bear",
    name: "くま",
    icon: "🐻",
    price: 1500,
    colors: { body: "#d88a43", accent: "#ffe3a2" },
    skill: null,
    skillText: "みための スキン。はちみついろの まるい みみが じまん。",
  },
  {
    id: "bird",
    name: "ことり",
    icon: "🐦",
    price: 1500,
    colors: { body: "#55cbfc", accent: "#ffcb37" },
    skill: null,
    skillText: "みための スキン。ちいさな つばさで かぜを きろう。",
  },
  {
    id: "cat",
    name: "ネコ",
    icon: "🐱",
    price: 2000,
    colors: { body: "#f6a6c8", accent: "#ffffff" },
    deco: "cat",
    skill: { id: "cat", steer: 1.12, iceGrip: 0.5 },
    skillText: "カーブで まがりやすい。こおりでも すべりにくい。",
    good: "snow",
  },
  {
    id: "witch",
    name: "まほうつかい",
    icon: "🔮",
    price: 2500,
    colors: { body: "#793cd6", accent: "#ffba32" },
    skill: null,
    skillText: "みための スキン。とんがりぼうしと ほうきで しゅっぱつ！",
  },
  {
    id: "rabbit",
    name: "うさぎ",
    icon: "🐰",
    price: 3000,
    colors: { body: "#ffffff", accent: "#ff8fb1" },
    deco: "rabbit",
    skill: { id: "rabbit", jump: 1.3, trickBoost: 1.6 },
    skillText: "ジャンプが たかい。トリックの かそくが ながい。",
    good: "candy",
  },
  {
    id: "penguin",
    name: "ペンギン",
    icon: "🐧",
    price: 4000,
    colors: { body: "#2f3a56", accent: "#ffffff" },
    deco: "penguin",
    skill: { id: "penguin", slipTime: 0.5 },
    skillText: "バナナや こおりボールで すべる じかんが はんぶん。",
    good: "snow",
  },
  {
    id: "balloonking",
    name: "バルーンキング",
    icon: "👑",
    price: 7000,
    colors: { body: "#ffcf3f", accent: "#7a4fd8" },
    deco: "crown",
    skill: { id: "balloonking", gauge: 1.5 },
    skillText: "ふうせんパワーが 1.5ばい。ながく とべる。",
    good: "sky",
  },
  {
    id: "rocket",
    name: "ロケット",
    icon: "🚀",
    price: 10000,
    colors: { body: "#e8eef7", accent: "#ff5a3c" },
    deco: "fins",
    skill: { id: "rocket", startDash: 1.6, firstLapRocket: true },
    skillText: "スタートダッシュが つよい。1しゅうめに ロケットを 1こ もらえる。",
    good: "town",
  },
  {
    id: "ninja",
    name: "ニンジャ",
    icon: "🌀",
    price: 15000,
    colors: { body: "#3b3f6b", accent: "#ff4f6d" },
    deco: "scarf",
    skill: { id: "ninja", dodgePerLap: 1 },
    skillText: "1しゅうに 1かい、こうげきを じどうで よける。",
    good: "candy",
  },
  {
    id: "dragon",
    name: "ドラゴン",
    icon: "🐲",
    price: 20000,
    colors: { body: "#3fbf6f", accent: "#ffd84a" },
    deco: "dragon",
    skill: { id: "dragon", flightAccel: 5 },
    skillText: "そらを とんでいると だんだん はやくなる（さいだい +5）。",
    good: "sky",
  },
  {
    id: "legend",
    name: "でんせつのカート",
    icon: "🌟",
    price: 50000,
    colors: { body: "#ffd23f", accent: "#fff6d6" },
    deco: "legend",
    trail: "gold",
    skill: { id: "legend", goldTurboPerLap: 1, goldTurboSeconds: 2.4 },
    skillText: "1しゅうに 1かい、3だんドリフトが きんの ターボに なる。",
    good: "snow",
  },
];

// Balloon shapes are cosmetic. "round" is the original drawing.
export const balloons = [
  { id: "round", name: "まる", price: 0, colors: ["#ff5fa2", "#3a8df0"] },
  { id: "heart", name: "ハート", price: 500, colors: ["#ff5f7e", "#ff9ec0"] },
  { id: "star", name: "ほし", price: 500, colors: ["#ffd23f", "#ffb03f"] },
  { id: "cloud", name: "くも", price: 800, colors: ["#ffffff", "#dff3ff"] },
  { id: "cat", name: "ネコ", price: 1200, colors: ["#f6a6c8", "#c9a2ff"] },
  { id: "rainbow", name: "にじいろ", price: 1500, colors: ["rainbow", "rainbow"] },
];

export const catalogue = { machine: machines, skin: skins, balloon: balloons };

export function findItem(kind, id) {
  return catalogue[kind]?.find((entry) => entry.id === id) || null;
}

// The skill a racer may use in this race; fair races disable every cheat.
export function activeSkill(skinId, fairRace) {
  if (fairRace) return null;
  return findItem("skin", skinId)?.skill || null;
}
