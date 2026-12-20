// Models for the event course: soft shape obstacles, knights, karts and boats, the long table,
// the snow field, the cave and the tightropes. Everything is built from simple shapes in code.
import * as THREE from "three";
import { bannerTexture, iconTexture } from "./textures.js";
import { bumperX } from "../sim/hazards.js";
import { knightWarning } from "../sim/challenges.js";
import { createVehicleModel } from "./vehicle-model.js";
import { createFood } from "./food-model.js";

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const glow = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

const GEO = {
  ball: new THREE.SphereGeometry(1, 18, 12),
  low: new THREE.SphereGeometry(1, 10, 8),
  dome: new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  box: new THREE.BoxGeometry(1, 1, 1),
  tube: new THREE.CylinderGeometry(1, 1, 1, 16),
  cone: new THREE.ConeGeometry(1, 1, 14),
  gem: new THREE.OctahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.36, 10, 20),
};

// Adds a mesh; positions are in three.js space relative to the parent.
function add(parent, geometry, material, [x, y, z], scale = 1, rotation = null) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  if (typeof scale === "number") mesh.scale.setScalar(scale);
  else mesh.scale.set(...scale);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}

const dark = lambert("#2b2230");
const white = lambert("#ffffff");
const wood = lambert("#a8693a");
const SNOW = lambert("#f7fbff", { emissive: "#9fb8d8", emissiveIntensity: 0.15 });

export function buildEventView(group, course, world, view) {
  view.stands = [];
  view.snowGate = null;
  for (const h of world.hazards) if (h.type === "bumper") bumper(group, h, view);
  for (const k of world.knights) knight(group, k, view);
  for (const d of course.decor) DECO[d.type]?.(group, d, view);
}

// --- Soft obstacles -----------------------------------------------------------------------

const TONES = ["#ff6fae", "#ffc933", "#4ac3ff", "#58d07f", "#b58bff", "#ff8a4c"];

const shapeGeometries = new Map();
function shapeGeometry(kind) {
  if (!shapeGeometries.has(kind)) {
    const geometry = new THREE.ExtrudeGeometry(outline(kind), { depth: 0.7, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.14, bevelSegments: 3, curveSegments: 14 });
    geometry.translate(0, 0, -0.35);
    shapeGeometries.set(kind, geometry);
  }
  return shapeGeometries.get(kind);
}

// Outlines roughly 2 m wide, centered on the origin.
function outline(kind) {
  const s = new THREE.Shape();
  if (kind === "star") {
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
      const r = i % 2 ? 0.56 : 1.15;
      s[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    s.closePath();
  } else if (kind === "triangle") {
    s.moveTo(-1.1, -0.85);
    s.lineTo(1.1, -0.85);
    s.lineTo(0, 1.05);
    s.closePath();
  } else if (kind === "heart") {
    s.moveTo(0, -1);
    s.bezierCurveTo(-1.5, 0.05, -1.05, 1.15, 0, 0.5);
    s.bezierCurveTo(1.05, 1.15, 1.5, 0.05, 0, -1);
  } else if (kind === "blob") {
    s.moveTo(-1, -0.5);
    s.bezierCurveTo(-1.5, 0.5, -0.4, 0.5, -0.2, 0.75);
    s.bezierCurveTo(0.3, 1.4, 1.4, 0.9, 1.05, 0.2);
    s.bezierCurveTo(0.9, -0.3, 0.6, -0.4, 0.2, -0.8);
    s.bezierCurveTo(-0.3, -1.1, -0.8, -1, -1, -0.5);
  } else {
    s.absarc(0, 0, 1, 0, Math.PI * 2);
  }
  return s;
}

const smileGeometry = new THREE.TorusGeometry(0.2, 0.04, 6, 14, Math.PI);
smileGeometry.rotateZ(Math.PI);

// Two eyes and a smile, facing the racers (+z in three.js space).
function face(parent, y, z, size = 1) {
  for (const side of [-1, 1]) {
    add(parent, GEO.low, dark, [side * 0.26 * size, y + 0.1 * size, z], [0.08 * size, 0.13 * size, 0.05]);
  }
  add(parent, smileGeometry, dark, [0, y - 0.1 * size, z], size);
}

const BUMPER_LOOKS = {
  cone(body) {
    add(body, GEO.cone, lambert("#ff7a2f"), [0, 0.8, 0], [0.6, 1.5, 0.6]);
    add(body, GEO.tube, white, [0, 0.75, 0], [0.36, 0.24, 0.36]);
    add(body, GEO.box, lambert("#e85f1a"), [0, 0.06, 0], [1.4, 0.12, 1.4]);
  },
  mushroom(body) {
    add(body, GEO.tube, lambert("#fff1d6"), [0, 0.5, 0], [0.35, 1, 0.35]);
    add(body, GEO.dome, lambert("#b06bff", { emissive: "#7a35d6", emissiveIntensity: 0.5 }), [0, 0.8, 0], [1.05, 0.9, 1.05]);
    for (let i = 0; i < 5; i++) add(body, GEO.low, white, [Math.cos(i * 1.26) * 0.7, 1.25, Math.sin(i * 1.26) * 0.7], 0.14);
    face(body, 0.5, 0.36, 0.7);
  },
  jelly(body, h, color) {
    const skin = lambert(color, { transparent: true, opacity: 0.85, emissive: color, emissiveIntensity: 0.35 });
    add(body, GEO.dome, skin, [0, 0.55, 0], 0.95);
    for (let i = 0; i < 5; i++) add(body, GEO.tube, skin, [Math.cos(i * 1.26) * 0.5, 0.3, Math.sin(i * 1.26) * 0.5], [0.09, 0.7, 0.09]);
    face(body, 0.95, 0.83);
  },
  buoy(body) {
    add(body, GEO.ball, lambert("#ff5a5a"), [0, 0.75, 0], [0.8, 0.65, 0.8]);
    add(body, GEO.tube, white, [0, 0.85, 0], [0.82, 0.22, 0.82]);
    add(body, GEO.cone, lambert("#ffd23f"), [0, 1.6, 0], [0.3, 0.7, 0.3]);
  },
  rockSea(body, h) {
    const rock = lambert("#9aa3ad");
    add(body, GEO.gem, rock, [0, 0.6, 0], [1.4, 1.2, 1.2], [0.2, h.offset, 0.1]);
    add(body, GEO.gem, rock, [0.6, 0.4, 0.4], 0.8, [0, 1, 0.3]);
    add(body, GEO.low, lambert("#58c077"), [0, 1.45, 0], [0.5, 0.2, 0.5]);
  },
  snowTree(body) {
    add(body, GEO.tube, wood, [0, 0.3, 0], [0.2, 0.6, 0.2]);
    for (const [y, r] of [[1, 1], [1.7, 0.75], [2.3, 0.5]]) {
      add(body, GEO.cone, lambert("#3f9f6a"), [0, y, 0], [r, 1, r]);
      add(body, GEO.cone, SNOW, [0, y + 0.22, 0], [r * 0.62, 0.62, r * 0.62]);
    }
  },
};

function bumper(group, h, view) {
  const root = new THREE.Group();
  root.position.set(h.x, h.y, -h.z);
  const body = new THREE.Group();
  root.add(body);
  const color = TONES[(h.tone ?? 0) % TONES.length];
  const look = BUMPER_LOOKS[h.look];
  if (look) {
    look(body, h, color);
  } else {
    // The shapes from the drawing: circle, triangle, heart, star and a wobbly blob.
    add(body, shapeGeometry(h.look), lambert(color), [0, 1.25, 0]);
    face(body, h.look === "triangle" ? 1 : 1.25, 0.54);
    add(body, GEO.tube, white, [0, 0.07, 0], [0.8, 0.14, 0.6]);
  }
  group.add(root);
  const floats = h.look === "jelly" || h.look === "buoy";
  const update = (time) => {
    root.position.x = bumperX(h);
    if (floats) body.position.y = Math.sin(time * 2 + h.z) * 0.1;
    else if (h.amp) body.rotation.z = Math.sin(time * 4 + h.z) * 0.1;
  };
  view.hazards.push({ h, update });
}

// --- Knights -------------------------------------------------------------------------------

// A fluffy guard with a bucket helmet. Its remaining hits float overhead as little hearts.
function knight(group, k, view) {
  const root = new THREE.Group();
  root.position.set(k.x, 0, -k.z);
  const scale = k.boss ? 1.75 : 1.1;
  const body = new THREE.Group();
  body.scale.setScalar(scale);
  root.add(body);
  const fluff = lambert("#fff6e8");
  const metal = lambert(k.boss ? "#ffcc3d" : "#a9b6c9");
  const trim = lambert(k.boss ? "#e8433f" : "#4a8bff");
  add(body, GEO.ball, fluff, [0, 0.72, 0], [0.78, 0.7, 0.66]);
  for (let i = 0; i < 7; i++) add(body, GEO.low, fluff, [Math.cos(i * 0.9) * 0.62, 0.5 + (i % 3) * 0.22, Math.sin(i * 0.9) * 0.5], 0.3);
  add(body, GEO.box, trim, [0, 0.6, 0.6], [0.6, 0.5, 0.12]);
  add(body, GEO.tube, metal, [0, 1.62, 0], [0.5, 0.72, 0.5]);
  add(body, GEO.dome, metal, [0, 1.96, 0], [0.5, 0.3, 0.5]);
  add(body, GEO.box, dark, [0, 1.66, 0.42], [0.72, 0.26, 0.2]);
  const eyes = [-1, 1].map((side) => add(body, GEO.low, glow("#fff7c2"), [side * 0.17, 1.66, 0.54], [0.08, 0.1, 0.04]));
  if (k.boss) {
    for (let i = 0; i < 6; i++) add(body, GEO.cone, lambert("#ffe14a"), [Math.cos(i * 1.05) * 0.4, 2.3, Math.sin(i * 1.05) * 0.4], [0.12, 0.3, 0.12]);
  } else {
    add(body, GEO.cone, trim, [0, 2.45, 0], [0.14, 0.5, 0.14]);
  }
  for (const side of [-1, 1]) add(body, GEO.low, trim, [side * 0.35, 0.1, 0.12], [0.24, 0.14, 0.32]);
  add(body, GEO.tube, trim, [-0.78, 0.85, 0.3], [0.42, 0.1, 0.42], [Math.PI / 2, 0, 0]);

  const arm = new THREE.Group();
  arm.position.set(0.72, 1, 0.1);
  const blade = lambert("#ff9bd0", { emissive: "#ff2d2d", emissiveIntensity: 0 });
  add(arm, GEO.low, metal, [0, 0, 0], 0.18);
  add(arm, GEO.box, lambert("#ffd23f"), [0, 0.18, 0], [0.42, 0.1, 0.16]);
  add(arm, GEO.tube, blade, [0, 0.8, 0], [0.13, 1.1, 0.13]);
  add(arm, GEO.low, blade, [0, 1.35, 0], 0.13);
  body.add(arm);

  const heartMaterial = glow("#ff4d6d");
  const hearts = Array.from({ length: k.maxHp }, (_, i) =>
    add(root, shapeGeometry("heart"), heartMaterial, [(i - (k.maxHp - 1) / 2) * 0.42, 2.75 * scale + 0.35, 0.2], 0.16));
  group.add(root);

  const update = (time) => {
    const down = k.down > 0;
    const since = 6 - k.down;
    hearts.forEach((heart, i) => {
      heart.visible = !down && i < k.hp;
    });
    const warn = knightWarning(k);
    blade.emissiveIntensity = warn ? 0.6 : 0;
    eyes.forEach((eye) => eye.scale.set(0.08, k.hurt > 0 || down ? 0.02 : 0.1, 0.04));
    // Sword up as a warning, then a big sweep.
    const armAngle = k.swing > 0 ? 1.7 : warn ? -0.6 : 0.5 + Math.sin(time * 3 + k.x) * 0.08;
    arm.rotation.x += (armAngle - arm.rotation.x) * 0.35;
    const squash = k.hurt > 0 ? 0.15 : 0;
    body.scale.set(scale * (1 + squash), scale * (1 - squash), scale);
    // "だつらく！": tumbles up and away, then pops back when rested.
    root.visible = !down || since < 1.1;
    const t = down ? Math.min(1.1, since) : 0;
    root.position.y = t * 11 - t * t * 8;
    root.position.z = -k.z - t * 5;
    root.rotation.x = -t * 5;
    body.rotation.z = down ? 0 : Math.sin(time * 2.4 + k.x) * 0.05;
  };
  view.hazards.push({ h: k, update });
}

// --- Scenery for each event -----------------------------------------------------------------

const DECO = {
  // The smiling stone from the drawing.
  smile(group, d) {
    const root = new THREE.Group();
    root.position.set(d.x, d.y + 0.03, -d.z);
    root.rotation.x = -Math.PI / 2;
    face(root, 0.1, 0, 3.4);
    group.add(root);
  },

  parked(group, d) {
    const colors = ["#ff5a5a", "#4aa3ff", "#ffcf3a", "#58d07f", "#b58bff", "#ff8fc7"];
    const model = createVehicleModel(d.vehicle, colors[d.k % 6]);
    model.root.position.set(d.x, d.y, -d.z);
    group.add(model.root);
  },

  gate(group, d) {
    for (const side of [-1, 1]) add(group, GEO.tube, lambert("#ffb02e"), [d.x + side * 7.3, 2.6, -d.z], [0.25, 5.2, 0.25]);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 1.5), new THREE.MeshBasicMaterial({ map: bannerTexture(d.text, undefined, 14.4 / 1.5), side: THREE.DoubleSide }));
    banner.position.set(d.x, 4.9, -d.z);
    group.add(banner);
  },

  roadLines(group, d) {
    for (let z = 3; z < d.d - 2; z += 4) add(group, GEO.box, glow("#ffffff"), [0, 0.02, -(d.z + z)], [0.28, 0.02, 1.8]);
  },

  battlement(group, d) {
    const stone = lambert("#c8cfdd");
    const count = Math.max(1, Math.round(d.w / 1.1));
    for (let i = 0; i < count; i++) {
      add(group, GEO.box, stone, [d.x - d.w / 2 + ((i + 0.5) * d.w) / count, d.y + 0.25, -d.z], [(d.w / count) * 0.6, 0.5, 1.2]);
    }
    // The see-through net above the wall.
    const net = new THREE.Mesh(new THREE.PlaneGeometry(d.w, 2), glow("#ffffff", { transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
    net.position.set(d.x, d.y + 1.4, -d.z);
    group.add(net);
  },

  foodTable(group, d) {
    const z = -d.z;
    add(group, GEO.box, lambert("#ff7a7a"), [0, 0.72, z], [d.w, 0.14, 1.3]);
    add(group, GEO.box, white, [0, 0.8, z], [d.w, 0.04, 0.8]);
    for (let x = -8; x <= 8; x += 4) add(group, GEO.box, wood, [x, 0.35, z], [0.25, 0.7, 0.9]);
    for (let i = 0; i < 9; i++) {
      const food = createFood(i);
      food.position.set(-8 + i * 2, 0.84, z - 0.3);
      food.scale.setScalar(1.25);
      group.add(food);
    }
  },

  summitFlag(group, d) {
    add(group, GEO.tube, white, [d.x, d.y + 2, -d.z], [0.08, 4, 0.08]);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.9), new THREE.MeshBasicMaterial({ map: bannerTexture("やっほー！"), side: THREE.DoubleSide }));
    flag.position.set(d.x - 1.75, d.y + 3.5, -d.z);
    group.add(flag);
  },

  // Big snowy peaks on both sides make the climb feel like a real mountain.
  peaks(group, d) {
    const rock = lambert("#a98a6c");
    for (const side of [-1, 1]) {
      for (const [x, z, r, h] of [[21, -6, 11, 17], [27, 12, 14, 24], [23, 26, 9, 13]]) {
        add(group, GEO.cone, rock, [side * x, h / 2 - 3, -(d.z + z)], [r, h, r]);
        add(group, GEO.cone, SNOW, [side * x, h * 0.83 - 2.85, -(d.z + z)], [r * 0.36, h * 0.35, r * 0.36]);
      }
    }
  },

  caveMouth(group, d) {
    const rock = lambert("#6d6488");
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI;
      add(group, GEO.gem, rock, [Math.cos(a) * 10.5, d.y + 1 + Math.sin(a) * 8.5, -d.z], [2.4, 2.2, 2.2], [i, i * 2, 0]);
    }
  },

  crystal(group, d) {
    const color = ["#7fe9ff", "#ff9bf0", "#b7ff8a", "#ffe27a"][d.k % 4];
    const material = lambert(color, { emissive: color, emissiveIntensity: 0.75 });
    const lean = d.x > 0 ? 0.35 : -0.35;
    const size = d.wall ? 0.8 : 1;
    add(group, GEO.gem, material, [d.x, d.y + 0.9 * size, -d.z], [0.4 * size, 1.4 * size, 0.4 * size], [0, 0, lean]);
    add(group, GEO.gem, material, [d.x + lean, d.y + 0.5 * size, -d.z + 0.5], [0.28 * size, 0.8 * size, 0.28 * size], [0.3, 0, lean * 2]);
  },

  geyser(group, d, view) {
    const jet = add(group, GEO.tube, glow("#dff6ff", { transparent: true, opacity: 0.35, depthWrite: false }), [d.x, d.y + 2, -d.z], [0.9, 4, 0.9]);
    const update = (time) => {
      const k = 0.75 + Math.sin(time * 5 + d.x) * 0.25;
      jet.scale.y = 4 * k;
      jet.position.y = d.y + 2 * k;
    };
    view.hazards.push({ h: d, update });
  },

  palm(group, d) {
    const leaf = lambert("#3cb35a");
    for (let i = 0; i < 5; i++) add(group, GEO.tube, wood, [d.x + i * i * 0.03, d.y + 0.4 + i * 0.8, -d.z], [0.22 - i * 0.02, 0.9, 0.22 - i * 0.02]);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      add(group, GEO.low, leaf, [d.x + 0.5 + Math.cos(a) * 1.1, d.y + 4.2, -d.z + Math.sin(a) * 1.1], [1.2, 0.12, 0.4], [0, -a, -0.35]);
    }
  },

  rope(group, d) {
    add(group, GEO.tube, lambert("#f3d9a0"), [d.x, -0.1, -(d.z + d.d / 2)], [0.11, d.d, 0.11], [Math.PI / 2, 0, 0]);
    for (const z of [d.z, d.z + d.d]) {
      for (const side of [-1, 1]) {
        add(group, GEO.tube, lambert("#e8433f"), [d.x + side * 1.15, 1, -z], [0.12, 2, 0.12]);
        add(group, GEO.low, lambert("#ffd23f"), [d.x + side * 1.15, 2.1, -z], 0.22);
      }
    }
  },

  // The lion face scribbled in the middle of the drawing floats by as a balloon.
  lionBalloon(group, d, view) {
    const root = new THREE.Group();
    add(root, GEO.ball, lambert("#f6b938"), [0, 0, 0], 2.6);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      add(root, GEO.low, lambert("#b8611f"), [Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0], 0.75);
    }
    const front = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), new THREE.MeshBasicMaterial({ map: iconTexture("🦁", "#f6b938"), transparent: true }));
    front.position.z = 2.65;
    root.add(front);
    root.position.set(d.x, d.y, -d.z);
    group.add(root);
    const update = (time) => {
      root.position.y = d.y + Math.sin(time * 0.8) * 0.8;
      root.rotation.y = Math.sin(time * 0.5) * 0.3 - 0.35;
    };
    view.hazards.push({ h: d, update });
  },

  fluffySnow(group, d) {
    const bright = glow("#ffffff");
    add(group, GEO.box, lambert("#a9dcff"), [d.x, 0.02, -d.z], [d.w, 0.04, d.d]);
    for (let i = 0; i < 26; i++) {
      const x = d.x + (((i * 0.618) % 1) - 0.5) * d.w;
      const z = d.z + (((i * 0.382 + 0.2) % 1) - 0.5) * d.d;
      add(group, GEO.low, i % 4 ? SNOW : bright, [x, 0.03, -z], [0.5 + (i % 3) * 0.14, 0.14, 0.45]);
    }
  },

  snowGate(group, d, view) {
    const bar = new THREE.Group();
    for (let i = 0; i < 12; i++) {
      add(bar, GEO.tube, i % 2 ? white : lambert("#ff5a7a"), [-d.w / 2 + ((i + 0.5) * d.w) / 12, 0, 0], [0.16, d.w / 12, 0.16], [0, 0, Math.PI / 2]);
    }
    bar.position.set(0, 1, -d.z);
    group.add(bar);
    view.snowGate = bar;
  },

  snowStand(group, d, view) {
    const root = new THREE.Group();
    root.position.set(d.x, 0, -d.z);
    add(root, GEO.tube, lambert("#9fd6ff"), [0, 0.1, 0], [1, 0.2, 1]);
    const body = new THREE.Group();
    add(body, GEO.ball, SNOW, [0, 0.85, 0], 0.8);
    for (const y of [0.75, 1.05]) add(body, GEO.low, dark, [0, y, 0.78], 0.07);
    const head = new THREE.Group();
    add(head, GEO.ball, SNOW, [0, 1.95, 0], 0.56);
    face(head, 1.95, 0.53, 0.8);
    add(head, GEO.cone, lambert("#ff8a3d"), [0, 1.92, 0.7], [0.08, 0.35, 0.08], [Math.PI / 2, 0, 0]);
    const hat = lambert("#4aa3ff");
    add(head, GEO.tube, hat, [0, 2.6, 0], [0.34, 0.5, 0.34]);
    add(head, GEO.tube, hat, [0, 2.38, 0], [0.55, 0.08, 0.55]);
    add(head, GEO.torus, hat, [0, 1.5, 0], [0.44, 0.44, 0.4], [Math.PI / 2, 0, 0]);
    root.add(body, head);
    root.rotation.y = d.x > 0 ? -0.7 : 0.7;
    group.add(root);
    view.stands[d.k] = { body, head, hat };
  },
};

// Shows each racer's snowman growing on its stand, and opens the barrier for the watched racer.
export function updateEventView(view, race, focus) {
  const task = race.course.tasks.find((t) => t.type === "snow");
  if (!task) return;
  view.stands.forEach((stand, i) => {
    const racer = race.racers[i];
    const amount = racer?.tasks[task.id]?.amount ?? 0;
    stand.body.visible = amount >= 1;
    stand.head.visible = amount >= 2;
    if (racer) stand.hat.color.set(racer.color);
  });
  if (view.snowGate) {
    const open = Boolean(focus?.tasks[task.id]?.done);
    view.snowGate.position.y += ((open ? 5 : 1) - view.snowGate.position.y) * 0.12;
  }
}
