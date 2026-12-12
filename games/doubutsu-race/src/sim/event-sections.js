// Sections for the "ぜんぶいり アスレチック" course, drawn by a child as one long snake of events:
// jump over, run, obstacles, car, sword duel, eating contest, mountain, down underground, swim,
// duel, boat, tightrope, snowman, and a car to the goal. Same conventions as sections.js.

import { slideWalls, sideDecor } from "./sections.js";
import { SWIM_DEPTH } from "./vehicles.js";

const WATER = "water";

// 「とびこえる」: five big stones across the water. The middle one smiles, like in the drawing.
export function steppingBlocks(b, z) {
  const len = 42;
  b.stage(z, "🪨", "とびこえる", "いしから いしへ ジャンプ！");
  b.floor(-8, 8, z, z + 7);
  b.checkpoint(z + 1, 0, -6, 6);
  const left = [{ x: -2, z: z + 6.2 }];
  const right = [{ x: 2, z: z + 6.2 }];
  [0.2, 0.5, 0.8, 0.5, 0.2].forEach((top, i) => {
    const z0 = z + 9.4 + i * 5.5;
    const x = i % 2 ? 1.2 : -1.2;
    b.box(x - 4, x + 4, top - 4, top, z0, z0 + 3, { mat: i % 2 ? "block2" : "block" });
    left.push({ x: x - 2, z: z0 + 1.5 });
    right.push({ x: x + 2, z: z0 + 1.5 });
    if (i === 2) b.deco("smile", x, top, z0 + 1.5);
  });
  b.floor(-8, 8, z + 36.8, z + len);
  left.push({ x: -2, z: z + len });
  right.push({ x: 2, z: z + len });
  b.segment(z, z + len, [{ id: "left", nodes: left }, { id: "right", nodes: right }]);
  b.sign("とびこえよう！", -6, 0, z + 3);
  b.deco(WATER, 0, -2.2, z + 20, { w: 44, d: 32 });
  return z + len;
}

// 「しょうがいぶつ」: two lanes full of soft shapes. Some stand still, some slide sideways.
export function shapeLanes(b, z) {
  const len = 46;
  b.stage(z, "⭐", "しょうがいぶつ", "ぷにぷにの かたちを よけて すすもう");
  b.floor(-8, 8, z, z + len);
  b.rails(-8, 8, z, z + len);
  b.checkpoint(z + 1, 0, -6, 6);
  b.box(-0.35, 0.35, 0, 1, z + 6, z + 39, { mat: "rail", noAssist: true });
  const shapes = [
    ["circle", "star"], ["triangle", "circle"], ["heart", "blob"],
    ["star", "heart"], ["circle", "triangle"], ["blob", "star"],
  ];
  shapes.forEach(([a, c], i) => {
    const dz = z + 10 + i * 5.2;
    const sliding = i % 2 === 1;
    const side = i % 4 < 2 ? 1 : -1;
    const base = { type: "bumper", y: 0, z: dz, r: 1.15, hgt: 2.2, reach: 2, period: 3.4, offset: i * 1.1 };
    b.hazard({ ...base, x: -4.2 + (sliding ? 0 : side * 1.6), amp: sliding ? 1.9 : 0, look: a, tone: i });
    b.hazard({ ...base, x: 4.2 - (sliding ? 0 : side * 1.6), amp: sliding ? -1.9 : 0, look: c, tone: i + 3 });
  });
  const lane = (id, x) => ({
    id,
    nodes: [{ x, z: z + 4 }, { x, z: z + 39, weave: [x - 2.8, x + 2.8] }, { x: 0, z: z + len }],
  });
  b.segment(z, z + len, [lane("left", -4.2), lane("right", 4.2)]);
  b.sign("しょうがいぶつ", 0, 0, z + 4);
  sideDecor(b, z, z + len, 10);
  return z + len;
}

// 「くるまに のって しゅっぱつ」「くるまに のって ゴール」: everyone gets a kart at the garage line.
// `through` keeps the karts going past the end of this section (to the finish line).
export function carRoad(b, z, { len = 64, finale = false, through = 0 } = {}) {
  if (finale) b.stage(z, "🏎️", "くるまで ゴール", "さいごは くるまで ぶっとばせ！");
  else b.stage(z, "🚗", "くるま", "くるまに のって しゅっぱつ！ とくぎボタンで ターボ");
  b.floor(-7, 7, z, z + len, 0, { mat: "road" });
  b.rails(-7, 7, z, z + len);
  b.checkpoint(z + 1, 0, -5, 5);
  b.ride("car", z + 4, z + len + through);
  // Six cars wait beside the road, as drawn.
  for (let i = 0; i < 6; i++) b.deco("parked", i % 2 ? 9.2 : -9.2, 0, z + 2 + Math.floor(i / 2) * 3, { vehicle: "car", k: i });
  b.deco("gate", 0, 0, z + 4, { text: finale ? "くるまで ゴール！" : "くるま のりば" });
  b.deco("roadLines", 0, 0, z, { d: len });
  const cones = finale
    ? [[14, [-4.6, 0.4]], [46, [-0.4, 4.8]]]
    : [[17, [-4.6, 0]], [28, [0, 4.6]], [39, [-4.6, 4.6]], [50, [-2.2, 2.2]]];
  for (const [dz, xs] of cones) {
    for (const x of xs) b.hazard({ type: "bumper", x, y: 0, z: z + dz, r: 0.8, hgt: 1.6, reach: 2, look: "cone" });
  }
  const pads = finale ? [[10, 3], [36, -3]] : [[22, 4.2], [33, -4.2], [44, 0]];
  for (const [dz, x] of pads) b.trigger("boost", x - 1.5, x + 1.5, -0.5, 1.5, z + dz, z + dz + 3);
  if (finale) {
    // A little hill so the last sprint bounces.
    b.ramp(-7, 7, z + 20, z + 27, 0, 2, { mat: "road" });
    b.floor(-7, 7, z + 27, z + 31, 2, { mat: "road" });
    b.ramp(-7, 7, z + 31, z + 39, 2, 0, { mat: "road" });
    slideWalls(b, -7, 7, z + 20, z + 27, 0.5, 2.5);
    b.rails(-7, 7, z + 27, z + 31, 2);
    slideWalls(b, -7, 7, z + 31, z + 39, 2.5, 0.5);
  }
  b.segment(z, z + len, [{ id: "main", nodes: [{ x: 0, z: z + 5 }, { x: 0, z: z + len, weave: [-5.8, 5.8] }] }]);
  sideDecor(b, z + 10, z + len, 11);
  return z + len;
}

// 「けんで たたかって 1人 だつらく」「たたかう」: fluffy knights guard the doorways.
// rows: 1 = three knights; 2 = three knights, then one big king knight.
export function swordDuel(b, z, { rows = 1 } = {}) {
  const len = rows > 1 ? 44 : 28;
  if (rows > 1) b.stage(z, "⚔️", "たたかう", "ナイトの おうさまが いるぞ！ みんなで えいっ！");
  else b.stage(z, "🗡️", "けんで たたかう", "とくぎボタンで ふわふわソードを ふろう！");
  b.floor(-8, 8, z, z + len, 0, { mat: "arena" });
  b.rails(-8, 8, z, z + len);
  b.checkpoint(z + 1, 0, -6, 6);
  b.duels.push({ z0: z, z1: z + len - 4 });
  const gate = z + 15;
  // Castle wall with three doorways (a see-through net above keeps jumpers out).
  wallRow(b, gate, [-5, 0, 5], 3.2);
  for (const x of [-5, 0, 5]) b.knight({ x, z: gate, w: 3.2, hp: rows > 1 ? 3 : 4, row: 0 });
  const nodes = [{ x: 0, z: z + 5 }, { x: 0, z: gate, duel: 0 }];
  if (rows > 1) {
    const king = z + 30;
    wallRow(b, king, [0], 5);
    b.knight({ x: 0, z: king, w: 5, hp: 9, row: 1, boss: true });
    nodes.push({ x: 0, z: king, duel: 1 });
  }
  nodes.push({ x: 0, z: z + len });
  b.segment(z, z + len, [{ id: "main", nodes }]);
  b.sign("けんで しょうぶ！", -6, 0, z + 3, { icon: "🗡️" });
  b.deco("crowd", -11, 0, z + 12);
  b.deco("crowd", 11, 0, z + 12);
  return z + len;
}

// Wall pieces between doorways centered on `doors`.
function wallRow(b, z, doors, width) {
  let x = -8;
  for (const door of [...doors, null]) {
    const x1 = door == null ? 8 : door - width / 2;
    b.box(x, x1, 0, 2.5, z - 0.6, z + 0.6, { mat: "castle", noAssist: true });
    b.box(x, x1, 2.5, 7, z - 0.5, z + 0.5, { mat: "none", hidden: true, noAssist: true });
    b.deco("battlement", (x + x1) / 2, 2.5, z, { w: x1 - x });
    if (door != null) x = door + width / 2;
  }
}

// 「たべもの きょうそう」: a long table. Eat everything on the plate, then leap over it.
export function eatingContest(b, z) {
  const len = 24;
  const table = z + 11;
  b.stage(z, "🍩", "たべもの きょうそう", "ジャンプを れんだして もぐもぐ！");
  b.floor(-9, 9, z, z + len, 0, { mat: "picnic" });
  b.rails(-9, 9, z, z + len);
  b.checkpoint(z + 1, 0, -6, 6);
  b.task({ type: "eat", z0: z, gateZ: table, bites: 12 });
  b.deco("foodTable", 0, 0, table + 0.45, { w: 17 });
  b.segment(z, z + len, [{ id: "main", nodes: [{ x: 0, z: table, spread: 7 }, { x: 0, z: z + len }] }]);
  b.sign("たべもの きょうそう", -6, 0, z + 3, { icon: "🍙" });
  b.deco("crowd", -12, 0, z + 11);
  b.deco("crowd", 12, 0, z + 11);
  return z + len;
}

export const SUMMIT = 8.4;

// 「やまのぼり」: up the slope past rolling rocks, then stairs, a cat wall or a rabbit step.
export function mountain(b, z) {
  const len = 48;
  const ledge = 4.4;
  b.stage(z, "⛰️", "やまのぼり", "いわを よけて てっぺんへ！");
  b.floor(-7, 7, z, z + 4);
  b.checkpoint(z + 1, 0, -5, 5);
  b.ramp(-7, 7, z + 4, z + 22, 0, ledge, { mat: "rockPath" });
  slideWalls(b, -7, 7, z + 4, z + 22, 0.5, ledge + 0.5);
  // Unseen guards: a bump from a rock never throws anyone off the mountain.
  for (const side of [-1, 1]) {
    const x = side * 7.25;
    b.box(x - 0.25, x + 0.25, 0, ledge + 7, z + 4, z + 22, { mat: "none", hidden: true, noAssist: true });
    b.box(side * 9.25 - 0.25, side * 9.25 + 0.25, ledge, ledge + 7, z + 22, z + 28, { mat: "none", hidden: true, noAssist: true });
  }
  const hz = b.hazard({ type: "roller", x: 0, z: z + 13, y: ledge, lanes: [-5, -1.7, 1.7, 5], zStart: z + 24, zEnd: z + 3, interval: 1.25, speed: 6.5, r: 1.15, reach: 14, look: "boulder", seed: 2 });
  b.floor(-9, 9, z + 22, z + 28, ledge, { mat: "rockPath", depth: 8 });
  b.rails(-9, 9, z + 22, z + 28, ledge);
  // Stairs for everyone.
  [1, 2, 3].forEach((k) => b.box(-9, -3, -3, ledge + (k * (SUMMIT - ledge)) / 3, z + 24 + k * 4, z + 28 + k * 4, { mat: k % 2 ? "rockTile" : "stone" }));
  // A wall for cats.
  b.box(-3, 3, -3, SUMMIT, z + 28, z + 40, { mat: "rockClimb", climb: true });
  // One giant step for rabbits.
  b.box(3, 9, -3, ledge + 2.9, z + 28, z + 34, { mat: "block", noAssist: true });
  b.box(3, 9, -3, SUMMIT, z + 34, z + 40, { mat: "block2" });
  b.box(-9.5, -9, ledge, SUMMIT + 1.6, z + 28, z + 40, { mat: "rail", noAssist: true });
  b.box(9, 9.5, ledge, SUMMIT + 1.6, z + 28, z + 40, { mat: "rail", noAssist: true });
  b.trigger("shortcut", -3, 3, SUMMIT - 0.4, SUMMIT + 3, z + 30, z + 34, { name: "いわかべ のぼり", animal: "cat" });
  b.trigger("shortcut", 3, 9, ledge + 2.4, SUMMIT + 3, z + 29, z + 33, { name: "うさぎの おおジャンプ", animal: "rabbit" });
  // The top.
  b.floor(-9, 9, z + 40, z + len, SUMMIT, { mat: "snow", depth: 11 });
  b.rails(-9, 9, z + 40, z + len, SUMMIT);
  b.itemRow(z + 44, SUMMIT, [-4.5, -1.5, 1.5, 4.5]);
  b.deco("summitFlag", 7, SUMMIT, z + 45);
  b.deco("peaks", 0, 0, z + 30);
  const climb = [{ x: 0, z: z + 4, hz, dodge: true }, { x: 0, z: z + 22, hz, dodge: true }];
  b.segment(z, z + 22, [{ id: "slope", nodes: climb }]);
  b.segment(z + 22, z + len, [
    { id: "stairs", safe: true, nodes: [{ x: -6, z: z + 26.5 }, { x: -6, z: z + 30 }, { x: -6, z: z + 34 }, { x: -6, z: z + 38 }, { x: -2, z: z + len }] },
    { id: "wall", only: ["cat"], prefer: { cat: 3 }, nodes: [{ x: 0, z: z + 26.5 }, { x: 0, z: z + 30, act: "climb" }, { x: 0, z: z + len }] },
    { id: "step", only: ["rabbit"], prefer: { rabbit: 3 }, nodes: [{ x: 6, z: z + 26.5 }, { x: 6, z: z + 30, act: "double" }, { x: 6, z: z + 36 }, { x: 2, z: z + len }] },
  ]);
  b.sign("やまのぼり", -5, 0, z + 2.5, { icon: "⛰️" });
  b.sign("かいだん", -6, ledge, z + 27);
  b.sign("いわかべ", 0, ledge, z + 27, { icon: "🐾" });
  b.sign("おおジャンプ", 6, ledge, z + 27, { icon: "⤒" });
  return z + len;
}

export const CAVE_Y = -6;

// 「ちか くだり」: two long slides from the top of the mountain down into a glowing cave.
export function undergroundSlide(b, z) {
  const len = 54;
  const mid = -1;
  b.stage(z, "🕳️", "ちか くだり", "すべって ちかの どうくつへ！");
  b.ramp(-6, 6, z, z + 26, SUMMIT, mid, { mat: "slide", surface: "slide" });
  slideWalls(b, -6, 6, z, z + 26, SUMMIT, mid);
  b.floor(-8, 8, z + 26, z + 33, mid, { mat: "cave" });
  b.rails(-8, 8, z + 26, z + 33, mid);
  b.checkpoint(z + 27, mid, -5, 5);
  b.ramp(-6, 6, z + 33, z + 47, mid, CAVE_Y, { mat: "crystalSlide", surface: "slide" });
  slideWalls(b, -6, 6, z + 33, z + 47, mid, CAVE_Y);
  b.floor(-10, 10, z + 47, z + len, CAVE_Y, { mat: "cave" });
  [[9, -2.6], [17, 2.6]].forEach(([dz, x]) => {
    b.hazard({ type: "bumper", x, y: SUMMIT + ((mid - SUMMIT) * dz) / 26, z: z + dz, r: 0.9, hgt: 2, reach: 2, look: "mushroom" });
  });
  b.deco("caveMouth", 0, mid, z + 30);
  b.segment(z, z + 33, [{ id: "main", nodes: [{ x: 0, z: z + 26, weave: [-4.8, 4.8] }, { x: 0, z: z + 33 }] }]);
  b.segment(z + 33, z + len, [{ id: "main", nodes: [{ x: 0, z: z + len }] }]);
  return z + len;
}

// 「およぐ・クロール」: an underground lake. Each press of the jump button is one stroke.
export function undergroundSwim(b, z) {
  const y = CAVE_Y;
  const len = 46;
  b.stage(z, "🏊", "およぐ", "ジャンプを リズムよく おして クロール！");
  b.floor(-10, 10, z, z + 5, y, { mat: "cave" });
  b.checkpoint(z + 1, y, -6, 6);
  waterFloor(b, -10, 10, z + 5, z + 38, y);
  b.ramp(-10, 10, z + 38, z + 41, y - SWIM_DEPTH, y, { mat: "cave" });
  b.floor(-10, 10, z + 41, z + len, y, { mat: "cave" });
  [[11, -4, 2.5, 0], [18, 4, -2.5, 1.4], [25, 0, 4.5, 2.6], [32, -5, 1.5, 0.8], [32, 5, 1.5, 2]].forEach(([dz, x, amp, offset], i) => {
    b.hazard({ type: "bumper", x, y: y - 0.6, z: z + dz, r: 0.9, hgt: 1.7, reach: 2, amp, period: 5, offset, look: "jelly", tone: i });
  });
  for (const [dz, x] of [[14, 5.5], [21, -5.5], [28, 5.5]]) {
    b.trigger("boost", x - 1.6, x + 1.6, y - SWIM_DEPTH - 0.4, y + 1, z + dz, z + dz + 3, { look: "current" });
  }
  b.segment(z, z + len, [{ id: "main", nodes: [{ x: 0, z: z + 5 }, { x: 0, z: z + 40, weave: [-8.5, 8.5] }, { x: 0, z: z + len }] }]);
  b.sign("クロールで およごう", -7, y, z + 3, { icon: "🏊" });
  return z + len;
}

// Out of the cave: geysers throw everyone up to daylight (or take the ramp, or climb).
export function geysers(b, z) {
  const y = CAVE_Y;
  const len = 20;
  b.floor(-10.5, 10.5, z, z + 8, y, { mat: "cave" });
  b.floor(-7, 7, z + 8, z + 12, y - 1.2, { mat: "cave" });
  for (const [x0, x1] of [[-7, -2.4], [-2.2, 2.2], [2.4, 7]]) {
    b.box(x0, x1, y - 1, y + 0.42, z + 8, z + 12, { mat: "geyser", surface: "bouncy", bounce: 19.8 });
    b.deco("geyser", (x0 + x1) / 2, y + 0.4, z + 10);
  }
  b.floor(-10.5, -7, z + 8, z + 12, y, { mat: "cave" });
  b.box(-10.5, 7.5, y - 3, 0, z + 12, z + len, { mat: "rockClimb", climb: true, faceFrom: y });
  b.ramp(7.5, 10.5, z, z + 12, y, 0, { mat: "rockPath" });
  b.box(7.5, 10.5, y - 3, 0, z + 12, z + len, { mat: "rockPath" });
  b.segment(z, z + len, [
    { id: "geyser", prefer: { cheetah: 0.4, dog: 0.4 }, nodes: [{ x: 0, z: z + 7.5 }, { x: 0, z: z + 10 }, { x: 0, z: z + 15 }, { x: 0, z: z + len }] },
    { id: "ramp", safe: true, nodes: [{ x: 9, z: z - 1.5 }, { x: 9, z: z + 14 }, { x: 4, z: z + len }] },
    { id: "wall", only: ["cat"], prefer: { cat: 1.6 }, nodes: [{ x: -8.8, z: z + 6 }, { x: -8.8, z: z + 14, act: "climb" }, { x: -4, z: z + len }] },
  ]);
  // Arrows before and above the climb make it a real shortcut for cats.
  b.trigger("boost", -10.4, -7.2, y - 0.5, y + 1, z + 4, z + 7);
  b.trigger("boost", -10.4, -7.2, -0.5, 1, z + 12.6, z + 15.6);
  b.sign("ふんすいで とびだせ！", -3, y, z + 6);
  return z + len;
}

// Rock walls and the darker light for everything underground.
export function caveShell(b, z0, z1) {
  b.cave = { z0, z1 };
  b.killZones.push({ z0: z0 - 8, z1: z1 + 1, y: CAVE_Y - 7 });
  for (const side of [-1, 1]) {
    const inner = side * 10.5;
    const outer = side * 30;
    b.box(Math.min(inner, outer), Math.max(inner, outer), CAVE_Y - 6, 1.5, z0, z1, { mat: "caveWall", noAssist: true });
  }
  for (let z = z0 + 3, k = 0; z < z1 - 2; z += 4.5, k++) {
    b.deco("crystal", (k % 2 ? 1 : -1) * 9.7, CAVE_Y, z, { k });
    b.deco("crystal", (k % 2 ? -1 : 1) * 10.6, -1.5 - (k % 3), z + 2, { k: k + 2, wall: true });
  }
}

// An unseen floor just under the surface: racers float at the right height on it.
function waterFloor(b, x0, x1, z0, z1, y) {
  b.box(x0, x1, y - 4, y - SWIM_DEPTH, z0, z1, { mat: "none", hidden: true, surface: "water" });
  b.deco(WATER, (x0 + x1) / 2, y, (z0 + z1) / 2, { w: x1 - x0, d: z1 - z0 });
}

// 「ふね」: a bay to cross by boat. Boats drift, so turn early.
export function boatBay(b, z) {
  const len = 62;
  const y = -0.4;
  const w = 9;
  b.stage(z, "⛵", "ふね", "ふねは すべるよ。はやめに まがろう！");
  b.floor(-w, w, z, z + 6, 0, { mat: "pier" });
  b.checkpoint(z + 1, 0, -6, 6);
  waterFloor(b, -w, w, z + 6, z + 53, y);
  b.ramp(-w, w, z + 53, z + 57, y - SWIM_DEPTH, 0, { mat: "sand" });
  b.floor(-w, w, z + 57, z + len, 0, { mat: "sand" });
  b.box(-w - 4, -w, -4, 0.7, z, z + len, { mat: "sand", noAssist: true });
  b.box(w, w + 4, -4, 0.7, z, z + len, { mat: "sand", noAssist: true });
  // Unseen guards above the low banks keep hopping boats in the bay.
  b.box(-w - 0.5, -w, 0.7, 6, z, z + len, { mat: "none", hidden: true, noAssist: true });
  b.box(w, w + 0.5, 0.7, 6, z, z + len, { mat: "none", hidden: true, noAssist: true });
  b.ride("boat", z + 6, z + 53.5);
  for (let i = 0; i < 6; i++) b.deco("parked", (i % 2 ? 1 : -1) * 11, 0.7, z + 3 + Math.floor(i / 2) * 3.4, { vehicle: "boat", k: i });
  b.deco("gate", 0, 0, z + 5.6, { text: "ふね のりば" });
  [
    [16, -4, 0, "rockSea"], [16, 4.6, 0, "buoy"], [25, 0, 4, "buoy"], [33, -5, 0, "buoy"],
    [33, 2.6, 0, "rockSea"], [42, 0, -5, "buoy"], [49, -3.4, 0, "rockSea"], [49, 4.4, 0, "rockSea"],
  ].forEach(([dz, x, amp, look], i) => {
    b.hazard({ type: "bumper", x, y: y - 0.6, z: z + dz, r: look === "buoy" ? 0.85 : 1.3, hgt: 1.8, reach: 2, amp, period: 5.5, offset: i, look, tone: i });
  });
  for (const [dz, x] of [[20, 5.4], [29, -2.4], [37, 5.2], [45, -5.6]]) {
    b.trigger("boost", x - 1.6, x + 1.6, y - SWIM_DEPTH - 0.4, y + 1, z + dz, z + dz + 3, { look: "current" });
  }
  b.segment(z, z + len, [{ id: "main", nodes: [{ x: 0, z: z + 7 }, { x: 0, z: z + 54, weave: [-7.4, 7.4] }, { x: 0, z: z + len }] }]);
  for (let i = 0; i < 4; i++) b.deco("palm", (i % 2 ? 1 : -1) * 11.6, 0.7, z + 18 + i * 10, { k: i });
  return z + len;
}

// 「つなわたり」: three ropes over the water. Lean one way, press the other.
export function tightropes(b, z) {
  const len = 34;
  const r0 = z + 7;
  const r1 = z + 26;
  const lines = [-5, 0, 5];
  b.stage(z, "🎪", "つなわたり", "かたむいたら はんたいへ ←→！");
  b.floor(-8, 8, z, r0, 0, { mat: "circus" });
  b.floor(-8, 8, r1, z + len, 0, { mat: "circus" });
  b.checkpoint(z + 1, 0, -6, 6);
  // A fence with one opening per rope, so nobody walks off the edge by mistake.
  let x = -8;
  for (const line of [...lines, null]) {
    const x1 = line == null ? 8 : line - 1.1;
    b.box(x, x1, 0, 1.5, r0 - 0.4, r0, { mat: "rail", noAssist: true });
    if (line != null) x = line + 1.1;
  }
  b.box(-8.5, -8, 0, 1.7, z, r0, { mat: "rail", noAssist: true });
  b.box(8, 8.5, 0, 1.7, z, r0, { mat: "rail", noAssist: true });
  for (const line of lines) {
    b.box(line - 1, line + 1, -0.3, 0, r0, r1, { mat: "none", hidden: true, surface: "rope" });
    b.deco("rope", line, 0, r0, { d: r1 - r0 });
  }
  b.segment(z, z + len, lines.map((line, i) => ({
    id: `rope${i}`,
    nodes: [{ x: line, z: z + 4.5, calm: true, r: 0.7 }, { x: line, z: r1 + 1, calm: true }, { x: 0, z: z + len }],
  })));
  b.sign("つなわたり", 0, 0, z + 5, { icon: "🎪" });
  b.deco(WATER, 0, -3, (r0 + r1) / 2, { w: 46, d: r1 - r0 + 8 });
  b.deco("lionBalloon", 14, 7, z + 20);
  return z + len;
}

// 「ゆきだるま づくり」: roll a snowball; the sparkling fluffy snow makes it grow three times as fast.
export function snowmanField(b, z) {
  const len = 46;
  const gateZ = z + 39;
  b.stage(z, "⛄", "ゆきだるま づくり", "ふわふわの ゆきを とおって ゆきだまを おおきく！");
  b.floor(-8.5, 8.5, z, z + len, 0, { mat: "snow" });
  b.rails(-8.5, 8.5, z, z + len);
  b.checkpoint(z + 1, 0, -6, 6);
  const patches = [
    { x0: -7.5, x1: -1.5, z0: z + 5, z1: z + 11 },
    { x0: 1.5, x1: 7.5, z0: z + 14, z1: z + 20 },
    { x0: -7.5, x1: -1.5, z0: z + 23, z1: z + 29 },
    { x0: 1.5, x1: 7.5, z0: z + 32, z1: z + 37.5 },
  ];
  b.task({ type: "snow", z0: z + 2, gateZ, need: 42, patches });
  for (const p of patches) b.deco("fluffySnow", (p.x0 + p.x1) / 2, 0, (p.z0 + p.z1) / 2, { w: p.x1 - p.x0, d: p.z1 - p.z0 });
  for (const [dz, x] of [[9, 2], [18, -2], [27, 2]]) {
    b.hazard({ type: "bumper", x, y: 0, z: z + dz, r: 0.85, hgt: 2.4, reach: 2, look: "snowTree" });
  }
  b.deco("snowGate", 0, 0, gateZ + 0.3, { w: 17 });
  for (let i = 0; i < 8; i++) b.deco("snowStand", (i % 2 ? 1 : -1) * 10.6, 0, gateZ - 8 + Math.floor(i / 2) * 3.2, { k: i });
  b.floor(-12.5, -9, gateZ - 11, gateZ + 5, 0, { mat: "snow" });
  b.floor(9, 12.5, gateZ - 11, gateZ + 5, 0, { mat: "snow" });
  const nodes = patches.flatMap((p) => {
    const x = (p.x0 + p.x1) / 2;
    return [{ x, z: p.z0 + 0.5 }, { x, z: p.z1 - 0.5 }];
  });
  b.segment(z, z + len, [{ id: "main", nodes: [...nodes, { x: 0, z: gateZ, snowGate: true }, { x: 0, z: z + len }] }]);
  b.sign("ゆきだるまを つくろう", -6, 0, z + 2.5, { icon: "⛄" });
  return z + len;
}
