const circle = (id, kind, x, y, radius, extra = {}) => ({ id, kind, shape: "circle", x, y, radius, ...extra });
const rect = (id, kind, x, y, width, height, corner = 0.5, extra = {}) => ({ id, kind, shape: "roundRect", x, y, width, height, corner, ...extra });
const point = (x, y) => ({ x, y });

function garden() {
  const obstacles = [
    rect("house1", "flowerHouse", 10, 9, 5, 4),
    rect("house2", "flowerHouse", 36, 25, 5, 4),
    rect("bed1", "flowerBed", 19, 10, 5, 2, 0.8, { low: true }),
    rect("bed2", "flowerBed", 29, 25, 5, 2, 0.8, { low: true }),
    rect("hedge1", "hedge", 24, 7, 1.2, 8),
    rect("gate", "hedgeDoor", 24, 13, 1.2, 4, 0.3, { gate: true }),
    rect("hedge2", "hedge", 24, 18, 1.2, 6),
    rect("pond", "pond", 35, 10, 8, 5, 1.5, { bridge: true, opaque: false }),
    circle("tree1", "tree", 8, 23, 1.3),
    circle("tree2", "tree", 16, 19, 1),
    circle("tree3", "tree", 31, 16, 1.1),
    circle("tree4", "tree", 41, 20, 1.2),
    rect("fence1", "fence", 15, 28, 8, 0.6, 0.2),
    rect("fence2", "fence", 40, 5, 7, 0.6, 0.2),
  ];
  const mechanisms = [
    { id: "tunnel1", kind: "tunnel", art: "treeTunnel", x: 21, y: 12.5, to: point(27, 12.5), radius: 0.65, duration: 0.5, role: "runner", bidirectional: true },
    { id: "tunnel2", kind: "tunnel", art: "treeTunnel", x: 7, y: 17, to: point(13, 23), radius: 0.65, duration: 0.5, role: "runner", bidirectional: true },
    { id: "mushroom1", kind: "bounce", art: "mushroom", x: 17, y: 8, to: point(21, 8), radius: 0.7, duration: 0.6, distance: 4 },
    { id: "mushroom2", kind: "bounce", art: "mushroom", x: 30, y: 22, to: point(30, 26), radius: 0.7, duration: 0.6, distance: 4 },
    { id: "slide1", kind: "slide", art: "slide", x: 40, y: 14, to: point(43, 19), radius: 0.7, duration: 1.2 },
    { id: "flower1", kind: "hide", art: "hidingFlower", x: 14, y: 14, radius: 1.1 },
    { id: "flower2", kind: "hide", art: "hidingFlower", x: 33, y: 20, radius: 1.1 },
    { id: "bridge", kind: "bridge", art: "rainbowBridge", x: 35, y: 10, width: 9, height: 2 },
  ];
  const buds = [[5, 7], [17, 5], [30, 5], [43, 9], [6, 27], [20, 29], [29, 18], [43, 28]].map(([x, y], id) => ({ id: `bud${id}`, kind: "presentBud", x, y, radius: 0.6 }));
  const missionPoints = {
    stars: [[8, 16], [19, 15], [28, 8], [37, 18], [25, 29]].map(([x, y]) => point(x, y)),
    switches: [point(6, 12), point(29, 7), point(40, 28)],
    flower: [point(22, 24)],
    bell: [point(43, 25)],
    gather: [point(17, 22)],
    drops: [point(12, 29), point(29, 29), point(43, 17)],
    delivery: [point(30, 11)],
  };
  const decorations = [
    ...obstacles.map((object) => ({ ...object, art: object.kind })),
    ...mechanisms.map((object) => ({ width: object.radius ? object.radius * 2 : object.width, height: object.radius ? object.radius * 2 : object.height, ...object })),
    ...mechanisms.filter((object) => object.bidirectional).map((object) => ({ id: `${object.id}:exit`, kind: "tunnelExit", art: object.art, x: object.to.x, y: object.to.y, radius: object.radius, width: object.radius * 2, height: object.radius * 2 })),
    ...buds,
    ...Array.from({ length: 32 }, (_, i) => ({ id: `flowerPatch${i}`, kind: "flowers", art: "flowerPatch", x: 2 + (i * 11 % 44), y: 2 + (i * 7 % 30), width: 0.6, height: 0.4, variant: i % 4 })),
    { id: "hill", kind: "hill", art: "softHill", x: 42, y: 13, width: 7, height: 5 },
  ];
  return {
    id: "garden", name: "ふわふわガーデン", width: 48, height: 34,
    palette: { ground: "#d9efb3", path: "#fff0cc", water: "#b6e5ef", sky: "#f3e5ff" },
    obstacles, mechanisms, buds, missionPoints, decorations, slowZones: [],
    runnerSpawns: [point(18, 17), point(20, 19), point(26, 23), point(31, 14), point(11, 18), point(38, 19), point(9, 29), point(41, 30)],
    hunterSpawns: [point(26, 16), point(20, 25), point(39, 16), point(8, 15)],
    patrol: [[18, 17], [28, 16], [40, 24], [19, 24], [7, 16], [19, 6], [30, 6], [42, 17]].map(([x, y]) => point(x, y)),
  };
}

function candy() {
  const stage = garden();
  stage.id = "candy";
  stage.name = "おかしのくに";
  stage.palette = { ground: "#ffdfed", path: "#fff1d3", water: "#a7735b", sky: "#dff4ff" };
  const kinds = { flowerHouse: "cookieHouse", tree: "lollipopTree", flowerBed: "waferBed", hedge: "cookieFence", hedgeDoor: "cookieDoor", fence: "candyFence", pond: "chocolatePool" };
  for (const object of stage.obstacles) object.kind = kinds[object.kind] ?? object.kind;
  const arts = { treeTunnel: "candyTunnel", mushroom: "puddingMountain", hidingFlower: "cottonCandyFlower", slide: "waferSlide" };
  for (const object of stage.mechanisms) object.art = arts[object.art] ?? object.art;
  stage.slowZones = [rect("river", "chocolateRiver", 24, 27, 26, 2.5, 0.7, { multiplier: 0.65 })];
  for (const decoration of stage.decorations) {
    decoration.kind = kinds[decoration.kind] ?? decoration.kind;
    decoration.art = arts[decoration.art] ?? kinds[decoration.art] ?? decoration.art;
  }
  stage.decorations.push(...stage.slowZones.map((zone) => ({ ...zone, art: "chocolateRiver" })));
  return stage;
}

export const stages = [garden(), candy()];
export function getStage(id) {
  const aliases = { "fuwafuwa-garden": "garden", "okashi-no-kuni": "candy" };
  return stages.find((stage) => stage.id === (aliases[id] ?? id)) ?? stages[0];
}
