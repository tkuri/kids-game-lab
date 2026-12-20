// Low-level mesh helpers: merged vertex-colored boxes/ramps and instanced decoration batches.
// Simulation coordinates are (x, y, z) with +z forward; Three.js uses (x, y, -z),
// so the camera can look down -Z with +x on the right of the screen.
import { tileIndex } from "./surface-textures.js";
import * as THREE from "three";

export const toThree = (x, y, z) => new THREE.Vector3(x, y, -z);

export function createMerger() {
  return { positions: [], uv: [], tiles: [], normals: [], colors: [], indices: [] };
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpN = new THREE.Vector3();

function quad(m, a, b, c, d, ca, cb, cc, cd, name = "", floor = false) {
  const base = m.positions.length / 3;
  tmpA.subVectors(b, a);
  tmpB.subVectors(d, a);
  tmpN.crossVectors(tmpA, tmpB).normalize();
  for (const [p, col] of [[a, ca], [b, cb], [c, cc], [d, cd]]) {
    const scale = name === "grass" ? 8 : 4;
    const local = floor && ["rings", "paw"].includes(name);
    const belt = name === "forward" || name === "back";
    const u = floor || Math.abs(tmpN.z) > 0.5 ? p.x + m.origin.x : -p.z + m.origin.z;
    const v = floor ? -p.z + m.origin.z : p.y + m.origin.y;
    m.uv.push(local || belt ? (p.x - a.x) / (b.x - a.x) : u / scale);
    m.uv.push(local ? (p.z - a.z) / (d.z - a.z) : v / scale);
    m.tiles.push(tileIndex(name));
    m.positions.push(p.x, p.y, p.z);
    m.normals.push(tmpN.x, tmpN.y, tmpN.z);
    m.colors.push(col.r, col.g, col.b);
  }
  m.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

// Adds a block (or a ramp when ya != yb) in simulation coordinates.
// top/side are THREE.Color; sides fade from `sideTop` to `side` going down.
export function addBlock(m, s, colors, origin = { x: 0, y: 0, z: 0 }) {
  m.origin = origin;
  const X0 = s.x0 - origin.x;
  const X1 = s.x1 - origin.x;
  const Z0 = -s.z1 + origin.z;
  const Z1 = -s.z0 + origin.z;
  const ramp = s.kind === "ramp";
  const yNear = (ramp ? s.ya : s.y1) - origin.y;
  const yFar = (ramp ? s.yb : s.y1) - origin.y;
  const Y0 = (ramp ? Math.min(s.ya, s.yb) - (s.thick ?? 1.2) : s.y0) - origin.y;
  // Near edge (sim z0) is three Z1; far edge (sim z1) is three Z0.
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const t00 = v(X0, yNear, Z1);
  const t10 = v(X1, yNear, Z1);
  const t11 = v(X1, yFar, Z0);
  const t01 = v(X0, yFar, Z0);
  const b00 = v(X0, Y0, Z1);
  const b10 = v(X1, Y0, Z1);
  const b11 = v(X1, Y0, Z0);
  const b01 = v(X0, Y0, Z0);
  const { top, sideTop, side, bottom } = colors;
  quad(m, t00, t10, t11, t01, top, top, top, top, colors.tiles[0], true);
  quad(m, b01, b11, b10, b00, bottom, bottom, bottom, bottom);
  quad(m, b00, b10, t10, t00, side, side, sideTop, sideTop, colors.tiles[1]);
  quad(m, b11, b01, t01, t11, side, side, sideTop, sideTop, colors.tiles[1]);
  quad(m, b10, b11, t11, t10, side, side, sideTop, sideTop, colors.tiles[1]);
  quad(m, b01, b00, t00, t01, side, side, sideTop, sideTop, colors.tiles[1]);

  // Dress vertical faces without changing the playable surface.
  const trim = colors.trim;
  const lip = mix(top, "#fff9ca", 0.38);
  for (const [a, b] of [[t00, t10], [t10, t11], [t11, t01], [t01, t00]]) {
    const dir = b.clone().sub(a);
    const out = v(-dir.z, 0, dir.x).normalize().multiplyScalar(0.009);
    const count = trim ? Math.ceil(dir.length() * 4) : 1;
    let prev = a.clone().add(out);
    let depth = trim ? 0.18 : 0.06;
    for (let i = 1; i <= count; i++) {
      const next = a.clone().lerp(b, i / count).add(out);
      const wave = Math.sin(next.x * 6 + next.z * 5);
      const drop = !trim ? 0.06 : colors.cream ? 0.25 + 0.34 * wave ** 4 : 0.23 + 0.12 * wave;
      const left = prev.clone();
      const right = next.clone();
      left.y = Math.max(Y0, left.y - depth);
      right.y = Math.max(Y0, right.y - drop);
      quad(m, left, right, next, prev, trim || top, trim || top, lip, lip);
      depth = drop;
      prev = next;
    }
  }
  if (X1 - X0 >= 3 && Z1 - Z0 >= 3 && s.mat !== "rail") {
    const stripe = new THREE.Color("#fff8cf");
    for (const x of [X0 + 0.16, X1 - 0.29]) {
      const near = v(x, yNear + 0.014, Z1);
      const far = v(x, yFar + 0.014, Z0);
      const width = v(0.13, 0, 0);
      quad(m, near, near.clone().add(width), far.clone().add(width), far, stripe, stripe, stripe, stripe);
    }
  }
}

export function mergerGeometry(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(m.colors, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(m.uv, 2));
  g.setAttribute("tile", new THREE.Float32BufferAttribute(m.tiles, 1));
  g.setIndex(m.indices);
  g.computeBoundingSphere();
  return g;
}

// Batches of identical decorations drawn with one InstancedMesh each.
export function createBatches() {
  const parts = new Map();
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  return {
    add(key, geometry, material, pos, scale = [1, 1, 1], rotY = 0, color = null, rotX = 0, rotZ = 0) {
      if (!parts.has(key)) parts.set(key, { geometry, material, items: [] });
      euler.set(rotX, rotY, rotZ);
      quat.setFromEuler(euler);
      matrix.compose(pos, quat, new THREE.Vector3(...scale));
      parts.get(key).items.push({ m: matrix.clone(), color });
    },
    build(group, windowed = false) {
      for (const [key, { geometry, material, items }] of parts) {
        const mesh = new THREE.InstancedMesh(geometry, material, items.length);
        if (windowed) items.sort((a, b) => a.m.elements[14] - b.m.elements[14]);
        items.forEach((item, i) => {
          mesh.setMatrixAt(i, item.m);
          if (item.color) mesh.setColorAt(i, item.color);
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.name = key;
        if (windowed) {
          // Copy only when crossing a section. Keep one draw per shape.
          mesh.frustumCulled = false;
          const matrices = mesh.instanceMatrix.array.slice();
          const colors = mesh.instanceColor.array.slice();
          mesh.userData.select = (min, max) => {
            let first = 0;
            while (first < items.length && matrices[first * 16 + 14] < min) first++;
            let end = first;
            while (end < items.length && matrices[end * 16 + 14] <= max) end++;
            mesh.count = end - first;
            mesh.visible = mesh.count > 0;
            mesh.instanceMatrix.array.set(matrices.subarray(first * 16, end * 16));
            mesh.instanceColor.array.set(colors.subarray(first * 3, end * 3));
            mesh.instanceMatrix.needsUpdate = true;
            mesh.instanceColor.needsUpdate = true;
          };
        }
        group.add(mesh);
      }
    },
  };
}

export function shade(color, k) {
  return new THREE.Color(color).multiplyScalar(k);
}

export function mix(a, b, t) {
  return new THREE.Color(a).lerp(new THREE.Color(b), t);
}
