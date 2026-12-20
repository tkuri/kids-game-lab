import * as THREE from "three";
import { balloonTexture } from "./textures.js";
import { mesh } from "./primitives.js";
import { bake, block, gold, group, oval, part, red, relief, ring, sides, silver, star, tube, white } from "./kart-geometry.js";

export function wheels(chassis, frame, machine) {
  const wheels = [];
  const rubber = "#413d52";
  const { radius, track, axle } = machine;
  for (const end of sides) {
    tube(frame, silver, 0.116, [[-track, radius, end * axle], [track, radius, end * axle]], "metal");
  }
  for (const s of sides) {
    for (const end of sides) {
      const pivot = group(chassis, s * track, radius, end * axle);
      const wheel = group(pivot);
      wheel.scale.set(radius * 1.26, radius, radius);
      const parts = new THREE.Group();
      // A continuous profile with curved shoulders and twin tread grooves.
      const profile = [[0, -0.34], [0.82, -0.34], [0.93, -0.32], [0.98, -0.25],
        [1, -0.17], [1, -0.13], [0.976, -0.112], [1, -0.09], [1, 0.09],
        [0.976, 0.112], [1, 0.13], [1, 0.17], [0.98, 0.25], [0.93, 0.32],
        [0.82, 0.34], [0, 0.34]];
      const tyre = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 32);
      part(parts, tyre, rubber, 0, 0, 0, "soft").rotation.z = Math.PI / 2;
      const hub = group(parts);
      hub.rotation.y = s * Math.PI / 2;
      ring(hub, "#41394f", 0, 0, 0.339, 0.81, 0.032, "soft");
      ring(hub, gold, 0, 0, 0.347, 0.593, 0.078, "metal");
      oval(hub, "#ab5324", 0, 0, 0.35, 0.55, 0.55, 0.056, "metal", 16);
      star(hub, 0, 0, 0.429, 0.488, "#ffdb49");
      bake(wheel, parts);
      wheels.push(wheel);
    }
  }
  return wheels;
}

const spectrum = ["#ff4660", "#ff9723", "#ffe134", "#5fd575", "#32caff", "#8966ee"];

function balloonShape(parent, shape, color) {
  const parts = new THREE.Group();
  if (shape === "round") {
    const surface = new THREE.MeshPhysicalMaterial({
      map: balloonTexture(color), roughness: 0.23, clearcoat: 0.75, clearcoatRoughness: 0.18,
    });
    mesh(parent, new THREE.SphereGeometry(1, 28, 18), surface);
  } else if (shape === "rainbow") {
    spectrum.forEach((tint, i) => {
      const step = Math.PI / spectrum.length;
      part(parts, new THREE.SphereGeometry(1, 26, 4, 0, 2 * Math.PI, step * i, step), tint, 0, 0, 0);
    });
  } else if (shape === "cloud") {
    oval(parts, color, 0, 0.104, 0, 0.738, 0.771, 0.702, "paint", 20);
    for (const s of sides) oval(parts, color, s * 0.59, -0.202, 0, 0.553, 0.553, 0.539, "paint", 18);
  } else if (shape === "cat") {
    oval(parts, color, 0, -0.1, 0, 1, 0.839, 0.866, "paint", 24);
    for (const s of sides) {
      part(parts, new THREE.ConeGeometry(0.46, 0.88, 8), color, s * 0.555, 0.622, 0).rotation.z = -s * 0.4;
      for (const end of sides) oval(parts, "#542b4a", s * 0.355, 0, end * 0.805, 0.063, 0.11, 0.045);
    }
  } else if (shape === "heart") {
    const heart = new THREE.Shape();
    heart.moveTo(0, -0.78);
    heart.bezierCurveTo(-0.22, -0.53, -0.883, -0.054, -0.883, 0.349);
    heart.bezierCurveTo(-0.883, 0.855, -0.319, 1.014, 0, 0.508);
    heart.bezierCurveTo(0.319, 1.014, 0.883, 0.855, 0.883, 0.349);
    heart.bezierCurveTo(0.883, -0.054, 0.22, -0.53, 0, -0.78);
    relief(parts, color, 0, 0, 0, heart, 0.45, 0.158);
  } else {
    star(parts, 0, 0, 0, 1.116, color, "paint").scale.z = 2.2;
  }
  for (const end of sides) {
    const x = shape === "star" ? -0.099 : -0.357;
    const y = shape === "star" ? 0.369 : 0.51;
    const z = { heart: 0.385, star: 0.45, cloud: 0.489, cat: 0.499 }[shape] || 0.782;
    oval(parts, white, x, y, end * z, 0.165, 0.081, 0.047, "light").rotation.z = 0.58;
  }
  bake(parent, parts);
}

export function balloons(chassis, frame, racer, balloon, cabin, lift) {
  const colors = racer.style && balloon.id === "round" ? [racer.color, racer.accent] : balloon.colors;
  return sides.map((s, i) => {
    const x = cabin ? 2.03 : 1.827;
    const y = (cabin ? 1.87 : 1.82) + lift;
    const z = cabin ? 0 : -0.82;
    const mount = group(chassis, s * x, y, z);
    mount.userData = { x: s * x, y, size: cabin ? 0.818 : 0.462 };
    const orb = group(mount);
    orb.scale.setScalar(mount.userData.size);
    balloonShape(orb, balloon.id, colors[i]);
    const start = [s * (cabin ? 0.844 : 0.74), (cabin ? 1.36 : 0.834) + lift, z];
    tube(frame, silver, cabin ? 0.076 : 0.038, [start, [s * x, y, z]], "metal");
    const bow = group(frame, s * (cabin ? 1.302 : 1.527), y - (cabin ? 0.373 : 0.334), z);
    if (!cabin) bow.scale.setScalar(0.76);
    oval(bow, gold, 0, 0.062, 0, 0.125, 0.14, 0.132, "metal");
    oval(bow, red, 0, -0.052, 0, 0.085, 0.084, 0.147);
    for (const k of sides) {
      oval(bow, red, k * 0.121, -0.032, 0, 0.122, 0.078, 0.097).rotation.z = k * 0.36;
      block(bow, red, k * 0.072, -0.157, 0, 0.081, 0.19, 0.052, 0.02).rotation.z = k * 0.45;
    }
    return mount;
  });
}