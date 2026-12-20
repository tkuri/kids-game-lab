import * as THREE from "three";
import { items } from "../data/items.js";
import { toWorld } from "../sim/track.js";
import { box, mesh, sphere, starGeometry, roundBox } from "./primitives.js";
import { painted } from "./decor-batch.js";
import { labelTexture } from "./textures.js";

const rainbow = ["#ff788a", "#ffbd6c", "#ffe878", "#8fe3a2", "#75dcf4", "#b89bec"];

function itemModel(id) {
  const group = new THREE.Group();
  const tint = items.find((item) => item.id === id)?.color || "#bda4ee";
  if (id === "rocket") {
    mesh(group, new THREE.CylinderGeometry(0.35, 0.45, 1.4, 10), tint);
    mesh(group, new THREE.ConeGeometry(0.36, 0.65, 10), "#fff1c0", 0, 1);
    for (const side of [-1, 1]) box(group, 0.22, 0.7, 0.8, tint, side * 0.45, -0.5);
  } else if (id === "banana") {
    const arc = mesh(group, new THREE.TorusGeometry(0.7, 0.19, 6, 14, Math.PI), tint);
    arc.rotation.z = Math.PI;
    box(group, 0.18, 0.3, 0.18, "#85aa69", -0.67, 0.16);
  } else if (id === "ice") {
    mesh(group, new THREE.IcosahedronGeometry(0.75, 1), tint);
    for (const r of [0, Math.PI / 2]) {
      const ring = mesh(group, new THREE.TorusGeometry(0.74, 0.045, 4, 16), "#efffff");
      ring.rotation.y = r;
    }
  } else if (id === "star") {
    mesh(group, starGeometry(0.85, 0.2), tint);
  } else if (id === "warp") {
    mesh(group, new THREE.TorusGeometry(0.75, 0.17, 8, 24), tint);
    sphere(group, 0.18, "#fff6cb", 0.75, 0);
  } else if (id === "magnet") {
    mesh(group, new THREE.TorusGeometry(0.6, 0.18, 8, 16, Math.PI), tint);
    for (const side of [-1, 1]) box(group, 0.35, 0.5, 0.35, "#fff4ce", side * 0.6, -0.18);
  } else if (id === "smoke") {
    for (let i = 0; i < 4; i++) sphere(group, 0.5, rainbow[(i + 3) % 6], Math.sin(i * 2) * 0.5, Math.cos(i * 2) * 0.3);
  } else if (id === "shield") {
    const bubble = sphere(group, 0.75, new THREE.MeshStandardMaterial({ color: tint, transparent: true, opacity: 0.5, roughness: 0.15 }));
    mesh(bubble, starGeometry(0.4), "#e8fff8", 0, 0, 0.72);
  } else if (id === "lightning") {
    const shape = new THREE.Shape();
    for (const [i, [x, y]] of [[0.15, 1], [-0.6, -0.1], [-0.1, 0], [-0.25, -1], [0.6, 0.25], [0.1, 0.1]].entries()) {
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    mesh(group, new THREE.ExtrudeGeometry(shape, { depth: 0.15, bevelEnabled: false }), tint);
  } else {
    const balloon = sphere(group, 0.65, tint);
    balloon.scale.y = 1.25;
    box(group, 0.06, 0.6, 0.06, "#fff3d4", 0, -1);
  }
  return group;
}

function presentModel() {
  const group = new THREE.Group();
  const crystal = roundBox(1.74, 1.74, 2, 0.15);
  const vertices = crystal.attributes.position;
  const colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < vertices.count; i++) {
    const hue = 0.55 + vertices.getX(i) * 0.2 + vertices.getY(i) * 0.27 + vertices.getZ(i) * 0.12;
    color.setHSL(hue, 0.98, 0.57, THREE.SRGBColorSpace);
    colors.push(color.r, color.g, color.b);
  }
  crystal.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  mesh(group, crystal, new THREE.MeshStandardMaterial({
    vertexColors: true, transparent: true, opacity: 0.79, roughness: 0.13,
    depthWrite: false, emissive: "#251344",
  }));
  const ribbon = new THREE.Group();
  box(ribbon, 0.27, 2.09, 2.08, "#ffda39");
  box(ribbon, 2.08, 2.08, 0.27, "#ffbc22");
  for (const side of [-1, 1]) {
    const bow = mesh(ribbon, new THREE.TorusGeometry(0.36, 0.1, 6, 16), "#ffda39", side * 0.33, 1.32);
    bow.scale.y = 0.69;
    bow.rotation.z = side * 0.46;
  }
  painted(group, ribbon, null, { roughness: 0.21, metalness: 0.33, emissive: "#8d4600" });
  const spark = new THREE.Group();
  for (const angle of [0, Math.PI / 2]) {
    const ray = mesh(spark, new THREE.OctahedronGeometry(1), "#ffffff");
    ray.scale.set(0.075, 0.39, 0.075);
    ray.rotation.z = angle;
  }
  const glint = painted(group, spark, null, { emissive: "#fffce2" });
  glint.position.set(0.87, 0.84, 1.04);
  group.userData.glint = glint;
  return group;
}

function bridgeModel(track, fork) {
  const root = new THREE.Group();
  for (let color = 0; color < rainbow.length; color++) {
    const vertices = [];
    const indices = [];
    for (let i = 0; i <= 48; i++) {
      const t = i / 48;
      for (const side of [0, 1]) {
        const p = toWorld(track, fork.from + t * (fork.to - fork.from), (color + side - 3) * 1.15);
        vertices.push(p.x, p.y + Math.sin(Math.PI * t) ** 2 * 5.5 + 0.02, p.z);
      }
      if (i) {
        const a = (i - 1) * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    mesh(root, geometry, new THREE.MeshStandardMaterial({ color: rainbow[color], side: THREE.DoubleSide, transparent: true, opacity: 0.86 }));
  }
  return root;
}

export function createRaceFeatures(scene, track, reduced) {
  const boxes = track.itemBoxes.map((value) => {
    const group = presentModel();
    scene.add(group);
    return { group, value };
  });
  const gates = track.forks.map((fork) => {
    // Overhead gantry: answer boards hang above each lane so they never block the road.
    const center = toWorld(track, fork.from - 4);
    const gantry = new THREE.Group();
    gantry.position.set(center.x, center.y, center.z);
    gantry.rotation.y = center.yaw + Math.PI;
    scene.add(gantry);
    for (const side of [-1, 1]) {
      box(gantry, 0.7, 10, 0.7, "#fff2cf", side * 14.5, 5);
      box(gantry, 1.4, 0.6, 1.4, "#ff6f7d", side * 14.5, 0.3);
    }
    box(gantry, 30, 0.8, 0.8, "#ff6f7d", 0, 9.6);
    for (let i = 0; i < 7; i++) {
      sphere(gantry, 0.32, rainbow[i % rainbow.length], (i - 3) * 4.2, 10.2);
    }
    const signs = [-1, 1].map((side) => {
      // The gantry is turned to face drivers, so local -x is the driver's left (choice 0).
      const x = side * 6.5;
      box(gantry, 0.18, 1.2, 0.18, "#f4dfb4", x - 2, 8.6);
      box(gantry, 0.18, 1.2, 0.18, "#f4dfb4", x + 2, 8.6);
      box(gantry, 5.8, 2.8, 0.3, "#fff0bf", x, 6.9);
      return mesh(gantry, new THREE.PlaneGeometry(5.4, 2.4), new THREE.MeshBasicMaterial({ map: labelTexture("？", "#fff0bf", "#244b65"), toneMapped: false }), x, 6.9, 0.17);
    });
    const p = toWorld(track, fork.from - 12);
    const divider = box(scene, 0.6, 0.55, 22, "#ffe3ac", p.x, p.y + 0.3, p.z);
    divider.rotation.y = p.yaw;
    const bridge = bridgeModel(track, fork);
    scene.add(bridge);
    return { fork, signs, bridge, gantry, key: "" };
  });
  const held = Array.from({ length: 8 }, () => {
    const root = new THREE.Group();
    const models = Object.fromEntries(items.map((item) => {
      const model = itemModel(item.id);
      root.add(model);
      return [item.id, model];
    }));
    const bubble = sphere(root, 2.8, new THREE.MeshStandardMaterial({ color: "#8af0ed", transparent: true, opacity: 0.23, roughness: 0.1, depthWrite: false }));
    const stars = Array.from({ length: 5 }, () => mesh(root, starGeometry(0.26), "#ffe888"));
    const drops = Array.from({ length: 2 }, () => mesh(root, new THREE.CylinderGeometry(0.44, 0.44, 0.13, 14), "#ffce42"));
    scene.add(root);
    return { root, models, bubble, stars, drops };
  });
  const hazardModels = new Map();
  return {
    update(race) {
      const player = race.karts[0];
      boxes.forEach(({ group, value }, i) => {
        const p = toWorld(track, value.s, value.d);
        group.position.set(p.x, p.y + 1.65 + (reduced ? 0 : Math.sin(race.clock * 2 + i) * 0.25), p.z);
        group.rotation.y = reduced ? 0.4 : race.clock + i;
        group.userData.glint.scale.setScalar(reduced ? 1 : 0.78 + Math.sin(race.clock * 4 + i) * 0.55);
        group.visible = Boolean(race.boxes[i]) && !race.boxes[i].cooldown;
      });
      for (const gate of gates) {
        // Answer boards only belong to calculation races.
        gate.gantry.visible = race.mode === "keisan";
        const problem = player.math.active;
        const text = problem?.fork.id === gate.fork.id ? problem.choices : ["？", "？"];
        const key = text.join(":");
        if (key !== gate.key) {
          gate.signs.forEach((face, i) => {
            face.material.map.dispose();
            face.material.map = labelTexture(text[i], "#fff0bf", "#162344", true);
            face.material.needsUpdate = true;
          });
          gate.key = key;
        }
        // Every racer who answered correctly is shown crossing on the rainbow.
        gate.bridge.visible = race.karts.some((kart) => kart.bridge?.fork.id === gate.fork.id);
      }
      held.forEach((value, id) => {
        const kart = race.karts[id];
        value.root.visible = Boolean(kart);
        if (!kart) return;
        value.root.position.set(kart.x, kart.y + 1.5, kart.z);
        for (const [name, model] of Object.entries(value.models)) {
          model.visible = kart.item === name || (name === "lightning" && kart.lightning > 0);
          model.position.y = 3.1;
          model.rotation.y = reduced ? 0 : race.clock;
        }
        value.bubble.visible = kart.shield > 0 || kart.star > 0;
        value.bubble.material.color.set(kart.star > 0 ? rainbow[reduced ? 2 : Math.floor(race.clock * 3) % 6] : "#8af0ed");
        value.stars.forEach((star, i) => {
          star.visible = kart.stun > 0 || kart.star > 0 || Boolean(kart.bridge);
          const angle = i / 5 * Math.PI * 2 + (reduced ? 0 : race.clock * 3);
          star.position.set(Math.cos(angle) * 2.3, 1.7 + Math.sin(angle * 2) * 0.4, Math.sin(angle) * 2.3);
        });
        value.drops.forEach((coin, i) => {
          const t = 1 - kart.hitFlash / 1.2;
          coin.visible = kart.hitFlash > 0 && i < kart.lostCoins;
          coin.position.set((i === 0 ? -1 : 1) * (1 + t * 3), Math.sin(t * Math.PI) * 2 - 0.6, -t * 3);
          coin.rotation.set(Math.PI / 2, reduced ? 0 : t * 8, 0);
        });
      });
      for (const hazard of race.hazards) {
        if (!hazardModels.has(hazard.id)) {
          const model = itemModel(hazard.kind);
          hazardModels.set(hazard.id, model);
          scene.add(model);
        }
        const model = hazardModels.get(hazard.id);
        model.position.set(hazard.x, hazard.y + 0.35, hazard.z);
        model.rotation.y = hazard.yaw;
        if (hazard.kind === "ice" && !reduced) model.rotation.x = race.clock * 8;
      }
      for (const [id, model] of hazardModels) {
        if (race.hazards.some((hazard) => hazard.id === id)) continue;
        scene.remove(model);
        model.traverse((child) => child.geometry?.dispose());
        hazardModels.delete(id);
      }
    },
  };
}
