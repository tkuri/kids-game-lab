// Course sections. Each takes the builder and a starting z, adds its blocks, hazards,
// AI routes and decorations, and returns the z where the next section begins.
// +z is forward, +x is to the right on screen, y is up. Floors sit at y = 0 unless raised.
//
// Jump reach with the default physics (full hold, plus the 0.42 m ledge assist):
// rabbit 3.0 m (4.5 m with the air jump), cat 2.4 m, dog 2.2 m, cheetah 2.2 m, lion 2.1 m.
// Flat gaps up to ~4 m are safe for everyone; "rabbit only" steps rise 2.9 m.

const WATER_DECO = "water";

export function start(b, z) {
  b.floor(-9, 9, z - 6, z + 26);
  b.rails(-9, 9, z - 6, z + 26);
  b.checkpoint(z + 2, 0, -6, 6);
  b.itemRow(z + 21, 0, [-5, -1.7, 1.7, 5]);
  b.deco("startArch", 0, 0, z + 9);
  b.segment(z, z + 26, [{ id: "main", nodes: [{ x: 0, z: z + 26 }] }]);
  sideDecor(b, z - 6, z + 26, 10.5);
  return z + 26;
}

export function straight(b, z, length, o = {}) {
  const half = o.half ?? 7;
  b.floor(-half, half, z, z + length);
  if (o.rails !== false) b.rails(-half, half, z, z + length);
  b.checkpoint(z + 1, 0, -half + 1, half - 1);
  if (o.items) b.itemRow(z + length * 0.55, 0, [-4.5, -1.5, 1.5, 4.5]);
  const nodes = [];
  if (o.boost) {
    // Speed pads alternate sides: following them is a small skill test.
    const count = Math.max(1, Math.floor(length / 16));
    for (let i = 0; i < count; i++) {
      const pz = z + 6 + i * 16;
      const px = i % 2 ? 3 : -3;
      b.trigger("boost", px - 1.4, px + 1.4, -0.5, 1.5, pz, pz + 3);
      nodes.push({ x: px, z: pz + 1.5 });
    }
  }
  nodes.push({ x: 0, z: z + length });
  b.segment(z, z + length, [{ id: "main", nodes }]);
  sideDecor(b, z, z + length, half + 3);
  return z + length;
}

// Three big pendulum hammers over a bridge: wait for the gap, then go.
export function hammers(b, z, o = {}) {
  const len = 44;
  b.floor(-7, 7, z, z + 6);
  b.checkpoint(z + 1, 0, -5, 5);
  b.floor(-3.6, 3.6, z + 6, z + 38, 0, { mat: "bridge" });
  b.floor(-7, 7, z + 38, z + len);
  const nodes = [{ x: 0, z: z + 5 }];
  const offsets = [0, 2.1, 4.1];
  [14, 23, 32].forEach((dz, i) => {
    const hz = b.hazard({
      type: "pendulum",
      x: 0,
      y: 6.3,
      z: z + dz,
      len: 5.6,
      amp: 1.05,
      period: o.period ?? 3,
      offset: offsets[i],
      r: 1.25,
      reach: 2,
      look: o.look || "hammer",
    });
    nodes.push({ x: 0, z: z + dz - 3.2, hz });
    nodes.push({ x: 0, z: z + dz + 2.4 });
  });
  nodes.push({ x: 0, z: z + len });
  b.segment(z, z + len, [{ id: "main", nodes }]);
  b.deco(WATER_DECO, 0, -3, z + 22, { w: 40, d: 34 });
  b.sign("ハンマーを よけて すすもう", -5.5, 0, z + 4);
  return z + len;
}

// Stepping stones (safe) beside a straight line of moving platforms (fast, needs timing).
export function stones(b, z, o = {}) {
  const len = 38;
  b.floor(-8, 8, z, z + 5);
  b.checkpoint(z + 1, 0, -6, 6);
  const stoneSpots = [
    [-3.2, 8, 0.3],
    [-0.8, 13, 0.9],
    [-3.8, 18, 1.5],
    [-1.2, 23, 0.9],
    [-3.4, 28, 0.4],
  ];
  const stoneNodes = [{ x: -2.5, z: z + 4.2 }];
  for (const [x, dz, top] of stoneSpots) {
    b.box(x - 1.8, x + 1.8, top - 4, top, z + dz - 1.8, z + dz + 1.8, { mat: o.stoneMat || "stone" });
    stoneNodes.push({ x, z: z + dz });
  }
  stoneNodes.push({ x: -2, z: z + 33 });
  const rideNodes = [{ x: 4, z: z + 4.2 }];
  [8.5, 14.5, 20.5, 26.5].forEach((dz, i) => {
    const plat = b.box(2, 6, -0.6, 0.4, z + dz - 1.8, z + dz + 1.8, {
      mat: o.moverMat || "mover",
      move: { ax: "x", amp: 2.4, period: 3.6, phase: i * 1.3 },
    });
    rideNodes.push({ x: 4, z: z + dz, ride: plat.id });
  });
  rideNodes.push({ x: 4, z: z + 33 });
  b.floor(-8, 8, z + 31, z + len);
  b.segment(z, z + 31, [
    { id: "stones", safe: true, nodes: stoneNodes },
    { id: "movers", nodes: rideNodes, prefer: { cheetah: 1, rabbit: 0.5 } },
  ]);
  b.deco(WATER_DECO, 0, -2.5, z + 18, { w: 40, d: 28 });
  return z + len;
}

// The signature fork: four ways over one big obstacle.
//  - far left: long ground road with speed pads (cheetah)
//  - left: a narrow bridge with a hammer (crowded: lion and dog)
//  - center: a tall wall only cats can climb, then a slide
//  - right: giant steps only rabbits can jump, then a slide
export function bigFork(b, z, o = {}) {
  const len = 66;
  const wallTop = 5.5;
  b.floor(-21, 21, z, z + 10);
  b.checkpoint(z + 2, 0, -8, 8);
  b.itemRow(z + 6, 0, [-15, -7.8, 0, 8]);
  // Far-left road.
  b.floor(-21, -13, z + 10, z + 52, 0, { mat: "path" });
  b.box(-13, -12.5, 0, 1.7, z + 12, z + 50, { mat: "rail", noAssist: true });
  [16, 28, 40].forEach((dz) => b.trigger("boost", -18.6, -15.4, -0.5, 1.5, z + dz, z + dz + 3));
  // Narrow bridge.
  b.floor(-9, -6.6, z + 10, z + 52, 0, { mat: "bridge" });
  const bridgeHammer = b.hazard({ type: "pendulum", x: -7.8, y: 6, z: z + 31, len: 5.4, amp: 1.0, period: 2.8, offset: 1, r: 1.15, reach: 2, look: o.hammerLook || "hammer" });
  // Cat wall and deck.
  b.floor(-3.5, 3.5, z + 10, z + 14, 0);
  b.box(-3.5, 3.5, -3, wallTop, z + 14, z + 40, { mat: o.climbMat || "climb", climb: true });
  b.ramp(-3.5, 3.5, z + 40, z + 52, wallTop, 0.05, { mat: "slide", surface: "slide" });
  slideWalls(b, -3.5, 3.5, z + 40, z + 52, wallTop, 0.05);
  b.trigger("shortcut", -3.5, 3.5, wallTop - 0.5, wallTop + 3, z + 18, z + 22, { name: "ねこの かべ", animal: "cat" });
  // Rabbit steps.
  b.box(5, 11, -3, 1.2, z + 12, z + 16, { mat: "block" });
  b.box(5, 11, -3, 4.1, z + 19.5, z + 23.5, { mat: "block2", noAssist: true });
  b.box(5, 11, -3, 5, z + 27, z + 31, { mat: "block" });
  b.box(5, 11, -3, 5, z + 34.5, z + 40, { mat: "block2" });
  b.ramp(5, 11, z + 40, z + 52, 5, 0.05, { mat: "slide", surface: "slide" });
  slideWalls(b, 5, 11, z + 40, z + 52, 5, 0.05);
  b.trigger("shortcut", 5, 11, 3.6, 7, z + 20, z + 23, { name: "うさぎの だんだん", animal: "rabbit" });
  b.floor(-21, 21, z + 52, z + len);
  b.itemRow(z + 58, 0, [-6, -2, 2, 6]);
  b.segment(z, z + 52, [
    {
      id: "road",
      safe: true,
      prefer: { cheetah: 2.2, lion: 0.3, dog: 0.3 },
      nodes: [{ x: -16, z: z + 8 }, { x: -17, z: z + 17.5 }, { x: -17, z: z + 29.5 }, { x: -17, z: z + 41.5 }, { x: -16.5, z: z + 50 }, { x: -6, z: z + 58 }],
    },
    {
      id: "bridge",
      prefer: { lion: 1.8, dog: 1.8 },
      nodes: [{ x: -7.8, z: z + 10.5 }, { x: -7.8, z: z + 27.5, hz: bridgeHammer }, { x: -7.8, z: z + 34 }, { x: -7.8, z: z + 52 }, { x: -3, z: z + 58 }],
    },
    {
      id: "wall",
      only: ["cat"],
      prefer: { cat: 3 },
      nodes: [{ x: 0, z: z + 12 }, { x: 0, z: z + 16, act: "climb" }, { x: 0, z: z + 38 }, { x: 0, z: z + 54 }],
    },
    {
      id: "steps",
      only: ["rabbit"],
      prefer: { rabbit: 3 },
      nodes: [{ x: 8, z: z + 9 }, { x: 8, z: z + 14.2 }, { x: 8, z: z + 21.5, act: "double" }, { x: 8, z: z + 29 }, { x: 8, z: z + 37 }, { x: 8, z: z + 54 }],
    },
  ]);
  b.sign("そとまわり", -17, 0, z + 9, { icon: "⚡" });
  b.sign("ほそい はし", -7.8, 0, z + 9, { icon: "💤" });
  b.sign("ねこの かべ", 0, 0, z + 9, { icon: "🐾" });
  b.sign("うさぎの だんだん", 8, 0, z + 9, { icon: "⤒" });
  b.deco(WATER_DECO, 0, -3, z + 31, { w: 46, d: 44 });
  sideDecor(b, z, z + len, 23);
  return z + len;
}

export function slideWalls(b, x0, x1, z0, z1, ya, yb) {
  b.ramp(x0 - 0.5, x0, z0, z1, ya + 1.2, yb + 1.2, { mat: "rail", thick: ya + 4, noAssist: true });
  b.ramp(x1, x1 + 0.5, z0, z1, ya + 1.2, yb + 1.2, { mat: "rail", thick: ya + 4, noAssist: true });
}

// Trampolines up to a plateau (or a side ramp, or a cat climb), then a long slide down.
export function bounceSlide(b, z, o = {}) {
  const len = 60;
  const top = 5.2;
  b.floor(-7, 7, z, z + 8);
  b.checkpoint(z + 1, 0, -5, 5);
  // Three pads side by side cover the whole width, so nobody can get stuck in a pit between them.
  for (const [x0, x1] of [[-7, -2.25], [-2.15, 2.15], [2.25, 7]]) {
    b.box(x0, x1, -1, 0.42, z + 8, z + 12, { mat: o.padMat || "bouncy", surface: "bouncy", bounce: 17.6 });
  }
  b.floor(-7, 7, z + 8, z + 12, -1.2, { mat: "ground" });
  b.box(-7, 7.5, -3, top, z + 12, z + 26, { mat: o.climbMat || "climb", climb: true });
  b.ramp(7.5, 10, z, z + 12, 0, top, { mat: "path" });
  b.box(7.5, 10, -3, top, z + 12, z + 26, { mat: "path" });
  b.box(10, 10.5, 0, top + 1.6, z, z + 26, { mat: "rail", noAssist: true });
  b.itemRow(z + 20, top, [-4, 0, 4]);
  b.ramp(-6, 6, z + 26, z + 52, top, 0.05, { mat: "slide", surface: "slide" });
  slideWalls(b, -6, 6, z + 26, z + 52, top, 0.05);
  b.floor(-8, 8, z + 52, z + len);
  b.segment(z, z + 26, [
    { id: "bounce", nodes: [{ x: 0, z: z + 7.5 }, { x: 0, z: z + 10 }, { x: 0, z: z + 16 }, { x: 0, z: z + 26 }] },
    { id: "ramp", safe: true, prefer: { lion: 0.2 }, nodes: [{ x: 8.7, z: z + 2 }, { x: 8.7, z: z + 16 }, { x: 3, z: z + 22 }, { x: 0, z: z + 26 }] },
  ]);
  b.segment(z + 26, z + len, [{ id: "slide", nodes: [{ x: 0, z: z + 52 }, { x: 0, z: z + len }] }]);
  b.sign("ぴょんぴょん！", -5, 0, z + 3);
  sideDecor(b, z, z + len, 12);
  return z + len;
}

// Floor sweepers: rotating bars at ankle height. Jump over them!
export function spinners(b, z, o = {}) {
  const len = 36;
  b.floor(-8.5, 8.5, z, z + len, 0, { mat: o.floorMat || "disc" });
  b.checkpoint(z + 1, 0, -6, 6);
  const nodes = [{ x: 0, z: z + 3 }];
  [[10, 3.4, 1], [25, 2.9, -1]].forEach(([dz, period, dir], i) => {
    const hz = b.hazard({ type: "spinner", x: 0, y: 0, z: z + dz, len: 8, h: 0.55, r: 0.32, period, dir, offset: i, reach: 8.5, jumpable: true, look: o.look || "bar" });
    nodes.push({ x: i ? -2 : 2, z: z + dz, hz, jumpOver: true });
  });
  nodes.push({ x: 0, z: z + len });
  b.segment(z, z + len, [{ id: "main", nodes }]);
  b.sign("ぐるぐるバーを ジャンプ！", 6, 0, z + 2);
  b.deco(WATER_DECO, 0, -3, z + 18, { w: 40, d: 40 });
  return z + len;
}

// Conveyor belts over a gap: two run backwards, the fast forward belt has punching walls.
export function conveyors(b, z, o = {}) {
  const len = 40;
  b.floor(-8, 8, z, z + 5);
  b.checkpoint(z + 1, 0, -6, 6);
  const mat = o.beltMat || "belt";
  b.box(-7, -2.6, -1, 0, z + 5, z + 35, { mat, surface: "conveyor", conv: { x: 0, z: -3.2 } });
  b.box(-2.2, 2.2, -1, 0, z + 5, z + 35, { mat, surface: "conveyor", conv: { x: 0, z: -5.5 } });
  b.box(2.6, 7, -1, 0, z + 5, z + 35, { mat: "beltFwd", surface: "conveyor", conv: { x: 0, z: 2.8 } });
  b.box(7, 7.6, 0, 2.2, z + 5, z + 35, { mat: "rail", noAssist: true });
  const nodes = [{ x: 4.8, z: z + 4 }];
  [10, 18, 26].forEach((dz, i) => {
    const hz = b.hazard({ type: "pusher", x: 7.4, y: 0, z: z + dz, side: -1, ext: 4.6, d: 2.4, hgt: 1.7, period: 2.4, offset: i * 0.33, reach: 3, look: o.pusherLook || "punch" });
    nodes.push({ x: 4.8, z: z + dz - 2.6, hz });
    nodes.push({ x: 4.8, z: z + dz + 2 });
  });
  nodes.push({ x: 4.8, z: z + 36 });
  b.floor(-8, 8, z + 35, z + len);
  b.segment(z, z + 35, [
    { id: "forward", nodes, prefer: { cheetah: 1 } },
    { id: "slow", safe: true, nodes: [{ x: -4.8, z: z + 4 }, { x: -4.8, z: z + 36 }], prefer: { lion: 0.3 } },
  ]);
  b.sign("→ すすむ ベルト", 4.8, 0, z + 3);
  b.deco(WATER_DECO, 0, -3, z + 20, { w: 40, d: 34 });
  return z + len;
}

// Tiles that wobble and drop shortly after someone lands on them; they come back later.
export function crumble(b, z, o = {}) {
  const rows = o.rows ?? 8;
  const len = 6 + rows * 3.1 + 4;
  b.floor(-8.5, 8.5, z, z + 5);
  b.checkpoint(z + 1, 0, -6, 6);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < 5; col++) {
      const x = (col - 2) * 3.1;
      const tz = z + 6.6 + row * 3.1;
      b.box(x - 1.3, x + 1.3, -0.7, 0, tz - 1.3, tz + 1.3, { mat: o.tileMat || "tile", crumble: true });
    }
  }
  b.floor(-8.5, 8.5, z + len - 4, z + len);
  const nodes = [{ x: 0, z: z + 4.5 }];
  for (let row = 0; row < rows; row += 2) nodes.push({ x: 0, z: z + 6.6 + row * 3.1, open: true });
  nodes.push({ x: 0, z: z + len });
  b.segment(z, z + len, [{ id: "main", nodes, tiles: true }]);
  b.sign("おちる ゆかに ちゅうい！", -6, 0, z + 3);
  b.deco(WATER_DECO, 0, -3, z + len / 2, { w: 40, d: len });
  return z + len;
}

// Uphill run while big balls (or boulders) roll down toward you.
export function rollingBalls(b, z, o = {}) {
  const climb = 3;
  b.floor(-7, 7, z, z + 4);
  b.checkpoint(z + 1, 0, -5, 5);
  b.ramp(-7, 7, z + 4, z + 38, 0, climb, { mat: o.rampMat || "path" });
  slideWalls(b, -7, 7, z + 4, z + 38, 0.5, climb + 0.5);
  b.floor(-7, 7, z + 38, z + 44, climb);
  b.rails(-7, 7, z + 38, z + 44, climb);
  b.ramp(-7, 7, z + 44, z + 52, climb, 0);
  const hz = b.hazard({ type: "roller", x: 0, z: z + 22, y: climb, lanes: [-5, -1.7, 1.7, 5], zStart: z + 40, zEnd: z + 3, interval: o.interval ?? 0.8, speed: 8, r: 1.35, reach: 20, look: o.look || "ball", seed: 1 });
  b.segment(z, z + 52, [{ id: "main", nodes: [{ x: 0, z: z + 4, hz, dodge: true }, { x: 0, z: z + 38, dodge: true, hz }, { x: 0, z: z + 52 }] }]);
  b.sign("ころころボールを よけろ！", -5, 0, z + 2);
  sideDecor(b, z, z + 52, 10);
  return z + 52;
}

// Logs roll down a gentle slope across the whole path: hop over them.
export function rollingLogs(b, z, o = {}) {
  b.floor(-6, 6, z, z + 4);
  b.checkpoint(z + 1, 0, -4, 4);
  b.ramp(-6, 6, z + 4, z + 34, 0, 2.4, { mat: o.rampMat || "path" });
  slideWalls(b, -6, 6, z + 4, z + 34, 0.4, 2.8);
  b.floor(-6, 6, z + 34, z + 40, 2.4);
  b.rails(-6, 6, z + 34, z + 40, 2.4);
  const hz = b.hazard({ type: "roller", log: true, x: 0, x0: -6, x1: 6, z: z + 20, y: 2.4, lanes: [0], zStart: z + 36, zEnd: z + 3, interval: o.interval ?? 1.9, speed: 6.5, r: 0.55, reach: 18, look: "log" });
  b.segment(z, z + 40, [{ id: "main", nodes: [{ x: 0, z: z + 4, hz, jumpOver: true }, { x: 0, z: z + 36, hz, jumpOver: true }, { x: 0, z: z + 40 }] }]);
  b.sign("まるたを とびこえろ！", 4, 0, z + 2);
  sideDecor(b, z, z + 40, 9);
  return z + 40;
}

// Wobbly rope bridges: they lean toward whoever stands on them.
export function tiltBridges(b, z, o = {}) {
  const len = 34;
  b.floor(-8, 8, z, z + 5);
  b.checkpoint(z + 1, 0, -6, 6);
  b.box(-5.6, -2.2, -0.5, 0, z + 5, z + 29, { mat: o.plankMat || "plank", tilt: true });
  b.box(2.2, 5.6, -0.5, 0, z + 5, z + 29, { mat: o.plankMat || "plank", tilt: true });
  b.floor(-8, 8, z + 29, z + len);
  b.segment(z, z + len, [
    { id: "left", nodes: [{ x: -3.9, z: z + 4.5 }, { x: -3.9, z: z + 17, balance: true }, { x: -3.9, z: z + 29 }, { x: 0, z: z + len }] },
    { id: "right", nodes: [{ x: 3.9, z: z + 4.5 }, { x: 3.9, z: z + 17, balance: true }, { x: 3.9, z: z + 29 }, { x: 0, z: z + len }] },
  ]);
  b.sign("ぐらぐら ばし", 0, 0, z + 3);
  b.deco(WATER_DECO, 0, -3, z + 17, { w: 40, d: 28 });
  return z + len;
}

// Punching walls along a corridor: perfect timing (or a cheetah dash) gets you through.
export function punchCorridor(b, z, o = {}) {
  const len = 36;
  b.floor(-5.5, 5.5, z, z + len, 0, { mat: o.floorMat || "path" });
  b.rails(-5.5, 5.5, z, z + len);
  b.checkpoint(z + 1, 0, -4, 4);
  const nodes = [{ x: 0, z: z + 3 }];
  [8, 15, 22, 29].forEach((dz, i) => {
    const side = i % 2 ? 1 : -1;
    const hz = b.hazard({ type: "pusher", x: side < 0 ? 5.5 : -5.5, y: 0, z: z + dz, side, ext: 6.5, d: 2.6, hgt: 1.8, period: 2.3, offset: i * 0.27, reach: 3, look: o.look || "punch" });
    nodes.push({ x: 0, z: z + dz - 2.8, hz });
    nodes.push({ x: 0, z: z + dz + 2.2 });
  });
  nodes.push({ x: 0, z: z + len });
  b.segment(z, z + len, [{ id: "main", nodes }]);
  b.sign("パンチかべ！ タイミングよく", -3.5, 0, z + 2);
  sideDecor(b, z, z + len, 8.5);
  return z + len;
}

// A wide field with a cannon on the side. The cannon is a fun shortcut for everyone;
// the field has crumbling tiles to cross on foot.
export function cannonField(b, z, o = {}) {
  const rows = 7;
  const field = crumble(b, z, { rows, tileMat: o.tileMat });
  const len = field - z;
  // Cannon platform on the left.
  b.floor(-16, -10, z, z + 8, 0, { mat: "path" });
  b.floor(-10, -8.5, z, z + 5, 0, { mat: "path" });
  b.trigger("cannon", -14.2, -11.8, 0, 2.5, z + 4.5, z + 7, {
    to: { x: -2, y: 0, z: z + len - 2 },
    flight: 1.5,
  });
  b.deco("cannon", -13, 0, z + 5.8);
  b.sign("びっくり たいほう", -13, 0, z + 1.5);
  const seg = b.segments.find((s) => s.z0 === z);
  seg.routes.push({ id: "cannon", prefer: { lion: 0.6, dog: 0.6, cheetah: 0.4, rabbit: 0.2, cat: 0.2 }, nodes: [{ x: -12, z: z + 3 }, { x: -13, z: z + 5.8, act: "cannon" }, { x: 0, z: z + len }] });
  return field;
}

// Moving logs across a river (jungle). Several rows; jump between them.
export function riverLogs(b, z, o = {}) {
  const len = 34;
  b.floor(-9, 9, z, z + 5);
  b.checkpoint(z + 1, 0, -7, 7);
  const rows = [9, 15, 21, 27];
  const left = [{ x: -3, z: z + 4.4 }];
  const right = [{ x: 3, z: z + 4.4 }];
  rows.forEach((dz, i) => {
    const dir = i % 2 ? 1 : -1;
    const a = b.box(-6, -0.4, -0.5, 0.35, z + dz - 1.6, z + dz + 1.6, { mat: "log", move: { ax: "x", amp: 2.6 * dir, period: 4.2, phase: i * 0.8 } });
    const c = b.box(0.4, 6, -0.5, 0.35, z + dz - 1.6, z + dz + 1.6, { mat: "log", move: { ax: "x", amp: -2.6 * dir, period: 4.2, phase: i * 0.8 + 1.5 } });
    left.push({ x: -3.2, z: z + dz, ride: a.id });
    right.push({ x: 3.2, z: z + dz, ride: c.id });
  });
  left.push({ x: -3, z: z + 31.5 });
  right.push({ x: 3, z: z + 31.5 });
  b.floor(-9, 9, z + 30, z + len);
  b.segment(z, z + 30, [{ id: "left", nodes: left }, { id: "right", nodes: right }]);
  b.sign("うごく まるたに のろう", -6, 0, z + 2.5);
  b.deco(WATER_DECO, 0, -2.2, z + 17, { w: 50, d: 26 });
  return z + len;
}

// Jungle fork around a giant tree:
//  cats climb the trunk to the canopy, rabbits hop the tall stumps,
//  everyone else takes the wobbly rope bridge or the riverside trail with speed pads.
export function treeFork(b, z, o = {}) {
  const len = 64;
  const canopy = 7;
  b.floor(-20, 20, z, z + 9);
  b.checkpoint(z + 2, 0, -8, 8);
  b.itemRow(z + 6, 0, [-15, -7.5, 0, 8]);
  // Riverside trail.
  b.floor(-20, -13, z + 9, z + 50, 0, { mat: "path" });
  b.box(-13, -12.5, 0, 1.7, z + 11, z + 48, { mat: "rail", noAssist: true });
  [15, 30].forEach((dz) => b.trigger("boost", -18.2, -15, -0.5, 1.5, z + dz, z + dz + 3));
  // Rope bridge (two wobbly halves with a stump island).
  b.box(-9.2, -5.8, -0.5, 0, z + 9, z + 27, { mat: "plank", tilt: true });
  b.floor(-10, -5, z + 27, z + 31, 0, { mat: "stone" });
  b.box(-9.2, -5.8, -0.5, 0, z + 31, z + 50, { mat: "plank", tilt: true });
  // Giant tree.
  b.floor(-3, 3, z + 9, z + 12, 0);
  b.box(-3, 3, -3, canopy, z + 12, z + 18, { mat: "trunk", climb: true });
  b.box(-4.5, 4.5, canopy - 0.6, canopy, z + 18, z + 36, { mat: "leaf" });
  b.ramp(-3.2, 3.2, z + 36, z + 50, canopy, 0.05, { mat: "slide", surface: "slide" });
  slideWalls(b, -3.2, 3.2, z + 36, z + 50, canopy, 0.05);
  b.trigger("shortcut", -4.5, 4.5, canopy - 0.5, canopy + 3, z + 20, z + 24, { name: "きのぼり ルート", animal: "cat" });
  // Stumps.
  b.box(6, 9.5, -3, 1.2, z + 11, z + 14, { mat: "stump" });
  b.box(6, 9.5, -3, 4.1, z + 17, z + 20.5, { mat: "stump", noAssist: true });
  b.box(6, 9.5, -3, 5, z + 23.5, z + 37, { mat: "stump" });
  // Reward for the high routes: a speed pad on the long stump and on the canopy.
  b.trigger("boost", 6.2, 9.3, 4.5, 6.5, z + 27, z + 30);
  b.trigger("boost", -2, 2, canopy - 0.5, canopy + 1.5, z + 26, z + 29);
  b.ramp(6, 9.5, z + 37, z + 50, 5, 0.05, { mat: "slide", surface: "slide" });
  slideWalls(b, 6, 9.5, z + 37, z + 50, 5, 0.05);
  b.trigger("shortcut", 6, 9.5, 3.6, 7, z + 18, z + 20.5, { name: "きりかぶ ジャンプ", animal: "rabbit" });
  b.floor(-20, 20, z + 50, z + len);
  b.itemRow(z + 56, 0, [-6, -2, 2, 6]);
  b.segment(z, z + 50, [
    { id: "trail", safe: true, prefer: { cheetah: 2, lion: 0.4 }, nodes: [{ x: -16, z: z + 7 }, { x: -16.6, z: z + 16.5 }, { x: -16.6, z: z + 31.5 }, { x: -16, z: z + 49 }, { x: -6, z: z + 56 }] },
    { id: "rope", prefer: { lion: 1.6, dog: 1.6 }, nodes: [{ x: -7.5, z: z + 9.5 }, { x: -7.5, z: z + 18, balance: true }, { x: -7.5, z: z + 29 }, { x: -7.5, z: z + 40, balance: true }, { x: -7.5, z: z + 50 }, { x: -3, z: z + 56 }] },
    { id: "tree", only: ["cat"], prefer: { cat: 3 }, nodes: [{ x: 0, z: z + 10.5 }, { x: 0, z: z + 14, act: "climb" }, { x: 0, z: z + 34 }, { x: 0, z: z + 53 }] },
    { id: "stumps", only: ["rabbit"], prefer: { rabbit: 3 }, nodes: [{ x: 7.7, z: z + 8.5 }, { x: 7.7, z: z + 12.5 }, { x: 7.7, z: z + 18.6, act: "double" }, { x: 7.7, z: z + 25 }, { x: 7.7, z: z + 34 }, { x: 7.7, z: z + 53 }] },
  ]);
  b.sign("かわぞい", -16.5, 0, z + 8, { icon: "⚡" });
  b.sign("つりばし", -7.5, 0, z + 8, { icon: "💤" });
  b.sign("おおきな き", 0, 0, z + 8, { icon: "🐾" });
  b.sign("きりかぶ", 7.7, 0, z + 8, { icon: "⤒" });
  b.deco("bigTree", 0, 0, z + 15);
  b.deco(WATER_DECO, 0, -2.5, z + 30, { w: 46, d: 42 });
  sideDecor(b, z, z + len, 22);
  return z + len;
}

// Savanna canyon: a long jump for speedsters, a rock face for cats, a narrow log for
// the brave, and a winding safe trail.
export function canyonFork(b, z, o = {}) {
  const len = 60;
  const mesa = 6;
  b.floor(-20, 20, z, z + 8);
  b.checkpoint(z + 2, 0, -8, 8);
  b.itemRow(z + 5, 0, [-15, -5, 1, 9]);
  // Center long jump: run-up with a boost pad, a 9 m gap, then the far rim.
  b.floor(-3.5, 3.5, z + 8, z + 18, 0, { mat: "path" });
  b.trigger("boost", -1.5, 1.5, -0.5, 1.5, z + 12, z + 15);
  b.floor(-3.5, 3.5, z + 27.5, z + 48, 0, { mat: "path" });
  b.trigger("shortcut", -3.5, 3.5, -0.5, 3, z + 28, z + 31, { name: "だいジャンプ", animal: "cheetah" });
  // Narrow log bridge.
  b.floor(-7.8, -5.8, z + 8, z + 48, 0, { mat: "log" });
  // Safe trail on the far left with a couple of punching rocks.
  b.floor(-20, -13, z + 8, z + 48, 0, { mat: "path" });
  b.box(-13, -12.5, 0, 1.7, z + 10, z + 46, { mat: "rail", noAssist: true });
  const pushA = b.hazard({ type: "pusher", x: -20.5, y: 0, z: z + 22, side: 1, ext: 5, d: 2.6, hgt: 1.8, period: 2.6, offset: 0, reach: 3, look: "rock" });
  const pushB = b.hazard({ type: "pusher", x: -12.5, y: 0, z: z + 34, side: -1, ext: 5, d: 2.6, hgt: 1.8, period: 2.6, offset: 0.5, reach: 3, look: "rock" });
  // Cat mesa.
  b.floor(6, 13, z + 8, z + 12, 0);
  b.box(6, 13, -3, mesa, z + 12, z + 36, { mat: o.climbMat || "rockClimb", climb: true });
  b.ramp(6.5, 12.5, z + 36, z + 48, mesa, 0.05, { mat: "slide", surface: "slide" });
  slideWalls(b, 6.5, 12.5, z + 36, z + 48, mesa, 0.05);
  b.trigger("shortcut", 6, 13, mesa - 0.5, mesa + 3, z + 16, z + 20, { name: "いわかべ クライム", animal: "cat" });
  b.floor(-20, 20, z + 48, z + len);
  b.itemRow(z + 54, 0, [-6, -2, 2, 6]);
  b.segment(z, z + 48, [
    { id: "trail", safe: true, prefer: { lion: 0.3, dog: 0.3 }, nodes: [{ x: -16, z: z + 6.5 }, { x: -16.5, z: z + 19.2, hz: pushA }, { x: -16.5, z: z + 25 }, { x: -16.5, z: z + 31.2, hz: pushB }, { x: -16.5, z: z + 37 }, { x: -16, z: z + 47 }, { x: -6, z: z + 54 }] },
    { id: "log", prefer: { lion: 1.6, dog: 1.6 }, nodes: [{ x: -6.8, z: z + 8.5 }, { x: -6.8, z: z + 48 }, { x: -3, z: z + 54 }] },
    { id: "jump", only: ["cheetah", "rabbit", "squirrel"], prefer: { cheetah: 3, rabbit: 1.2, squirrel: 2 }, nodes: [{ x: 0, z: z + 9 }, { x: 0, z: z + 13.5, act: "dash" }, { x: 0, z: z + 17.4, act: "longjump" }, { x: 0, z: z + 30 }, { x: 0, z: z + 54 }] },
    { id: "mesa", only: ["cat"], prefer: { cat: 3 }, nodes: [{ x: 9.5, z: z + 10 }, { x: 9.5, z: z + 14, act: "climb" }, { x: 9.5, z: z + 34 }, { x: 9.5, z: z + 50 }, { x: 3, z: z + 54 }] },
  ]);
  b.sign("あんぜん ルート", -16.5, 0, z + 7);
  b.sign("まるたばし", -6.8, 0, z + 7, { icon: "💤" });
  b.sign("だいジャンプ", 0, 0, z + 7, { icon: "⚡" });
  b.sign("いわかべ", 9.5, 0, z + 7, { icon: "🐾" });
  b.deco("canyon", 0, -6, z + 28, { w: 46, d: 40 });
  sideDecor(b, z, z + len, 22);
  return z + len;
}

export function goal(b, z) {
  const len = 34;
  b.floor(-9, 9, z, z + len);
  b.rails(-9, 9, z, z + len);
  // A fence closes the far end of the goal plaza.
  b.box(-9.5, 9.5, 0, 1.7, z + len - 0.5, z + len, { mat: "rail", noAssist: true });
  b.checkpoint(z + 1, 0, -6, 6);
  b.trigger("finish", -9, 9, -2, 12, z + 16, z + 17);
  b.deco("goalArch", 0, 0, z + 16.5);
  b.deco("crowd", -11, 0, z + 16);
  b.deco("crowd", 11, 0, z + 16);
  b.segment(z, z + len, [{ id: "main", nodes: [{ x: 0, z: z + len }] }]);
  sideDecor(b, z, z + len, 11);
  return { end: z + len, finishZ: z + 16.5 };
}

// Animal change gates (change-race mode): five arches across the path.
export function changeGates(b, z, half = 7) {
  const order = ["rabbit", "lion", "cheetah", "dog", "cat"];
  const width = (half * 2) / order.length;
  order.forEach((animal, i) => {
    const x0 = -half + i * width;
    b.trigger("change", x0 + 0.15, x0 + width - 0.15, -1, 4, z, z + 1, { animal });
  });
  b.deco("changeGates", 0, 0, z + 0.5, { half, order });
}

// Trees, flowers and flags along the edges; the renderer picks shapes by theme.
export function sideDecor(b, z0, z1, edge) {
  for (let z = z0 + 2; z < z1; z += 7) {
    const k = Math.floor(z * 7.31) % 5;
    b.deco("side", -edge - 1 - (k % 3), 0, z + (k % 2) * 2, { k });
    b.deco("side", edge + 1 + ((k + 1) % 3), 0, z + 3 + (k % 2), { k: (k + 2) % 5 });
  }
}
