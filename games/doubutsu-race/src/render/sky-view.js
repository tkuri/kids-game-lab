// Models for the "とんで こいで アスレチック" course: arrows on the backward floor, clouds,
// hoops, balloons, bowling pins and the gates. Built from simple shapes like event-view.js.
import * as THREE from "three";
import { arrowTexture, bannerTexture } from "./textures.js";
import { add, lambert, GEO } from "./event-parts.js";

const TONES = ["#ff6fae", "#ffc933", "#4ac3ff", "#58d07f", "#b58bff", "#ff8a4c"];
const white = lambert("#ffffff");
const dark = lambert("#2b2230");
const cloudMaterials = [
  lambert("#f4f7ff"),
  lambert("#ffdcec"),
];
const hoop = new THREE.TorusGeometry(1, 0.085, 8, 32);
const smile = new THREE.TorusGeometry(0.22, 0.04, 6, 14, Math.PI);
const pinShape = new THREE.LatheGeometry(
  [[0, 0], [0.2, 0], [0.31, 0.3], [0.3, 0.52], [0.14, 0.9], [0.13, 1.02], [0.19, 1.2], [0.13, 1.36], [0, 1.42]].map(([x, y]) => new THREE.Vector2(x, y)), 14);

// A round smiling balloon with a string.
export function skyBalloon(body, h, color) {
  add(body, GEO.ball, lambert(color), [0, 1, 0], [0.92, 1, 0.92]);
  add(body, GEO.cone, lambert(color), [0, -0.05, 0], [0.16, 0.2, 0.16]);
  add(body, GEO.tube, white, [0, -0.75, 0], [0.025, 1.3, 0.025]);
  for (const side of [-1, 1]) add(body, GEO.low, dark, [side * 0.27, 1.15, 0.87], [0.08, 0.13, 0.05]);
  add(body, smile, dark, [0, 0.92, 0.92], 1, [Math.PI, 0, 0]);
}

// Bowled over: the pin tumbles away in an arc, and stands up again a little later.
export function bowlingPin(group, h, view) {
  const root = new THREE.Group();
  root.position.set(h.x, h.y, -h.z);
  add(root, pinShape, white, [0, 0, 0]);
  add(root, GEO.tube, lambert("#ff4d5e"), [0, 0.94, 0], [0.155, 0.07, 0.155]);
  add(root, GEO.tube, lambert("#ff4d5e"), [0, 0.8, 0], [0.2, 0.07, 0.2]);
  group.add(root);
  const update = () => {
    const since = h.down > 0 ? 5 - h.down : 0;
    root.visible = since < 1.2;
    const t = Math.min(1.2, since);
    root.position.set(h.x + (h.side ?? 1) * t * 4, h.y + t * 7 - t * t * 8, -h.z - t * 6);
    root.rotation.set(-t * 9, 0, -(h.side ?? 1) * t * 5);
    // Popping up again.
    const back = h.down > 0 && h.down < 0.3;
    if (back) {
      root.visible = true;
      root.position.set(h.x, h.y, -h.z);
      root.rotation.set(0, 0, 0);
    }
    root.scale.setScalar(back ? 1 - h.down / 0.3 + 0.01 : 1);
  };
  view.hazards.push({ h, update });
}

export const SKY_DECO = {
  // Rows of arrows running toward the player, as in the drawing.
  beltArrows(group, d, view) {
    const map = arrowTexture().clone();
    map.needsUpdate = true;
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.9, depthWrite: false });
    const columns = 4;
    const width = d.w / columns;
    map.repeat.set(1, Math.round(d.d / 3.2));
    for (let i = 0; i < columns; i++) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.8, d.d), material);
      strip.rotation.set(-Math.PI / 2, 0, Math.PI);
      strip.position.set(d.x - d.w / 2 + (i + 0.5) * width, d.y + 0.025, -(d.z + d.d / 2));
      group.add(strip);
    }
    view.boosts.push(material);
  },

  // Puffs along both edges of the cloud floor.
  cloudBank(group, d) {
    for (let i = 0; i * 3.2 < d.d; i++) {
      for (const side of [-1, 1]) {
        const size = 1.5 + ((i * 7 + (side > 0 ? 3 : 0)) % 5) * 0.28;
        const z = d.z + i * 3.2 + (side > 0 ? 1.4 : 0);
        // The last stretch climbs with the ramp to the island.
        const climb = Math.max(0, Math.min(1, (z - d.z - 79) / 16)) * 5;
        add(group, GEO.low, cloudMaterials[i % 2], [side * (d.half + 0.7), d.y + climb - 0.2, -z], [size * 1.15, size, size * 1.3]);
      }
    }
  },

  skyRing(group, d, view) {
    const root = new THREE.Group();
    root.position.set(d.x, d.y, -d.z);
    add(root, hoop, lambert("#ffd23f", { emissive: "#ff9d1c", emissiveIntensity: 0.45 }), [0, 0, 0], 1.75);
    add(root, hoop, white, [0, 0, 0], 1.55);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(root, GEO.low, lambert(TONES[i]), [Math.cos(a) * 1.75, Math.sin(a) * 1.75, 0.05], 0.2);
    }
    group.add(root);
    const update = (time) => {
      root.rotation.z = time * 0.6;
    };
    view.hazards.push({ h: d, update });
  },

  // A pair of big wings on top of the gate.
  bigWings(group, d) {
    for (const side of [-1, 1]) {
      [[1.2, 0.5, 1.5, 0.5], [2.1, 0.9, 1.6, 0.35], [2.9, 0.7, 1.3, 0.1], [1.7, -0.1, 1.2, 0]].forEach(([x, y, size, lean]) => {
        add(group, GEO.ball, cloudMaterials[0], [d.x + side * x, d.y + 0.6 + y, -d.z], [size, 0.42, 0.3], [0, 0, side * lean]);
      });
    }
  },

  // Everything is upside down behind this gate, so its banner is too.
  flipGate(group, d) {
    for (const side of [-1, 1]) {
      add(group, GEO.tube, lambert("#b58bff"), [d.x + side * 7.3, 2.6, -d.z], [0.25, 5.2, 0.25]);
      add(group, GEO.ball, lambert("#ffd23f"), [d.x + side * 7.3, 5.4, -d.z], 0.45);
    }
    const map = bannerTexture("さかだち", undefined, 14.4 / 1.5);
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(14.4, 1.5), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
    banner.position.set(d.x, 4.7, -d.z);
    banner.rotation.z = Math.PI;
    group.add(banner);
  },
};
