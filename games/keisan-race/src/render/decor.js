import * as THREE from "three";
import { seededRandom } from "../sim/rng.js";
import { drivingBounds, project, sampleTrack, toWorld } from "../sim/track.js";
import { canvasTexture, labelTexture, stripeTexture } from "./textures.js";
import { box, instances, mesh, sphere } from "./primitives.js";
import { createCandyDecor, createSkyDecor, createSnowDecor } from "./decor-themes.js";

// Picks the scenery builder for the course theme.
export function createDecor(scene, track) {
  const builders = { town: createTownDecor, candy: createCandyDecor, snow: createSnowDecor, sky: createSkyDecor };
  (builders[track.theme?.decor] || createTownDecor)(scene, track);
}

function createTownDecor(scene, track) {
  const random = seededRandom(281);
  mesh(scene, new THREE.PlaneGeometry(2400, 2400), "#78d849", 100, -0.15, 0).rotation.x = -Math.PI / 2;
  const trunks = [];
  const leaves = [[], [], []];
  const houses = [[], [], [], []];
  const roofs = [[], []];
  const windows = [];
  const doors = [];
  const awnings = [[], []];
  const chimneys = [];
  const flowerBeds = [];
  const lamps = [];
  const lampHeads = [];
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
        const height = 6 + random() * 5;
        const ry = p.yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
        houses[Math.floor(random() * houses.length)].push({ ...position, y: p.y + height / 2, ry, sx: 8, sy: height, sz: 7 });
        roofs[Math.floor(random() * 2)].push({ ...position, y: p.y + height + 1.9, ry: ry + Math.PI / 4, sx: 6.7, sy: 3.8, sz: 6.1 });
        chimneys.push({ x: position.x + 2, y: p.y + height + 2.7, z: position.z + 1, ry });
        for (const horizontal of [-2.3, 2.3]) {
          for (const level of [0.38, 0.77]) {
            windows.push({
              x: position.x + Math.cos(ry) * horizontal + Math.sin(ry) * 3.55,
              y: p.y + height * level,
              z: position.z - Math.sin(ry) * horizontal + Math.cos(ry) * 3.55,
              ry,
            });
          }
        }
        doors.push({ x: position.x + Math.sin(ry) * 3.55, y: p.y + 1.3, z: position.z + Math.cos(ry) * 3.55, ry });
        awnings[Math.floor(random() * 2)].push({ x: position.x + Math.sin(ry) * 4.1, y: p.y + 2.9, z: position.z + Math.cos(ry) * 4.1, ry, rx: 0.15 });
      } else {
        trunks.push({ ...position, y: p.y + 2.0 * scale, sy: scale });
        for (let i = 0; i < 3; i++) {
          leaves[i].push({ x: position.x + (i - 1) * scale * 1.2, y: p.y + (i === 1 ? 6 : 4.8) * scale, z: position.z, sx: scale, sy: scale, sz: scale });
        }
      }
      if (Math.floor(s) % 3 === 1 && !nearRiver) {
        const lamp = toWorld(track, s, (side < 0 ? bounds.fenceMin : bounds.fenceMax) + side * 2.5);
        lamps.push({ ...lamp, y: lamp.y + 2.5 });
        lampHeads.push({ ...lamp, y: lamp.y + 5.2 });
      }
      const bedBounds = drivingBounds(track, s + 3);
      const bed = toWorld(track, s + 3, (side < 0 ? bedBounds.fenceMin : bedBounds.fenceMax) + side * 2.5);
      flowerBeds.push({ ...bed, y: bed.y + 0.1, sx: 1.8, sy: 0.2, sz: 1.1 });
    }
  }
  // Parks and background trees fill the middle of the circuit.
  for (let i = 0; i < 150; i++) {
    const x = -120 + random() * 540;
    const z = -250 + random() * 540;
    const nearest = project(track, x, z);
    const bounds = drivingBounds(track, nearest.s);
    if ((nearest.d > bounds.fenceMin - 8 && nearest.d < bounds.fenceMax + 8) || Math.abs(nearest.s - track.rings[0].s) < 45) continue;
    const y = sampleTrack(track, nearest.s).y;
    const scale = 0.8 + random() * 0.7;
    trunks.push({ x, y: y + 2 * scale, z, sy: scale });
    leaves[i % 3].push({ x, y: y + 5 * scale, z, sx: scale * 1.3, sy: scale * 1.3, sz: scale * 1.3 });
  }
  instances(scene, new THREE.CylinderGeometry(0.5, 0.65, 4, 7), "#a47b52", trunks);
  leaves.forEach((transforms, i) => instances(scene, new THREE.IcosahedronGeometry(2.8, 1), ["#32bc48", "#65d53a", "#a3e342"][i], transforms));
  houses.forEach((transforms, i) => instances(scene, new THREE.BoxGeometry(1, 1, 1), ["#ffe9a0", "#ffb5a0", "#a0e9e2", "#ffe5b6"][i], transforms));
  roofs.forEach((transforms, i) => instances(scene, new THREE.ConeGeometry(1, 1, 4), ["#ff5149", "#269de9"][i], transforms));
  const glass = canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = "#fff3d3";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#73b7c6";
    ctx.fillRect(9, 9, 110, 110);
    ctx.fillStyle = "#ffffff45";
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(40, 10);
    ctx.lineTo(118, 91);
    ctx.lineTo(118, 118);
    ctx.fill();
    ctx.fillStyle = "#fff0cd";
    ctx.fillRect(60, 9, 7, 110);
    ctx.fillRect(9, 62, 110, 7);
  });
  instances(scene, new THREE.BoxGeometry(1.6, 1.8, 0.18), new THREE.MeshStandardMaterial({ map: glass }), windows);
  instances(scene, new THREE.BoxGeometry(1.5, 2.6, 0.12), "#b18160", doors);
  awnings.forEach((batch, i) => {
    instances(scene, new THREE.BoxGeometry(2.7, 0.25, 1.7), i ? "#62a8bd" : "#ec8874", batch);
  });
  instances(scene, new THREE.BoxGeometry(1.1, 2.5, 1.1), "#c18c72", chimneys);
  instances(scene, new THREE.SphereGeometry(1, 8, 5), "#e1b875", flowerBeds);
  instances(scene, new THREE.CylinderGeometry(0.13, 0.18, 5, 6), "#3b7883", lamps);
  instances(scene, new THREE.SphereGeometry(0.5, 8, 6), "#fff1b7", lampHeads);
  createRiver(scene, track);
  createParks(scene, track);
  createSigns(scene, track);
  createSky(scene, random);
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
  for (let s = 70; s < track.length; s += 85) {
    const p = sampleTrack(track, s);
    const side = p.curvature > 0 ? -1 : 1;
    const bounds = drivingBounds(track, s);
    const position = toWorld(track, s, (side < 0 ? bounds.fenceMin : bounds.fenceMax) + side * 3.5);
    const group = new THREE.Group();
    group.position.set(position.x, position.y, position.z);
    group.rotation.y = p.yaw + Math.PI;
    scene.add(group);
    box(group, 0.2, 2.8, 0.2, "#e5ce9e", 0, 1.4, 0);
    const label = Math.abs(p.curvature) > 0.007 ? (p.curvature > 0 ? "› › ›" : "‹ ‹ ‹") : "★  はしろう！";
    mesh(group, new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({ map: labelTexture(label, "#3f9fa8") }), 0, 2.7, 0.1);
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
    mountainBatches[i % 3].push({ x: 100 + Math.cos(angle) * radius, y: 15, z: Math.sin(angle) * radius, sx: 60 + random() * 50, sy: 80 + random() * 90, sz: 60 + random() * 50, ry: random() * 3 });
  }
  mountainBatches.forEach((batch, i) => instances(scene, new THREE.ConeGeometry(1, 1, 6), ["#9ac9b5", "#b2d5bf", "#a8ccbd"][i], batch));
  const clouds = [];
  for (let i = 0; i < 34; i++) {
    const x = -500 + random() * 1300;
    const z = -550 + random() * 1100;
    const y = 90 + random() * 70;
    for (let j = 0; j < 4; j++) {
      clouds.push({ x: x + j * 9, y: y + Math.sin(j) * 4, z, sx: 13, sy: 6 + j % 2 * 3, sz: 8 });
    }
  }
  const cloudGeometry = new THREE.SphereGeometry(1, 20, 12);
  const vertices = cloudGeometry.getAttribute("position");
  const cloudColors = [];
  for (let i = 0; i < vertices.count; i++) {
    const light = (vertices.getY(i) + 1) / 2;
    cloudColors.push(0.76 + light * 0.24, 0.88 + light * 0.12, 1);
  }
  cloudGeometry.setAttribute("color", new THREE.Float32BufferAttribute(cloudColors, 3));
  const cloudMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  instances(scene, cloudGeometry, cloudMaterial, clouds);
  const envelope = new THREE.LatheGeometry([
    [0.6, -6], [1.3, -4.8], [3.3, -3], [4.7, -0.5],
    [4.9, 1.5], [4.1, 3.7], [2.5, 5.2], [0, 5.8],
  ].map(([radius, y]) => new THREE.Vector2(radius, y)), 32);
  for (let i = 0; i < 9; i++) {
    const group = new THREE.Group();
    group.position.set(-130 + random() * 600, 50 + random() * 40, -230 + random() * 600);
    scene.add(group);
    const color = ["#ff4fa7", "#269fff", "#ffb42d"][i % 3];
    mesh(group, envelope, new THREE.MeshStandardMaterial({ map: stripeTexture(color, "#fff1a3"), emissive: color, emissiveIntensity: 0.2, roughness: 0.65 }));
    box(group, 2.4, 1.5, 2.4, "#dc9b48", 0, -8, 0);
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) box(group, 0.1, 2, 0.1, "#fff1d7", x, -6.5, z);
    }
  }
}
