import * as THREE from "three";
import { block, gold, group, ink, oval, part, relief, sides, tube, white } from "./kart-geometry.js";

export const animals = ["cat", "rabbit", "penguin", "dragon", "shark", "frog", "bear", "bird"];

const blush = "#ff7990";
const cream = "#ffe4aa";
const honey = "#ff9618";

function eye(parent, x, y, z, size) {
  const p = group(parent, x, y, z);
  p.scale.setScalar(size);
  oval(p, ink, 0, 0, 0, 0.093, 0.123, 0.054, "soft", 16);
  oval(p, white, -0.025, 0.041, 0.049, 0.032, 0.035, 0.014, "light");
  oval(p, white, 0.035, -0.049, 0.044, 0.013, 0.013, 0.012, "light");
  return p;
}

function paw(parent, x, y, z, color, size) {
  const pad = group(parent, x, y, z);
  pad.scale.setScalar(size);
  oval(pad, color, 0, -0.046, 0, 0.103, 0.076, 0.039);
  for (let i = -1; i <= 1; i++) oval(pad, color, i * 0.097, 0.097 - Math.abs(i) * 0.036, 0, 0.041, 0.055, 0.036);
}

function muzzle(parent, kind, accent) {
  if (kind === "penguin" || kind === "bird") {
    oval(parent, honey, 0, -0.078, 0.738, 0.205, 0.087, 0.193);
    oval(parent, gold, 0, -0.016, 0.733, 0.245, 0.088, 0.205, "paint", 18);
    return;
  }
  if (kind === "shark" || kind === "frog") {
    const shark = kind === "shark";
    if (shark) oval(parent, white, 0, -0.177, 0.392, 0.851, 0.378, 0.313, "paint", 26);
    const mouth = group(parent, 0, -0.129, shark ? 0.703 : 0.64);
    mouth.rotation.x = 0.22;
    oval(mouth, "#672641", 0, 0, -0.064, 0.539, 0.16, 0.096, "soft", 24);
    oval(mouth, blush, 0, -0.069, 0.007, 0.256, 0.077, 0.035);
    if (shark) {
      for (let i = -2; i <= 2; i++) {
        const tooth = part(mouth, new THREE.ConeGeometry(0.083, 0.128, 4), white, i * 0.153, 0.076 - i * i * 0.005, 0.025 - i * i * 0.006);
        tooth.rotation.z = Math.PI;
      }
    }
    return;
  }
  if (kind === "dragon") {
    oval(parent, accent, 0, -0.086, 0.599, 0.449, 0.223, 0.255, "paint", 20);
    for (const s of sides) {
      oval(parent, "#974919", s * 0.143, -0.02, 0.829, 0.036, 0.049, 0.022, "soft");
      part(parent, new THREE.ConeGeometry(0.066, 0.144, 8), white, s * 0.246, -0.229, 0.759).rotation.z = Math.PI;
    }
    tube(parent, ink, 0.018, [[-0.234, -0.151, 0.817], [0, -0.204, 0.819], [0.234, -0.151, 0.817]], "soft");
    return;
  }
  const bear = kind === "bear";
  const rabbit = kind === "rabbit";
  if (bear) oval(parent, cream, 0, -0.073, 0.597, 0.356, 0.261, 0.127, "soft", 20);
  const z = bear ? 0.717 : 0.703;
  if (rabbit) {
    for (const s of sides) block(parent, white, s * 0.059, -0.192, z - 0.008, 0.11, 0.183, 0.094, 0.028);
    block(parent, "#965472", 0, -0.19, z + 0.036, 0.012, 0.136, 0.014, 0.005, "soft");
  }
  for (const s of sides) {
    tube(parent, ink, 0.018, [[0, -0.065, z], [s * 0.088, -0.143, z - 0.006], [s * 0.192, -0.074, z - 0.019]], "soft");
  }
  oval(parent, bear ? ink : "#ff5079", 0, -0.031, z, bear ? 0.132 : 0.081, bear ? 0.079 : 0.052, 0.052);
}

function hood(parent, kind, body, accent) {
  const face = group(parent, 0, 0.845, 0.881);
  if (kind === "cat" || kind === "rabbit") {
    // Split a single ellipsoid at a shared seam to avoid a jagged two-tone edge.
    const shell = group(face);
    shell.scale.set(0.99, 0.572, 0.697);
    const cut = 1.065;
    for (const [color, start, end] of [[white, 0, cut], [body, cut, Math.PI]]) {
      const section = new THREE.SphereGeometry(1, 36, 12, 0, Math.PI * 2, start, end - start);
      section.rotateX(Math.PI / 2 + 0.493);
      part(shell, section, color, 0, 0, 0).outline = true;
    }
  } else {
    oval(face, body, 0, 0, 0, 0.99, 0.572, 0.651, "paint", 32).outline = true;
  }
  for (const s of sides) {
    if (kind === "penguin") oval(face, white, s * 0.298, 0, 0.328, 0.517, 0.466, 0.374, "paint", 24);
    if (kind === "frog") {
      oval(face, body, s * 0.513, 0.457, 0.076, 0.308, 0.311, 0.291, "paint", 20).outline = true;
      oval(face, white, s * 0.513, 0.479, 0.235, 0.222, 0.221, 0.162, "paint", 18);
      eye(face, s * 0.513, 0.496, 0.389, 1.18);
    } else {
      // Follow the hood curvature so the eyes and glints stay on the surface.
      const z = { penguin: 0.692, rabbit: 0.621, cat: 0.621 }[kind] || 0.582;
      const socket = group(face, s * 0.409, 0.114, z);
      socket.rotation.set(-0.221, s * 0.32, 0);
      if (kind === "cat" && s === 1) {
        tube(socket, ink, 0.027, [[0.117, 0.078, 0.013], [-0.063, 0, 0.028], [0.117, -0.071, 0.015]], "soft");
      } else {
        eye(socket, 0, 0, 0, 1.12);
      }
    }
    const cheekZ = { penguin: 0.638, shark: 0.602, cat: 0.554, rabbit: 0.554 }[kind] || 0.519;
    oval(face, blush, s * 0.597, -0.053, cheekZ, 0.126, 0.049, 0.032).rotation.y = s * 0.517;
    if (kind === "cat") {
      for (const i of [-1, 0, 1]) {
        tube(face, ink, 0.013, [[s * 0.576, -0.033 + i * 0.051, 0.574],
          [s * 0.774, -0.05 + i * 0.082, 0.439], [s * 0.944, -0.061 + i * 0.117, 0.216]], "soft");
      }
    }
    if (kind === "shark") {
      for (let i = 0; i < 3; i++) {
        oval(face, "#184f95", s * (0.992 - 0.018 * i), 0.077, -i * 0.117, 0.027, 0.149, 0.026).rotation.x = 0.325;
      }
    }
  }
  muzzle(face, kind, accent);
}

function ears(parent, kind, body, s) {
  const ear = group(parent, s * 0.709, 1.236, -0.64);
  ear.rotation.z = -s * 0.252;
  if (kind === "cat") {
    const triangle = new THREE.Shape();
    triangle.moveTo(-0.258, -0.133);
    triangle.quadraticCurveTo(-0.253, 0.29, 0, 0.664);
    triangle.quadraticCurveTo(0.253, 0.29, 0.258, -0.133);
    triangle.closePath();
    relief(ear, body, 0, 0, 0, triangle, 0.177, 0.061).outline = true;
    for (const end of sides) {
      relief(ear, "#ffd8de", 0, 0.104, end * 0.152, triangle, 0.018, 0.013).scale.set(0.68, 0.64, 1);
    }
  }
  if (kind === "rabbit") {
    const h = s === 1 ? 0.621 : 0.798;
    oval(ear, body, 0, h * 0.71, 0, 0.221, h, 0.164, "paint", 20).outline = true;
    for (const end of sides) {
      oval(ear, blush, 0, h * 0.74, end * 0.074, 0.145, h * 0.812, 0.109, "paint", 18);
    }
    if (s === 1) oval(ear, body, 0.106, 0.978, 0.107, 0.204, 0.33, 0.166, "paint", 18).rotation.z = 0.743;
  }
  if (kind === "bear") {
    oval(ear, body, 0, 0.201, 0, 0.339, 0.339, 0.178, "paint", 20).outline = true;
    for (const end of sides) oval(ear, cream, 0, 0.201, end * 0.127, 0.209, 0.207, 0.078, "soft", 18);
  }
  if (kind === "dragon") {
    part(ear, new THREE.ConeGeometry(0.2, 0.675, 12), gold, 0, 0.318, 0.986);
    const wing = new THREE.Shape();
    wing.moveTo(0, -0.143);
    wing.quadraticCurveTo(0.108, 0.584, 0.697, 0.566);
    wing.quadraticCurveTo(0.511, 0.377, 0.698, 0.078);
    wing.quadraticCurveTo(0.394, 0.17, 0.361, -0.08);
    wing.quadraticCurveTo(0.213, -0.008, 0, -0.143);
    const bat = group(parent, s * 0.716, 1.172, -0.556);
    if (s < 0) bat.rotation.y = Math.PI;
    relief(bat, body, 0, 0, 0, wing, 0.107, 0.044).outline = true;
    for (const end of sides) relief(bat, gold, 0.083, 0.034, end * 0.102, wing, 0.01, 0.013).scale.setScalar(0.76);
  }
}

function fins(parent, kind, body, s) {
  if (kind === "bird" || kind === "penguin") {
    const bird = kind === "bird";
    const wing = group(parent, s * 0.917, 1.018, -0.112);
    wing.rotation.z = -s * (bird ? 0.771 : 1.117);
    oval(wing, body, 0, 0.193, 0, 0.179, 0.581, 0.304, "paint", 18).outline = true;
    for (let i = -1; i <= 1; i++) {
      oval(wing, bird ? "#bdefff" : white, 0, 0.32 - 0.115 * Math.abs(i), i * 0.143, 0.116, 0.347, 0.125).rotation.x = i * 0.234;
    }
  }
  if (kind === "shark") {
    const fin = part(parent, new THREE.ConeGeometry(0.321, 0.737, 7), body, s * 1.126, 1.071, 0.057);
    fin.scale.x = 0.437;
    fin.rotation.set(-0.447, 0, -s * 1.167);
  }
}

function tail(parent, kind, body, accent, machine) {
  const rear = group(parent, 0, machine === "truck" ? 1.243 : 1.021, machine === "truck" ? -1.59 : -1.262);
  if (kind === "cat") {
    tube(rear, body, 0.111, [[0, 0, 0.166], [0, 0.079, -0.261], [0.276, 0.33, -0.434],
      [0.224, 0.62, -0.483], [-0.045, 0.691, -0.49], [-0.18, 0.505, -0.477]]);
    oval(rear, white, -0.179, 0.487, -0.475, 0.119, 0.128, 0.124);
  }
  if (kind === "bear" || kind === "rabbit") {
    oval(rear, kind === "bear" ? body : white, 0, 0.107, -0.035, 0.301, 0.29, 0.287, "paint", 20).outline = true;
  }
  if (kind === "frog") {
    for (const s of sides) {
      oval(rear, body, s * 0.629, 0.317, 0.478, 0.268, 0.28, 0.256, "paint", 18);
      oval(rear, white, s * 0.629, 0.356, 0.298, 0.202, 0.21, 0.138);
      eye(rear, s * 0.629, 0.386, 0.159, 1).rotation.y = Math.PI;
    }
    tube(rear, ink, 0.024, [[-0.359, 0.107, -0.028], [0, -0.025, -0.081], [0.359, 0.107, -0.028]], "soft");
  }
  if (kind === "penguin") {
    oval(rear, white, 0, -0.053, -0.07, 0.541, 0.221, 0.113, "paint", 20);
    oval(rear, body, 0, 0.124, -0.123, 0.283, 0.14, 0.369).rotation.x = 0.344;
    for (const s of sides) oval(rear, honey, s * 0.428, -0.375, -0.147, 0.181, 0.108, 0.166);
  }
  if (kind === "bird") {
    for (let i = -1; i <= 1; i++) {
      oval(rear, i ? body : "#186bc9", i * 0.274, 0.253, -0.109, 0.172, 0.513, 0.148).rotation.set(-0.59, 0, -i * 0.683);
      oval(parent, gold, i * 0.112, 1.441, 0.879, 0.079, 0.186, 0.087).rotation.z = -i * 0.48;
    }
  }
  if (kind === "shark") {
    // Sweep the dorsal fin behind the GT wing and turn the flukes
    // slightly so the fork remains legible along the rear camera axis.
    const blade = (points, thickness, x, y, z, yaw) => {
      const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
      const geometry = new THREE.ExtrudeGeometry(shape, {
        depth: thickness, bevelSegments: 2, bevelSize: 0.04, bevelThickness: 0.04,
      });
      geometry.translate(0, 0, -thickness / 2);
      const fin = part(rear, geometry, body, x, y, z);
      fin.rotation.y = yaw;
      fin.outline = true;
    };
    const back = machine === "gt" ? -0.32 : -0.12;
    oval(rear, body, 0, 0.06, back - 0.18, 0.31, 0.29, 0.69);
    blade([[-0.08, 0], [0.21, 0.86], [0.69, 1.59], [0.54, 0.71], [0.68, 0.1]],
      0.11, 0, 0.16, back, 0.91);
    blade([[0, 0], [0.28, 0.3], [0.99, 0.87], [0.66, 0.12], [0.49, 0],
      [0.87, -0.64], [0.23, -0.22]], 0.14, 0, 0.1, back - 0.59, 2.36);
  }
  if (kind === "dragon") {
    for (let i = 0; i < 5; i++) {
      const r = 0.284 - i * 0.033;
      const x = -0.039 * i * i;
      const y = i * 0.067;
      const z = -0.163 * i;
      oval(rear, body, x, y, z, r, r, r * 1.304, "paint", 16);
      part(rear, new THREE.ConeGeometry(r * 0.59, r * 1.217, 7), accent, x, y + r, z);
    }
  }
}

export function animalBody(parent, kind, body, accent, machine) {
  oval(parent, body, 0, 0.792, -0.052, 1.063, 0.542, 1.391, "paint", 30).outline = true;
  oval(parent, accent, 0, 0.502, 0, 0.972, 0.243, 1.36, "paint", 24);
  oval(parent, ink, 0, 1.181, -0.148, 0.681, 0.157, 0.786, "soft", 22);
  block(parent, body, 0, 0.901, -1.04, 1.701, 0.592, 0.556, 0.249);
  hood(parent, kind, body, accent);
  for (const s of sides) {
    ears(parent, kind, body, s);
    fins(parent, kind, body, s);
    oval(parent, body, s * 0.823, 0.95, -0.1, 0.192, 0.244, 0.984, "paint", 20);
    if (["cat", "bear", "rabbit"].includes(kind)) {
      const z = machine === "truck" ? -1.692 : -1.346;
      const y = machine === "truck" ? 1.146 : 1.027;
      oval(parent, white, s * 0.527, y, z, 0.182, 0.166, 0.071);
      paw(parent, s * 0.527, y, z - 0.06, kind === "bear" ? honey : blush, 0.919);
    }
  }
  tail(parent, kind, body, accent, machine);
}