import * as THREE from "three";
import { crown } from "./driver-model.js";
import { block, gold, group, ink, oval, part, red, ring, sides, silver, star, tube, white } from "./kart-geometry.js";

export const machines = {
  balloon: { radius: 0.49, track: 1.138, axle: 0.802, length: 1, lift: 0 },
  mini: { radius: 0.438, track: 1.056, axle: 0.636, length: 0.83, lift: 0 },
  gt: { radius: 0.456, track: 1.17, axle: 1.017, length: 1.23, lift: -0.103 },
  truck: { radius: 0.636, track: 1.24, axle: 0.97, length: 1.08, lift: 0.246 },
};

function lamp(parent, x, y, z, scale) {
  const light = group(parent, x, y, z);
  light.scale.setScalar(scale);
  part(light, new THREE.CylinderGeometry(0.235, 0.223, 0.31, 24), silver, 0, 0, 0, "metal").rotation.x = Math.PI / 2;
  ring(light, "#573450", 0, 0, 0.159, 0.202, 0.035);
  ring(light, gold, 0, 0, 0.183, 0.184, 0.022, "metal");
  oval(light, "#ffe36b", 0, 0, 0.18, 0.173, 0.173, 0.054, "light", 18);
  oval(light, white, 0, 0, 0.219, 0.117, 0.117, 0.036, "light");
}

function cabin(parent, body, accent, witch) {
  // The windscreen is a real opening. The driver sits between the pillars.
  const back = block(parent, body, 0, 1.664, -0.737, 1.913, 2.51, 0.464, 0.223);
  const { position } = back.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    position.setX(i, position.getX(i) * (1 - position.getY(i) * 0.043));
  }
  back.geometry.computeVertexNormals();
  back.outline = true;
  block(parent, ink, 0, 1.62, -0.487, 1.52, 1.72, 0.132, 0.054, "soft");
  block(parent, body, 0, 0.656, 0, 2.032, 0.56, 2.41, 0.22).outline = true;
  block(parent, white, 0, 0.54, 1.195, 1.862, 0.288, 0.22, 0.101);
  block(parent, accent, 0, 0.728, 1.199, 0.91, 0.376, 0.095, 0.046);
  star(parent, 0, 0.637, 1.334, 0.218);
  const window = group(parent, 0, 1.549, 1.02);
  window.rotation.x = -0.263;
  block(window, "#6cdfff", 0, 0, 0, 1.647, 1.534, 0.044, 0.02, "glass");
  block(window, "#51baff", 0, -0.577, 0.031, 1.584, 0.295, 0.027, 0.01, "glass");
  for (const x of [-0.515, -0.252]) {
    part(window, new THREE.PlaneGeometry(0.159, 0.353), white, x, -0.556, 0.047, "glass").rotation.z = -0.58;
  }
  part(window, new THREE.PlaneGeometry(0.049, 1.084), white, -0.65, 0.126, 0.036, "glass").rotation.z = -0.155;
  for (const s of sides) {
    const pillar = block(parent, body, s * 0.86, 1.646, 0.062, 0.245, 2.231, 1.86, 0.116);
    pillar.rotation.z = s * 0.064;
    pillar.rotation.x = -0.122;
    block(window, body, s * 0.863, 0, -0.126, 0.206, 1.762, 0.308, 0.103).rotation.z = s * 0.061;
    tube(window, gold, 0.057, [[0, -0.76, 0.055], [s * 0.514, -0.76, 0.055], [s * 0.682, -0.76, 0.055],
      [s * 0.831, -0.592, 0.055], [s * 0.819, -0.39, 0.055], [s * 0.786, 0.422, 0.055],
      [s * 0.78, 0.59, 0.055], [s * 0.643, 0.743, 0.055], [s * 0.431, 0.743, 0.055], [0, 0.743, 0.055]], "metal");
    block(parent, red, s * 0.661, 0.733, 1.238, 0.339, 0.168, 0.142, 0.054);
    block(parent, gold, s * 0.661, 0.632, 1.288, 0.248, 0.083, 0.055, 0.024, "metal");
    const pod = group(parent, s * 1.014, 2.44, 0.14);
    pod.rotation.y = s * 1.094;
    part(pod, new THREE.CylinderGeometry(0.296, 0.31, 0.34, 24), silver, 0, 0, 0, "metal").rotation.x = Math.PI / 2;
    ring(pod, silver, 0, 0, 0.178, 0.27, 0.045, "metal");
    oval(pod, "#302948", 0, 0, 0.17, 0.247, 0.247, 0.02, "soft", 20);
    star(pod, 0, 0, 0.21, 0.196);
    lamp(parent, s * 0.568, 3.082, 0.26, 1);
    ring(parent, "#788aaa", s * 0.568, 3.082, 0.105, 0.172, 0.026, "metal");
    oval(parent, "#ff424c", s * 0.568, 3.082, 0.094, 0.135, 0.135, 0.051, "light");
    block(parent, accent, s * 0.969, 1.344, 0.012, 0.095, 0.347, 1.749, 0.047).rotation.z = s * 0.064;
    star(parent, s * 0.99, 1.93, 0.24, 0.152).rotation.y = s * Math.PI / 2;
  }
  block(parent, body, 0, 2.555, witch ? 0.57 : -0.037, 1.78, 0.764, witch ? 0.44 : 1.626, 0.183).outline = true;
  const crest = group(parent, 0, 2.558, 0.805);
  crest.rotation.x = -0.086;
  block(crest, accent, 0, 0, 0, 1.224, 0.57, 0.12, 0.056);
  for (const s of sides) {
    if (!witch) block(parent, accent, s * 0.138, 2.88, 0.005, 0.177, 0.143, 1.38, 0.065);
  }
  ring(crest, gold, 0, 0.023, 0.11, 0.269, 0.046, "metal");
  block(crest, gold, 0, 0.023, 0.112, 0.522, 0.068, 0.069, 0.031, "metal");
  block(crest, gold, 0, -0.115, 0.112, 0.07, 0.269, 0.071, 0.03, "metal");
  ring(crest, gold, 0, 0.023, 0.147, 0.096, 0.033, "metal");
  oval(crest, white, 0, 0.023, 0.155, 0.071, 0.071, 0.035);

  const rear = group(parent, 0, 1.998, -0.969);
  rear.rotation.y = Math.PI;
  for (const s of sides) block(rear, accent, s * 0.148, -0.255, 0, 0.19, 2.23, 0.051, 0.025);
  ring(rear, gold, 0, 0, 0.067, 0.538, 0.059, "metal");
  oval(rear, "#17639b", 0, 0, 0.049, 0.518, 0.518, 0.098, "paint", 26);
  oval(rear, "#80dcff", -0.238, 0.292, 0.119, 0.177, 0.066, 0.018).rotation.z = 0.61;
  star(rear, 0, 0, 0.163, 0.31);
  for (const s of sides) star(rear, s * 0.624, -0.476, 0.039, 0.127);
}

export function machineBody(parent, machine, skin, body, accent) {
  if (machine === "balloon") {
    cabin(parent, body, accent, skin === "witch");
    return;
  }
  const gt = machine === "gt";
  const truck = machine === "truck";
  if (gt || truck) {
    block(parent, body, 0, 0.735, 0, 1.962, 0.666, 2.642, gt ? 0.242 : 0.144).outline = true;
    block(parent, accent, 0, 0.513, 0.041, 2.032, 0.148, 2.73, 0.067);
    block(parent, accent, 0, 0.909, 0.936, 0.457, 0.363, 0.823, 0.111);
    if (gt) {
      for (const s of sides) {
        block(parent, ink, s * 0.452, 1.072, 0.934, 0.268, 0.072, 0.415, 0.035);
        for (let i = 0; i < 3; i++) block(parent, silver, s * 0.452, 1.105, 0.805 + i * 0.119, 0.232, 0.03, 0.036, 0.014, "metal");
      }
    }
    block(parent, ink, 0, 0.744, 1.323, 1.224, 0.252, 0.105, 0.047, "soft");
    for (const s of sides) {
      block(parent, ink, s * 0.966, 0.826, -0.064, 0.121, 0.297, 0.535, 0.058);
      if (gt) block(parent, body, s * 0.759, 0.927, 0.35, 0.428, 0.356, 1.864, 0.174).rotation.x = 0.076;
    }
  } else {
    oval(parent, body, 0, 0.747, 0, 1.042, 0.543, 1.392, "paint", 32).outline = true;
    oval(parent, accent, 0, 0.538, 0.074, 1.017, 0.246, 1.325, "paint", 26);
    oval(parent, body, 0, 0.841, 0.982, 0.775, 0.397, 0.457, "paint", 22);
  }
  for (const s of sides) lamp(parent, s * 0.656, 0.899, gt || truck ? 1.226 : 1.102, gt ? 0.628 : 0.796);
  star(parent, 0, 0.81, gt || truck ? 1.394 : 1.441, 0.217);
}

export function trim(parent, machine, animal, body, accent) {
  if (!animal && machine !== "balloon") {
    // Raised cockpit lip and seat keep the driver anchored on the open chassis.
    oval(parent, ink, 0, 1.053, -0.126, 0.672, 0.187, 0.71, "soft", 22);
    block(parent, ink, 0, 1.235, -0.507, 0.94, 0.604, 0.216, 0.107, "soft");
    block(parent, body, 0, 1.373, -0.607, 0.915, 0.32, 0.12, 0.059);
    for (const s of sides) {
      oval(parent, body, s * 0.578, 1.071, -0.096, 0.176, 0.196, 0.64, "paint", 18);
    }
  }
  if (machine === "gt") {
    for (const s of sides) {
      block(parent, ink, s * 0.681, 1.162, -1.05, 0.106, 0.721, 0.142, 0.047).rotation.x = -0.23;
      block(parent, body, s * 1.02, 1.54, -1.138, 0.103, 0.312, 0.433, 0.05);
    }
    block(parent, accent, 0, 1.51, -1.138, 2.086, 0.116, 0.404, 0.056).outline = true;
  }
  if (machine === "truck") {
    block(parent, body, 0, 0.903, -1.073, 1.838, 0.473, 1.175, 0.103);
    block(parent, ink, 0, 1.128, -1.076, 1.57, 0.093, 0.972, 0.041, "soft");
    for (const s of sides) {
      block(parent, accent, s * 0.844, 1.203, -1.082, 0.151, 0.322, 1.157, 0.069);
    }
    block(parent, body, 0, 1.177, -1.591, 1.815, 0.372, 0.172, 0.072);
    block(parent, silver, 0, 0.472, 1.303, 2.171, 0.279, 0.258, 0.106, "metal");
  }
  const z = machine === "truck" ? -1.68 : machine === "balloon" && !animal ? -1.256 : -1.296;
  if (!animal && machine !== "balloon") {
    star(parent, 0, 0.86, z - 0.134, 0.164);
    block(parent, ink, 0, 0.846, z - 0.028, 0.851, 0.249, 0.161, 0.078);
  }
  block(parent, accent, 0, 0.54, z, 1.849, machine === "truck" ? 0.331 : 0.223, 0.246, 0.103);
  for (const s of sides) {
    block(parent, ink, s * 0.657, 0.816, z, 0.421, 0.23, 0.191, 0.09);
    block(parent, "#ff1938", s * 0.657, 0.816, z - 0.087, 0.328, 0.132, 0.091, 0.044, "light");
    block(parent, "#ffb26e", s * 0.657, 0.848, z - 0.131, 0.2, 0.027, 0.019, 0.009, "light");
  }
  return z;
}

export function decoration(parent, skin, tall, accent) {
  const y = tall ? 2.81 : 1.31;
  const z = tall ? -0.69 : -1.057;
  if (skin === "witch" && tall) {
    ring(parent, "#ff65bf", 0.179, 2.992, 0.14, 0.219, 0.051).rotation.x = Math.PI / 2;
    star(parent, 0.158, 3.048, 0.33, 0.128);
  }
  if (skin === "balloonking") crown(parent, 0, y + 0.036, z, 1.377);
  if (skin === "ninja") {
    const bandZ = tall ? 0.824 : 1.351;
    const bandY = tall ? 2.596 : 0.808;
    block(parent, accent, 0, bandY, bandZ, tall ? 1.749 : 1.159, 0.163, 0.094, 0.041);
    for (const s of sides) {
      block(parent, silver, s * (tall ? 0.568 : 0.39), bandY, bandZ + 0.047, 0.056, 0.124, 0.026, 0.012, "metal").rotation.z = 0.4;
    }
    block(parent, accent, 0, y - 0.129, z, 1.998, 0.223, 0.766, 0.11);
    star(parent, 0, y - 0.129, z - 0.412, 0.164, silver);
  }
  if (skin === "witch") {
    tube(parent, "#8a492d", 0.067, [[0, 0.87, -0.81], [0.38, 1.05, -1.49], [0.726, 1.303, -1.793]]);
    for (let i = -3; i <= 3; i++) {
      const bristle = oval(parent, i % 2 ? gold : "#ffa32a", 0.867 + i * 0.062, 1.393 - i * 0.054, -1.979, 0.098, 0.117, 0.417);
      bristle.rotation.set(0.526, -0.628, 0);
    }
    oval(parent, "#a144ba", 0.676, 1.269, -1.74, 0.178, 0.197, 0.119);
    star(parent, -0.44, 1.032, -1.392, 0.193);
  }
  if (skin === "rainbow") {
    const colors = ["#765dea", "#3cd9ff", "#66e882", "#ffdb27", "#ff6138"];
    colors.forEach((color, i) => {
      part(parent, new THREE.TorusGeometry(0.447 + i * 0.083, 0.052, 8, 24, Math.PI), color, 0, y, z);
    });
  }
  for (const s of sides) {
    if (skin === "ninja") {
      tube(parent, red, 0.105, [[0, y - 0.13, z - 0.3], [s * 0.53, y, z - 0.63], [s * 1.04, y + s * 0.36, z - 0.865]]);
    }
    if (skin === "legend") {
      for (let i = 0; i < 4; i++) {
        oval(parent, i % 2 ? gold : "#ffe570", s * (1.13 - i * 0.078), y - 0.057 - i * 0.14, z, 0.144, 0.725 - i * 0.069, 0.119, "metal").rotation.z = -s * (0.717 + i * 0.157);
      }
    }
    if (skin === "rocket") {
      const jet = group(parent, s * 0.762, 1.235, -1.256);
      part(jet, new THREE.CylinderGeometry(0.336, 0.209, 0.685, 20), silver, 0, 0, 0, "metal").rotation.x = -Math.PI / 2;
      ring(jet, ink, 0, 0, -0.349, 0.288, 0.062);
      oval(jet, "#ff8020", 0, 0, -0.365, 0.237, 0.237, 0.073, "light");
      oval(jet, "#fff99f", 0, 0, -0.415, 0.148, 0.148, 0.089, "light");
      const fin = part(jet, new THREE.ConeGeometry(0.36, 0.938, 5), accent, s * 0.237, 0.491, 0);
      fin.rotation.z = -s * 0.42;
      fin.scale.x = 0.51;
    }
  }
}