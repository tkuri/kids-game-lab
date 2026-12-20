import * as THREE from "three";
import { drivingBounds, project } from "../sim/track.js";
import { box, mesh, instances, starGeometry } from "./primitives.js";
import { painted, shade } from "./decor-batch.js";

const cream = "#fff4ce";
const gold = "#ffc327";
const red = "#f53862";
const blue = "#3382f5";

function column(parent, x, y, z, top, base, height, paint, count = 12) {
  return mesh(parent, new THREE.CylinderGeometry(top, base, height, count), paint, x, y, z);
}

function wall(parent, w, h, d, color, y) {
  // A rounded rectangular footprint with flat roof and floor.
  const r = 0.62;
  const shape = new THREE.Shape();
  for (let i = 0; i < 4; i++) {
    const x = (i === 0 || i === 3 ? 1 : -1) * (w / 2 - r);
    const z = (i < 2 ? 1 : -1) * (d / 2 - r);
    shape.absarc(x, z, r, i * Math.PI / 2, (i + 1) * Math.PI / 2);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 2 });
  geometry.rotateX(-Math.PI / 2);
  mesh(parent, geometry, color, 0, y);
}

export function house(kind) {
  const model = new THREE.Group();
  const log = kind === 3;
  const cookie = kind === 4;
  const shop = kind === 0 || cookie;
  const roof = [red, blue, "#a85aea", "#884242", "#984124"][kind];
  const h = [7, 8, 10, 6, 7][kind];
  wall(model, 9, h + 0.5, 7, ["#ffcf72", "#ffa690", "#7be4d7", "#a85a33", "#e28b42"][kind], -0.5);
  if (log) {
    for (let i = 0; i < 7; i++) {
      column(model, 0, 0.44 + i * 0.85, 3.51, 0.46, 0.46, 9.6, i % 2 ? "#bb6739" : "#9f4d29", 8).rotation.z = Math.PI / 2;
    }
  }
  box(model, 9.9, 0.52, 8, cream, 0, h);
  const cap = column(model, 0, h + 1.9, 0, 1.3, 7.55, 3.6, log || cookie ? "#fff9fa" : roof, 4);
  cap.rotation.y = Math.PI / 4;
  cap.scale.z = 0.81;
  box(model, 1.25, 3.3, 1.25, "#be6144", 2.8, h + 2, -1.3);
  box(model, 1.6, 0.45, 1.6, cream, 2.8, h + 3.7, -1.3);
  const front = log ? 4 : 3.54;
  box(model, 1.85, 3.45, 0.22, "#824344", 0, 1.68, front);
  for (const x of [-2.78, 2.78]) {
    for (const y of [1.96, h - 1.52]) {
      box(model, 2.1, 2.2, 0.22, cream, x, y, front);
      box(model, 1.78, 1.91, 0.14, log ? "#ffcd41" : "#387eb4", x, y, front + 0.17);
      box(model, 0.13, 2, 0.1, cream, x, y, front + 0.27);
      box(model, 1.9, 0.13, 0.1, cream, x, y + 0.2, front + 0.27);
      box(model, 2.36, 0.22, 0.54, roof, x, y - 1.1, front + 0.15);
    }
    const side = Math.sign(x);
    box(model, 0.22, 2.5, 2.2, cream, side * 4.48, h - 2, 0);
    box(model, 0.12, 2.2, 1.9, log ? "#ffcd41" : "#538ec5", side * 4.61, h - 2, 0);
    box(model, 0.11, 2.2, 0.15, cream, side * 4.69, h - 2, 0);
    box(model, 0.11, 0.15, 1.9, cream, side * 4.69, h - 1.8, 0);
  }
  if (shop) {
    for (let j = -4; j <= 4; j++) {
      const tint = j % 2 ? cream : cookie ? "#ff78ae" : red;
      box(model, 1, 0.3, 2.2, tint, j, 3.85, 4.42).rotation.x = 0.34;
      box(model, 1, 0.53, 0.22, tint, j, 3.31, 5.38);
      if (cookie) column(model, j, h + 0.15, 4, 0.43, 0.43, 0.4, j % 2 ? red : gold, 8).rotation.x = Math.PI / 2;
    }
    mesh(model, starGeometry(1.35, 0.34), gold, 0, h + 0.95, 4.16);
  }
  if (kind === 2) tower(model, -2.6, 1.5, 13, 2.12, roof);
  return model;
}

function tower(group, x, z, h, r, color) {
  column(group, x, h / 2, z, r, r, h, "#fff1df");
  column(group, x, h - 0.34, z, r * 1.16, r, 1.1, gold);
  column(group, x, h + r, z, 0.1, r * 1.35, 2.2 * r, color);
  box(group, r * 0.58, r * 1.12, 0.3, "#545298", x, h - r, z + r);
  column(group, x, h + 2.32 * r, z, 0.11, 0.11, r, gold, 6);
  box(group, r, 0.57 * r, 0.14, red, x + 0.5 * r, h + 2.65 * r, z);
}

export function tree() {
  const model = new THREE.Group();
  column(model, 0, 1.72, 0, 0.41, 0.75, 4.5, "#99532d", 7);
  const leaf = shade(new THREE.SphereGeometry(1, 9, 6), "#137455", "#c7f039", y => (y + 1) * 0.5);
  for (const [x, y, z, r] of [[0, 6.5, 0, 3], [-1.97, 4.9, 0, 2.21], [1.9, 5, 0, 2.23], [0, 4.7, 1.72, 2.1]]) {
    mesh(model, leaf, "#ffffff", x, y, z).scale.setScalar(r);
  }
  return model;
}

function windmill(scene, p, angle) {
  const mill = new THREE.Group();
  scene.add(mill);
  mill.position.set(p.x, -0.28, p.z);
  mill.rotation.y = angle;
  const base = new THREE.Group();
  column(base, 0, 9, 0, 3.55, 6, 18, cream);
  column(base, 0, 20, 0, 0, 5.1, 6, red);
  column(base, 0, 7, 0, 5.6, 5.6, 0.65, "#b05534");
  box(base, 2.8, 4.8, 1, "#934441", 0, 2, 5.65);
  painted(mill, base);
  const sails = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    sails.add(arm);
    arm.rotation.z = i * Math.PI / 2;
    box(arm, 0.48, 11, 0.45, "#9c4931", 0, 5.5);
    box(arm, 2.1, 8, 0.28, cream, 1, 7);
    box(arm, 2.12, 0.7, 0.34, red, 1, 10);
  }
  column(sails, 0, 0, 0, 1.45, 1.45, 1.5, gold).rotation.x = Math.PI / 2;
  const rotor = painted(mill, sails);
  rotor.position.set(0, 15, 5.8);
  return rotor;
}

function island(castle) {
  const model = new THREE.Group();
  const r = castle ? 39 : 17;
  const cliff = new THREE.LatheGeometry([[0, -1.18], [0.51, -1], [0.92, -0.48], [1, -0.12], [0.97, 0]]
    .map(([u, y]) => new THREE.Vector2(u * r, y * r)), 18);
  mesh(model, shade(cliff, "#75629a", "#ce945d", y => 1 + y / (r * 1.18)), "#ffffff");
  column(model, 0, 0, 0, r * 0.96, r, 2, "#8bdb39", 18);
  for (let i = -3; i <= 3; i++) {
    const length = r * (1.58 + Math.cos(i * 3) * 0.12);
    const stream = column(model, r * (0.33 + i * 0.066), 0.82 - length / 2, r * 0.94,
      r * 0.055, r * 0.044, length, ["#74eaff", "#3cbcff", "#dcffff"][Math.abs(i) % 3], 7);
    stream.rotation.x = -0.1;
    mesh(model, new THREE.SphereGeometry(r * 0.13, 8, 5), "#edfaff", stream.position.x, 1 - length, r * 1.02);
  }
  if (castle) {
    wall(model, 39, 18, 23, "#ffc3d9", 0);
    for (const x of [-21, 21]) {
      tower(model, x, 11, 26, 5, blue);
      tower(model, x * 0.65, -10, 36, 5.8, red);
    }
    tower(model, 0, 0, 43, 7, "#ff5c9b");
    column(model, 0, 9, 12, 6, 6, 2, "#664690").rotation.x = Math.PI / 2;
    box(model, 12, 9, 2, "#664690", 0, 5, 12);
    mesh(model, starGeometry(4), gold, 0, 20, 12);
  } else {
    model.add(house(1));
    for (const x of [-9, 9]) {
      const oak = tree();
      oak.position.set(x, 0.8, -2);
      model.add(oak);
    }
  }
  return model;
}

export function landmarks(scene, track, sky = false) {
  const rotors = [];
  const islands = [];
  const hills = [];
  const castle = island(true);
  const colors = ["#ff547c", "#ff9931", "#ffed4c", "#64e998", "#46bbff", "#b890ff"];
  colors.forEach((color, i) => {
    mesh(castle, new THREE.TorusGeometry(93 - i * 4, 2.1, 5, 36, Math.PI), color, 0, -13, -34);
  });
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    const x = 120 + 405 * Math.sin(a);
    const z = 405 * Math.cos(a);
    const p = project(track, x, z);
    const bounds = drivingBounds(track, p.s);
    const clearance = Math.max(p.d - bounds.fenceMax, bounds.fenceMin - p.d);
    if (clearance < 49) continue;
    const ry = a + Math.PI;
    const y = sky ? 78 : 48;
    if (i === 0 || i === 13) {
      const palace = painted(scene, castle);
      palace.position.set(x, y, z);
      palace.rotation.y = ry;
    } else if (i % 2 === 0 || sky) {
      const scale = 0.8 + (i % 5) * 0.22;
      islands.push({ x, y: y + Math.sin(i) * 19, z, ry, sx: scale, sy: scale, sz: scale });
    }
    if (!sky && clearance > 93) hills.push({ x, y: -9, z, sx: 88, sy: 24 + i % 4 * 7, sz: 88 });
  }
  painted(scene, island(false), islands);
  if (!sky) {
    instances(scene, shade(new THREE.SphereGeometry(1, 16, 9), "#469e86", "#abe45b", y => Math.max(0, y)),
      new THREE.MeshStandardMaterial({ vertexColors: true }), hills);
    for (const [x, z] of [[-102, 130], [336, 115], [60, -252], [179, 294]]) {
      const p = project(track, x, z);
      const bounds = drivingBounds(track, p.s);
      if (p.d > bounds.fenceMin - 21 && p.d < bounds.fenceMax + 21) continue;
      rotors.push(windmill(scene, { x, z }, Math.atan2(120 - x, -z)));
    }
  }
  return clock => rotors.forEach((rotor, i) => {
    rotor.rotation.z = i + clock * 0.38;
  });
}
