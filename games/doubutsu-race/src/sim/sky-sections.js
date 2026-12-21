// Sections for the "とんで こいで アスレチック" course, drawn by a child in this order: moving floor,
// a floor that runs the wrong way, hammers, flying with wings, somersaults, handstand,
// trampolines and a bicycle to the goal. Same conventions as sections.js.

import { sideDecor, slideWalls } from "./sections.js";

const WATER = "water";
const HILL = 4;
const CLOUD_Y = -1;

// Unseen walls keep high jumps and bumps inside the course.
function guards(b, half, z0, z1, y0, y1) {
  for (const side of [-1, 1]) {
    const x = side * (half + 0.25);
    b.box(x - 0.25, x + 0.25, y0, y1, z0, z1, { mat: "none", hidden: true, noAssist: true });
  }
}

// 「ゆかが うごく」: pairs of square floors slide from side to side.
export function slidingFloors(b, z) {
  const len = 36;
  b.stage(z, "↔️", "ゆかが うごく", "うごく ゆかに タイミングよく のろう！");
  b.floor(-8, 8, z, z + 6);
  b.checkpoint(z + 1, 0, -6, 6);
  const left = [{ x: -3, z: z + 5.4 }];
  const right = [{ x: 3, z: z + 5.4 }];
  [9.6, 15.6, 21.6, 27.6].forEach((dz, i) => {
    // Both floors of a row travel together, so the gap between them never closes.
    const move = { ax: "x", amp: i % 2 ? -2.2 : 2.2, period: 4, phase: i * 0.7 };
    const at = (x) => b.box(x - 2.2, x + 2.2, -0.6, 0.3, z + dz - 2.1, z + dz + 2.1, { mat: i % 2 ? "tile2" : "mover", move: { ...move } });
    left.push({ x: -3.2, z: z + dz, ride: at(-3.2).id });
    right.push({ x: 3.2, z: z + dz, ride: at(3.2).id });
  });
  b.floor(-8, 8, z + 31, z + len);
  left.push({ x: -3, z: z + 32.4 });
  right.push({ x: 3, z: z + 32.4 });
  b.segment(z, z + 31, [{ id: "left", nodes: left }, { id: "right", nodes: right }]);
  b.sign("うごく ゆか", -6, 0, z + 3);
  b.deco(WATER, 0, -2.4, z + 18.5, { w: 44, d: 27 });
  return z + len;
}

// 「はんたいがわに すすむ」: the whole floor runs back toward the start and brings beach balls along.
export function backwardFloor(b, z) {
  const len = 37;
  const z0 = z + 5;
  const z1 = z + 31;
  b.stage(z, "⏪", "はんたいに すすむ ゆか", "まけずに はしれ！ ジャンプすると ながされにくいよ");
  b.floor(-7, 7, z, z0);
  b.checkpoint(z + 1, 0, -5, 5);
  b.box(-7, 7, -1, 0, z0, z1, { mat: "backFloor", surface: "conveyor", conv: { x: 0, z: -3.8 }, hopHelps: true });
  b.deco("beltArrows", 0, 0, z0, { w: 14, d: z1 - z0 });
  b.floor(-7, 7, z1, z + len);
  b.rails(-7, 7, z, z + len);
  guards(b, 7, z, z + len, 0, 7);
  const hz = b.hazard({ type: "roller", x: 0, z: (z0 + z1) / 2, y: 0, lanes: [-4.8, -1.6, 1.6, 4.8], zStart: z1 + 3, zEnd: z0, interval: 1.5, speed: 5, r: 0.95, reach: 15, look: "ball", seed: 1 });
  b.segment(z, z + len, [{ id: "main", nodes: [{ x: 0, z: z0, r: 5, hz, dodge: true }, { x: 0, z: z1, r: 6, hz, dodge: true }, { x: 0, z: z + len }] }]);
  b.sign("はんたいに すすむ ゆか", -5, 0, z + 3, { icon: "⏪" });
  sideDecor(b, z, z + len, 10);
  return z + len;
}

// 「ハンマーが うごく」: two pairs of big mallets beside the road slam down in turn.
export function malletRoad(b, z) {
  const len = 32;
  const half = 6.5;
  const rows = [10.5, 21.5];
  b.stage(z, "🔨", "ハンマー", "ハンマーが あがったら いまだ！");
  b.floor(-half, half, z, z + len, 0, { mat: "path" });
  b.checkpoint(z + 1, 0, -5, 5);
  // The fence leaves a slot for every handle.
  let from = z;
  for (const to of [...rows.map((dz) => z + dz), null]) {
    b.rails(-half, half, from, to == null ? z + len : to - 0.8);
    from = to + 0.8;
  }
  guards(b, half, z, z + len, 0, 7);
  const lane = { left: [{ x: -2.2, z: z + 4 }], right: [{ x: 2.2, z: z + 4 }] };
  rows.forEach((dz, i) => {
    for (const [id, side] of [["left", -1], ["right", 1]]) {
      b.box(Math.min(side * half, side * 8.6), Math.max(side * half, side * 8.6), -3, 0, z + dz - 1.3, z + dz + 1.3, { mat: "stone" });
      const hz = b.hazard({ type: "mallet", x: side * 7.4, y: 1.15, z: z + dz, side: -side, len: 6, r: 1.15, period: 2.8, offset: i * 0.3 + (side > 0 ? 0.5 : 0), reach: 3 });
      lane[id].push({ x: side * 2.2, z: z + dz - 3, hz }, { x: side * 2.2, z: z + dz + 2.6 });
    }
  });
  b.segment(z, z + len, Object.entries(lane).map(([id, nodes]) => ({ id, nodes: [...nodes, { x: 0, z: z + len }] })));
  b.sign("ハンマーに ちゅうい！", -5, 0, z + 3, { icon: "🔨" });
  sideDecor(b, z, z + len, 13);
  return z + len;
}

// 「羽が ついて 空を とぶ」: the longest event, as drawn. Tapping flaps the wings; without tapping
// racers just trudge over the clouds. Hoops give speed, balloons are in the way.
export function skyFlight(b, z) {
  const len = 118;
  const land = z + 104;
  const half = 8;
  b.stage(z, "🕊️", "はねで そらを とぶ", "ジャンプを ポンポン タップして はばたこう！");
  b.floor(-half, half, z, z + 9);
  b.checkpoint(z + 1, 0, -6, 6);
  b.deco("gate", 0, 0, z + 4, { text: "はねの ゲート" });
  b.deco("bigWings", 0, 5.4, z + 4);
  b.moves.push({ move: "fly", z0: z + 4, z1: land + 2, ceiling: 8 });
  // The cloud floor climbs to the landing island, so nobody can get stuck or fall.
  b.floor(-half, half, z + 9, z + 88, CLOUD_Y, { mat: "cloud", surface: "cloud" });
  b.ramp(-half, half, z + 88, land, CLOUD_Y, HILL, { mat: "cloud", surface: "cloud", thick: 2 });
  b.floor(-half, half, land, z + len, HILL, { depth: 6 });
  b.rails(-half, half, land, z + len, HILL);
  guards(b, half, z, z + len, CLOUD_Y, 16);
  b.deco("cloudBank", 0, CLOUD_Y, z + 9, { d: 95, half });
  const rings = [[18, 0, 2.2], [28, -3.5, 3.4], [38, -4.5, 1.8], [48, 0, 4.2], [58, 4.2, 2.6], [68, 4.5, 4.8], [78, 0, 3], [88, -3.5, 5], [97, 0, 6]];
  for (const [dz, x, y] of rings) skyRing(b, x, y, z + dz);
  [[23, 1.6, 1.6, 0], [33, 0.5, 2.4, 2.6], [43, -1.5, 2.6, 0], [53, 0.8, 1.2, 2.4], [63, 1.2, 3.8, 0], [73, 2, 3.2, 2.8], [83, 1.4, 3.6, 0], [92.5, 1.2, 4.6, 2.2]].forEach(([dz, x, y, amp], i) => {
    b.hazard({ type: "bumper", x, y, z: z + dz, r: 0.9, hgt: 1.9, reach: 2, amp, period: 4.6, offset: i, look: "balloon", tone: i });
  });
  b.segment(z, z + len, [{ id: "main", nodes: [{ x: 0, z: z + 8 }, { x: 0, z: land + 3 }, { x: 0, z: z + len }] }]);
  b.sign("タップしないと とべないよ！", -5.6, 0, z + 2.6, { icon: "🕊️" });
  return z + len;
}

function skyRing(b, x, y, z) {
  b.trigger("ring", x - 1.7, x + 1.7, y - 2.1, y + 1.5, z - 0.5, z + 0.5);
  b.deco("skyRing", x, y + 0.3, z);
}

// 「でんぐりがえしを しながら すすむ」: roll down a hill like a ball and bowl over the pins.
export function somersaultHill(b, z) {
  const len = 58;
  const half = 7;
  const bottom = z + 46;
  b.stage(z, "🤸", "でんぐりがえし", "ころころ すすんで ピンを たおそう！");
  b.floor(-half, half, z, z + 4, HILL, { depth: 6 });
  b.rails(-half, half, z, z + 4, HILL);
  b.checkpoint(z + 1, HILL, -5, 5);
  b.ramp(-half, half, z + 4, bottom, HILL, 0, { mat: "gym", thick: 3 });
  slideWalls(b, -half, half, z + 4, bottom, HILL, 0);
  b.floor(-half, half, bottom, z + len);
  b.rails(-half, half, bottom, z + len);
  guards(b, half, z, z + len, 0, 13);
  b.moves.push({ move: "roll", z0: z + 2, z1: z + len - 3 });
  const height = (dz) => Math.max(0, HILL * Math.min(1, 1 - (dz - 4) / 42));
  // Triangles of pins alternate with soft cushions to steer around.
  for (const [dz, x] of [[13, -3], [23, 3], [33, -3], [43, 0]]) {
    for (const [px, pz] of [[0, 0], [-0.8, 1.3], [0.8, 1.3], [-1.6, 2.6], [0, 2.6], [1.6, 2.6]]) {
      b.hazard({ type: "pin", x: x + px, y: height(dz + pz), z: z + dz + pz, reach: 1, look: "pin" });
    }
  }
  [[13, 3.2, "heart"], [19, 0, "circle"], [23, -3.4, "star"], [33, 3.4, "triangle"], [39, 0, "heart"]].forEach(([dz, x, look], i) => {
    b.hazard({ type: "bumper", x, y: height(dz), z: z + dz, r: 1.15, hgt: 2.2, reach: 2, look, tone: i + 1 });
  });
  b.segment(z, z + len, [{ id: "main", nodes: [{ x: 0, z: z + 5 }, { x: 0, z: bottom + 3, weave: [-5.4, 5.4] }, { x: 0, z: z + len }] }]);
  b.sign("でんぐりがえし ざか", -5, HILL, z + 2.4, { icon: "🤸" });
  sideDecor(b, z + 14, z + len, 10);
  return z + len;
}

// 「さかだちを しながら すすむ」: upside down, so left and right are swapped.
export function handstandWalk(b, z) {
  const len = 36;
  b.stage(z, "🙃", "さかだち", "さかだちだと ひだりと みぎが はんたいだ！");
  b.floor(-7, 7, z, z + len, 0, { mat: "circus" });
  b.rails(-7, 7, z, z + len);
  guards(b, 7, z, z + len, 0, 7);
  b.checkpoint(z + 1, 0, -5, 5);
  b.moves.push({ move: "handstand", z0: z + 3, z1: z + len - 3 });
  b.deco("flipGate", 0, 0, z + 3);
  [[10, -3.6, "star"], [10, 3.6, "star"], [17, 0, "blob"], [24, -4, "circle"], [24, 4, "circle"], [30, 0, "triangle"]].forEach(([dz, x, look], i) => {
    b.hazard({ type: "bumper", x, y: 0, z: z + dz, r: 1.15, hgt: 2.2, reach: 2, look, tone: i });
  });
  b.segment(z, z + len, [{ id: "main", nodes: [{ x: 0, z: z + 4 }, { x: 0, z: z + len - 3, weave: [-5.2, 5.2] }, { x: 0, z: z + len }] }]);
  b.sign("さかだち みち", -5.4, 0, z + 2, { icon: "🙃" });
  sideDecor(b, z, z + len, 10);
  return z + len;
}

// 「トランポリンで じゃんぷを しながら すすむ」: bounce from bed to bed over the walls between them.
// Pressing jump just before landing bounces much higher, up to the hoops.
export function trampolineRow(b, z) {
  const walls = [1.3, 1.9, 1.5, 2.2];
  const pitch = 6.6;
  const first = z + 7;
  const end = first + 5 * pitch - 0.8;
  const len = end + 7 - z;
  b.stage(z, "⏫", "トランポリン", "おりる ときに ジャンプで もっと たかく！");
  b.floor(-7, 7, z, first);
  b.checkpoint(z + 1, 0, -5, 5);
  b.floor(-7, 7, first, end, -1.2);
  const nodes = [{ x: 0, z: first - 0.5 }];
  for (let i = 0; i < 5; i++) {
    const z0 = first + i * pitch;
    for (const [x0, x1] of [[-7, -2.4], [-2.3, 2.3], [2.4, 7]]) {
      b.box(x0, x1, -1, 0.42, z0, z0 + pitch - 0.8, { mat: "bouncy", surface: "bouncy", bounce: 13.6, bigBounce: 17.4 });
    }
    if (i < 4) b.box(-7, 7, -1.2, walls[i], z0 + pitch - 0.8, z0 + pitch, { mat: i % 2 ? "block2" : "block" });
    nodes.push({ x: 0, z: z0 + 2.9 });
  }
  [[1, -3], [2, 3], [3, 0]].forEach(([i, x]) => skyRing(b, x, 4.6, first + i * pitch - 0.4));
  b.floor(-7, 7, end, z + len);
  b.rails(-7, 7, z, z + len);
  guards(b, 7, z, z + len, 0, 14);
  nodes.push({ x: 0, z: z + len });
  b.segment(z, z + len, [{ id: "main", nodes }]);
  b.sign("トランポリン", -5, 0, z + 3, { icon: "⏫" });
  sideDecor(b, z, z + len, 10);
  return z + len;
}

// 「タップをして はやく じてんしゃを こぐ」: the faster the taps, the faster the bicycle, up to the goal.
export function bikeRoad(b, z, through) {
  const len = 72;
  b.stage(z, "🚲", "じてんしゃ", "ジャンプを れんだして はやく こごう！");
  b.floor(-7, 7, z, z + len, 0, { mat: "road" });
  b.rails(-7, 7, z, z + len);
  b.checkpoint(z + 1, 0, -5, 5);
  b.ride("bike", z + 4, z + len + through);
  for (let i = 0; i < 6; i++) b.deco("parked", i % 2 ? 8.8 : -8.8, 0, z + 2 + Math.floor(i / 2) * 2.6, { vehicle: "bike", k: i });
  b.deco("gate", 0, 0, z + 4, { text: "じてんしゃ のりば" });
  b.deco("roadLines", 0, 0, z, { d: len });
  for (const [dz, xs] of [[22, [-4.4, 0.6]], [36, [-0.6, 4.4]], [50, [-4.4, 4.4]]]) {
    for (const x of xs) b.hazard({ type: "bumper", x, y: 0, z: z + dz, r: 0.8, hgt: 1.6, reach: 2, look: "cone" });
  }
  b.segment(z, z + len, [{ id: "main", nodes: [{ x: 0, z: z + 5 }, { x: 0, z: z + len, weave: [-5.8, 5.8] }] }]);
  sideDecor(b, z + 10, z + len, 11);
  return z + len;
}
