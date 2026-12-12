// Builds the 3D course from the simulation data and keeps moving parts in sync.
import * as THREE from "three";
import { themeOf, colorFor } from "./palette.js";
import { addBlock, createMerger, mergerGeometry, createBatches, shade, mix } from "./geometry.js";
import { boostTexture, holdTexture, itemBoxTexture, signTexture, bannerTexture, iconTexture, waterTexture } from "./textures.js";
import { pendulumHead, spinnerAngle, pusherOffset } from "../sim/hazards.js";
import { ANIMALS } from "../sim/animals.js";
import { buildEventView } from "./event-view.js";

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function blockColors(theme, s) {
  const base = new THREE.Color(colorFor(theme, s.mat));
  const isGround = s.mat === "ground" || s.mat === "disc";
  return {
    top: base,
    sideTop: isGround ? shade(base, 0.82) : shade(base, 0.86),
    side: isGround ? new THREE.Color(theme.groundSide) : shade(base, 0.62),
    bottom: shade(isGround ? new THREE.Color(theme.groundSide) : base, 0.5),
  };
}

export function buildCourseView(course, world, quality) {
  const theme = themeOf(course.theme);
  const group = new THREE.Group();
  const view = { group, theme, dynamic: [], items: [], hazards: [], boosts: [], waters: [], bananas: [], spinners: [] };

  // Static blocks: one merged, vertex-colored mesh.
  const merger = createMerger();
  for (const s of world.solids) {
    if (s.move || s.crumble || s.tilt || s.hidden) continue;
    addBlock(merger, s, blockColors(theme, s));
  }
  const staticMesh = new THREE.Mesh(mergerGeometry(merger), new THREE.MeshLambertMaterial({ vertexColors: true }));
  group.add(staticMesh);

  // Moving, crumbling and tilting blocks get their own meshes.
  for (const s of world.solids) {
    if (!(s.move || s.crumble || s.tilt)) continue;
    const m = createMerger();
    const origin = { x: (s.x0 + s.x1) / 2, y: s.y1, z: (s.z0 + s.z1) / 2 };
    addBlock(m, s, blockColors(theme, s), origin);
    const mesh = new THREE.Mesh(mergerGeometry(m), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.position.set(origin.x, origin.y, -origin.z);
    group.add(mesh);
    view.dynamic.push({ s, mesh, origin });
  }

  climbFaces(group, world, theme);
  slideStripes(group, world);
  boostPads(group, course, view);
  water(group, course, theme, view);
  itemBoxes(group, world, view);
  hazards(group, world, theme, view);
  decor(group, course, theme, quality);
  signs(group, course);
  buildEventView(group, course, world, view);
  return view;
}

// Climbable walls get a wall texture with colorful holds and a paw mark.
function climbFaces(group, world, theme) {
  const tex = holdTexture();
  for (const s of world.solids) {
    if (!s.climb) continue;
    const base = s.faceFrom ?? Math.max(0, s.y0);
    const h = s.y1 - base;
    const w = s.x1 - s.x0;
    const t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 3)));
    const material = new THREE.MeshLambertMaterial({ map: t, color: new THREE.Color(colorFor(theme, s.mat)).lerp(new THREE.Color("#ffffff"), 0.35) });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    front.position.set((s.x0 + s.x1) / 2, base + h / 2, -s.z0 + 0.03);
    group.add(front);
    const depth = s.z1 - s.z0;
    for (const side of [-1, 1]) {
      const t2 = tex.clone();
      t2.needsUpdate = true;
      t2.repeat.set(Math.max(1, Math.round(depth / 3)), Math.max(1, Math.round(h / 3)));
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(depth, h), new THREE.MeshLambertMaterial({ map: t2, color: material.color }));
      plane.rotation.y = side * Math.PI / 2;
      plane.position.set(side < 0 ? s.x0 - 0.03 : s.x1 + 0.03, base + h / 2, -(s.z0 + s.z1) / 2);
      group.add(plane);
    }
  }
}

// White stripes down every slide so the speed reads clearly.
function slideStripes(group, world) {
  const material = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55 });
  for (const s of world.solids) {
    if (s.surface !== "slide") continue;
    const len = Math.hypot(s.z1 - s.z0, s.yb - s.ya);
    const angle = Math.atan2(s.ya - s.yb, s.z1 - s.z0);
    for (const fx of [0.3, 0.7]) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.35, len), material);
      stripe.rotation.order = "YXZ";
      stripe.rotation.x = -Math.PI / 2 + angle;
      stripe.position.set(s.x0 + (s.x1 - s.x0) * fx, (s.ya + s.yb) / 2 + 0.03, -(s.z0 + s.z1) / 2);
      group.add(stripe);
    }
  }
}

function boostPads(group, course, view) {
  const tex = boostTexture();
  for (const t of course.triggers) {
    if (t.type !== "boost") continue;
    const material = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    const w = t.x1 - t.x0;
    const d = t.z1 - t.z0;
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), material);
    pad.rotation.x = -Math.PI / 2;
    // Currents in the water float on the surface; pads on land lie on the floor.
    const y = t.look === "current" ? t.y1 - 0.95 : t.y0 + 0.53;
    pad.position.set((t.x0 + t.x1) / 2, y, -(t.z0 + t.z1) / 2);
    group.add(pad);
    view.boosts.push(material);
  }
  for (const t of course.triggers) {
    if (t.type !== "change") continue;
    const info = ANIMALS[t.animal];
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(t.x1 - t.x0, 2.4), new THREE.MeshBasicMaterial({ color: info.accent, transparent: true, opacity: 0.5 }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set((t.x0 + t.x1) / 2, 0.04, -(t.z0 + t.z1) / 2);
    group.add(pad);
  }
}

function water(group, course, theme, view) {
  for (const d of course.decor) {
    if (d.type !== "water") continue;
    const tex = waterTexture(theme.water).clone();
    tex.needsUpdate = true;
    tex.repeat.set(d.w / 6, d.d / 6);
    const material = new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: 0.92 });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(d.w, d.d), material);
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(d.x, d.y, -d.z);
    group.add(plane);
    view.waters.push(tex);
  }
}

function itemBoxes(group, world, view) {
  const geometry = new THREE.BoxGeometry(0.9, 0.9, 0.9);
  const material = new THREE.MeshLambertMaterial({ map: itemBoxTexture(), transparent: true, opacity: 0.95 });
  for (const box of world.items) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(box.x, box.y, -box.z);
    group.add(mesh);
    view.items.push({ box, mesh });
  }
}

// --- Hazards ---------------------------------------------------------------------

const HAZARD_COLORS = {
  hammer: ["#ff4d4d", "#ffd23f"],
  lollipop: ["#ff7ac8", "#ffffff"],
  bar: ["#ff5a5a", "#ffffff"],
  candy: ["#ff7ac8", "#ffffff"],
  punch: ["#ff4d4d", "#ffd23f"],
  rock: ["#b07a48", "#8a5a35"],
  ball: ["#ff5a5a", "#ffffff"],
  boulder: ["#a8805a", "#8a6440"],
  log: ["#a8693a", "#e2b07a"],
};

function hazards(group, world, theme, view) {
  for (const h of world.hazards) {
    const [c1, c2] = HAZARD_COLORS[h.look] || HAZARD_COLORS.hammer;
    if (h.type === "pendulum") {
      const frame = new THREE.Group();
      const postMat = lambert("#8a5a35");
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, h.y + 0.6, 10), postMat);
        post.position.set(h.x + side * 6.2, (h.y + 0.6) / 2 - 0.3, -h.z);
        frame.add(post);
      }
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 12.6, 10), lambert(c2));
      beam.rotation.z = Math.PI / 2;
      beam.position.set(h.x, h.y + 0.2, -h.z);
      frame.add(beam);
      const arm = new THREE.Group();
      arm.position.set(h.x, h.y, -h.z);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, h.len, 8), lambert(c2));
      rod.position.y = -h.len / 2;
      arm.add(rod);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(h.r * 0.9, h.r * 0.9, h.r * 2.1, 18), lambert(c1));
      head.rotation.z = Math.PI / 2;
      head.position.y = -h.len;
      arm.add(head);
      for (const side of [-1, 1]) {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(h.r * 0.92, h.r * 0.92, 0.18, 18), lambert(c2));
        cap.rotation.z = Math.PI / 2;
        cap.position.set(side * h.r * 1.02, -h.len, 0);
        arm.add(cap);
      }
      frame.add(arm);
      group.add(frame);
      view.hazards.push({ h, update: () => {
        arm.rotation.z = pendulumHead(h).angle;
      } });
    } else if (h.type === "spinner") {
      const spinner = new THREE.Group();
      spinner.position.set(h.x, h.y, -h.z);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 1.1, 16), lambert(c2));
      hub.position.y = 0.55;
      spinner.add(hub);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(h.r, h.r, h.len * 2, 10), lambert(c1));
      bar.rotation.x = Math.PI / 2;
      bar.position.y = h.h;
      spinner.add(bar);
      for (let i = -3; i <= 3; i++) {
        if (i === 0) continue;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(h.r + 0.02, h.r + 0.02, 0.4, 10), lambert(c2));
        band.rotation.x = Math.PI / 2;
        band.position.set(0, h.h, (i / 3.5) * h.len);
        spinner.add(band);
      }
      group.add(spinner);
      view.hazards.push({ h, update: () => {
        // Sim angle a points the bar along (sin a, cos a) in (x, z); three z is mirrored.
        spinner.rotation.y = -spinnerAngle(h);
      } });
    } else if (h.type === "pusher") {
      const piston = new THREE.Group();
      const block = new THREE.Mesh(new THREE.BoxGeometry(1, h.hgt, h.d), lambert(c1));
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), lambert(c2));
      face.scale.set(0.5, h.hgt * 0.55, h.d * 0.45);
      piston.add(block);
      piston.add(face);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(1.4, h.hgt + 0.6, h.d + 0.6), lambert("#8a93a6"));
      housing.position.set(h.x - h.side * 0.7, h.y + (h.hgt + 0.6) / 2, -h.z);
      group.add(housing);
      group.add(piston);
      view.hazards.push({ h, update: () => {
        const out = pusherOffset(h);
        const faceX = h.x + h.side * out;
        const backX = h.x - h.side * 0.5;
        const len = Math.max(0.3, Math.abs(faceX - backX));
        block.scale.x = len;
        piston.position.set((faceX + backX) / 2, h.y + h.hgt / 2, -h.z);
        face.position.x = h.side * len / 2;
      } });
    } else if (h.type === "roller") {
      const pool = [];
      const ballMat = h.log ? lambert(c1) : new THREE.MeshLambertMaterial({ map: ballTexture(c1, c2) });
      const geometry = h.log ? new THREE.CylinderGeometry(h.r, h.r, h.x1 - h.x0 - 0.4, 14) : new THREE.SphereGeometry(h.r, 18, 12);
      const ring = h.log ? new THREE.CylinderGeometry(h.r * 0.75, h.r * 0.75, h.x1 - h.x0 - 0.3, 12) : null;
      for (let i = 0; i < 24; i++) {
        const mesh = new THREE.Mesh(geometry, ballMat);
        if (h.log) {
          mesh.rotation.z = Math.PI / 2;
          const inner = new THREE.Mesh(ring, lambert(c2));
          mesh.add(inner);
        }
        mesh.visible = false;
        group.add(mesh);
        pool.push(mesh);
      }
      view.hazards.push({ h, update: () => {
        pool.forEach((mesh, i) => {
          const ball = h.balls[i];
          mesh.visible = Boolean(ball);
          if (!ball) return;
          mesh.position.set(ball.x, ball.y, -ball.z);
          if (h.log) mesh.rotation.x = -ball.spin;
          else mesh.rotation.x = -ball.spin;
        });
      } });
    }
  }
}

function ballTexture(c1, c2) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext("2d");
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? c2 : c1;
    ctx.fillRect((i * 128) / 6, 0, 128 / 6 + 1, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// --- Decorations ------------------------------------------------------------------

const DECO_GEO = {
  trunk: new THREE.CylinderGeometry(0.25, 0.35, 1, 8),
  crown: new THREE.IcosahedronGeometry(1, 1),
  cone: new THREE.ConeGeometry(1, 1, 10),
  ball: new THREE.SphereGeometry(1, 10, 8),
  flower: new THREE.SphereGeometry(1, 6, 4),
  box: new THREE.BoxGeometry(1, 1, 1),
  stick: new THREE.CylinderGeometry(0.08, 0.08, 1, 6),
  torus: new THREE.TorusGeometry(1, 0.4, 8, 16),
};

function decor(group, course, theme, quality) {
  const batches = createBatches();
  const v = (x, y, z) => new THREE.Vector3(x, y, -z);
  const white = new THREE.MeshLambertMaterial({ color: "#ffffff" });
  const flowerColors = ["#ff6fae", "#ffd23f", "#ffffff", "#8b6cff", "#ff7a59"];
  for (const d of course.decor) {
    const k = d.k ?? 0;
    if (d.type === "side") {
      if (course.theme === "sweets") {
        if (k % 2) {
          batches.add("stick", DECO_GEO.stick, white, v(d.x, 1.6, d.z), [1.6, 3.2, 1.6]);
          batches.add("lolli", DECO_GEO.ball, white, v(d.x, 3.6, d.z), [1.1, 1.1, 0.4], 0, new THREE.Color(flowerColors[k]));
        } else {
          batches.add("donut", DECO_GEO.torus, white, v(d.x, 0.9, d.z), [1, 1, 1], 0.3 * k, new THREE.Color(flowerColors[(k + 1) % 5]));
          batches.add("gum", DECO_GEO.ball, white, v(d.x + 1.5, 0.45, d.z + 1), [0.45, 0.45, 0.45], 0, new THREE.Color(flowerColors[(k + 3) % 5]));
        }
      } else if (course.theme === "savanna") {
        if (k % 3 === 0) {
          batches.add("trunk", DECO_GEO.trunk, lambert("#8a5a35"), v(d.x, 1.5, d.z), [1, 3, 1]);
          batches.add("flatcrown", DECO_GEO.ball, lambert("#6ba83a"), v(d.x, 3.2, d.z), [2.6, 0.6, 2.6]);
        } else {
          batches.add("rock", DECO_GEO.crown, lambert("#c99a63"), v(d.x, 0.5, d.z), [1.1 + (k % 2), 0.9, 1.2], k);
          batches.add("grass", DECO_GEO.cone, lambert("#b8a040"), v(d.x + 1.4, 0.4, d.z - 1), [0.35, 0.8, 0.35]);
        }
      } else {
        const jungle = course.theme === "jungle";
        const height = jungle ? 3.5 + (k % 3) : 2.2 + (k % 3) * 0.5;
        batches.add("trunk", DECO_GEO.trunk, lambert("#8a5a35"), v(d.x, height / 2, d.z), [1, height, 1]);
        const crownColor = jungle ? ["#2f9a46", "#3cb35a", "#1f8a3e"][k % 3] : ["#5cc248", "#7ed957", "#4bb04a"][k % 3];
        batches.add("crown", DECO_GEO.crown, lambert("#ffffff"), v(d.x, height + 0.6, d.z), [1.5, 1.3, 1.5], k, new THREE.Color(crownColor));
        if (quality !== "low") {
          for (let i = 0; i < 3; i++) {
            batches.add("flower", DECO_GEO.flower, lambert("#ffffff"), v(d.x + 1.2 + i * 0.6, 0.18, d.z + (i - 1) * 0.9), [0.2, 0.2, 0.2], 0, new THREE.Color(flowerColors[(k + i) % 5]));
          }
        }
      }
    } else if (d.type === "startArch" || d.type === "goalArch") {
      arch(group, d, d.type === "goalArch" ? "ゴール" : "スタート");
    } else if (d.type === "crowd") {
      for (let i = 0; i < 14; i++) {
        const row = Math.floor(i / 7);
        batches.add("fan", DECO_GEO.ball, white, v(d.x + Math.sign(d.x) * row * 1.2, 0.6 + row * 0.6, d.z - 6 + (i % 7) * 2), [0.5, 0.5, 0.5], 0, new THREE.Color(flowerColors[i % 5]));
      }
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.2), new THREE.MeshBasicMaterial({ map: bannerTexture("", ["#ffffff", "#e8433f"]), side: THREE.DoubleSide }));
      flag.position.set(d.x, 3, -d.z);
      group.add(flag);
    } else if (d.type === "bigTree") {
      const crown = lambert("#3cb35a");
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        batches.add("bigcrown", DECO_GEO.crown, crown, v(d.x + Math.cos(a) * 4, 9.5 + (i % 2), d.z + 10 + Math.sin(a) * 5), [3, 2.4, 3], i);
      }
    } else if (d.type === "canyon") {
      const rock = lambert("#c2804a");
      batches.add("canyon", DECO_GEO.box, rock, v(d.x, d.y, d.z), [d.w, 1, d.d]);
    } else if (d.type === "cannon") {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1, 14), lambert("#5b6578"));
      base.position.set(d.x, 0.5, -d.z);
      group.add(base);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 2.6, 14), lambert("#e8433f"));
      barrel.position.set(d.x, 1.8, -d.z);
      barrel.rotation.x = -0.7;
      barrel.rotation.z = -0.5;
      group.add(barrel);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.18, 8, 16), lambert("#ffd23f"));
      rim.position.set(d.x + 0.5, 2.8, -d.z - 0.7);
      rim.rotation.x = Math.PI / 2 - 0.7;
      group.add(rim);
    } else if (d.type === "changeGates") {
      const width = (d.half * 2) / d.order.length;
      d.order.forEach((id, i) => {
        const x = -d.half + width * (i + 0.5);
        const info = ANIMALS[id];
        const color = new THREE.Color(info.accent);
        for (const side of [-1, 1]) {
          batches.add("gatepost", DECO_GEO.box, white, v(x + side * (width / 2 - 0.15), 1.6, d.z), [0.25, 3.2, 0.25], 0, color);
        }
        const icon = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: iconTexture(info.icon, "#ffffff"), transparent: true }));
        icon.position.set(x, 3.6, -d.z);
        group.add(icon);
        batches.add("gatetop", DECO_GEO.box, white, v(x, 3.1, d.z), [width - 0.2, 0.3, 0.3], 0, color);
      });
    } else if (d.type === "crowdRing") {
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        batches.add("fan", DECO_GEO.ball, white, v(Math.cos(a) * d.r, 1 + (i % 2) * 0.5, d.z + Math.sin(a) * d.r), [0.6, 0.6, 0.6], 0, new THREE.Color(flowerColors[i % 5]));
      }
    } else if (d.type === "trophyShelf") {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(10, 2, 1.2), lambert("#b07a48"));
      shelf.position.set(d.x, 1, -d.z);
      group.add(shelf);
      group.userData.trophyShelf = d;
    }
  }
  scenery(batches, course, theme, quality);
  batches.build(group);
}

// Distant hills, clouds and waterfalls so the course feels big.
function scenery(batches, course, theme, quality) {
  const v = (x, y, z) => new THREE.Vector3(x, y, -z);
  const length = course.length;
  const hill = lambert(theme.far);
  for (let z = -40; z < length + 80; z += 26) {
    for (const side of [-1, 1]) {
      const k = Math.abs(Math.round(z * 3.7)) % 4;
      batches.add("hill", DECO_GEO.ball, hill, v(side * (55 + k * 6), -4, z + k * 5), [18 + k * 3, 12 + k * 4, 16]);
    }
  }
  if (quality !== "low") {
    const cloud = new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 0.35 });
    for (let i = 0; i < Math.floor(length / 22); i++) {
      const x = ((i * 37) % 120) - 60;
      const z = i * 22;
      for (let j = 0; j < 3; j++) {
        batches.add("cloud", DECO_GEO.ball, cloud, v(x + j * 2.6, 26 + (i % 3) * 4 + (j === 1 ? 1 : 0), z + 40), [3 - (j % 2), 2, 2.4]);
      }
    }
  }
}

function arch(group, d, text) {
  const postMat = lambert("#ffffff");
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 6, 12), postMat);
    post.position.set(d.x + side * 8.6, 3, -d.z);
    group.add(post);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), lambert(side < 0 ? "#ff5a5a" : "#4aa3ff"));
    ball.position.set(d.x + side * 8.6, 6.3, -d.z);
    group.add(ball);
  }
  const banner = new THREE.Mesh(new THREE.BoxGeometry(17.4, 1.8, 0.4), [
    lambert("#ffffff"), lambert("#ffffff"), lambert("#ffffff"), lambert("#ffffff"),
    new THREE.MeshBasicMaterial({ map: bannerTexture(text) }),
    new THREE.MeshBasicMaterial({ map: bannerTexture(text) }),
  ]);
  banner.position.set(d.x, 5.4, -d.z);
  group.add(banner);
}

function signs(group, course) {
  const postMat = lambert("#8a5a35");
  for (const sgn of course.signs) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6), postMat);
    post.position.set(sgn.x, sgn.y + 1.1, -sgn.z);
    group.add(post);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.12), new THREE.MeshBasicMaterial({ map: signTexture(sgn.text, sgn.icon), transparent: true }));
    board.position.set(sgn.x, sgn.y + 2.5, -sgn.z + 0.05);
    group.add(board);
  }
}

// Per-frame update of moving parts.
export function updateCourseView(view, world, time, reduced) {
  for (const { s, mesh, origin } of view.dynamic) {
    mesh.visible = s.state !== "gone" || s.dy > -10;
    let shake = 0;
    if ((s.state === "shake" || s.warn) && !reduced) shake = Math.sin(time * 60) * 0.06;
    mesh.position.set(origin.x + s.dx + shake, origin.y + s.dy, -(origin.z + s.dz));
    if (s.tilt) mesh.rotation.z = -s.angle;
    if (s.crumble) {
      const warn = s.state === "shake" || s.warn;
      mesh.material.emissive?.set(warn ? "#ff4d4d" : "#000000");
      if (mesh.material.emissive) mesh.material.emissiveIntensity = warn ? 0.35 + Math.sin(time * 20) * 0.15 : 0;
    }
  }
  for (const { box, mesh } of view.items) {
    const hidden = box.respawn > 0;
    const pop = hidden ? Math.max(0, 1 - (4 - box.respawn) * 6) : Math.min(1, mesh.scale.x + 0.08);
    mesh.scale.setScalar(Math.max(0.001, pop));
    mesh.rotation.y = time * 1.6;
    mesh.rotation.x = Math.sin(time * 1.3) * 0.3;
    mesh.position.y = box.y + Math.sin(time * 2.4 + box.x) * 0.12;
  }
  for (const h of view.hazards) h.update(time);
  for (const m of view.boosts) m.map.offset.y = -time * 1.8;
  for (const t of view.waters) {
    t.offset.x = Math.sin(time * 0.3) * 0.1;
    t.offset.y = time * 0.05;
  }
}

export function disposeCourseView(view) {
  view.group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
}

export { mix };
