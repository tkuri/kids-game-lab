import * as THREE from "three";
import { seededRandom } from "../sim/rng.js";
import { drivingBounds, project, sampleTrack, toWorld } from "../sim/track.js";
import { canvasTexture, labelTexture, fieldTexture, chevrons } from "./textures.js";
import { box, instances, mesh, sphere, roundBox } from "./primitives.js";
import { house, landmarks, tree } from "./decor-town.js";
import { painted, shade } from "./decor-batch.js";
import { fluffyClouds, hotAirBalloons, createCandyDecor, createSkyDecor, createSnowDecor } from "./decor-themes.js";

// Picks the scenery builder for the course theme.
export function createDecor(scene, track) {
  const builders = { town: createTownDecor, candy: createCandyDecor, snow: createSnowDecor, sky: createSkyDecor };
  return (builders[track.theme?.decor] || createTownDecor)(scene, track);
}

function createTownDecor(scene, track) {
  const random = seededRandom(281);
  const grass = new THREE.MeshStandardMaterial({ map: fieldTexture(track.theme.ground) });
  mesh(scene, new THREE.PlaneGeometry(2400, 2400), grass, 100, -0.15, 0).rotation.x = -Math.PI / 2;
  const trees = [];
  const houses = [[], [], []];
  const beds = [];
  const cubes = [[], [], [], []];
  for (let s = 10; s < track.length; s += 13) {
    const p = sampleTrack(track, s);
    const nearRiver = Math.abs(s - track.rings[0].s) < 55;
    for (const side of [-1, 1]) {
      const bounds = drivingBounds(track, s);
      const d = (side < 0 ? bounds.fenceMin : bounds.fenceMax) + side * (20 + random() * 12);
      const position = toWorld(track, s, d);
      // Check the whole footprint against every stretch of road, including hairpins.
      const nearest = project(track, position.x, position.z);
      const nearbyBounds = drivingBounds(track, nearest.s);
      if (nearest.d > nearbyBounds.fenceMin - 20 && nearest.d < nearbyBounds.fenceMax + 20) continue;
      const scale = 0.85 + random() * 0.6;
      const localS = s / track.length;
      if (!nearRiver && random() > 0.3 && !(localS > 0.48 && localS < 0.59 && side > 0)) {
        const ry = p.yaw - side * Math.PI / 2;
        houses[Math.floor(random() * 3)].push({ ...position, y: -0.15, ry, sy: scale });
      } else {
        trees.push({ ...position, y: -0.15, sx: scale, sy: scale, sz: scale, ry: p.yaw });
      }
      if (nearRiver) continue;
      const bed = toWorld(track, s, (side < 0 ? bounds.fenceMin : bounds.fenceMax) + side * 2.5);
      const near = project(track, bed.x, bed.z);
      const b = drivingBounds(track, near.s);
      if (near.d > b.fenceMin - 2 && near.d < b.fenceMax + 2) continue;
      beds.push({ ...bed, y: bed.y, ry: p.yaw });
      // Bends belong to the arrow boards, so the number cubes stay on the straights.
      if (beds.length % 3 === 1 && Math.abs(p.curvature) < 0.0045) {
        cubes[Math.floor(random() * 4)].push({ ...bed, y: bed.y + 2.65, ry: p.yaw + Math.PI + side * 0.55, rz: side * 0.15 });
      }
    }
  }
  for (let i = 0; i < 95; i++) {
    const x = -120 + random() * 540;
    const z = -250 + random() * 540;
    const nearest = project(track, x, z);
    const bounds = drivingBounds(track, nearest.s);
    if ((nearest.d > bounds.fenceMin - 8 && nearest.d < bounds.fenceMax + 8) || Math.abs(nearest.s - track.rings[0].s) < 45) continue;
    const scale = 0.8 + random() * 0.7;
    trees.push({ x, y: -0.15, z, sx: scale, sy: scale, sz: scale, ry: i });
  }
  // Soft contact under buildings and foliage, including normal quality.
  const shadow = canvasTexture(64, 64, ctx => {
    const fade = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, "#272254a0");
    fade.addColorStop(0.65, "#27225456");
    fade.addColorStop(1, "#27225400");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 64, 64);
  });
  const patches = [...trees, ...houses.flat()].map(p => ({
    x: p.x + 1.4, z: p.z - 1.1, y: -0.11, sx: p.sx ? 6 : 9, sz: p.sx ? 5 : 7,
  }));
  const spot = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const shadows = instances(scene, spot, new THREE.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }), patches);
  shadows.castShadow = false;
  painted(scene, tree(), trees);
  houses.forEach((batch, i) => painted(scene, house(i), batch));
  const shrub = new THREE.Group();
  mesh(shrub, shade(new THREE.SphereGeometry(1, 8, 5), "#176f42", "#96df39", y => (y + 1) / 2),
    "#ffffff", 0, 0.12).scale.set(1.32, 1.11, 2.75);
  for (let i = -2; i <= 2; i++) {
    mesh(shrub, new THREE.IcosahedronGeometry(0.29), ["#ff4475", "#fff5eb", "#ffcb21"][Math.abs(i)],
      i % 2 * 0.45, 1.17 - Math.abs(i) * 0.13, i * 0.91);
  }
  painted(scene, shrub, beds);
  cubes.forEach((batch, i) => {
    const cube = new THREE.Group();
    mesh(cube, roundBox(2, 2, 2, 0.16), ["#23c875", "#fa4991", "#3378ff", "#a651df"][i]);
    const symbol = new THREE.Group();
    cube.add(symbol);
    box(symbol, 1.42, 0.32, 0.14, "#ffffff", 0, 0, 1.06);
    if (i === 0 || i === 2) box(symbol, 0.32, 1.42, 0.13, "#ffffff", 0, 0, 1.06);
    if (i === 2) symbol.rotation.z = Math.PI / 4;
    if (i === 3) {
      for (const y of [-0.52, 0.52]) mesh(symbol, new THREE.SphereGeometry(0.19, 8, 4), "#ffffff", 0, y, 1.08);
    }
    const back = symbol.clone();
    back.rotation.y = Math.PI;
    cube.add(back);
    painted(scene, cube, batch, { roughness: 0.24 });
  });
  createRiver(scene, track);
  createParks(scene, track);
  createSigns(scene, track);
  createSky(scene, random);
  return landmarks(scene, track);
}

function createRiver(scene, track) {
  const p = sampleTrack(track, track.rings[0].s);
  const group = new THREE.Group();
  group.position.set(p.x, 0.35, p.z);
  group.rotation.y = p.yaw;
  scene.add(group);
  box(group, 650, 0.25, 29, "#61cbe2");
  const glints = [];
  for (let i = 0; i < 100; i++) {
    glints.push({ x: (i * 37.9) % 640 - 320, y: 0.15, z: (i * 13.7) % 27 - 13.5, sx: 1.5 + i % 4, sz: 0.15 });
  }
  instances(group, new THREE.BoxGeometry(1, 0.025, 1), "#b2f1ef", glints);
  for (const side of [-1, 1]) {
    box(group, 650, 0.7, 2.2, "#d5d6ab", 0, 0, side * 15.5);
    box(group, 20, 0.65, 19, "#d7c9a5", 0, p.y - 0.8, side * 24);
  }
}

function createParks(scene, track) {
  for (const fork of track.forks) {
    const p = sampleTrack(track, (fork.from + fork.to) / 2);
    const group = new THREE.Group();
    group.position.set(p.x, p.y + 0.06, p.z);
    group.rotation.y = p.yaw;
    scene.add(group);
    const island = mesh(group, new THREE.CylinderGeometry(1, 1, 0.25, 40), "#a8d887", 0, 0, 0);
    island.scale.set(7.6, 1, 24);
    mesh(group, new THREE.CylinderGeometry(4.6, 4.9, 0.6, 32), "#eee1b9", 0, 0.3, 0);
    mesh(group, new THREE.CylinderGeometry(4.1, 4.1, 0.12, 32), "#68d5e3", 0, 0.65, 0);
    mesh(group, new THREE.CylinderGeometry(0.4, 0.7, 2.4, 12), "#fff0c9", 0, 1.8, 0);
    sphere(group, 0.85, "#8de3ed", 0, 3.0, 0);
    for (const side of [-1, 1]) {
      const hedge = sphere(group, 1.7, "#74bc77", 0, 1.1, side * 11);
      hedge.scale.set(2.5, 0.6, 2.2);
      box(group, 3, 0.5, 1, "#c49461", side * 4.7, 0.8, side * 5);
    }
  }
}

function createSigns(scene, track) {
  for (let s = 70; s < track.length; s += 44) {
    const p = sampleTrack(track, s);
    if (Math.abs(p.curvature) < 0.005) continue;
    const side = p.curvature > 0 ? -1 : 1;
    const bounds = drivingBounds(track, s);
    const position = toWorld(track, s, (side < 0 ? bounds.fenceMin : bounds.fenceMax) + side * 3.5);
    const group = new THREE.Group();
    group.position.set(position.x, position.y, position.z);
    group.rotation.y = p.yaw + Math.PI + side * 0.52;
    scene.add(group);
    box(group, 0.2, 2.8, 0.2, "#e5ce9e", 0, 1.4, 0);
    const surface = new THREE.MeshBasicMaterial({ map: chevrons(side), toneMapped: false });
    mesh(group, new THREE.PlaneGeometry(7.2, 1.8), surface, 0, 2.7, 0.1);
  }
  for (const extra of track.extras) {
    const s = extra.from + 2;
    const p = toWorld(track, s, drivingBounds(track, s).fenceMax + 3.5);
    const sign = mesh(scene, new THREE.PlaneGeometry(4, 1), new THREE.MeshBasicMaterial({ map: labelTexture("ひみつみち ↗", "#d88a50") }), p.x, p.y + 2.5, p.z);
    sign.rotation.y = p.yaw + Math.PI;
  }
}

function createSky(scene, random) {
  const mountainBatches = [[], [], []];
  for (let i = 0; i < 34; i++) {
    const angle = i / 34 * Math.PI * 2;
    const radius = 640 + random() * 100;
    mountainBatches[i % 3].push({ x: 100 + Math.cos(angle) * radius, y: 15, z: Math.sin(angle) * radius, sx: 60 + random() * 50, sy: 52 + random() * 53, sz: 60 + random() * 50, ry: random() * 3 });
  }
  mountainBatches.forEach((batch, i) => {
    instances(scene, new THREE.SphereGeometry(1, 16, 9), ["#9ac9dc", "#b2dfdc", "#a6cbe3"][i], batch);
  });
  fluffyClouds(scene, random);
  hotAirBalloons(scene, random, ["#ff4fa7", "#269fff", "#ffb42d"], 9);
}
