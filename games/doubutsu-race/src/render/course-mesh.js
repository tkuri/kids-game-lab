// Builds the 3D course from the simulation data and keeps moving parts in sync.
import { floorMaterial, surfacePair, isAtlas } from "./surface-textures.js";
import { buildScenery } from "./scenery.js";
import { batchEvents } from "./event-batches.js";
import * as THREE from "three";
import { themeOf, colorFor } from "./palette.js";
import { addBlock, createMerger, mergerGeometry, createBatches, shade, mix } from "./geometry.js";
import { boostTexture, holdTexture, itemBoxTexture, signTexture, bannerTexture, iconTexture, isCachedTexture } from "./textures.js";
import { hazards, trampolines, archFrame } from "./hazard-model.js";
import { ANIMALS } from "../sim/animals.js";
import { buildEventView } from "./event-view.js";

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

function blockColors(theme, s, id) {
  const tiles = surfacePair(s.mat, id);
  const cream = tiles[1] === "sponge";
  const base = new THREE.Color(colorFor(theme, s.mat));
  const soil = tiles[1] === "soil";
  const wall = soil ? new THREE.Color(theme.groundSide) : cream ? new THREE.Color("#ffc78b") : base;
  const trim = tiles[0] === "grass" ? shade(base, 0.86) : cream ? new THREE.Color("#fff6ea") : null;
  return {
    tiles, trim, cream,
    top: tiles[0] === "back" ? new THREE.Color("#fff4cc") : base,
    sideTop: shade(wall, 1.15),
    side: shade(wall, 0.72),
    bottom: shade(wall, 0.5),
  };
}

export function buildCourseView(course, world, quality) {
  const theme = themeOf(course.theme);
  const group = new THREE.Group();
  const view = { group, theme, fade: [], dynamic: [], items: [], hazards: [], boosts: [], bananas: [], spinners: [] };

  // Static blocks: one merged, vertex-colored mesh.
  const merger = createMerger();
  for (const s of world.solids) {
    if (["bouncy", "pudding", "mushroom"].includes(s.mat)) continue;
    if (s.move || s.crumble || s.tilt || s.hidden) continue;
    addBlock(merger, s, blockColors(theme, s, course.theme));
  }
  const staticMesh = new THREE.Mesh(mergerGeometry(merger), floorMaterial());
  staticMesh.receiveShadow = true;
  group.add(staticMesh);

  if (course.theme === "arena") view.arena = arenaTiles(group, world, theme);

  // Moving, crumbling and tilting blocks get their own meshes.
  for (const s of world.solids) {
    if (view.arena && s.crumble) continue;
    if (!(s.move || s.crumble || s.tilt)) continue;
    const m = createMerger();
    const origin = { x: (s.x0 + s.x1) / 2, y: s.y1, z: (s.z0 + s.z1) / 2 };
    addBlock(m, s, blockColors(theme, s, course.theme), origin);
    const mesh = new THREE.Mesh(mergerGeometry(m), floorMaterial());
    mesh.receiveShadow = mesh.castShadow = true;
    mesh.position.set(origin.x, origin.y, -origin.z);
    group.add(mesh);
    view.dynamic.push({ s, mesh, origin });
  }

  climbFaces(group, world);
  slideStripes(group, world);
  boostPads(group, course, view);
  view.animateScenery = buildScenery(group, course, theme, quality);
  itemBoxes(group, world, view);
  const obstacles = new THREE.Group();
  trampolines(group, world.solids);
  hazards(obstacles, world, view);
  obstacles.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = true;
  });
  group.add(obstacles);
  decor(group, course, view);
  view.signs = signs(group, course);
  const events = new THREE.Group();
  group.add(events);
  buildEventView(events, course, world, view);
  view.syncEvents = batchEvents(events, group);
  for (const mesh of [...view.fade, ...view.signs]) {
    mesh.material.transparent = true;
    mesh.material.forceSinglePass = true;
  }
  return view;
}

// Survival has 48 equal moving tiles. Keep their individual warnings in a
// per-instance attribute so both the main pass and the sun draw them together.
function arenaTiles(group, world, theme) {
  const tiles = world.solids.filter(s => s.crumble);
  const first = tiles[0];
  const m = createMerger();
  const origin = { x: (first.x0 + first.x1) / 2, y: first.y1, z: (first.z0 + first.z1) / 2 };
  addBlock(m, first, blockColors(theme, first, "arena"), origin);
  const geometry = mergerGeometry(m);
  const state = new THREE.InstancedBufferAttribute(new Float32Array(tiles.length * 3), 3);
  geometry.setAttribute("tileState", state);
  const mesh = new THREE.InstancedMesh(geometry, floorMaterial(), tiles.length);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  group.add(mesh);
  const matrix = new THREE.Matrix4();
  const base = new THREE.Color(theme[first.mat]);
  const tints = tiles.map(s => {
    const c = new THREE.Color(theme[s.mat]);
    return c.setRGB(c.r / base.r, c.g / base.g, c.b / base.b);
  });
  return (time, reduced) => {
    let count = 0;
    tiles.forEach((s, i) => {
      if (s.state === "gone" && s.dy <= -10) return;
      const x = (s.x0 + s.x1) / 2;
      const z = (s.z0 + s.z1) / 2;
      const warn = s.state === "shake" || s.warn;
      const shake = warn && !reduced ? Math.sin(time * 60) * 0.06 : 0;
      mesh.setMatrixAt(count, matrix.makeTranslation(x + s.dx + shake, s.y1 + s.dy, -z - s.dz));
      mesh.setColorAt(count, tints[i]);
      state.setXYZ(count, x - origin.x, z - origin.z, warn ? 0.86 + (reduced ? 0 : Math.sin(time * 12) * 0.1) : 0);
      count++;
    });
    mesh.count = count;
    state.needsUpdate = true;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  };
}

// Climbable walls get a wall texture with colorful holds and a paw mark.
function climbFaces(group, world) {
  const tex = holdTexture();
  for (const s of world.solids) {
    if (!s.climb) continue;
    const base = s.faceFrom ?? Math.max(0, s.y0);
    const h = s.y1 - base;
    const w = s.x1 - s.x0;
    const t = tex.clone();
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 3)));
    const material = new THREE.MeshLambertMaterial({ map: t, color: "#ffffff" });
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
      stripe.rotation.x = -Math.PI / 2 - angle;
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

function itemBoxes(group, world, view) {
  const geometry = new THREE.BoxGeometry(.9, .9, .9, 6, 6, 6);
  const p = geometry.attributes.position;
  const point = new THREE.Vector3();
  const core = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    point.fromBufferAttribute(p, i);
    core.copy(point).clampScalar(-.299, .299);
    point.sub(core).setLength(.151).add(core);
    p.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  const material = new THREE.MeshBasicMaterial({ map: itemBoxTexture(), transparent: true, opacity: .69, depthWrite: false });
  const question = new THREE.SpriteMaterial({ map: itemBoxTexture(true), depthWrite: false });
  for (const box of world.items) {
    const mesh = new THREE.Mesh(geometry, material);
    const label = new THREE.Sprite(question);
    label.scale.setScalar(1.64);
    label.renderOrder = 2;
    mesh.add(label);
    mesh.position.set(box.x, box.y, -box.z);
    group.add(mesh);
    view.items.push({ box, mesh });
  }
}

function decor(group, course, view) {
  const batches = createBatches();
  const v = (x, y, z) => new THREE.Vector3(x, y, -z);
  const white = lambert("#ffffff");
  const box = new THREE.BoxGeometry();
  for (const d of course.decor) {
    if (d.type === "startArch" || d.type === "goalArch") {
      arch(group, view, d, d.type === "goalArch" ? "ゴール" : "スタート");
    } else if (d.type === "canyon") {
      const rock = lambert("#c2804a");
      batches.add("canyon", box, rock, v(d.x, d.y, d.z), [d.w, 1, d.d]);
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
      rim.position.set(0, 1.3, 0);
      rim.rotation.x = Math.PI / 2;
      barrel.add(rim);
      const bore = new THREE.Mesh(new THREE.CircleGeometry(.84, 24), lambert("#301e39"));
      bore.position.set(0, 1.31, 0);
      bore.rotation.x = -Math.PI / 2;
      barrel.add(bore);
      const band = rim.clone();
      band.position.y = -.69;
      barrel.add(band);
    } else if (d.type === "changeGates") {
      const width = (d.half * 2) / d.order.length;
      d.order.forEach((id, i) => {
        const x = -d.half + width * (i + 0.5);
        const info = ANIMALS[id];
        const color = new THREE.Color(info.accent);
        for (const side of [-1, 1]) {
          batches.add("gatepost", box, white, v(x + side * (width / 2 - 0.15), 1.6, d.z), [0.25, 3.2, 0.25], 0, color);
        }
        const icon = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: iconTexture(info.icon, "#ffffff"), transparent: true }));
        icon.position.set(x, 3.6, -d.z + .18);
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(.76, .1, 6, 20), lambert("#ffbf26"));
        hoop.position.copy(icon.position);
        group.add(hoop);
        group.add(icon);
        batches.add("gatetop", box, white, v(x, 3.1, d.z), [width - 0.2, 0.3, 0.3], 0, color);
      });
    } else if (d.type === "trophyShelf") {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(10, 2, 1.2), lambert("#b07a48"));
      shelf.position.set(d.x, 1, -d.z);
      group.add(shelf);
      group.userData.trophyShelf = d;
    }
  }
  batches.build(group);
}

function arch(group, view, d, text) {
  const frame = archFrame(group, d);
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(17.4, 1.8), new THREE.MeshBasicMaterial({
    map: bannerTexture(text, undefined, 17.4 / 1.8), side: THREE.DoubleSide,
  }));
  banner.position.set(d.x, 5.4, -d.z);
  group.add(banner);
  frame.userData.arch = banner.userData.arch = true;
  view.fade.push(frame, banner);
  for (const side of [-1, 1]) {
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 1.24), new THREE.MeshBasicMaterial({
      map: bannerTexture("", undefined, 1.75), side: THREE.DoubleSide,
    }));
    flag.position.set(d.x + side * 7.58, 6.96, -d.z);
    flag.rotation.z = side * .32;
    group.add(flag);
    flag.userData.arch = true;
    view.fade.push(flag);
  }
}

function signs(group, course) {
  const postMat = lambert("#8a5a35");
  const boards = [];
  const posts = createBatches();
  const pole = new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6);
  for (const sgn of course.signs) {
    posts.add("pole", pole, postMat, new THREE.Vector3(sgn.x, sgn.y + 1.1, -sgn.z));
    const board = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.12), new THREE.MeshBasicMaterial({ map: signTexture(sgn.text, sgn.icon), transparent: true }));
    board.position.set(sgn.x, sgn.y + 2.5, -sgn.z + 0.05);
    group.add(board);
    boards.push(board);
  }
  posts.build(group);
  return boards;
}

// Per-frame update of moving parts.
function fadeAtLens(mesh, distance) {
  const alpha = THREE.MathUtils.smoothstep(distance, 1.6, 5.5);
  mesh.visible = alpha > .01;
  mesh.material.opacity = alpha;
  mesh.material.depthWrite = alpha > .98;
}

export function updateCourseView(view, world, time, reduced, camera, focus, demo) {
  const eye = camera.position;
  for (const mesh of view.fade) {
    const dz = (mesh.userData.courseZ ?? mesh.position.z) - eye.z;
    fadeAtLens(mesh, demo && mesh.userData.arch ? 0 : Math.abs(dz));
  }
  for (const sign of view.signs) {
    const dz = sign.position.z - eye.z;
    const t = dz / (-focus.z - eye.z);
    const offset = Math.abs(sign.position.x - THREE.MathUtils.lerp(eye.x, focus.x, t));
    const between = t > 0 && t < 1 && offset < 2.3;
    fadeAtLens(sign, between ? 2.48 : Math.abs(dz));
    if (Math.abs(dz) > 95) sign.visible = false;
  }
  view.arena?.(time, reduced);
  for (const { s, mesh, origin } of view.dynamic) {
    mesh.visible = s.state !== "gone" || s.dy > -10;
    let shake = 0;
    if ((s.state === "shake" || s.warn) && !reduced) shake = Math.sin(time * 60) * 0.06;
    mesh.position.set(origin.x + s.dx + shake, origin.y + s.dy, -(origin.z + s.dz));
    if (s.tilt) mesh.rotation.z = -s.angle;
    if (s.crumble) {
      const warn = s.state === "shake" || s.warn;
      mesh.material.color.set(warn ? "#ff6060" : "#ffffff");
      mesh.material.emissive.set(warn ? "#ff3232" : "#000000");
      mesh.material.emissiveIntensity = warn ? 0.55 + (reduced ? 0 : Math.sin(time * 12) * 0.12) : 0;
    }
  }
  for (const { box, mesh } of view.items) {
    const hidden = box.respawn > 0;
    const pop = hidden ? Math.max(0, 1 - (4 - box.respawn) * 6) : Math.min(1, mesh.scale.x + 0.08);
    mesh.scale.setScalar(Math.max(0.001, pop));
    mesh.visible = pop > .001 && Math.abs(mesh.position.z - eye.z) < 95;
    const motion = reduced ? 0 : time;
    mesh.rotation.y = motion * 1.1;
    mesh.rotation.x = Math.sin(motion * 1.3) * .16;
    mesh.position.y = box.y + Math.sin(motion * 2.4 + box.x) * 0.12;
  }
  for (const h of view.hazards) h.update(time);
  for (const m of view.boosts) m.map.offset.y = reduced ? 0 : -time * .79;
  view.animateScenery(reduced ? 0 : time, camera);
}

export function disposeCourseView(view) {
  const resources = new Set();
  view.group.traverse((o) => {
    if (o.isInstancedMesh) resources.add(o);
    if (o.geometry) resources.add(o.geometry);
    if (!o.material) return;
    for (const mat of [o.material].flat()) {
      resources.add(mat);
      if (mat.map && !isCachedTexture(mat.map) && !isAtlas(mat.map)) resources.add(mat.map);
    }
  });
  for (const resource of resources) resource.dispose();
}

export { mix };
