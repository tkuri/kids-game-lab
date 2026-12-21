import * as THREE from "three";
import { createBatches, toThree } from "./geometry.js";
import { randomFrom } from "./surface-textures.js";
import { drawPaw } from "./textures.js";
import { waterways } from "./water.js";

const confetti = ["#ff4776", "#ffcc28", "#26bfeb", "#ad68f7", "#fff3bc"];

function pennant() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 128, 192);
  drawPaw(ctx, 64, 90, 43, "#571756");
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
}

export function buildScenery(group, course, theme, quality) {
  const low = quality === "low";
  const dry = course.theme === "savanna";
  const jungle = course.theme === "jungle";
  const sweet = course.theme === "sweets";
  const grand = course.theme === "grand" || course.theme === "sky";
  const arena = course.theme === "arena";
  const ball = new THREE.SphereGeometry(1, low ? 6 : 10, low ? 4 : 7);
  const small = new THREE.SphereGeometry(1, 6, 4);
  const post = new THREE.CylinderGeometry(0.8, 1, 1, 7);
  const geo = {
    ball, post, small, foam: small, tree: ball, branch: post, cloud: ball,
    box: new THREE.BoxGeometry(),
    mesa: new THREE.CylinderGeometry(1, 0.91, 1, 10),
    cone: new THREE.ConeGeometry(1, 1, 7),
    donut: new THREE.TorusGeometry(1, 0.43, 7, 18),
    banner: new THREE.PlaneGeometry(),
    flag: new THREE.CircleGeometry(1, 3, Math.PI / 2),
  };
  const matte = new THREE.MeshLambertMaterial();
  const double = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const banner = pennant();
  const batches = createBatches();
  const parts = new THREE.Group();
  group.add(parts);
  function add(key, color, x, y, z, scale, yaw = 0, roll = 0, pitch = 0) {
    const mat = key === "banner" ? banner : key === "flag" ? double : matte;
    batches.add(key, geo[key], mat, toThree(x, y, z), scale, yaw, new THREE.Color(color), pitch, roll);
  }
  const water = waterways(group, course, theme, add);

  function tree(x, y, z, h, seed, near = false) {
    const rand = randomFrom(seed);
    const wood = sweet ? "#ffdfaf" : dry ? "#88482c" : "#ab6338";
    const trunk = near ? "branch" : "post";
    const leaves = near ? "tree" : "ball";
    const colors = sweet ? ["#ff8cb6", "#ffefbf", "#73ebdc"] : dry ? ["#a89736", "#d6bf43", "#8aa439"]
      : jungle ? ["#0b905a", "#55c137", "#20a646"] : ["#5cc533", "#92dc32", "#26ae51"];
    add(trunk, wood, x, y + h * 0.36, z, [0.075 * h, h * 0.74, 0.075 * h]);
    for (const side of [-1, 1]) {
      add(trunk, wood, x + side * h * 0.11, y + h * 0.58, z, [0.041 * h, h * 0.4, 0.04 * h], 0, -side * 0.72);
    }
    const count = low ? 3 : 5 + seed % 4;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4;
      const r = i ? h * (dry ? 0.32 : 0.21) : 0;
      const width = (0.18 + rand() * 0.12) * h;
      const top = h * (0.76 + (i || dry ? 0 : 0.19) + rand() * 0.08);
      add(leaves, colors[(seed + i) % 3], x + Math.cos(a) * r, y + top, z + Math.sin(a) * r,
        [width, width * (dry ? 0.35 : 0.93), width]);
      if (jungle && !low && i % 2) {
        const vx = x + Math.cos(a) * r * 1.6;
        add(trunk, "#327a36", vx, y + h * 0.49, z, [0.055, h * 0.55, 0.055]);
        add(leaves, "#94df32", vx, y + h * 0.35, z, [h * 0.052, h * 0.15, h * 0.02], 0, a);
      }
    }
  }

  function garden(x, z, seed) {
    const rand = randomFrom(seed);
    const side = Math.sign(x);
    const grass = sweet ? "#ff9abc" : dry ? "#e7c250" : "#71cd39";
    add("mesa", theme.groundSide, x, -4.4, z, [3.5, 8.2, 3.6]);
    add("mesa", sweet ? "#fff4db" : "#906449", x, -1.1, z, [3.54, 0.46, 3.67]);
    add("mesa", grass, x, -0.44, z, [3.65, 0.8, 3.75]);
    if (sweet && seed % 7 < 4) {
      add("post", "#fff4df", x, 2, z, [0.16, 4, 0.16]);
      add("donut", confetti[(seed % 17) % 5], x, 4.3, z, [1.4, 1.4, 1.4], -side * 0.45);
    } else {
      tree(x, 0, z, (jungle ? 7 : 4) + rand() * 3.6, seed, true);
    }
    for (let i = 0; i < (low ? 2 : 5); i++) {
      const bx = x - side * (1.2 + rand());
      const bz = z - 2 + i * 0.9;
      add("small", i === 1 ? "#ada0a1" : grass, bx, 0.3, bz, [0.77, 0.45 + rand() * 0.6, 0.84]);
      if (low) continue;
      const fx = bx - side * 0.7;
      if (i === 2) {
        add("post", "#fff6d5", fx, 0.29, bz, [0.15, 0.6, 0.15]);
        add("small", "#ff414e", fx, 0.6, bz, [0.42, 0.3, 0.42]);
      } else if (i % 2) {
        for (let j = -1; j <= 1; j++) {
          add("small", dry ? "#ffc83f" : "#90e636", fx, 0.36, bz + j * 0.15, [0.14, jungle ? 1.2 : 0.54, 0.12], j, j * 0.65);
        }
      } else {
        for (let j = 0; j < 5; j++) {
          const a = j * Math.PI * 0.4;
          add("small", confetti[(seed + i) % 5], fx + Math.sin(a) * 0.2, 0.6 + Math.cos(a) * 0.2, bz, [0.14, 0.18, 0.1], 0, -a);
        }
        add("small", "#ffdb27", fx, 0.6, bz - 0.11, [0.16, 0.16, 0.12]);
      }
    }
  }

  function garland(x, z, seed) {
    const side = Math.sign(x);
    const height = t => 4.6 - 4 * t * (1 - t);
    for (const offset of [0, 10]) {
      add("branch", "#e5a35c", x, 0, z + offset, [0.1, 9.4, 0.1]);
      add("small", "#ffda42", x, 4.8, z + offset, [0.22, 0.22, 0.22]);
    }
    add("banner", confetti[(seed % 17) % 5], x - side * 0.68, 3.4, z, [1.42, 2.25, 1], -side * 0.45);
    for (let i = 0; i < 10; i++) {
      const y = height((i + 0.5) / 10);
      const slope = height(i / 10) - height((i + 1) / 10);
      add("post", "#ffe6ba", x, y, z + i + 0.5, [0.04, 1.1, 0.04], 0, 0, Math.PI / 2 - slope);
      add("flag", confetti[(seed + i) % 5], x, y - 0.31, z + i + 0.5, [0.55, 0.62, 1], Math.PI / 2, Math.PI);
    }
  }

  const length = course.length;
  for (const side of [-1, 1]) {
    for (let z = -8; z < length + 18; z += low ? 17 : 10) {
      const seed = Math.floor(z * 13 + 912 + side * 41);
      const at = z + side * 2 + Math.sin(seed) * 1.4;
      const limit = course.solids.reduce((edge, s) => {
        if (s.z1 < at - 5 || s.z0 > at + 12 || s.hidden) return edge;
        return Math.max(edge, side > 0 ? s.x1 : -s.x0);
      }, arena ? 19 : 8);
      const x = side * (limit + 4.2 + (seed % 11) * 0.26);
      if (!arena) garden(x, at, seed);
      if (seed % 3 === 0 || arena) garland(side * (limit + 1.5), at, seed);
    }
    for (let z = -32; z <= length + 135; z += 33) {
      const seed = 1324 + z * 31 + side * 81;
      const rand = randomFrom(seed);
      const radius = 10 + rand() * 6;
      const x = side * (35 + radius + rand() * 13);
      const at = z + rand() * 23;
      const h = 3 + rand() * (dry ? 17 : 12);
      const rock = dry ? "#bb6949" : sweet ? "#dc9056" : "#87747d";
      for (let i = 0; i < 3; i++) {
        const r = radius * (1 - 0.11 * i);
        const top = h - i * 2.8;
        add("mesa", i % 2 ? "#bf9578" : rock, x + side * i * 5, top - 16, at + i * 6, [r, 32, r]);
        add("mesa", sweet ? "#fff2e4" : theme.ground, x + side * i * 5, top - 0.36, at + i * 6, [r * 1.04, 1.1, r * 1.04]);
      }
      for (let j = 0; j < 5; j++) {
        if (!dry && !sweet && (j === 1 || j === 2)) continue;
        const a = j * 0.52 - 0.38;
        const offset = 1.7 + rand() * 3;
        const width = radius * 0.31;
        const px = x - side * radius * Math.cos(a) * 0.81;
        const pz = at - radius * Math.sin(a) * 0.81;
        add("mesa", j % 2 ? rock : sweet ? "#ffbc91" : dry ? "#cd7351" : "#ac8a85", px, h - 14 - offset, pz, [width, 28, width]);
        add("mesa", sweet ? "#fff1da" : theme.ground, px, h - offset, pz, [width + 0.2, 0.85, width + 0.2]);
      }
      if (!dry && !sweet && (seed % 2 || jungle)) water.waterfall(x, h, at, radius);
      tree(x, h, at, (jungle ? 13 : 6) + rand() * 6, seed);
      if (!low) tree(x + 6, h, at - 3, 5 + rand() * 4, seed + 2);
      if (sweet) {
        add("donut", "#ff6eaa", x - side * 5, h + 5, at, [5, 5, 5], -side * 0.6);
        for (let j = 0; j < 3; j++) {
          add("box", j % 2 ? "#fff0b1" : "#d88b43", x, h + 7, at + j, [3, 17, 1], 0, side * 0.33);
          add("ball", confetti[j], x + side * 8, h + j * 5, at + 7, [9 - j, 7, 9 - j]);
        }
      }
      if (grand) {
        add("cone", "#798bc4", x * 1.58, 10, at, [24, 55, 24]);
        add("cone", "#fbffff", x * 1.58, 32, at, [5, 11, 5]);
        if (seed % 4 === 0) {
          add("ball", confetti[(seed % 17) % 5], side * 25, 18, at, [3, 3.7, 3]);
          add("box", "#bf7142", side * 25, 13.8, at, [1.6, 1.3, 1.6]);
        }
      }
      const cx = side * (18 + rand() * 76);
      if (seed % 4 === 0) continue;
      for (let j = 0; j < (low ? 5 : 11); j++) {
        const r = 3 + rand() * 5;
        add("cloud", sweet ? "#fff1df" : "#ffffff", cx + j * 3, 26 + r + rand() * 3, at + rand() * 4, [r * 1.6, r, r]);
      }
    }
  }
  for (const d of course.decor) {
    if (d.type !== "bigTree") continue;
    for (let i = 0; i < 7; i++) {
      add("ball", "#43b649", d.x + Math.cos(i) * 4, 10 + i % 2, d.z + 10 + Math.sin(i) * 5, [3, 2, 3]);
    }
  }
  const cheer = spectators(group, course, small, low, add);
  batches.build(parts, true);
  let clouds;
  for (const mesh of parts.children) {
    mesh.castShadow = mesh.name === "tree" || mesh.name === "branch";
    if (mesh.name === "cloud") clouds = mesh;
  }
  let section;
  const forward = new THREE.Vector3();
  function select(camera) {
    const center = Math.round(camera.position.z / 20) * 20;
    const dir = camera.getWorldDirection(forward).z;
    const key = center + (dir < -0.8 ? 1 : dir > 0.8 ? 2 : 0);
    if (key === section) return;
    section = key;
    for (const mesh of parts.children) {
      mesh.userData.select(center - (dir > 0.8 ? 60 : 205), center + (dir < -0.8 ? 60 : 205));
    }
  }
  return (time, camera) => {
    select(camera);
    water.update(time);
    if (clouds) clouds.position.x = Math.sin(time * 0.05) * 6;
    cheer(time);
  };
}

function spectators(group, course, geometry, low, add) {
  const pieces = [];
  function fan(x, y, z, angle, i) {
    const body = confetti[i % 5];
    const piece = (dx, dy, dz, w, h, color) => {
      const pos = toThree(x + Math.cos(angle) * dx + Math.sin(angle) * dz, y + dy,
        z + Math.sin(angle) * dx - Math.cos(angle) * dz);
      const matrix = new THREE.Matrix4().makeRotationY(angle);
      matrix.scale(new THREE.Vector3(w, h, w));
      matrix.setPosition(pos);
      pieces.push({ matrix, y: pos.y, color, phase: i * 1.34 });
    };
    piece(0, 0.35, 0, 0.47, 0.55, body);
    piece(0, 0.94, 0, 0.56, 0.51, body);
    for (const side of [-1, 1]) {
      piece(0.34 * side, 1.36, 0, 0.18, i % 3 ? 0.21 : 0.44, body);
      piece(0.22 * side, 1, 0.49, 0.07, 0.1, "#34223c");
    }
    piece(0, 0.86, 0.55, 0.08, 0.06, "#612b36");
    add("box", "#ae6750", x, y - 0.68, z, [1.5, 1.3, 1.5], angle);
  }
  for (const d of course.decor) {
    if (d.type === "crowd") {
      for (let i = 0; i < (low ? 7 : 14); i++) {
        const row = Math.floor(i / 7);
        const side = Math.sign(d.x);
        fan(d.x + side * row * 1.6, row * 0.9, d.z - 6 + (i % 7) * 2, -side * 1.1, i);
      }
    } else if (d.type === "crowdRing") {
      for (let i = 0; i < 36; i++) {
        const a = i * Math.PI / 18;
        fan(Math.cos(a) * d.r, 0, d.z + Math.sin(a) * d.r, a - Math.PI / 2, i);
      }
    }
  }
  if (!pieces.length) return () => {};
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshLambertMaterial(), pieces.length);
  mesh.frustumCulled = false;
  pieces.forEach(({ color }, i) => mesh.setColorAt(i, new THREE.Color(color)));
  group.add(mesh);
  return (time) => {
    pieces.forEach(({ matrix, y, phase }, i) => {
      matrix.elements[13] = y + (time ? 0.36 * Math.max(0, Math.sin(5 * time + phase)) : 0);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}
