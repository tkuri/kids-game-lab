// Course data. Distances of features are fractions of the sampled main loop.
// Control points are [x, z, y] in metres; forks must sit on ~110 m straights.

export const town = {
  id: "town",
  name: "にじいろタウン",
  blurb: "まち・こうえん・かわの ジャンプ！ ひろい みちで れんしゅうに ぴったり。",
  tip: "かわの ジャンプだいで トリック！",
  goldTime: 150,
  theme: {
    decor: "town",
    sky: ["#0879f5", "#37b5ff", "#bcf0ff"],
    fog: "#b9eaff",
    ground: "#78d849",
    road: "asphalt",
    music: 0,
  },
  width: 19,
  points: [
    [0, 0, 1], [0, 106, 1], [49, 212, 2], [85, 212, 3],
    [146, 212, 4], [207, 212, 5], [246, 212, 6], [291, 81, 4],
    [272, -10, 2], [191, -53, 1], [161, -165, 1], [132, -165, 1],
    [75, -165, 2], [19, -165, 2], [-20, -165, 2], [-51, -66, 1],
  ],
  sections: [
    { from: 0.08, to: 0.16, edge: "wall" },
    { from: 0.33, to: 0.40, edge: "wall" },
    { from: 0.62, to: 0.70, edge: "wall" },
  ],
  forks: [
    { from: 0.218, to: 0.30, offset: 13, laneWidth: 10, theme: "park" },
    { from: 0.733, to: 0.807, offset: 13, laneWidth: 10, theme: "fountain" },
  ],
  ramps: [{ s: 0.347, length: 9, height: 2.2, impulse: 10.5, minSpeed: 28 }],
  gaps: [{ from: 0.355, to: 0.378 }],
  panels: [
    { s: 0.06, d: 0, width: 11, length: 5 },
    { s: 0.335, d: 0, width: 12, length: 5 },
    { s: 0.57, d: -3, width: 7, length: 5 },
    { s: 0.90, d: 3, width: 8, length: 5 },
  ],
  coinRows: [0.10, 0.18, 0.31, 0.46, 0.56, 0.68, 0.86, 0.96],
  itemRows: [0.15, 0.44, 0.65, 0.88],
  rings: [{ s: 0.365, d: 0, height: 5.8 }, { s: 0.77, d: 0, height: 4.6 }],
  extras: [
    {
      id: "alley",
      name: "たてものの すきま",
      from: 0.48,
      to: 0.58,
      width: 5.5,
      surface: "asphalt",
      edge: "grass",
      // World points are derived from entry/exit and the inside of the corner.
      controlOffsets: [0, 18, 20, 0],
      gaps: [],
    },
  ],
};

// Hills of cake: sticky chocolate puddles reward jumping and flying over them.
export const candy = {
  id: "candy",
  name: "おかしのくに",
  blurb: "チョコの みちと ケーキの おか。ねばねばチョコは ジャンプで とびこえよう！",
  tip: "クッキーの ジャンプだいで チョコを とびこえろ！",
  goldTime: 158,
  theme: {
    decor: "candy",
    sky: ["#ff8ccf", "#ffb8dc", "#fff0c4"],
    fog: "#ffd9ec",
    ground: "#ffcf7a",
    road: "choco",
    music: 1,
  },
  width: 18,
  points: [
    [0, 0, 2], [0, 90, 3], [20, 170, 8], [80, 215, 14], [150, 205, 16], [200, 150, 12],
    [210, 80, 6], [210, 0, 4], [230, -70, 4], [290, -110, 8], [320, -180, 12],
    [270, -240, 12], [190, -230, 8], [120, -200, 4], [60, -140, 2], [10, -80, 2],
  ],
  sections: [
    { from: 0.20, to: 0.33, edge: "wall" },
    { from: 0.300, to: 0.322, surface: "choco", edge: "wall" },
    { from: 0.745, to: 0.775, surface: "choco" },
    { from: 0.52, to: 0.64, edge: "wall" },
  ],
  forks: [
    { from: 0.375, offset: 13, laneWidth: 10, theme: "chocolake" },
    { from: 0.849, offset: 13, laneWidth: 10, theme: "candypond" },
  ],
  ramps: [
    { s: 0.296, length: 9, height: 2.0, impulse: 9.5 },
    { s: 0.738, length: 8, height: 2.0, impulse: 10 },
  ],
  gaps: [],
  panels: [
    { s: 0.05, d: 0, width: 10, length: 5 },
    { s: 0.17, d: 3, width: 7, length: 5 },
    { s: 0.47, d: -3, width: 7, length: 5 },
    { s: 0.68, d: 0, width: 10, length: 5 },
    { s: 0.95, d: 0, width: 10, length: 5 },
  ],
  coinRows: [0.09, 0.24, 0.34, 0.50, 0.60, 0.70, 0.80, 0.93],
  itemRows: [0.12, 0.45, 0.66, 0.92],
  rings: [{ s: 0.311, d: 0, height: 5.2 }, { s: 0.758, d: 0, height: 5.2 }, { s: 0.585, d: 0, height: 4 }],
  extras: [
    {
      id: "cookie",
      name: "クッキーの ちかみち",
      from: 0.13,
      to: 0.215,
      width: 5.5,
      surface: "asphalt",
      edge: "grass",
      controlOffsets: [0, 16, 19, 0],
      gaps: [],
    },
  ],
};

// Icy curves make drifting the main skill; a long downhill ends in a big jump.
export const snow = {
  id: "snow",
  name: "スノーマウンテン",
  blurb: "つるつる こおりの カーブと ながい さかの 大ジャンプ。ドリフトが カギ！",
  tip: "こおりの カーブは はやめに ドリフト！",
  goldTime: 152,
  theme: {
    decor: "snow",
    sky: ["#3c7fe0", "#8cc8ff", "#eaf6ff"],
    fog: "#e3f2ff",
    ground: "#f4f8ff",
    road: "snow",
    music: 2,
  },
  width: 19,
  points: [
    [0, 0, 10], [0, 100, 10], [10, 190, 12], [70, 230, 16], [150, 225, 20],
    [220, 180, 22], [250, 100, 18], [255, 0, 10], [240, -80, 4], [180, -130, 2],
    [100, -130, 2], [40, -170, 4], [-30, -170, 6], [-60, -110, 8], [-25, -60, 10],
  ],
  sections: [
    { from: 0.22, to: 0.38, edge: "wall" },
    { from: 0.565, to: 0.68, surface: "ice" },
    { from: 0.85, to: 0.93, surface: "ice" },
  ],
  forks: [
    { from: 0.075, offset: 13, laneWidth: 10, theme: "frozenlake" },
    { from: 0.420, offset: 13, laneWidth: 10, theme: "snowfield" },
  ],
  ramps: [{ s: 0.528, length: 10, height: 2.4, impulse: 11.5 }],
  gaps: [],
  panels: [
    { s: 0.17, d: 0, width: 10, length: 5 },
    { s: 0.515, d: 0, width: 12, length: 5 },
    { s: 0.72, d: 3, width: 7, length: 5 },
    { s: 0.96, d: -3, width: 7, length: 5 },
  ],
  coinRows: [0.14, 0.26, 0.36, 0.50, 0.60, 0.75, 0.88, 0.97],
  itemRows: [0.20, 0.49, 0.70, 0.94],
  rings: [{ s: 0.545, d: 0, height: 6.5 }, { s: 0.56, d: 0, height: 5.5 }],
  extras: [
    {
      id: "icecave",
      name: "こおりの どうくつ",
      from: 0.62,
      to: 0.705,
      width: 5.5,
      surface: "ice",
      edge: "grass",
      controlOffsets: [0, 17, 19, 0],
      gaps: [],
    },
  ],
};

// Floating islands: the main road is fenced, but inner corners are open sky,
// so a full balloon gauge can cut straight across to the next island.
export const sky = {
  id: "sky",
  name: "そらのおうこく",
  blurb: "くもの うえの しまを はしる！ ふうせんで そらを ショートカット！",
  tip: "ふうせんを ためて、カーブの うちがわを とびこえろ！",
  goldTime: 168,
  theme: {
    decor: "sky",
    sky: ["#5a6cf0", "#9fb6ff", "#ffe4f4"],
    fog: "#f1e6ff",
    ground: null,
    road: "cloud",
    music: 3,
  },
  width: 19,
  edge: "wall",
  points: [
    [0, 0, 40], [0, 130, 42], [15, 215, 46], [90, 245, 50], [175, 220, 50], [205, 150, 48],
    [205, 30, 46], [225, -50, 44], [295, -85, 44], [305, -175, 46], [235, -225, 48],
    [150, -205, 46], [110, -145, 44], [50, -145, 42], [-10, -165, 40], [-25, -80, 40],
  ],
  sections: [
    // `side` limits open sky to one edge (+1 = positive d). The outer edge keeps its rail.
    { from: 0.16, to: 0.27, edge: "void", side: "inner" },
    { from: 0.60, to: 0.69, edge: "void", side: "inner" },
    { from: 0.83, to: 0.93, edge: "void", side: "inner" },
  ],
  forks: [
    { from: 0.040, offset: 13, laneWidth: 10, theme: "cloudgap" },
    { from: 0.377, offset: 13, laneWidth: 10, theme: "rainbowgap" },
  ],
  ramps: [
    { s: 0.155, length: 8, height: 1.8, impulse: 9 },
    { s: 0.825, length: 8, height: 1.8, impulse: 9 },
  ],
  gaps: [],
  panels: [
    { s: 0.12, d: 0, width: 10, length: 5 },
    { s: 0.47, d: 0, width: 10, length: 5 },
    { s: 0.58, d: 3, width: 7, length: 5 },
    { s: 0.96, d: 0, width: 10, length: 5 },
  ],
  coinRows: [0.10, 0.30, 0.45, 0.52, 0.72, 0.78, 0.94, 0.99],
  itemRows: [0.13, 0.48, 0.74, 0.97],
  rings: [
    { s: 0.19, inner: 22, height: 6 }, { s: 0.22, inner: 30, height: 5 },
    { s: 0.64, inner: 22, height: 5 }, { s: 0.86, inner: 24, height: 6 },
    { s: 0.89, inner: 30, height: 5 },
  ],
  extras: [],
};

export const courses = { town, candy, snow, sky };
export const courseOrder = ["town", "candy", "snow", "sky"];
