import * as THREE from "three";
import { findItem } from "../data/shop.js";
import { labelTexture } from "./textures.js";
import { mesh } from "./primitives.js";
import { bake, group } from "./kart-geometry.js";
import { balloons, wheels } from "./kart-parts.js";
import { decoration, machineBody, machines, trim } from "./kart-bodies.js";
import { animalBody, animals } from "./kart-animals.js";
import { driver } from "./driver-model.js";

export function createKartModel(racer, id, look = {}) {
  const skin = findItem("skin", racer.style || look.skin) || findItem("skin", "normal");
  const { body, accent } = id ? { body: racer.color, accent: racer.accent } : skin.colors;
  const balloon = findItem("balloon", look.balloon) || findItem("balloon", "round");
  const machine = look.machine || "balloon";
  const dims = machines[machine] || machines.balloon;
  const animal = animals.includes(skin.id);
  const tall = !animal && machine === "balloon";
  const root = new THREE.Group();
  const chassis = group(root);
  const frame = new THREE.Group();
  const shell = group(frame, 0, dims.lift, 0);
  shell.scale.z = dims.length;
  if (animal) {
    animalBody(shell, skin.id, body, accent, machine);
  } else {
    machineBody(shell, machine, skin.id, body, accent);
    decoration(shell, skin.id, tall, accent);
  }
  const rear = trim(shell, machine, animal, body, accent);
  driver(group(frame, 0, dims.lift, 0), racer, skin.id === "witch", tall);
  const plate = new THREE.MeshBasicMaterial({ map: labelTexture(String(id + 1).padStart(2, "0")) });
  mesh(chassis, new THREE.PlaneGeometry(0.487, 0.16), plate, 0, 0.541 + dims.lift, (rear - 0.127) * dims.length).rotation.y = Math.PI;
  const tyres = wheels(chassis, frame, dims);
  const pair = balloons(chassis, frame, racer, balloon, tall, dims.lift);
  bake(chassis, frame);
  const shadowMaterial = new THREE.MeshBasicMaterial({ color: "#213a55", transparent: true, opacity: 0.19, depthWrite: false });
  const shadow = mesh(root, new THREE.CircleGeometry(1.7, 24), shadowMaterial, 0, 0.035, 0);
  shadow.rotation.x = -Math.PI / 2;
  return { root, chassis, wheels: tyres, balloons: pair, shadow };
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
    if (index % 2) wheel.parent.rotation.y = kart.steer * 0.2;
  });
  model.balloons.forEach((balloon, index) => {
    const { x, y, size } = balloon.userData;
    const target = kart.balloon || kart.rescue ? 1.34 / size : 1;
    const scale = THREE.MathUtils.lerp(balloon.scale.x, target, 0.1);
    const lift = (scale - 1) * size;
    balloon.scale.setScalar(scale);
    balloon.position.x = x + Math.sign(x) * lift * 0.62;
    balloon.position.y = y + lift + (reduced ? 0 : Math.sin(time * 2.5 + index * 2 + kart.id) * 0.042);
  });
  model.shadow.visible = !kart.airborne && !kart.rescue;
}