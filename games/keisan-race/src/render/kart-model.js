import * as THREE from "three";
import { balloonTexture, driverTexture, stripeTexture, labelTexture } from "./textures.js";
import { box, material, mesh, roundBox, sphere, starGeometry } from "./primitives.js";

export function createKartModel(racer, id) {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);
  const striped = new THREE.MeshStandardMaterial({ map: stripeTexture(racer.color, racer.accent), roughness: 0.37 });
  mesh(chassis, roundBox(1.6, 2.15, 1.85, 0.16), striped, 0, 1.55, 0);
  mesh(chassis, roundBox(1.84, 0.35, 2.35, 0.14), racer.accent, 0, 0.7, 0.04);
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
    const texture = balloonTexture(id === 0 ? (side < 0 ? "#f46daf" : "#459bfa") : (side < 0 ? racer.color : racer.accent));
    const balloon = mesh(group, new THREE.SphereGeometry(0.86, 24, 16), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.25, metalness: 0.08 }));
    balloon.scale.y = 1.06;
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
  // Silhouettes remain distinct even when the pack is seen from behind.
  if (["cat", "rabbit", "fin"].includes(racer.type)) {
    for (const side of [-1, 1]) {
      const ear = mesh(chassis, new THREE.ConeGeometry(0.23, racer.type === "rabbit" ? 1.0 : 0.45, 3), racer.color, side * 0.49, 2.98, -0.2);
      ear.rotation.z = side * -0.2;
    }
  }
  if (["hat", "crown"].includes(racer.type)) {
    mesh(chassis, new THREE.ConeGeometry(0.46, 0.85, racer.type === "hat" ? 12 : 5), racer.accent, 0, 3.06, -0.1);
  }
  if (racer.type === "wings" || racer.type === "bow") {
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
