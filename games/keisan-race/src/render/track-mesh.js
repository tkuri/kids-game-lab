import * as THREE from "three";
import { drivingBounds, edgeAt, lanesAt, roadAt, sampleTrack, toWorld } from "../sim/track.js";
import { roadTexture, labelTexture } from "./textures.js";
import { box, instances, material, mesh } from "./primitives.js";

function ribbonGeometry(rows) {
  const vertices = [];
  const uvs = [];
  const indices = [];
  rows.forEach((row, i) => {
    for (const side of [-1, 1]) {
      vertices.push(row.x + row.nx * row.width / 2 * side, row.y, row.z + row.nz * row.width / 2 * side);
      uvs.push((side + 1) / 2, row.s / 16);
    }
    if (i > 0 && !row.gap && !rows[i - 1].gap) {
      const a = (i - 1) * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Curb and fence colours per road theme.
const TRIM = {
  asphalt: { curb: ["#f36c67", "#fff5df"], fence: "#f7e5c5", post: "#ecf4de" },
  choco: { curb: ["#ff7fbf", "#fff3fa"], fence: "#ffd1e8", post: "#ff9ccd" },
  snow: { curb: ["#e8404f", "#ffffff"], fence: "#d7ecff", post: "#a7c8ef" },
  cloud: { curb: ["#ffd84f", "#ffffff"], fence: "#fff4c2", post: "#ffd1f0" },
};

export function createTrackMesh(scene, track) {
  const style = track.theme?.road || "asphalt";
  const trim = TRIM[style] || TRIM.asphalt;
  const asphalt = new THREE.MeshStandardMaterial({ map: roadTexture(style), roughness: 0.97, side: THREE.DoubleSide });
  const ice = new THREE.MeshStandardMaterial({ color: "#bfeaff", roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.75 });
  const chocoPuddle = new THREE.MeshStandardMaterial({ color: "#5a2d16", roughness: 0.35 });
  const main = [];
  const left = [];
  const right = [];
  const curbRed = [];
  const curbWhite = [];
  const fences = [];
  const fencePosts = [];
  for (let s = 0; s <= track.length + 2; s += 2) {
    const distance = Math.min(s, track.length);
    const p = sampleTrack(track, distance);
    const lanes = lanesAt(track, p.s);
    const road = roadAt(track, p.s, 0);
    const row = { x: p.x, y: road.height + 0.035, z: p.z, nx: p.tz, nz: -p.tx, s, width: lanes[0].width, gap: road.gap };
    main.push({ ...row, gap: row.gap || lanes.length > 1 });
    for (const [index, target] of [[0, left], [1, right]]) {
      const lane = lanes[index] || lanes[0];
      const nearFork = track.forks.some((fork) => p.s >= fork.from - 3 && p.s <= fork.to + 3);
      target.push({
        ...row, x: row.x + p.tz * lane.d, z: row.z - p.tx * lane.d,
        width: lane.width, gap: row.gap || !nearFork,
      });
    }
    if (road.gap) continue;
    const bounds = drivingBounds(track, p.s);
    for (const [sign, d] of [[-1, bounds.fenceMin], [1, bounds.fenceMax]]) {
      // Open sky has no outer fence: flying across it is a shortcut.
      if (edgeAt(track, p.s, sign) === "void") continue;
      const position = toWorld(track, distance, d);
      fences.push({ ...position, y: row.y + 0.82, ry: p.yaw, sz: 2.1 });
      if (Math.floor(s) % 6 === 0) fencePosts.push({ ...position, y: row.y + 0.55 });
    }
    for (const lane of lanes) {
      for (const side of [-1, 1]) {
        const d = lane.d + side * (lane.width / 2 + 0.4);
        const position = toWorld(track, distance, d);
        const curb = { ...position, y: row.y + 0.06, ry: p.yaw, sz: 2.08 };
        (Math.floor(s / 4) % 2 ? curbRed : curbWhite).push(curb);
        const laneEdge = edgeAt(track, p.s, d - lane.d);
        if (lanes.length === 1 && laneEdge === "wall") {
          fences.push({ ...position, y: row.y + 0.82, ry: p.yaw, sz: 2.1 });
          if (Math.floor(s) % 6 === 0) fencePosts.push({ ...position, y: row.y + 0.55 });
        }
      }
    }
  }
  for (const rows of [main, left, right]) mesh(scene, ribbonGeometry(rows), asphalt);
  instances(scene, new THREE.BoxGeometry(0.8, 0.17, 1), trim.curb[0], curbRed);
  instances(scene, new THREE.BoxGeometry(0.8, 0.17, 1), trim.curb[1], curbWhite);
  instances(scene, new THREE.BoxGeometry(0.25, 0.15, 1), trim.fence, fences);
  instances(scene, new THREE.BoxGeometry(0.32, 1.2, 0.32), trim.post, fencePosts);
  createSurfacePatches(scene, track, ice, chocoPuddle);

  for (const extra of track.extras) {
    const rows = extra.line.map((point, i, all) => {
      const next = all[Math.min(all.length - 1, i + 1)];
      const previous = all[Math.max(0, i - 1)];
      const length = Math.hypot(next.x - previous.x, next.z - previous.z);
      return { ...point, y: point.y + 0.05, nx: (next.z - previous.z) / length, nz: -(next.x - previous.x) / length, width: extra.width };
    });
    mesh(scene, ribbonGeometry(rows), extra.surface === "ice" ? ice : asphalt);
  }
  const panels = [];
  for (const panel of track.panels) {
    const group = new THREE.Group();
    const p = toWorld(track, panel.s, panel.d);
    group.position.set(p.x, p.y + 0.08, p.z);
    group.rotation.y = p.yaw;
    scene.add(group);
    box(group, panel.width, 0.09, panel.length, "#27d6eb");
    for (let i = -1; i <= 1; i++) {
      for (const side of [-1, 1]) {
        const arrow = box(group, panel.width * 0.25, 0.025, 0.3, "#e6ffff", side * panel.width * 0.1, 0.07, i * 1.3);
        arrow.rotation.y = side * -0.55;
      }
    }
    panels.push(group);
  }
  const coins = track.coins.map((coin) => {
    const p = toWorld(track, coin.s, coin.d);
    const group = new THREE.Group();
    group.position.set(p.x, p.y + 1.1, p.z);
    const disc = mesh(group, new THREE.CylinderGeometry(0.48, 0.48, 0.13, 16), "#ffce42");
    disc.rotation.x = Math.PI / 2;
    const inset = mesh(group, new THREE.TorusGeometry(0.34, 0.045, 4, 16), "#fff0a5", 0, 0, 0.09);
    inset.rotation.z = 0.1;
    scene.add(group);
    return { group, coin };
  });
  const rings = track.rings.map((ring) => {
    const p = toWorld(track, ring.s, ring.d);
    const group = new THREE.Group();
    group.position.set(p.x, p.y + ring.height, p.z);
    group.rotation.y = p.yaw;
    mesh(group, new THREE.TorusGeometry(3.1, 0.18, 6, 40), "#ffd35c");
    mesh(group, new THREE.TorusGeometry(2.76, 0.045, 4, 40), "#fff8d7");
    scene.add(group);
    return group;
  });
  createStartGate(scene, track);
  return { coins, rings, panels };
}

function createStartGate(scene, track) {
  const p = toWorld(track, 3);
  const group = new THREE.Group();
  group.position.set(p.x, p.y, p.z);
  group.rotation.y = p.yaw;
  scene.add(group);
  for (const side of [-1, 1]) {
    box(group, 0.8, 8.5, 0.8, "#f8e6bb", side * 11, 4.25);
    box(group, 1.3, 0.5, 1.3, "#e85b65", side * 11, 7.7);
  }
  box(group, 23, 1.7, 0.6, "#ec6465", 0, 7.5);
  const sign = mesh(group, new THREE.PlaneGeometry(16, 1.5), new THREE.MeshBasicMaterial({ map: labelTexture(track.name, "#ed6561") }), 0, 7.52, 0.32);
  const back = sign.clone();
  back.rotation.y = Math.PI;
  back.position.z = -0.32;
  group.add(back);
  for (let x = -9; x < 9; x += 1) {
    for (let z = 0; z < 2; z++) {
      box(group, 1, 0.018, 1, (x + z) % 2 ? "#fff7e2" : "#30425d", x + 0.5, 0.055, z - 0.5);
    }
  }
}

// Ice sheets and chocolate puddles drawn just above the road where those surfaces apply.
function createSurfacePatches(scene, track, ice, chocoPuddle) {
  for (const section of track.sections) {
    if (section.surface !== "ice" && section.surface !== "choco") continue;
    const rows = [];
    for (let s = section.from; s <= section.to; s += 2) {
      const p = sampleTrack(track, s);
      const lane = lanesAt(track, s)[0];
      rows.push({ x: p.x + p.tz * lane.d, y: roadAt(track, s, 0).height + 0.07, z: p.z - p.tx * lane.d, nx: p.tz, nz: -p.tx, s, width: lane.width - 0.6 });
    }
    const patch = mesh(scene, ribbonGeometry(rows), section.surface === "ice" ? ice : chocoPuddle);
    patch.receiveShadow = true;
    if (section.surface === "choco") {
      // Glossy bubbles make the sticky puddle readable from far away.
      const bubbles = [];
      for (let s = section.from + 2; s < section.to; s += 3) {
        for (let k = -2; k <= 2; k++) {
          const p = toWorld(track, s, k * 3 + ((s * 7) % 2));
          bubbles.push({ ...p, y: roadAt(track, s, 0).height + 0.12, sx: 0.6, sy: 0.25, sz: 0.6 });
        }
      }
      instances(scene, new THREE.SphereGeometry(1, 10, 6), "#7a4024", bubbles);
    }
  }
}
