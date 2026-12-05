/** Coordinates are in tile units. 0 street, 1 solid, 2 runner-only gap, 3 concealing grass. */
export function createStage() {
  const width = 52,
    height = 40,
    grid = Array.from({ length: height }, () => Array(width).fill(0));
  const solids = [],
    decor = [];
  function block(x, y, w, h, kind = "house", color = 0) {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) grid[j][i] = 1;
    solids.push({ x, y, w, h, kind, color });
  }
  for (let x = 0; x < width; x++) grid[0][x] = grid[height - 1][x] = 1;
  for (let y = 0; y < height; y++) grid[y][0] = grid[y][width - 1] = 1;
  for (const [x, y, w, h, c] of [
    [3, 3, 4, 3, 0],
    [12, 3, 4, 3, 1],
    [23, 3, 5, 3, 2],
    [3, 11, 4, 4, 2],
    [12, 11, 3, 3, 3],
    [24, 11, 5, 3, 0],
    [3, 21, 5, 3, 1],
    [13, 21, 4, 3, 2],
    [24, 21, 5, 3, 3],
  ])
    block(x, y, w, h, "house", c);
  block(19, 11, 3, 3, "fountain");
  // The eastern neighborhood and southern park extend the original street network.
  for (const x of [35, 44]) {
    for (const y of [3, 12, 23, 32]) block(x, y, 4, 4, "house", (x + y) % 4);
  }
  for (const x of [4, 15, 25]) block(x, 31, 5, 4, "house", x % 4);
  block(39, 17, 1, 12, "hedge");
  block(10, 28, 18, 1, "hedge");
  grid[21][39] = grid[26][39] = grid[28][17] = 2;
  for (const [x, y, w, h] of [
    [10, 7, 1, 10],
    [20, 3, 1, 5],
    [20, 18, 1, 7],
    [28, 16, 4, 1],
    [3, 18, 4, 1],
  ])
    block(x, y, w, h, "hedge");
  for (const [x, y] of [
    [10, 9],
    [10, 15],
    [20, 5],
    [20, 22],
    [30, 16],
    [5, 18],
  ])
    grid[y][x] = 2;
  for (const [x, y, w, h] of [
    [7, 4, 2, 3],
    [16, 10, 2, 5],
    [24, 15, 4, 2],
    [7, 22, 3, 2],
    [14, 17, 3, 2],
    [29, 5, 2, 3],
    [40, 18, 3, 5],
    [29, 30, 4, 3],
    [11, 34, 3, 3],
    [48, 7, 2, 4],
  ]) {
    for (let j = y; j < y + h; j++)
      for (let i = x; i < x + w; i++) if (grid[j][i] === 0) grid[j][i] = 3;
  }
  for (const [x, y] of [
    [2, 8],
    [9, 2],
    [18, 2],
    [31, 10],
    [2, 23],
    [31, 24],
    [22, 25],
  ]) {
    block(x, y, 1, 1, "tree");
  }
  for (const [x, y] of [
    [8, 12],
    [16, 6],
    [23, 19],
    [30, 13],
    [18, 23],
    [6, 8],
  ])
    decor.push({ x, y, kind: "flowers" });
  for (const [x, y] of [
    [18, 10],
    [22, 14],
    [8, 20],
    [29, 9],
  ])
    decor.push({ x, y, kind: "bench" });
  const points = [
    [2.5, 2.5],
    [9, 3],
    [17.5, 3],
    [22, 7.5],
    [30.5, 3],
    [3, 8.5],
    [8.3, 10],
    [12, 8],
    [17.5, 8],
    [23, 10],
    [30.5, 10],
    [2.5, 16.5],
    [8, 16.5],
    [12.5, 16.5],
    [18.5, 16.5],
    [23, 17.5],
    [30.5, 18],
    [2.5, 25],
    [10, 25],
    [18.5, 25],
    [23, 25],
    [31, 25],
    [8.5, 20],
    [17.5, 20],
    [30, 7.5],
    [40.5, 4.5],
    [49.5, 9.5],
    [41.5, 16.5],
    [49.5, 20.5],
    [34.5, 28.5],
    [42.5, 29.5],
    [49.5, 37.5],
    [30.5, 37.5],
    [20.5, 37.5],
    [10.5, 30.5],
    [2.5, 37.5],
  ].map(([x, y]) => ({ x, y }));
  const centered = (p) => ({
    x: Math.floor(p.x) + 0.5,
    y: Math.floor(p.y) + 0.5,
  });
  return {
    id: "residential",
    name: "じゅうたくがい",
    width,
    height,
    grid,
    solids,
    decor,
    points: points.map(centered),
    goals: [
      { x: 2.5, y: 7.5 },
      { x: 49.5, y: 7.5 },
      { x: 49.5, y: 37.5 },
      { x: 2.5, y: 37.5 },
    ],
    spawns: [
      { x: 3.5, y: 8.5 },
      { x: 31.5, y: 8.5 },
      { x: 11.5, y: 25.5 },
      { x: 23.5, y: 25.5 },
    ],
    box: { x: 18.5, y: 7.5 },
    warps: [
      { x: 2.5, y: 2.5 },
      { x: 31.5, y: 3.5 },
      { x: 31.5, y: 25.5 },
      { x: 2.5, y: 25.5 },
    ],
    secret: { x: 50.5, y: 35.5 },
  };
}
export function tileAt(stage, x, y) {
  return stage.grid[Math.floor(y)]?.[Math.floor(x)] ?? 1;
}
export function walkable(stage, x, y, role = "runner") {
  const tile = tileAt(stage, x, y);
  return tile !== 1 && !(role === "hunter" && tile === 2);
}
export function canStand(
  stage,
  x,
  y,
  role = "runner",
  radius = role === "hunter" ? 0.29 : 0.21,
) {
  for (const [dx, dy] of [
    [0, 0],
    [radius, 0],
    [-radius, 0],
    [0, radius],
    [0, -radius],
    [radius * 0.7, radius * 0.7],
    [-radius * 0.7, radius * 0.7],
    [radius * 0.7, -radius * 0.7],
    [-radius * 0.7, -radius * 0.7],
  ])
    if (!walkable(stage, x + dx, y + dy, role)) return false;
  return true;
}
export function lineClear(stage, a, b, role = null) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y),
    steps = Math.max(1, Math.ceil(dist / 0.18));
  for (let i = 0; i <= steps; i++) {
    const x = a.x + ((b.x - a.x) * i) / steps,
      y = a.y + ((b.y - a.y) * i) / steps;
    if (role ? !canStand(stage, x, y, role) : tileAt(stage, x, y) === 1)
      return false;
  }
  return true;
}
