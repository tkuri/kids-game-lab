import * as THREE from "three";
import { relief, block, gold, group, ink, oval, part, red, ring, sides, silver, star, tube, white } from "./kart-geometry.js";

export function crown(parent, x, y, z, size) {
  const hat = group(parent, x, y, z);
  hat.scale.setScalar(size);
  part(hat, new THREE.CylinderGeometry(0.34, 0.29, 0.2, 20), gold, 0, 0.1, 0, "metal");
  for (let i = 0; i < 6; i++) {
    const tip = group(hat);
    tip.rotation.y = i * Math.PI / 3;
    part(tip, new THREE.ConeGeometry(0.17, 0.31, 6), gold, 0, 0.29, 0.27, "metal");
    oval(tip, gold, 0, 0.44, 0.27, 0.06, 0.06, 0.06, "metal");
    oval(tip, i % 2 ? "#34bafb" : red, 0, 0.11, 0.32, 0.052, 0.068, 0.035);
  }
}

function face(head, type) {
  const hair = type === "cat" ? "#633341" : "#492837";
  const skin = "#ffcca2";
  const happy = ["hero", "cat", "rabbit", "wings"].includes(type);
  oval(head, hair, 0, 0, 0, 0.555, 0.52, 0.52, "soft", 24).outline = true;
  oval(head, skin, 0, -0.065, 0.18, 0.505, 0.426, 0.417, "skin", 28);
  for (const s of sides) {
    const eye = group(head, s * 0.193, -0.065, 0.567);
    eye.rotation.y = s * 0.33;
    if (happy) {
      tube(eye, ink, 0.027, [[-0.092, -0.014, 0], [0, 0.054, 0.006], [0.092, -0.014, 0]], "soft");
    } else {
      oval(eye, ink, 0, 0, 0, 0.06, 0.094, 0.032, "soft");
      oval(eye, white, -0.018, 0.035, 0.031, 0.021, 0.025, 0.01, "light");
    }
    if (type === "hat") {
      ring(eye, ink, 0, 0, 0.055, 0.153, 0.022, "soft");
      tube(eye, ink, 0.014, [[-s * 0.148, 0, 0.05], [-s * 0.164, 0, 0.05], [-s * 0.22, 0, 0.01]], "soft");
    }
    const cheek = oval(head, "#ff8882", s * 0.32, -0.16, 0.488, 0.088, 0.048, 0.018, "soft");
    cheek.rotation.set(0.26, s * 0.6, 0);
    oval(head, hair, s * 0.387, 0.154, 0.409, 0.104, 0.212, 0.085, "soft").rotation.z = s * 0.52;
  }
  for (const x of [-0.21, 0, 0.2]) {
    oval(head, hair, x, 0.212 + Math.abs(x * 0.22), 0.485 - x * x, 0.126, 0.162, 0.072, "soft").rotation.z = 0.42;
  }
  const mouth = group(head, 0, -0.238, 0.561);
  mouth.rotation.x = 0.42;
  const smile = new THREE.Shape();
  smile.moveTo(-0.143, 0.069);
  smile.quadraticCurveTo(0, 0.041, 0.143, 0.069);
  smile.bezierCurveTo(0.121, -0.179, -0.121, -0.179, -0.143, 0.069);
  relief(mouth, "#762737", 0, 0, 0, smile, 0.036, 0.009, "soft");
  oval(mouth, "#ff697a", 0, -0.04, 0.028, 0.095, 0.052, 0.016, "soft");
  oval(mouth, white, 0, 0.051, 0.026, 0.113, 0.024, 0.012, "soft");
}

function helmet(head, color, type) {
  const hero = type === "hero";
  const cap = hero ? red : color;
  oval(head, cap, 0, 0.127, -0.082, 0.59, 0.52, 0.564, "paint", 24).outline = true;
  oval(head, cap, 0, 0.318, 0.014, 0.566, 0.244, 0.563, "paint", 22);
  if (hero) {
    oval(head, white, 0, 0.13, -0.091, 0.165, 0.523, 0.571, "paint", 24);
    ring(head, white, 0, 0.272, -0.03, 0.555, 0.042).rotation.x = Math.PI / 2;
    star(head, 0, 0.118, -0.68, 0.15).rotation.y = Math.PI;
    block(head, ink, 0, 0.397, 0.556, 0.22, 0.05, 0.06, 0.024);
  }
  for (const s of sides) {
    if (hero) {
      const lens = group(head, s * 0.224, 0.392, 0.495);
      lens.rotation.set(-0.36, s * 0.34, -s * 0.23);
      lens.scale.y = 0.77;
      ring(lens, ink, 0, 0, 0, 0.189, 0.041);
      ring(lens, silver, 0, 0, 0.036, 0.178, 0.038, "metal");
      oval(lens, "#008dd6", 0, 0, 0.038, 0.165, 0.165, 0.076);
      oval(lens, white, -0.044, 0.05, 0.107, 0.052, 0.025, 0.012, "light").rotation.z = 0.5;
    }
    if (hero || type === "cat") {
      const ear = group(head, s * 0.55, -0.062, 0.036);
      ear.rotation.y = s * 1.23;
      oval(ear, cap, 0, 0, 0, 0.21, 0.217, 0.122);
      ring(ear, silver, 0, 0, 0.092, 0.148, 0.028, "metal");
      star(ear, 0, 0, 0.134, 0.136);
    }
    if (type === "cat") {
      oval(head, "#643544", s * 0.734, -0.124, -0.26, 0.199, 0.369, 0.174, "soft").rotation.z = s * 0.57;
      oval(head, gold, s * 0.555, 0.029, -0.24, 0.123, 0.12, 0.12);
      part(head, new THREE.ConeGeometry(0.266, 0.543, 4), cap, s * 0.391, 0.571, 0.075).rotation.z = -s * 0.39;
      oval(head, white, s * 0.414, 0.589, 0.209, 0.071, 0.106, 0.047).rotation.z = -s * 0.39;
    }
    if (type === "rabbit" || type === "bow") {
      const h = type === "rabbit" ? 0.35 : 0.182;
      oval(head, cap, s * 0.298, 0.621, -0.054, 0.162, h, 0.137).rotation.z = -s * 0.32;
      oval(head, "#ff9b81", s * 0.298, 0.621, 0.039, 0.098, h * 0.7, 0.06).rotation.z = -s * 0.32;
    }
  }
  if (type === "crown") crown(head, 0, 0.577, 0, 0.85);
  if (type === "hat" || type === "wings") {
    oval(head, type === "hat" ? cap : gold, 0, 0.275, 0.478, 0.515, 0.068, 0.303);
    star(head, 0, 0.455, 0.485, 0.147);
    star(head, 0, 0.194, -0.644, 0.174).rotation.y = Math.PI;
  }
  if (type === "fin") {
    part(head, new THREE.ConeGeometry(0.255, 0.45, 6), cap, 0, 0.753, -0.127).scale.x = 0.37;
  }
}

export function driver(parent, racer, witch, cabin) {
  const color = witch ? "#703ac6" : racer.color;
  const head = group(parent, 0, cabin ? 1.713 : 2.079, cabin ? 0.141 : -0.188);
  if (cabin) head.scale.setScalar(0.897);
  face(head, racer.type);
  if (witch) {
    const hat = group(head);
    if (cabin) hat.scale.y = 1.72;
    oval(hat, color, 0, cabin ? 0.217 : 0.342, 0, 0.81, 0.083, 0.714, "paint", 24);
    part(hat, new THREE.ConeGeometry(0.556, 0.94, 24), color, 0.115, 0.829, 0).rotation.z = -0.27;
    part(head, new THREE.CylinderGeometry(0.43, 0.54, 0.148, 24), "#fb4298", 0.025, 0.469, 0);
    star(head, 0, 0.5, 0.503, 0.174);
    star(hat, 0.25, 1.265, 0, 0.131);
  } else {
    helmet(head, color, racer.type);
  }
  const scarf = racer.type === "hero" ? red : racer.accent;
  oval(head, color, 0, -0.789, 0, 0.406, 0.464, 0.336, "soft");
  ring(head, scarf, 0, -0.482, -0.044, 0.368, 0.102, "soft").rotation.x = Math.PI / 2;
  oval(head, scarf, -0.331, -0.45, -0.485, 0.129, 0.087, 0.375, "soft").rotation.y = 0.6;
  const steering = group(head, 0, cabin ? -0.806 : -0.755, 0.658);
  steering.rotation.x = -0.37;
  ring(steering, ink, 0, 0, 0, 0.354, 0.048, "soft");
  block(steering, ink, 0, 0, 0, 0.671, 0.093, 0.09, 0.036);
  oval(steering, gold, 0, 0, 0.04, 0.103, 0.103, 0.084, "metal");
  for (const s of sides) {
    tube(head, white, 0.113, [[s * 0.27, -0.66, 0], [s * 0.466, -0.773, 0.32], [s * 0.324, cabin ? -0.649 : -0.596, 0.586]], "soft");
    oval(steering, "#ffcca2", s * 0.311, 0.17, 0, 0.114, 0.115, 0.121, "skin");
  }
}