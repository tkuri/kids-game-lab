import { house, landmarks } from "./decor-town.js";
import { shade as gradientGeometry, painted } from "./decor-batch.js";
// Scenery for the candy, snow and sky courses. Everything is procedural and
// batched with InstancedMesh so phones can draw a full course.
import * as THREE from "three";
import { seededRandom } from "../sim/rng.js";
import { drivingBounds, project, sampleTrack, toWorld } from "../sim/track.js";
import { canvasTexture, fieldTexture, labelTexture, stripeTexture } from "./textures.js";
import { box, instances, mesh, sphere } from "./primitives.js";

// A gently sloping ground below the road. Use the same height function
// for the scenery bases so objects stay grounded at changes of elevation.
function terrain(scene, track, candy) {
  // Include the widest fork and a grid cell of clearance on either side.
  const samples = track.samples.filter((_, i) => i % 5 === 0);
  function elevation(x, z) {
    let height = Infinity;
    for (const p of samples) {
      const distance = Math.sqrt((x - p.x) ** 2 + (z - p.z) ** 2);
      height = Math.min(height, p.y + 0.072 * Math.max(0, distance - 76));
    }
    return height - 1.25;
  }
  const ground = new THREE.PlaneGeometry(1100, 1100, 96, 96);
  ground.rotateX(-Math.PI / 2);
  ground.translate(120, 0, 0);
  const pos = ground.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, elevation(pos.getX(i), pos.getZ(i)));
  }
  ground.computeVertexNormals();
  const map = candy ? fieldTexture(track.theme.ground, true) : null;
  if (map) map.repeat.set(23, 23);
  mesh(scene, ground, new THREE.MeshStandardMaterial({ map, color: map ? "#ffffff" : track.theme.ground }));
  return p => elevation(p.x, p.z);
}

// Calls `place(position, s, side, random)` beside the road, skipping spots that
// would overlap any stretch of road (including hairpins on the other side).
function alongTrack(track, random, { spacing = 14, offset = [18, 30], margin = 14 }, place) {
  for (let s = 6; s < track.length; s += spacing) {
    for (const side of [-1, 1]) {
      const bounds = drivingBounds(track, s);
      const edge = side < 0 ? bounds.fenceMin : bounds.fenceMax;
      const d = edge + side * (offset[0] + random() * (offset[1] - offset[0]));
      const position = toWorld(track, s, d);
      const nearest = project(track, position.x, position.z);
      const near = drivingBounds(track, nearest.s);
      if (nearest.d > near.fenceMin - margin && nearest.d < near.fenceMax + margin) continue;
      place(position, s, side, random);
    }
  }
}

// Random points inside the course bounding box that are well away from the road.
function fieldPoints(track, random, count, margin, spread = 120) {
  const xs = track.samples.map((p) => p.x);
  const zs = track.samples.map((p) => p.z);
  const points = [];
  for (let i = 0; i < count; i++) {
    const x = Math.min(...xs) - spread + random() * (Math.max(...xs) - Math.min(...xs) + spread * 2);
    const z = Math.min(...zs) - spread + random() * (Math.max(...zs) - Math.min(...zs) + spread * 2);
    const nearest = project(track, x, z);
    const bounds = drivingBounds(track, nearest.s);
    if (nearest.d > bounds.fenceMin - margin && nearest.d < bounds.fenceMax + margin) continue;
    points.push({ x, z, y: sampleTrack(track, nearest.s).y, s: nearest.s });
  }
  return points;
}

function horizonRing(random, count, radius, center = { x: 120, z: 0 }) {
  return Array.from({ length: count }, (_, i) => {
    const angle = i / count * Math.PI * 2 + random() * 0.1;
    const r = radius + random() * 110;
    return { x: center.x + Math.cos(angle) * r, z: center.z + Math.sin(angle) * r, angle };
  });
}

export function fluffyClouds(scene, random, { count = 30, y = [90, 150], color = "#ffffff", shade = "#bed7ff" } = {}) {
  const puffs = [];
  for (let i = 0; i < count + 22; i++) {
    const a = i * Math.PI / 11;
    const r = i < 22 ? 575 : 210 + random() * 440;
    const height = i < 22 ? 44 + random() * 47 : y[0] + random() * (y[1] - y[0]);
    for (let j = -2; j <= 2; j++) {
      const size = (i < 22 ? 38 : 24) * (1 - 0.2 * Math.abs(j)) * (0.85 + random() * 0.42);
      puffs.push({
        x: 120 + r * Math.sin(a) + j * 28 * Math.cos(a),
        z: r * Math.cos(a) - j * 28 * Math.sin(a),
        y: height + size * 0.56, sx: size * 1.3, sy: size, sz: size * 1.3,
      });
    }
  }
  const geometry = gradientGeometry(new THREE.SphereGeometry(1, 12, 7), shade, color,
    y => Math.min(1, (y + 1) * 0.78));
  const batch = instances(scene, geometry, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }), puffs);
  batch.castShadow = false;
}

export function hotAirBalloons(scene, random, colors, count = 7, height = [55, 95]) {
  const envelope = new THREE.LatheGeometry([
    [0.6, -6], [1.3, -4.8], [3.3, -3], [4.7, -0.5], [4.9, 1.5], [4.1, 3.7], [2.5, 5.2], [0, 5.8],
  ].map(([radius, y]) => new THREE.Vector2(radius, y)), 28);
  for (let i = 0; i < count; i++) {
    const group = new THREE.Group();
    group.position.set(-130 + random() * 600, height[0] + random() * (height[1] - height[0]), -260 + random() * 560);
    scene.add(group);
    const color = colors[i % colors.length];
    mesh(group, envelope, new THREE.MeshStandardMaterial({ map: stripeTexture(color, "#fff6c9"), emissive: color, emissiveIntensity: 0.2, roughness: 0.6 }));
    box(group, 2.4, 1.5, 2.4, "#dc9b48", 0, -8, 0);
  }
}

// Course-specific islands inside each calculation fork.
function forkIslands(scene, track, style) {
  for (const fork of track.forks) {
    const p = sampleTrack(track, (fork.from + fork.to) / 2);
    const group = new THREE.Group();
    group.position.set(p.x, p.y + 0.06, p.z);
    group.rotation.y = p.yaw;
    scene.add(group);
    style(group, fork);
  }
}

function lollipopTexture(a, b) {
  return canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = b;
    ctx.lineWidth = 11;
    ctx.beginPath();
    for (let t = 0; t < 26; t += 0.1) {
      const r = t * 2.4;
      const x = 64 + Math.cos(t) * r;
      const y = 64 + Math.sin(t) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  });
}

export function createCandyDecor(scene, track) {
  const random = seededRandom(512);
  const ground = terrain(scene, track, true);
  const sticks = [];
  const pops = [[], [], []];
  const canes = [];
  const drops = [[], [], [], []];
  alongTrack(track, random, { spacing: 15, offset: [6, 20], margin: 5 }, (p, s, side, rand) => {
    p.y = ground(p);
    const roll = rand();
    if (roll < 0.35) {
      const height = 5 + rand() * 4;
      sticks.push({ ...p, y: p.y + height / 2, sy: height });
      pops[Math.floor(rand() * 3)].push({ ...p, y: p.y + height + 1.6, ry: p.yaw + Math.PI / 2, rx: Math.PI / 2, sx: 2.2, sy: 2.2, sz: 2.2 });
    } else if (roll < 0.55) {
      canes.push({ ...p, y: p.y + 3.5, ry: p.yaw + side * 0.4, sx: 1, sy: 1, sz: 1 });
    } else {
      const size = 1.2 + rand() * 1.6;
      drops[Math.floor(rand() * 4)].push({ ...p, y: p.y, sx: size, sy: size * 1.1, sz: size });
    }
  });
  instances(scene, new THREE.CylinderGeometry(0.16, 0.16, 1, 8), "#fff6ec", sticks);
  const popColors = [["#ff5fa2", "#fff2f8"], ["#5fd0ff", "#fff9e0"], ["#ffd23f", "#ff7a59"]];
  pops.forEach((batch, i) => {
    const disc = new THREE.CylinderGeometry(1, 1, 0.35, 28);
    instances(scene, disc, new THREE.MeshStandardMaterial({ map: lollipopTexture(...popColors[i]), roughness: 0.35 }), batch);
  });
  // Candy cane: a striped pole with a hook.
  const caneMaterial = new THREE.MeshStandardMaterial({ map: stripeTexture("#ff3f5f", "#ffffff"), roughness: 0.4 });
  instances(scene, new THREE.CylinderGeometry(0.35, 0.35, 7, 10), caneMaterial, canes);
  instances(scene, new THREE.TorusGeometry(1.1, 0.35, 8, 14, Math.PI), caneMaterial, canes.map((c) => ({ ...c, x: c.x, y: c.y + 3.5, rz: 0 })));
  const gum = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  drops.forEach((batch, i) => instances(scene, gum, new THREE.MeshStandardMaterial({ color: ["#ff6fae", "#7fe0a0", "#ffcf4a", "#a58cff"][i], roughness: 0.25 }), batch));

  // Cakes and donuts fill the infield and the horizon.
  const shops = [];
  const cones = [];
  alongTrack(track, random, { spacing: 34, offset: [14, 25], margin: 13 }, (p, s, side) => {
    const batch = random() < 0.5 ? cones : shops;
    batch.push({ ...p, y: ground(p), ry: p.yaw - side * Math.PI / 2 });
  });
  painted(scene, house(4), shops, { roughness: 0.21 });
  const sundae = new THREE.Group();
  mesh(sundae, new THREE.CylinderGeometry(3.5, 0.9, 7, 12), "#ed9937", 0, 3.5);
  for (let i = 0; i < 4; i++) {
    const scoop = mesh(sundae, new THREE.SphereGeometry(1, 12, 7), i % 2 ? "#fff4db" : "#ff73a4", 0, 7.5 + i * 1.68);
    scoop.scale.set(3.95 - i * 0.8, 1.68, 3.95 - i * 0.8);
    scoop.rotation.z = 0.18;
  }
  painted(scene, sundae, cones, { roughness: 0.22 });
  const cakes = [[], []];
  const frosting = [];
  const cherries = [];
  for (const p of fieldPoints(track, random, 60, 18, 60)) {
    p.y = ground(p);
    const radius = 5 + random() * 6;
    const height = 4 + random() * 4;
    cakes[Math.floor(random() * 2)].push({ ...p, y: p.y + height / 2, sx: radius, sy: height, sz: radius });
    frosting.push({ ...p, y: p.y + height + 0.3, sx: radius * 1.04, sy: 2.2, sz: radius * 1.04 });
    cherries.push({ ...p, y: p.y + height + 2.9 });
  }
  instances(scene, new THREE.CylinderGeometry(1, 0.74, 1, 16), "#f7c08a", cakes[0]);
  instances(scene, new THREE.CylinderGeometry(1, 0.74, 1, 16), "#8a5233", cakes[1]);
  instances(scene, new THREE.SphereGeometry(1, 16, 7), new THREE.MeshStandardMaterial({ color: "#fff4fb", roughness: 0.18 }), frosting);
  instances(scene, new THREE.SphereGeometry(1, 12, 8), "#e8253f", cherries);
  const donuts = horizonRing(random, 22, 560).map((p) => ({ x: p.x, y: 20, z: p.z, ry: p.angle, sx: 30 + random() * 20, sy: 30 + random() * 20, sz: 30 }));
  const donut = new THREE.Group();
  mesh(donut, new THREE.TorusGeometry(1, 0.43, 10, 24), "#dd8a39");
  mesh(donut, new THREE.TorusGeometry(1, 0.405, 10, 24), "#ff67b4", 0, 0, 0.11);
  for (let j = 0; j < 16; j++) {
    const a = j * Math.PI / 8;
    box(donut, 0.23, 0.08, 0.06, j % 2 ? "#ffea67" : "#fff8ff", Math.cos(a), Math.sin(a), 0.52).rotation.z = a * 4;
  }
  painted(scene, donut, donuts.map(p => ({ ...p, ry: -Math.PI / 2 - p.ry })), { roughness: 0.19 });
  const hills = horizonRing(random, 30, 700).map((p) => ({ x: p.x, y: 30, z: p.z, sx: 80 + random() * 50, sy: 70 + random() * 60, sz: 80 + random() * 50 }));
  instances(scene, new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), "#ffd1a1", hills);
  instances(scene, new THREE.SphereGeometry(1.02, 16, 6, 0, Math.PI * 2, 0, Math.PI / 5), "#ff8fc6", hills);

  forkIslands(scene, track, (group) => {
    const lake = mesh(group, new THREE.CylinderGeometry(1, 1, 0.3, 40), "#6b3a1f", 0, 0, 0);
    lake.scale.set(7.4, 1, 24);
    const gloss = mesh(group, new THREE.CylinderGeometry(1, 1, 0.05, 40), new THREE.MeshStandardMaterial({ color: "#9b5a34", roughness: 0.15 }), 0, 0.2, 0);
    gloss.scale.set(5.5, 1, 20);
    for (const z of [-14, 0, 14]) {
      box(group, 0.3, 5, 0.3, "#fff6ec", 0, 2.5, z);
      const pop = mesh(group, new THREE.CylinderGeometry(2, 2, 0.4, 24), new THREE.MeshStandardMaterial({ map: lollipopTexture("#ff5fa2", "#fff2f8") }), 0, 6, z);
      pop.rotation.x = Math.PI / 2;
    }
  });
  fluffyClouds(scene, random, { count: 26, color: "#ffffff", shade: "#ffc7e4" });
  hotAirBalloons(scene, random, ["#ff5fa2", "#7fe0a0", "#ffcf4a"], 6);
  courseSigns(scene, track, "#ff7fbf");
}

export function createSnowDecor(scene, track) {
  const random = seededRandom(733);
  const ground = terrain(scene, track, false);
  const drifts = fieldPoints(track, random, 160, 4, 200).map(p => {
    const { d } = project(track, p.x, p.z);
    const bounds = drivingBounds(track, p.s);
    const radius = Math.max(bounds.fenceMin - d, d - bounds.fenceMax) * 0.85;
    return {
      ...p, y: ground(p) - 1.2,
      sx: Math.min(radius, 14 + random() * 18),
      sy: Math.min(radius * 0.45, 3.5 + random() * 3),
      sz: Math.min(radius, 12 + random() * 17),
    };
  });
  instances(scene, new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), "#ffffff", drifts);

  const trunks = [];
  const tiers = [[], [], []];
  const cabins = [];
  const snowmen = [];
  const igloos = [];
  const place = (p, rand, big = 1) => {
    p.y = ground(p);
    const scale = (0.9 + rand() * 0.7) * big;
    trunks.push({ ...p, y: p.y + 0.88 * scale, sy: scale * 1.23 });
    for (let i = 0; i < 3; i++) {
      tiers[i].push({ ...p, y: p.y + (2.6 + i * 1.9) * scale, sx: (3 - i * 0.7) * scale, sy: 2.6 * scale, sz: (3 - i * 0.7) * scale });
    }
  };
  alongTrack(track, random, { spacing: 11, offset: [5, 24], margin: 5 }, (p, s, side, rand) => {
    p.y = ground(p);
    const roll = rand();
    if (roll < 0.16 && Math.abs(project(track, p.x, p.z).d) > 32) {
      cabins.push({ ...p, ry: p.yaw - side * Math.PI / 2 });
    } else if (roll < 0.72) place(p, rand);
    else if (roll < 0.86) snowmen.push({ ...p, ry: p.yaw + (side < 0 ? Math.PI / 2 : -Math.PI / 2) });
    else igloos.push({ ...p, ry: p.yaw + side * Math.PI / 2 });
  });
  for (const p of fieldPoints(track, random, 120, 10, 160)) place(p, random, 1.3);
  instances(scene, new THREE.CylinderGeometry(0.35, 0.45, 2, 6), "#8a5a3b", trunks);
  painted(scene, house(3), cabins, { emissive: "#391e09" });
  const branch = new THREE.LatheGeometry([[0, -0.48], [0.87, -0.48], [1, -0.36], [0.96, -0.22], [0.76, -0.16], [0.22, 0.52], [0, 0.62]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 8);
  gradientGeometry(branch, "#188164", "#f3faff", y => y < -0.17 ? 0 : 1);
  instances(scene, branch, new THREE.MeshStandardMaterial({ vertexColors: true }), tiers.flat());
  const body = new THREE.SphereGeometry(1, 14, 10);
  instances(scene, body, "#ffffff", snowmen.map((p) => ({ ...p, y: p.y + 1.2, sx: 1.4, sy: 1.3, sz: 1.4 })));
  instances(scene, body, "#ffffff", snowmen.map((p) => ({ ...p, y: p.y + 3, sx: 1, sy: 1, sz: 1 })));
  instances(scene, new THREE.ConeGeometry(0.16, 0.9, 8), "#ff8a2a", snowmen.map((p) => ({
    x: p.x + Math.sin(p.ry) * 1, y: p.y + 3, z: p.z + Math.cos(p.ry) * 1, rx: Math.PI / 2, ry: p.ry,
  })));
  instances(scene, new THREE.CylinderGeometry(0.75, 0.75, 0.9, 12), "#e84a5f", snowmen.map((p) => ({ ...p, y: p.y + 4.2 })));
  instances(scene, new THREE.TorusGeometry(0.95, 0.22, 6, 14), "#3fa7ff", snowmen.map((p) => ({ ...p, y: p.y + 2.25, rx: Math.PI / 2 })));
  const dome = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  instances(scene, dome, "#e9f6ff", igloos.map((p) => ({ ...p, sx: 3.2, sy: 2.6, sz: 3.2 })));
  instances(scene, new THREE.BoxGeometry(1.6, 1.6, 2), "#bfe1ff", igloos.map((p) => ({ ...p, x: p.x + Math.sin(p.ry) * 2.8, z: p.z + Math.cos(p.ry) * 2.8, y: p.y + 0.8 })));

  // Snowy peaks on the horizon.
  const peaks = horizonRing(random, 30, 620);
  const mountain = new THREE.LatheGeometry([[1, 0], [0.43, 0.58], [0.41, 0.61], [0.16, 0.91], [0, 1]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 11);
  gradientGeometry(mountain, "#829bd3", "#f8fcff", y => y < 0.6 ? 0 : 1);
  instances(scene, mountain, new THREE.MeshStandardMaterial({ vertexColors: true }), peaks.map(p => ({
    x: p.x, y: -6, z: p.z, sx: 105 + random() * 50, sy: 94 + random() * 90, sz: 105 + random() * 50,
  })));

  forkIslands(scene, track, (group) => {
    const lake = mesh(group, new THREE.CylinderGeometry(1, 1, 0.25, 40), new THREE.MeshStandardMaterial({ color: "#a8e0ff", roughness: 0.1, metalness: 0.2 }), 0, 0, 0);
    lake.scale.set(7.4, 1, 24);
    for (const z of [-12, 12]) {
      sphere(group, 1.4, "#ffffff", 0, 1.3, z);
      sphere(group, 1, "#ffffff", 0, 3.2, z);
      box(group, 1.4, 0.9, 1.4, "#3fa7ff", 0, 4.4, z);
    }
    for (let i = 0; i < 5; i++) {
      const crystal = mesh(group, new THREE.OctahedronGeometry(0.9), new THREE.MeshStandardMaterial({ color: "#e4f7ff", emissive: "#8fd8ff", emissiveIntensity: 0.4 }), Math.sin(i * 2) * 3, 1.2, -6 + i * 3);
      crystal.scale.y = 1.8;
    }
  });
  fluffyClouds(scene, random, { count: 24, y: [120, 170], color: "#ffffff", shade: "#d7e6ff" });
  courseSigns(scene, track, "#3f8fd8");
}

export function createSkyDecor(scene, track) {
  const random = seededRandom(919);
  // A sea of clouds far below the floating road.
  const sea = [];
  for (let i = 0; i < 260; i++) {
    sea.push({ x: -500 + random() * 1300, y: -2 + random() * 6, z: -650 + random() * 1300, sx: 24 + random() * 30, sy: 7 + random() * 6, sz: 18 + random() * 26 });
  }
  const seaGeometry = new THREE.SphereGeometry(1, 9, 5);
  instances(scene, seaGeometry, new THREE.MeshBasicMaterial({ color: "#fff6ff", fog: true }), sea);
  instances(scene, seaGeometry, new THREE.MeshBasicMaterial({ color: "#e6dcff", fog: true }), sea.map((p) => ({ ...p, y: p.y - 4, sx: p.sx * 1.1, sz: p.sz * 1.1 })));

  // Floating rock under the road every few metres so the course reads as islands.
  const rocks = [];
  const grass = [];
  for (let s = 0; s < track.length; s += 9) {
    const p = sampleTrack(track, s);
    const radius = 15 + Math.sin(s * 0.05) * 3;
    rocks.push({ x: p.x, y: p.y - 11, z: p.z, sx: radius, sy: 18, sz: radius, ry: s });
    grass.push({ x: p.x, y: p.y - 2.1, z: p.z, sx: radius * 1.03, sy: 1, sz: radius * 1.03, ry: s });
  }
  // Inner open-sky corners: cut the rock away so the gap is visible.
  const open = (point) => track.sections.some((v) => v.edge === "void" && point.ry >= v.from && point.ry < v.to);
  instances(scene, new THREE.CylinderGeometry(0.28, 1, 1, 12), "#b98a6a", rocks.filter((p) => !open(p)).map((p) => ({ ...p, rx: Math.PI })));
  instances(scene, new THREE.CylinderGeometry(0.94, 1, 1, 14), "#8ee07a", grass.filter((p) => !open(p)));
  // Narrow ledges keep the open corners from looking broken.
  const ledges = rocks.filter(open).map((p) => ({ ...p, y: p.y + 6, sx: 11, sy: 7, sz: 11, rx: Math.PI }));
  instances(scene, new THREE.CylinderGeometry(0.28, 1, 1, 12), "#b98a6a", ledges);

  const flowers = [[], [], []];
  alongTrack(track, random, { spacing: 7, offset: [1.5, 4], margin: 1 }, (p, s, side, rand) => {
    if (track.sections.some((v) => v.edge === "void" && s >= v.from && s < v.to)) return;
    flowers[Math.floor(rand() * 3)].push({ ...p, y: p.y + 0.5, sx: 0.6, sy: 0.6, sz: 0.6 });
  });
  flowers.forEach((batch, i) => instances(scene, new THREE.IcosahedronGeometry(1, 0), ["#ff7fbf", "#ffe14f", "#ffffff"][i], batch));

  landmarks(scene, track, true);
  forkIslands(scene, track, (group) => {
    const cloud = mesh(group, new THREE.CylinderGeometry(1, 1, 0.6, 32), "#ffffff", 0, -0.1, 0);
    cloud.scale.set(7.4, 1, 24);
    for (let i = 0; i < 6; i++) sphere(group, 2.4, "#ffffff", Math.sin(i * 2.1) * 3, 0.6, -15 + i * 6);
  });
  fluffyClouds(scene, random, { count: 34, y: [115, 175], color: "#ffffff", shade: "#f1dcff" });
  hotAirBalloons(scene, random, ["#ff5fa2", "#4fa8ff", "#ffcf4a", "#7fe0a0"], 10, [30, 90]);
  courseSigns(scene, track, "#8b6cf0");
}

// Corner warning and shortcut signs, coloured for each theme.
function courseSigns(scene, track, color) {
  for (let s = 70; s < track.length; s += 85) {
    const p = sampleTrack(track, s);
    const side = p.curvature > 0 ? -1 : 1;
    const bounds = drivingBounds(track, s);
    const position = toWorld(track, s, (side < 0 ? bounds.fenceMin : bounds.fenceMax) + side * 3.5);
    const group = new THREE.Group();
    group.position.set(position.x, position.y, position.z);
    group.rotation.y = p.yaw + Math.PI;
    scene.add(group);
    box(group, 0.2, 2.8, 0.2, "#fff2d6", 0, 1.4, 0);
    const label = Math.abs(p.curvature) > 0.007 ? (p.curvature > 0 ? "› › ›" : "‹ ‹ ‹") : "★ はしろう！";
    mesh(group, new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({ map: labelTexture(label, color) }), 0, 2.7, 0.1);
  }
  for (const extra of track.extras) {
    const s = extra.from + 2;
    const p = toWorld(track, s, drivingBounds(track, s).fenceMax + 3.5);
    const sign = mesh(scene, new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: labelTexture("ひみつみち ↗", "#d88a50") }), p.x, p.y + 2.5, p.z);
    sign.rotation.y = p.yaw + Math.PI;
  }
  for (const section of track.sections) {
    if (section.edge !== "void") continue;
    const s = section.from - 25;
    const p = sampleTrack(track, s);
    const position = toWorld(track, s, section.side * (drivingBounds(track, s).fenceMax - 6));
    const sign = mesh(scene, new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: labelTexture("ふうせんで ショートカット！", "#ff7fbf") }), position.x, position.y + 4, position.z);
    sign.rotation.y = p.yaw + Math.PI;
  }
}
