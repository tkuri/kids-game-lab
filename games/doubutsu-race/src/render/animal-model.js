// Procedural plush-toy animals built from rounded shapes, with lively procedural animation.
// Models face -Z (forward on screen). Feet are at y = 0.
import * as THREE from "three";
import { furTexture } from "./textures.js";

let gradientMap = null;
function toonGradient() {
  if (!gradientMap) {
    const data = new Uint8Array([90, 170, 255]);
    gradientMap = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
    gradientMap.minFilter = THREE.NearestFilter;
    gradientMap.magFilter = THREE.NearestFilter;
    gradientMap.needsUpdate = true;
  }
  return gradientMap;
}

const matCache = new Map();
function mat(color, map = null) {
  const key = `${color}:${map ? map.uuid : ""}`;
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshToonMaterial({ color, map, gradientMap: toonGradient() }));
  }
  return matCache.get(key);
}

const geo = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  sphereLow: new THREE.SphereGeometry(1, 12, 8),
  capsule: new THREE.CapsuleGeometry(1, 1, 4, 10),
  cone: new THREE.ConeGeometry(1, 1, 14),
  torus: new THREE.TorusGeometry(1, 0.28, 8, 20),
  cylinder: new THREE.CylinderGeometry(1, 1, 1, 14),
  box: new THREE.BoxGeometry(1, 1, 1),
};

function part(geometry, material, pos, scale, parent) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...pos);
  if (typeof scale === "number") m.scale.setScalar(scale);
  else m.scale.set(...scale);
  parent.add(m);
  return m;
}

function pivot(pos, parent) {
  const g = new THREE.Group();
  g.position.set(...pos);
  parent.add(g);
  return g;
}

// Coat colors: base plus two shop variants per animal.
export const COATS = {
  rabbit: { base: ["#ffffff", "#ffd3dc"], alt1: ["#f4d8b8", "#ffd3dc"], alt2: ["#c8d6ff", "#ffe0f0"] },
  lion: { base: ["#f6b938", "#b8611f"], alt1: ["#ffe08a", "#ff8a3d"], alt2: ["#f2f2f2", "#d8a0ff"] },
  cheetah: { base: ["#f4c34f", "#4a3420"], alt1: ["#ffe9b0", "#7a5bd6"], alt2: ["#ffb3c8", "#7a2850"] },
  dog: { base: ["#e9b06c", "#7a4c2a"], alt1: ["#f7f2ea", "#3a3a3a"], alt2: ["#a36a44", "#f0d8b8"] },
  cat: { base: ["#b8bcc4", "#6b707a"], alt1: ["#f3a35c", "#c46a2a"], alt2: ["#3d3d46", "#ffffff"] },
  squirrel: { base: ["#c9773b", "#f5dfb8"], alt1: ["#8f8f99", "#f0f0f0"], alt2: ["#e8a3d8", "#fff0fa"] },
};

const ACCENT = { rabbit: "#e8433f", lion: "#d8352e", cheetah: "#2f6fd6", dog: "#8a4fd0", cat: "#3fa64a", squirrel: "#f0c419" };

export function createAnimalModel(animal, look = {}) {
  const coat = (COATS[animal] || COATS.rabbit)[look.color || "base"] || COATS[animal].base;
  const [furColor, markColor] = coat;
  const accent = ACCENT[animal] || "#e8433f";
  const root = new THREE.Group();
  const body = pivot([0, 0, 0], root);
  const m = { animal, root, body, ears: [], legs: [], tail: [], phase: Math.random() * 6, squash: 0, earVel: [0, 0], earAng: [0, 0], blink: 2 + Math.random() * 3, spin: 0 };

  let furMat = mat(furColor);
  if (animal === "cheetah") furMat = mat("#ffffff", furTexture("spots", furColor, markColor));
  if (animal === "cat") furMat = mat("#ffffff", furTexture("stripes", furColor, markColor));
  const light = animal === "lion" ? "#ffe7a8" : animal === "squirrel" ? markColor : animal === "rabbit" ? "#ffffff" : "#fff5e6";
  const lightMat = mat(light);
  const dark = mat("#2b2230");
  const white = mat("#ffffff");
  const pink = mat("#ff9fb4");

  // Body.
  const slim = animal === "cheetah" ? 0.88 : 1;
  m.torso = part(geo.sphere, furMat, [0, 0.47, 0.03], [0.36 * slim, 0.33, 0.44], body);
  part(geo.sphere, lightMat, [0, 0.42, -0.2], [0.24 * slim, 0.24, 0.2], body);

  // Head.
  const head = pivot([0, 0.86, -0.2], body);
  m.head = head;
  part(geo.sphere, furMat, [0, 0, 0], [0.37, 0.34, 0.34], head);
  part(geo.sphere, lightMat, [0, -0.1, -0.24], [0.19, 0.13, 0.13], head);
  const noseColor = animal === "rabbit" || animal === "cat" ? "#ff7f9e" : "#2b2230";
  part(geo.sphere, mat(noseColor), [0, -0.04, -0.37], [0.055, 0.042, 0.04], head);
  m.mouth = part(geo.sphere, mat("#7a2a3a"), [0, -0.17, -0.31], [0.07, 0.025, 0.04], head);
  // Eyes: big and shiny.
  m.eyes = [];
  const iris = animal === "cat" ? "#3fae4a" : animal === "cheetah" ? "#8a5a1a" : "#2b2230";
  for (const side of [-1, 1]) {
    const eye = pivot([side * 0.15, 0.04, -0.27], head);
    part(geo.sphere, white, [0, 0, 0], [0.1, 0.11, 0.06], eye);
    part(geo.sphere, mat(iris), [0, -0.005, -0.04], [0.07, 0.08, 0.04], eye);
    part(geo.sphere, dark, [0, -0.005, -0.06], [0.042, 0.05, 0.03], eye);
    part(geo.sphereLow, white, [side * -0.02, 0.03, -0.085], [0.022, 0.024, 0.01], eye);
    m.eyes.push(eye);
  }
  m.cheeks = [-1, 1].map((side) => part(geo.sphereLow, pink, [side * 0.24, -0.1, -0.2], [0.07, 0.04, 0.03], head));

  // Ears and animal-specific details.
  if (animal === "rabbit") {
    for (const side of [-1, 1]) {
      const ear = pivot([side * 0.13, 0.26, 0.02], head);
      part(geo.capsule, furMat, [0, 0.27, 0], [0.085, 0.36, 0.05], ear);
      part(geo.capsule, pink, [0, 0.27, -0.03], [0.05, 0.3, 0.02], ear);
      ear.rotation.z = -side * 0.18;
      m.ears.push(ear);
    }
    const tail = pivot([0, 0.5, 0.46], body);
    part(geo.sphereLow, white, [0, 0, 0], 0.13, tail);
    m.tail.push(tail);
    goggles(head, mat("#e8433f"), mat("#9fe0ff"));
  } else if (animal === "lion") {
    const mane = mat(markColor);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      part(geo.sphereLow, mane, [Math.cos(a) * 0.36, Math.sin(a) * 0.33 + 0.02, 0.08], [0.17, 0.17, 0.14], head);
    }
    part(geo.sphere, mane, [0, 0.05, 0.16], [0.38, 0.36, 0.2], head);
    for (const side of [-1, 1]) {
      const ear = pivot([side * 0.24, 0.27, -0.02], head);
      part(geo.sphereLow, furMat, [0, 0, 0], [0.1, 0.1, 0.06], ear);
      m.ears.push(ear);
    }
    m.mouth.scale.set(0.11, 0.03, 0.05);
    const tail = pivot([0, 0.45, 0.44], body);
    part(geo.cylinder, furMat, [0, 0, 0.2], [0.035, 0.42, 0.035], tail).rotation.x = Math.PI / 2;
    part(geo.sphereLow, mane, [0, 0, 0.42], 0.09, tail);
    tail.rotation.x = 0.6;
    m.tail.push(tail);
    // Cape.
    const cape = part(geo.box, mat(accent), [0, 0.62, 0.26], [0.5, 0.04, 0.4], body);
    cape.rotation.x = -0.5;
    m.cape = cape;
  } else if (animal === "cheetah") {
    for (const side of [-1, 1]) {
      const ear = pivot([side * 0.22, 0.27, 0], head);
      part(geo.sphereLow, furMat, [0, 0, 0], [0.09, 0.09, 0.05], ear);
      part(geo.sphereLow, dark, [0, 0, -0.03], [0.05, 0.05, 0.02], ear);
      m.ears.push(ear);
    }
    for (const side of [-1, 1]) {
      const line = part(geo.capsule, dark, [side * 0.12, -0.08, -0.29], [0.012, 0.07, 0.012], head);
      line.rotation.z = side * 0.25;
    }
    const tail = pivot([0, 0.5, 0.44], body);
    for (let i = 0; i < 5; i++) {
      part(geo.sphereLow, i % 2 ? dark : furMat, [0, i * 0.02, 0.08 + i * 0.1], 0.06 - i * 0.004, tail);
    }
    tail.rotation.x = 0.35;
    m.tail.push(tail);
    goggles(head, mat("#2f6fd6"), mat("#bfe9ff"));
  } else if (animal === "dog") {
    const earMat = mat(markColor);
    for (const side of [-1, 1]) {
      const ear = pivot([side * 0.3, 0.12, 0.02], head);
      part(geo.sphere, earMat, [side * 0.03, -0.15, 0], [0.09, 0.2, 0.12], ear);
      ear.rotation.z = side * 0.2;
      m.ears.push(ear);
    }
    part(geo.sphereLow, earMat, [0.16, 0.1, -0.22], [0.1, 0.09, 0.05], head);
    const tail = pivot([0, 0.55, 0.42], body);
    part(geo.capsule, furMat, [0, 0.14, 0.05], [0.055, 0.16, 0.055], tail).rotation.x = 0.5;
    m.tail.push(tail);
  } else if (animal === "cat") {
    for (const side of [-1, 1]) {
      const ear = pivot([side * 0.2, 0.27, 0.02], head);
      part(geo.cone, furMat, [0, 0.08, 0], [0.11, 0.2, 0.08], ear);
      part(geo.cone, pink, [0, 0.07, -0.03], [0.06, 0.13, 0.03], ear);
      ear.rotation.z = -side * 0.2;
      m.ears.push(ear);
    }
    for (const side of [-1, 1]) {
      for (const dy of [-0.06, -0.12]) {
        const w = part(geo.cylinder, white, [side * 0.27, dy, -0.25], [0.006, 0.18, 0.006], head);
        w.rotation.z = Math.PI / 2 + side * dy * 1.5;
      }
    }
    let parent = body;
    let pos = [0, 0.48, 0.44];
    for (let i = 0; i < 5; i++) {
      const seg = pivot(pos, parent);
      part(geo.sphereLow, i === 4 ? mat(markColor) : furMat, [0, 0.07, 0.03], [0.065, 0.1, 0.065], seg);
      seg.rotation.x = 0.35;
      m.tail.push(seg);
      parent = seg;
      pos = [0, 0.13, 0.03];
    }
  } else if (animal === "squirrel") {
    for (const side of [-1, 1]) {
      const ear = pivot([side * 0.2, 0.27, 0.02], head);
      part(geo.sphereLow, furMat, [0, 0.06, 0], [0.08, 0.12, 0.05], ear);
      m.ears.push(ear);
    }
    const tail = pivot([0, 0.45, 0.42], body);
    part(geo.sphere, furMat, [0, 0.35, 0.18], [0.26, 0.42, 0.24], tail);
    part(geo.sphere, lightMat, [0, 0.52, 0.12], [0.16, 0.2, 0.16], tail);
    tail.rotation.x = -0.15;
    m.tail.push(tail);
  }

  // Scarf.
  if (animal !== "lion") {
    const scarf = part(geo.torus, mat(accent), [0, 0.68, -0.08], [0.25, 0.25, 0.3], body);
    scarf.rotation.x = Math.PI / 2 - 0.25;
    const tip = part(geo.cone, mat(accent), [0, 0.6, -0.3], [0.12, 0.16, 0.05], body);
    tip.rotation.x = Math.PI;
  }

  // Legs (hip pivots) with round paws.
  const legMat = furMat;
  const pawMat = animal === "cheetah" || animal === "cat" ? mat("#fff7ee") : lightMat;
  for (const [x, z] of [[-0.17, -0.2], [0.17, -0.2], [-0.17, 0.22], [0.17, 0.22]]) {
    const hip = pivot([x * slim, 0.3, z], body);
    part(geo.capsule, legMat, [0, -0.12, 0], [0.085, 0.12, 0.085], hip);
    part(geo.sphereLow, pawMat, [0, -0.25, -0.03], [0.1, 0.07, 0.12], hip);
    m.legs.push(hip);
  }
  // Hat anchor on top of the head.
  m.hatAnchor = pivot([0, 0.3, 0.02], head);
  setHat(m, look.hat);
  root.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });
  return m;
}

function goggles(head, band, lens) {
  const strap = part(geo.torus, band, [0, 0.16, 0], [0.36, 0.36, 0.22], head);
  strap.rotation.x = Math.PI / 2 + 0.35;
  for (const side of [-1, 1]) {
    part(geo.cylinder, lens, [side * 0.12, 0.25, -0.23], [0.08, 0.04, 0.08], head).rotation.x = Math.PI / 2 - 0.5;
    const rim = part(geo.torus, band, [side * 0.12, 0.25, -0.24], [0.085, 0.085, 0.1], head);
    rim.rotation.x = -0.5;
  }
}

// Hats from the shop (and on rivals for variety).
export function setHat(m, hat) {
  const a = m.hatAnchor;
  while (a.children.length) a.remove(a.children[0]);
  if (!hat || hat === "none") return;
  if (hat === "ribbon") {
    const c = mat("#ff4f9a");
    part(geo.cone, c, [-0.11, 0.02, 0], [0.09, 0.16, 0.06], a).rotation.z = Math.PI / 2;
    part(geo.cone, c, [0.11, 0.02, 0], [0.09, 0.16, 0.06], a).rotation.z = -Math.PI / 2;
    part(geo.sphereLow, c, [0, 0.02, 0], 0.05, a);
  } else if (hat === "cap") {
    part(geo.sphere, mat("#3a7bff"), [0, 0, 0], [0.26, 0.15, 0.26], a);
    part(geo.cylinder, mat("#3a7bff"), [0, -0.02, -0.2], [0.18, 0.02, 0.14], a);
    part(geo.sphereLow, mat("#ffffff"), [0, 0.13, 0], 0.035, a);
  } else if (hat === "flower") {
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      part(geo.sphereLow, mat("#ffd23f"), [0.18 + Math.cos(ang) * 0.06, 0.02, Math.sin(ang) * 0.06], [0.05, 0.03, 0.05], a);
    }
    part(geo.sphereLow, mat("#ff7a59"), [0.18, 0.03, 0], 0.035, a);
  } else if (hat === "crown") {
    const gold = mat("#ffcc33");
    part(geo.cylinder, gold, [0, 0.02, 0], [0.16, 0.08, 0.16], a);
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      part(geo.cone, gold, [Math.cos(ang) * 0.14, 0.12, Math.sin(ang) * 0.14], [0.04, 0.1, 0.04], a);
    }
    part(geo.sphereLow, mat("#ff3d6e"), [0, 0.04, -0.16], 0.03, a);
  } else if (hat === "party") {
    part(geo.cone, mat("#9b5bff"), [0, 0.15, 0], [0.12, 0.32, 0.12], a);
    part(geo.sphereLow, mat("#ffd23f"), [0, 0.33, 0], 0.045, a);
  } else if (hat === "glasses") {
    const black = mat("#222222");
    const head = m.head;
    const g = pivot([0, 0.05, -0.33], head);
    for (const side of [-1, 1]) part(geo.cylinder, black, [side * 0.14, 0, 0], [0.09, 0.02, 0.07], g).rotation.x = Math.PI / 2;
    part(geo.box, black, [0, 0.02, 0], [0.1, 0.02, 0.02], g);
    a.add(new THREE.Group());
    m.glasses = g;
  } else if (hat === "tophat") {
    part(geo.cylinder, mat("#2b2230"), [0, 0.13, 0], [0.14, 0.26, 0.14], a);
    part(geo.cylinder, mat("#2b2230"), [0, 0.01, 0], [0.22, 0.02, 0.22], a);
    part(geo.cylinder, mat("#e8433f"), [0, 0.05, 0], [0.145, 0.04, 0.145], a);
  } else if (hat === "leaf") {
    part(geo.sphereLow, mat("#4cbf56"), [0.05, 0.05, 0], [0.16, 0.03, 0.08], a).rotation.z = 0.5;
  }
}

// Per-frame animation from the racer's state. `info` carries extra flags from the renderer.
export function animateAnimal(m, r, dt, time, info = {}) {
  const speed = Math.hypot(r.vx, r.vz);
  const grounded = r.grounded;
  const sleeping = r.state === "sleep";
  const stunned = r.state === "stun";
  const dancing = r.state === "finished" && r.stateTime > 1.2;
  m.phase += dt * (grounded ? Math.min(speed, 15) * 2.4 : 4);
  const amp = grounded ? Math.min(1, speed / 6) : 0;
  const s = Math.sin(m.phase);
  const body = m.body;

  // Squash and stretch.
  if (info.landed) m.squash = Math.min(0.32, 0.08 + Math.abs(info.impact || 0) * 0.018);
  if (info.jumped) m.squash = -0.22;
  m.squash *= Math.exp(-10 * dt);
  const sq = m.squash;
  body.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);

  // Base pose.
  body.position.set(0, grounded ? Math.abs(s) * 0.07 * amp : 0, 0);
  body.rotation.set(0, 0, 0);
  m.head.rotation.set(0, 0, 0);
  let lean = -Math.min(0.28, speed * 0.022);
  if (r.dash > 0) lean = -0.42;

  // Legs.
  const legSwing = r.dash > 0 ? 1.3 : 0.95;
  m.legs.forEach((leg, i) => {
    const front = i < 2;
    const left = i % 2 === 0;
    const sign = front === left ? 1 : -1;
    if (grounded) leg.rotation.x = s * legSwing * amp * sign;
    else if (r.climbing) leg.rotation.x = Math.sin(time * 14 + i * 1.6) * 0.7;
    else leg.rotation.x = front ? (r.vy > 0 ? -0.9 : -0.4) : r.vy > 0 ? 0.8 : 0.3;
    leg.rotation.z = 0;
  });

  if (r.climbing) {
    lean = 1.15;
    body.position.y = 0.25;
  }
  if (r.gliding) {
    lean = -0.2;
    m.legs.forEach((leg, i) => {
      leg.rotation.z = (i % 2 ? -1 : 1) * 1.1;
      leg.rotation.x = 0;
    });
  }
  body.rotation.x = lean;

  // Ears: springy, reacting to vertical speed.
  const earTarget = Math.max(-0.7, Math.min(0.7, -r.vy * 0.06)) + s * 0.12 * amp;
  m.ears.forEach((ear, i) => {
    m.earVel[i] += ((earTarget - m.earAng[i]) * 60 - m.earVel[i] * 7) * dt;
    m.earAng[i] += m.earVel[i] * dt;
    if (m.animal === "dog") ear.rotation.x = m.earAng[i] * 0.8;
    else ear.rotation.x = m.earAng[i];
  });

  // Tail.
  m.tail.forEach((seg, i) => {
    if (m.animal === "dog") seg.rotation.z = Math.sin(time * 16) * 0.7;
    else if (m.animal === "cat") seg.rotation.y = Math.sin(time * 3 + i * 0.6) * 0.25;
    else if (m.animal === "squirrel") seg.rotation.x = -0.15 + Math.sin(time * 4) * 0.08 + (grounded ? 0 : 0.3);
    else seg.rotation.y = Math.sin(time * 6 + i) * 0.2 * (0.3 + amp);
  });

  // Face: blinking, mouth.
  m.blink -= dt;
  let eyeOpen = 1;
  if (m.blink < 0) {
    eyeOpen = 0.12;
    if (m.blink < -0.12) m.blink = 2 + Math.random() * 3;
  }
  let mouthOpen = 0.025;
  if (!grounded && r.vy > 2) mouthOpen = 0.05;
  if (r.chomp > 0) mouthOpen = 0.16;
  if (r.state === "stun") mouthOpen = 0.07;
  const cheek = r.carry > 0 ? 2.2 : 1;
  m.cheeks.forEach((c) => c.scale.set(0.07 * cheek, 0.04 * cheek, 0.03 * cheek));
  if (r.carry > 0) {
    mouthOpen = 0.02;
    m.head.rotation.z = Math.sin(time * 18) * 0.12;
  }

  if (sleeping) {
    // Curled up into a ball, breathing slowly.
    eyeOpen = 0.1;
    mouthOpen = 0.02;
    body.rotation.x = 0;
    body.rotation.z = 1.25;
    body.position.y = 0.15 + Math.sin(time * 3) * 0.02;
    body.scale.set(1 + Math.sin(time * 3) * 0.04, 1, 1);
    m.legs.forEach((leg) => {
      leg.rotation.x = 0.9;
    });
  }
  if (stunned) {
    m.spin += dt * 16;
    body.rotation.x = Math.sin(m.spin) * 0.5;
    body.rotation.z = Math.cos(m.spin * 0.7) * 0.4;
    eyeOpen = 0.3;
  } else {
    m.spin = 0;
  }
  if (dancing) {
    const dance = info.dance || "hop";
    const t = time * 6;
    if (dance === "spin") {
      body.rotation.y = t * 1.3;
      body.position.y = Math.abs(Math.sin(t)) * 0.2;
    } else if (dance === "wave") {
      body.position.y = Math.abs(Math.sin(t)) * 0.12;
      body.rotation.x = 0.35;
      m.legs[0].rotation.x = -2.4 + Math.sin(t * 1.5) * 0.4;
      m.legs[1].rotation.x = -2.4 - Math.sin(t * 1.5) * 0.4;
    } else {
      body.position.y = Math.abs(Math.sin(t)) * 0.4;
      body.rotation.z = Math.sin(t) * 0.25;
      m.legs[0].rotation.x = -2;
      m.legs[1].rotation.x = -2;
    }
    eyeOpen = 0.35;
    mouthOpen = 0.08;
  }
  m.eyes.forEach((e) => e.scale.set(1, eyeOpen, 1));
  m.mouth.scale.y = mouthOpen;
}
