import * as THREE from "three";
import { balloonTexture, canvasTexture, driverTexture, stripeTexture, labelTexture } from "./textures.js";
import { box, material, mesh, roundBox, sphere, starGeometry } from "./primitives.js";
import { findItem } from "../data/shop.js";

// Body proportions per machine; the balloon kart keeps the child's tall cabin.
const BODY = {
  balloon: { sx: 1, sy: 1, sz: 1 },
  gt: { sx: 1.05, sy: 0.8, sz: 1.22 },
  mini: { sx: 0.88, sy: 0.9, sz: 0.85 },
  truck: { sx: 1.15, sy: 1.05, sz: 1.2 },
};
const RAINBOW = ["#ff6b6b", "#ffb347", "#ffe66d", "#7bd389", "#5fc8ff", "#a78bfa"];

function rainbowTexture() {
  return canvasTexture(256, 128, (ctx, w, h) => {
    RAINBOW.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, i * h / RAINBOW.length, w, h / RAINBOW.length + 1);
    });
  });
}

// One balloon in the chosen shape. Shapes are cosmetic only.
function balloonShape(parent, shape, color, side) {
  const surface = color === "rainbow"
    ? new THREE.MeshStandardMaterial({ map: rainbowTexture(), roughness: 0.25 })
    : shape === "round"
      ? new THREE.MeshStandardMaterial({ map: balloonTexture(color), roughness: 0.25, metalness: 0.08 })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.05 });
  if (shape === "heart") {
    for (const x of [-0.36, 0.36]) sphere(parent, 0.55, surface, x, 0.22, 0);
    const tip = mesh(parent, new THREE.ConeGeometry(0.78, 1.0, 20), surface, 0, -0.42, 0);
    tip.rotation.z = Math.PI;
  } else if (shape === "star") {
    const star = mesh(parent, starGeometry(1.0, 0.45), surface, 0, 0, -0.22);
    star.rotation.y = side * Math.PI / 2;
  } else if (shape === "cloud") {
    for (const [x, y, r] of [[0, 0.15, 0.62], [-0.5, -0.1, 0.45], [0.5, -0.1, 0.45], [0, -0.3, 0.5]]) sphere(parent, r, surface, x * 0.8, y, x * 0.4);
  } else if (shape === "cat") {
    sphere(parent, 0.8, surface, 0, 0, 0);
    for (const x of [-0.42, 0.42]) {
      const ear = mesh(parent, new THREE.ConeGeometry(0.24, 0.45, 4), surface, x, 0.78, 0);
      ear.rotation.z = -x * 0.6;
    }
  } else {
    const balloon = mesh(parent, new THREE.SphereGeometry(0.86, 24, 16), surface);
    balloon.scale.y = 1.06;
  }
}

// Skin decorations make each cheat skin recognisable from behind.
function skinDeco(chassis, deco, colors) {
  const gold = material("#ffcc45", 0.28);
  if (deco === "cat" || deco === "rabbit") {
    for (const side of [-1, 1]) {
      const ear = mesh(chassis, new THREE.ConeGeometry(0.26, deco === "rabbit" ? 1.1 : 0.5, 4), colors.body, side * 0.5, 3.05, -0.2);
      ear.rotation.z = side * -0.2;
      const inner = mesh(chassis, new THREE.ConeGeometry(0.13, deco === "rabbit" ? 0.8 : 0.3, 4), "#ffb3cf", side * 0.5, 3.0, -0.07);
      inner.rotation.z = side * -0.2;
    }
  } else if (deco === "penguin") {
    mesh(chassis, roundBox(1.2, 1.2, 0.12, 0.3), "#ffffff", 0, 1.1, 1.0);
    const beak = mesh(chassis, new THREE.ConeGeometry(0.2, 0.5, 8), "#ff9a2a", 0, 2.75, 0.75);
    beak.rotation.x = Math.PI / 2;
  } else if (deco === "crown") {
    mesh(chassis, new THREE.CylinderGeometry(0.55, 0.5, 0.35, 10, 1, true), gold, 0, 3.0, -0.1);
    for (let i = 0; i < 5; i++) {
      const angle = i / 5 * Math.PI * 2;
      mesh(chassis, new THREE.ConeGeometry(0.12, 0.35, 4), gold, Math.cos(angle) * 0.5, 3.3, -0.1 + Math.sin(angle) * 0.5);
    }
  } else if (deco === "fins") {
    for (const side of [-1, 1]) box(chassis, 0.1, 0.8, 0.7, colors.accent, side * 0.75, 2.6, -0.9);
    const nozzle = mesh(chassis, new THREE.CylinderGeometry(0.32, 0.42, 0.5, 14), "#9aa7b8", 0, 1.2, -1.25);
    nozzle.rotation.x = Math.PI / 2;
  } else if (deco === "scarf") {
    mesh(chassis, new THREE.TorusGeometry(0.62, 0.12, 6, 16), colors.accent, 0, 2.62, -0.05).rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      const tail = box(chassis, 0.22, 0.08, 1.1, colors.accent, side * 0.2, 2.6, -1.3);
      tail.rotation.y = side * 0.25;
    }
  } else if (deco === "dragon") {
    for (const side of [-1, 1]) {
      const horn = mesh(chassis, new THREE.ConeGeometry(0.12, 0.6, 6), "#fff1c4", side * 0.4, 3.0, 0.2);
      horn.rotation.z = side * -0.4;
      const wing = mesh(chassis, new THREE.ConeGeometry(0.5, 1.4, 3), colors.accent, side * 1.0, 2.7, -0.6);
      wing.rotation.z = side * -1.1;
    }
    for (let i = 0; i < 3; i++) mesh(chassis, new THREE.ConeGeometry(0.14, 0.35, 4), colors.accent, 0, 2.9, -0.4 - i * 0.35);
  } else if (deco === "legend") {
    const halo = mesh(chassis, new THREE.TorusGeometry(0.55, 0.07, 6, 24), new THREE.MeshStandardMaterial({ color: "#fff3a0", emissive: "#ffd23f", emissiveIntensity: 0.8 }), 0, 3.35, -0.1);
    halo.rotation.x = Math.PI / 2;
    mesh(chassis, starGeometry(0.4, 0.12), gold, 0, 2.95, 0.2);
  }
}

// `look` (machine/skin/balloon) only changes the player's colours; rivals keep
// their own colours so they stay recognisable, but show their balloon shape.
export function createKartModel(racer, id, look = {}) {
  const skin = id === 0 ? findItem("skin", look.skin) : null;
  const colors = skin ? skin.colors : { body: racer.color, accent: racer.accent };
  const balloonLook = findItem("balloon", look.balloon) || findItem("balloon", "round");
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);
  const body = BODY[look.machine] || BODY.balloon;
  chassis.scale.set(body.sx, body.sy, body.sz);
  const striped = new THREE.MeshStandardMaterial({ map: stripeTexture(colors.body, colors.accent), roughness: 0.37, metalness: skin?.id === "legend" ? 0.45 : 0 });
  mesh(chassis, roundBox(1.6, 2.15, 1.85, 0.16), striped, 0, 1.55, 0);
  mesh(chassis, roundBox(1.84, 0.35, 2.35, 0.14), colors.accent, 0, 0.7, 0.04);
  mesh(chassis, roundBox(1.48, 1.46, 0.12, 0.12), "#e7b63a", 0, 1.63, 1.02);
  mesh(chassis, new THREE.PlaneGeometry(1.29, 1.29), new THREE.MeshBasicMaterial({ map: driverTexture(racer, id) }), 0, 1.63, 1.10);
  const rearWindow = mesh(chassis, roundBox(1.19, 0.66, 0.1, 0.12), "#2f7898", 0, 1.95, -1.01);
  rearWindow.rotation.y = Math.PI;
  box(chassis, 0.06, 0.55, 0.03, "#a7e5ed", 0, 1.95, -1.08);
  box(chassis, 1.3, 0.09, 0.03, "#ffd465", 0, 1.58, -1.03);
  const plate = mesh(chassis, new THREE.PlaneGeometry(1.0, 0.25), new THREE.MeshBasicMaterial({ map: labelTexture(racer.name) }), 0, 0.95, -1.20);
  plate.rotation.y = Math.PI;
  const gold = material("#ffcc45", 0.28);
  mesh(chassis, starGeometry(0.24), gold, 0, 0.72, 1.25);
  for (const side of [-1, 1]) {
    sphere(chassis, 0.22, "#ffdf76", side * 0.57, 2.85, 0.48);
    sphere(chassis, 0.16, "#fffbe6", side * 0.57, 2.86, 0.60);
    box(chassis, 0.27, 0.16, 0.09, "#ff645c", side * 0.61, 0.91, -1.19);
    const speaker = mesh(chassis, new THREE.CylinderGeometry(0.35, 0.35, 0.16, 20), "#f4dfba", side * 0.94, 2.16, -0.05);
    speaker.rotation.z = Math.PI / 2;
    const star = mesh(chassis, starGeometry(0.23), gold, side * 1.04, 2.16, -0.05);
    star.rotation.y = side * Math.PI / 2;
  }
  const steering = mesh(chassis, new THREE.TorusGeometry(0.27, 0.055, 6, 20), gold, 0, 2.64, 1.00);
  box(chassis, 0.49, 0.05, 0.06, gold, 0, 2.64, 1.00);
  sphere(chassis, 0.08, "#fff3be", 0, 2.64, 1.04);
  steering.rotation.z = 0.2;
  const wheels = [];
  for (const side of [-1, 1]) {
    for (const front of [-1, 1]) {
      const wheel = new THREE.Group();
      wheel.position.set(side * 1.02, 0.55, front * 0.78);
      chassis.add(wheel);
      const tire = mesh(wheel, new THREE.CylinderGeometry(0.55, 0.55, 0.4, 20), "#293344");
      tire.rotation.z = Math.PI / 2;
      const hub = mesh(wheel, new THREE.CylinderGeometry(0.34, 0.34, 0.43, 20), gold);
      hub.rotation.z = Math.PI / 2;
      const star = mesh(wheel, starGeometry(0.24), "#fff4ba", side * 0.25, 0, 0);
      star.rotation.y = side * Math.PI / 2;
      wheels.push(wheel);
    }
  }
  const balloons = [];
  for (const side of [-1, 1]) {
    const group = new THREE.Group();
    group.position.set(side * 1.9, 2.45, -0.05);
    chassis.add(group);
    // The original drawing: pink on the left, blue on the right.
    const shapeColors = balloonLook.id === "round" && id !== 0 ? [racer.color, racer.accent] : balloonLook.colors;
    balloonShape(group, balloonLook.id, side < 0 ? shapeColors[0] : shapeColors[1], side);
    const cord = mesh(chassis, new THREE.CylinderGeometry(0.055, 0.055, 1.1, 6), gold, side * 1.29, 1.95, -0.05);
    cord.rotation.z = -side * Math.PI / 2.8;
    sphere(group, 0.11, "#d64553", 0, -0.86, 0);
    for (const bow of [-1, 1]) {
      const ribbon = sphere(group, 0.17, "#f14d61", bow * 0.15, -0.89, 0);
      ribbon.scale.set(1.4, 0.65, 0.4);
      ribbon.rotation.z = bow * 0.4;
    }
    balloons.push(group);
  }
  if (skin?.deco) skinDeco(chassis, skin.deco, colors);
  if (look.machine === "gt") box(chassis, 2.0, 0.12, 0.5, colors.accent, 0, 2.85, -0.95);
  if (look.machine === "truck") box(chassis, 1.9, 0.5, 0.9, colors.accent, 0, 1.05, -1.35);
  // Silhouettes remain distinct even when the pack is seen from behind.
  if (id !== 0 && ["cat", "rabbit", "fin"].includes(racer.type)) {
    for (const side of [-1, 1]) {
      const ear = mesh(chassis, new THREE.ConeGeometry(0.23, racer.type === "rabbit" ? 1.0 : 0.45, 3), racer.color, side * 0.49, 2.98, -0.2);
      ear.rotation.z = side * -0.2;
    }
  }
  if (id !== 0 && ["hat", "crown"].includes(racer.type)) {
    mesh(chassis, new THREE.ConeGeometry(0.46, 0.85, racer.type === "hat" ? 12 : 5), racer.accent, 0, 3.06, -0.1);
  }
  if (id !== 0 && (racer.type === "wings" || racer.type === "bow")) {
    for (const side of [-1, 1]) {
      const wing = sphere(chassis, 0.37, racer.accent, side * 0.65, 2.8, -0.25);
      wing.scale.set(1.3, 0.6, 0.25);
      wing.rotation.z = side * 0.6;
    }
  }
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: "#213a55", transparent: true, opacity: 0.19, depthWrite: false });
  const shadow = mesh(root, new THREE.CircleGeometry(1.7, 24), shadowMaterial, 0, 0.035, 0);
  shadow.rotation.x = -Math.PI / 2;
  return { root, chassis, wheels, balloons, shadow };
}

export function updateKartModel(model, kart, time, reduced) {
  model.root.position.set(kart.x, kart.y + 0.08, kart.z);
  model.root.rotation.y = kart.yaw;
  model.chassis.rotation.y = kart.drift * 0.22;
  if (kart.stun > 0 && !reduced) model.chassis.rotation.y += (1.2 - kart.stun) * Math.PI * 4;
  model.chassis.rotation.z = reduced ? 0 : -kart.steer * kart.speed * 0.0018;
  const hop = kart.hop > 0 ? Math.sin(kart.hop / 0.15 * Math.PI) * 0.36 : 0;
  model.chassis.position.y = hop + (reduced ? 0 : Math.sin(time * 16 + kart.id) * kart.speed * 0.00065);
  if (kart.trick && kart.airborne) model.chassis.rotation.y += Math.min(1, kart.trickTime / 0.65) * Math.PI * 2;
  model.chassis.rotation.x = kart.airborne ? -Math.min(0.15, kart.vy * 0.018) : 0;
  model.wheels.forEach((wheel, index) => {
    wheel.rotation.x = time * kart.speed * 1.5;
    if (index % 2) wheel.rotation.y = kart.steer * 0.2;
  });
  model.balloons.forEach((balloon, index) => {
    const target = kart.balloon || kart.rescue ? 1.65 : 1;
    balloon.scale.lerp(new THREE.Vector3(target, target, target), 0.1);
    balloon.position.y = 2.45 + (kart.balloon ? 0.5 : 0) + (reduced ? 0 : Math.sin(time * 2.5 + index * 2 + kart.id) * 0.07);
  });
  model.shadow.visible = !kart.airborne && !kart.rescue;
}
