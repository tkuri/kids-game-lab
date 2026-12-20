import { painted } from "./decor-batch.js";
import * as THREE from "three";
import { drivingBounds, edgeAt, lanesAt, roadAt, sampleTrack, toWorld } from "../sim/track.js";
import { roadTexture, labelTexture, boostTexture, fieldTexture } from "./textures.js";
import { box, instances, mesh, starGeometry } from "./primitives.js";

function ribbonGeometry(rows) {
  const vertices = [];
  const uvs = [];
  const indices = [];
  rows.forEach((row, i) => {
    for (const side of [-1, 1]) {
      vertices.push(row.x + row.nx * row.width / 2 * side, row.y, row.z + row.nz * row.width / 2 * side);
      uvs.push(side < 0 ? row.u0 ?? 0 : row.u1 ?? 1, row.s / 16);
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

// Profiles are measured outwards from the road. Both ends of each strip
// use the same samples, including the exact closing sample of the lap.
const curb = [[-0.03, -0.04], [0.08, 0.1], [0.58, 0.2], [0.71, 0.19], [0.8, 0.13], [0.84, -0.1]];
const rail = [[-0.14, 0.48], [-0.2, 1.02], [-0.11, 1.13], [0.15, 1.13], [0.2, 0.48], [-0.14, 0.48]];
const verge = [[0.8, -0.03], [1.35, -0.07], [14.6, -0.16], [17, -1.3], [17, -4]];

// `flat` lights every face as level ground, which hides the joints of wide verges.
function edging(scene, { map = null, flat = false } = {}) {
  const vertices = [];
  const colors = [];
  const indices = [];
  const last = new Map();
  const color = new THREE.Color();
  function join(key, row, side, d, profile, paint, scale = 1) {
    const prev = last.get(key);
    last.set(key, { row, d, scale });
    if (!prev || prev.row.s + 2.001 < row.s) return;
    const start = vertices.length / 3;
    color.set(paint);
    for (const end of [prev, { row, d, scale }]) {
      const p = end.row;
      for (const [offset, height] of profile) {
        const x = end.d + side * offset * end.scale;
        vertices.push(p.x + x * p.nx, p.y + height, p.z + x * p.nz);
        colors.push(color.r, color.g, color.b);
      }
    }
    for (let j = 1; j < profile.length; j++) {
      const a = start + j - 1;
      const b = a + profile.length;
      if (side > 0) indices.push(a, b, a + 1, a + 1, b, b + 1);
      else indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  function finish() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    if (flat) {
      const up = vertices.map((_, i) => (i % 3 === 1 ? 1 : 0));
      geometry.setAttribute("normal", new THREE.Float32BufferAttribute(up, 3));
    } else geometry.computeVertexNormals();
    if (map) {
      const uv = [];
      for (let i = 0; i < vertices.length; i += 3) {
        uv.push((vertices[i] - 100) / 2400, -vertices[i + 2] / 2400);
      }
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    }
    mesh(scene, geometry, new THREE.MeshStandardMaterial({ map, vertexColors: true, side: flat ? THREE.FrontSide : THREE.DoubleSide }));
  }
  return { join, finish };
}

export function createTrackMesh(scene, track) {
  const style = track.theme?.road || "asphalt";
  const trim = edging(scene);
  // Kerbs and rails follow the course colours so each world keeps its own mood.
  const stripeColor = { choco: "#ff6fb5", snow: "#2f8be6", cloud: "#ffb92e" }[style] || "#ed3148";
  const pattern = style === "asphalt" || style === "choco";
  const grass = edging(scene, { map: pattern ? fieldTexture(track.theme.ground, style === "choco") : null, flat: true });
  const shoulder = pattern ? "#ffffff" : style === "snow" ? "#eefaff" : "#86db8a";
  const asphalt = new THREE.MeshStandardMaterial({ map: roadTexture(style), roughness: 0.97, side: THREE.DoubleSide });
  const ice = new THREE.MeshStandardMaterial({ color: "#bfeaff", roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.75 });
  const chocoPuddle = new THREE.MeshStandardMaterial({ color: "#5a2d16", roughness: 0.35 });
  const halves = [[], []];
  const fencePosts = [];
  for (let s = 0; s < track.length + 2; s += 2) {
    const distance = Math.min(s, track.length);
    const p = sampleTrack(track, distance);
    const lanes = lanesAt(track, p.s);
    const road = roadAt(track, p.s, 0);
    const row = { x: p.x, y: road.height + 0.035, z: p.z, nx: p.tz, nz: -p.tx, s: distance, gap: road.gap };
    const bounds = drivingBounds(track, p.s);
    const stripe = Math.floor(s / 4) % 2 ? stripeColor : "#fff8ee";
    for (const side of [-1, 1]) {
      const index = side < 0 ? 0 : 1;
      const lane = lanes[index] || lanes[0];
      const outer = lane.d + side * lane.width / 2;
      // Clip overlapping lanes at the centre instead of drawing coplanar roads.
      const gap = Math.max(0, Math.abs(lane.d) - lane.width / 2);
      const inner = side * gap;
      const d = (inner + outer) / 2;
      const width = Math.abs(outer - inner);
      halves[index].push({
        ...row, x: row.x + p.tz * d, z: row.z - p.tx * d, width,
        u0: index ? 1 - width / lane.width : 0, u1: index ? 1 : width / lane.width,
      });
      if (road.gap) continue;
      trim.join("edge" + side, row, side, outer, curb, stripe);
      if (gap > 0) trim.join("inner" + side, row, -side, inner, curb, stripe, Math.min(1, gap / 0.86));
      const edge = edgeAt(track, p.s, side);
      if (edge === "void") continue;
      grass.join("grass" + side, { ...row, y: p.y }, side, outer, verge, shoulder);
      const fence = side < 0 ? bounds.fenceMin : bounds.fenceMax;
      const wall = lanes.length === 1 && edge === "wall";
      for (const atWall of wall ? [false, true] : [false]) {
        const offset = atWall ? outer + side * 0.46 : fence;
        trim.join((atWall ? "wall" : "rail") + side, row, side, offset, rail, stripe);
        if (s % 6 === 0) fencePosts.push({ ...toWorld(track, distance, offset), y: row.y + 0.37 });
      }
    }
  }
  for (const rows of halves) mesh(scene, ribbonGeometry(rows), asphalt);
  trim.finish();
  grass.finish();
  instances(scene, new THREE.BoxGeometry(0.32, 1.44, 0.32), "#fff3da", fencePosts);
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
  const panels = new THREE.MeshBasicMaterial({ map: boostTexture(), toneMapped: false });
  for (const panel of track.panels) {
    const rows = [];
    for (let i = 0; i <= 8; i++) {
      const s = panel.s + panel.length * (i / 8 - 0.5);
      const p = toWorld(track, s, panel.d);
      rows.push({
        ...p, y: roadAt(track, s, panel.d).height + 0.13, width: panel.width,
        nx: Math.cos(p.yaw), nz: -Math.sin(p.yaw), s: i * 2,
      });
    }
    mesh(scene, ribbonGeometry(rows), panels).castShadow = false;
  }
  const medal = new THREE.Group();
  mesh(medal, new THREE.CylinderGeometry(0.54, 0.54, 0.16, 20), "#ffa30d").rotation.x = Math.PI / 2;
  for (const side of [-1, 1]) {
    mesh(medal, new THREE.TorusGeometry(0.48, 0.067, 5, 18), "#ffe265", 0, 0, side * 0.076);
    mesh(medal, starGeometry(0.36), "#fff287", 0, 0, side * 0.09).rotation.y = side < 0 ? Math.PI : 0;
  }
  const coins = painted(scene, medal, track.coins.map(coin => {
    const p = toWorld(track, coin.s, coin.d);
    return { ...p, y: p.y + 1.1 };
  }), { roughness: 0.24, metalness: 0.36, emissive: "#a65100" });
  coins.computeBoundingSphere();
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
  for (const side of [-1, 1]) {
    box(group, 1.72, 5.32, 0.94, "#fff3e8", side * 11, 2.66);
    box(group, 1.88, 1.2, 1.4, "#e12643", side * 11, 0.6);
    box(group, 0.13, 4.5, 0.13, "#ffca35", side * 9, 8.25);
    box(group, 2.2, 1.35, 0.11, "#ed2847", side * 10.1, 9.7);
    mesh(group, starGeometry(0.5), "#ffdb3d", side * 10.1, 9.7, -0.14);
  }
  // Each tile shares its boundary angles with the next tile. Bend the
  // checkerboard around the opening without overlapping front faces.
  for (let i = 0; i < 32; i++) {
    for (let j = 0; j < 2; j++) {
      const tile = new THREE.BoxGeometry(1, 1, 1);
      const pos = tile.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const angle = (i + 0.5 - pos.getX(v)) * Math.PI / 32;
        const offset = (j - 0.5 + pos.getY(v)) * 0.92;
        pos.setXY(v, (11 + offset) * Math.cos(angle), 5.3 + (3.15 + offset) * Math.sin(angle));
      }
      tile.computeVertexNormals();
      mesh(group, tile, (i + j) % 2 ? "#202342" : "#fffdfa");
    }
  }
  box(group, 13.3, 2.35, 1.15, "#ffb329", 0, 8.05);
  box(group, 13, 2.1, 1.25, "#e92841", 0, 8.05);
  mesh(group, starGeometry(1.32, 0.5), "#ffcd20", 0, 10.05, -0.26);
  const assembly = new THREE.Group();
  scene.add(assembly);
  const sign = mesh(assembly, new THREE.PlaneGeometry(12.9, 2), new THREE.MeshBasicMaterial({ map: labelTexture(track.name, "#e92841") }), 0, 8.05, 0.64);
  const back = sign.clone();
  back.rotation.y = Math.PI;
  back.position.z = -0.64;
  assembly.add(back);
  for (let x = -9; x < 9; x += 1) {
    for (let z = 0; z < 2; z++) {
      box(group, 1, 0.018, 1, (x + z) % 2 ? "#fff7e2" : "#30425d", x + 0.5, 0.073, z - 0.5);
    }
  }
  painted(assembly, group);
  assembly.position.set(p.x, p.y, p.z);
  assembly.rotation.y = p.yaw;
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
