// Distances of features are fractions of the sampled main loop.
export const town = {
  id: "town",
  name: "にじいろタウン",
  width: 19,
  points: [
    [0, 0, 1], [0, 106, 1], [49, 212, 2], [85, 212, 3],
    [146, 212, 4], [207, 212, 5], [246, 212, 6], [291, 81, 4],
    [272, -10, 2], [191, -53, 1], [161, -165, 1], [132, -165, 1],
    [75, -165, 2], [19, -165, 2], [-20, -165, 2], [-51, -66, 1],
  ],
  sections: [
    { from: 0.08, to: 0.16, edge: "wall" },
    { from: 0.33, to: 0.40, edge: "void" },
    { from: 0.62, to: 0.70, edge: "wall" },
  ],
  forks: [
    { from: 0.218, to: 0.30, offset: 13, laneWidth: 10, theme: "park" },
    { from: 0.733, to: 0.807, offset: 13, laneWidth: 10, theme: "fountain" },
  ],
  ramps: [{ s: 0.347, length: 9, height: 2.2, impulse: 10.5 }],
  gaps: [{ from: 0.355, to: 0.378 }],
  panels: [
    { s: 0.06, d: 0, width: 11, length: 5 },
    { s: 0.335, d: 0, width: 12, length: 5 },
    { s: 0.57, d: -3, width: 7, length: 5 },
    { s: 0.90, d: 3, width: 8, length: 5 },
  ],
  coinRows: [0.10, 0.18, 0.31, 0.46, 0.56, 0.68, 0.86, 0.96],
  rings: [{ s: 0.365, d: 0, height: 5.8 }, { s: 0.77, d: 0, height: 4.6 }],
  extras: [
    {
      id: "alley",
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

export const courses = { town };
