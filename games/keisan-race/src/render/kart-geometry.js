import * as THREE from "three";
import { mesh } from "./primitives.js";

export const gold = "#ffbc19";
export const ink = "#321e32";
export const white = "#fffaf3";
export const silver = "#c8d5f2";
export const red = "#ef203b";
export const sides = [-1, 1];

export function group(parent, x = 0, y = 0, z = 0) {
  const obj = new THREE.Group();
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

// Build in local coordinates. Only the finished batches go into the scene.
export function part(parent, geometry, color, x, y, z, finish = "paint") {
  const obj = new THREE.Object3D();
  obj.position.set(x, y, z);
  obj.geometry = geometry;
  obj.tint = new THREE.Color(color);
  obj.finish = finish;
  parent.add(obj);
  return obj;
}

export function oval(parent, color, x, y, z, rx, ry, rz, finish, segments = 10) {
  const obj = part(parent, new THREE.SphereGeometry(1, segments, Math.ceil(segments * 0.54)), color, x, y, z, finish);
  obj.scale.set(rx, ry, rz);
  return obj;
}

// Project the edge rows onto quarter circles, keeping the large faces flat.
export function block(parent, color, x, y, z, w, h, d, radius, finish) {
  const rows = radius < 0.09 ? 3 : 5;
  const geo = new THREE.BoxGeometry(2, 2, rows, rows, rows);
  const half = new THREE.Vector3(w, h, d).multiplyScalar(0.5);
  const r = Math.min(radius, half.x, half.y, half.z);
  const inner = half.clone().subScalar(r);
  const v = new THREE.Vector3();
  const { position, normal } = geo.attributes;
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i);
    const corner = new THREE.Vector3(Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)).multiply(inner);
    for (const axis of ["x", "y", "z"]) {
      v[axis] = Math.sign(v[axis]) * Math.round((Math.abs(v[axis]) * rows - 1) / 2);
    }
    v.normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(r).add(corner);
    position.setXYZ(i, v.x, v.y, v.z);
  }
  return part(parent, geo, color, x, y, z, finish);
}

export function ring(parent, color, x, y, z, radius, width, finish) {
  return part(parent, new THREE.TorusGeometry(radius, width, 6, radius > 0.25 ? 28 : 18), color, x, y, z, finish);
}

export function tube(parent, color, radius, points, finish) {
  const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return part(parent, new THREE.TubeGeometry(path, points.length === 2 ? 1 : points.length * 3, radius, 7), color, 0, 0, 0, finish);
}

export function relief(parent, color, x, y, z, shape, depth, bevel, finish) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: bevel > 0.04 ? 4 : 1, curveSegments: 5,
  });
  geo.translate(0, 0, -depth / 2);
  return part(parent, geo, color, x, y, z, finish);
}

export function star(parent, x, y, z, r, color = gold, finish = "metal") {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    const size = r * (i % 2 ? 0.42 : 0.82);
    const px = Math.sin(a) * size;
    const py = Math.cos(a) * size;
    if (!i) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  shape.closePath();
  return relief(parent, color, x, y, z, shape, r * 0.2, r * 0.083, finish);
}

function surface(finish) {
  const base = { vertexColors: true };
  if (finish === "outline") return new THREE.MeshBasicMaterial({ ...base, side: THREE.BackSide });
  if (finish === "light") return new THREE.MeshBasicMaterial({ ...base, toneMapped: false });
  if (finish === "glass") {
    return new THREE.MeshStandardMaterial({ ...base, transparent: true, opacity: 0.082, depthWrite: false });
  }
  if (finish === "skin") return new THREE.MeshStandardMaterial({ ...base, roughness: 0.66, emissive: "#9b6153" });
  if (finish === "soft") return new THREE.MeshStandardMaterial({ ...base, roughness: 0.68 });
  const metal = finish === "metal";
  return new THREE.MeshPhysicalMaterial({
    ...base, roughness: metal ? 0.21 : 0.235, metalness: metal ? 0.47 : 0.035,
    clearcoat: 0.72, clearcoatRoughness: 0.2, envMapIntensity: 1.08,
  });
}

// Keep indices, transform normals with the inverse transpose and bake linear RGB.
function merge(parts, outline) {
  const count = parts.reduce((sum, obj) => sum + obj.geometry.attributes.position.count, 0);
  const geo = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "color"]) {
    geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  }
  const indices = [];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const edge = new THREE.Color("#39233e");
  const shaded = new THREE.Color();
  let offset = 0;
  for (const obj of parts) {
    const { attributes, index } = obj.geometry;
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(obj.matrixWorld);
    const tint = outline ? edge : obj.tint;
    for (let i = 0; i < attributes.position.count; i++) {
      v.fromBufferAttribute(attributes.position, i).applyMatrix4(obj.matrixWorld);
      n.fromBufferAttribute(attributes.normal, i).applyNormalMatrix(normalMatrix);
      if (outline) v.addScaledVector(n, 0.018);
      v.toArray(geo.attributes.position.array, 3 * (offset + i));
      n.toArray(geo.attributes.normal.array, 3 * (offset + i));
      // Deepen the underside of the paint, even without shadow maps.
      const shade = !outline && obj.finish === "paint" ? 0.857 + 0.155 * n.y : 1;
      shaded.copy(tint).multiplyScalar(shade).toArray(geo.attributes.color.array, 3 * (offset + i));
    }
    const length = index ? index.count : attributes.position.count;
    for (let i = 0; i < length; i++) indices.push(offset + (index ? index.getX(i) : i));
    offset += attributes.position.count;
  }
  geo.setIndex(indices);
  return geo;
}

export function bake(parent, parts) {
  const batches = new Map();
  function collect(key, obj) {
    if (!batches.has(key)) batches.set(key, []);
    batches.get(key).push(obj);
  }
  parts.updateMatrixWorld();
  parts.traverse(obj => {
    if (!obj.geometry) return;
    collect(obj.finish, obj);
    if (obj.outline) collect("outline", obj);
  });
  for (const [key, objects] of batches) {
    const obj = mesh(parent, merge(objects, key === "outline"), surface(key));
    obj.name = key;
    obj.castShadow = key !== "outline" && key !== "glass";
  }
}