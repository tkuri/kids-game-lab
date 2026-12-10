// Low-level mesh helpers: merged vertex-colored boxes/ramps and instanced decoration batches.
// Simulation coordinates are (x, y, z) with +z forward; Three.js uses (x, y, -z),
// so the camera can look down -Z with +x on the right of the screen.
import * as THREE from "three";

export const toThree = (x, y, z) => new THREE.Vector3(x, y, -z);

export function createMerger() {
  return { positions: [], normals: [], colors: [], indices: [] };
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpN = new THREE.Vector3();

function quad(m, a, b, c, d, ca, cb, cc, cd) {
  const base = m.positions.length / 3;
  tmpA.subVectors(b, a);
  tmpB.subVectors(d, a);
  tmpN.crossVectors(tmpA, tmpB).normalize();
  for (const [p, col] of [[a, ca], [b, cb], [c, cc], [d, cd]]) {
    m.positions.push(p.x, p.y, p.z);
    m.normals.push(tmpN.x, tmpN.y, tmpN.z);
    m.colors.push(col.r, col.g, col.b);
  }
  m.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

// Adds a block (or a ramp when ya != yb) in simulation coordinates.
// top/side are THREE.Color; sides fade from `sideTop` to `side` going down.
export function addBlock(m, s, colors, origin = { x: 0, y: 0, z: 0 }) {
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
  quad(m, t00, t10, t11, t01, top, top, top, top);
  quad(m, b01, b11, b10, b00, bottom, bottom, bottom, bottom);
  quad(m, b00, b10, t10, t00, side, side, sideTop, sideTop);
  quad(m, b11, b01, t01, t11, side, side, sideTop, sideTop);
  quad(m, b10, b11, t11, t10, side, side, sideTop, sideTop);
  quad(m, b01, b00, t00, t01, side, side, sideTop, sideTop);
}

export function mergerGeometry(m) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(m.colors, 3));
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
    build(group) {
      for (const { geometry, material, items } of parts.values()) {
        const mesh = new THREE.InstancedMesh(geometry, material, items.length);
        items.forEach((item, i) => {
          mesh.setMatrixAt(i, item.m);
          if (item.color) mesh.setColorAt(i, item.color);
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.frustumCulled = false;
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
