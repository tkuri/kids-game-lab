import * as THREE from "three";
import { instances, mesh } from "./primitives.js";

// Bake a small, multi-colour model once, then repeat the whole model per instance.
// Only the resulting mesh is uploaded and owned by the course.
export function bake(model) {
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  const v = new THREE.Vector3();
  const tint = new THREE.Color();
  model.updateMatrixWorld(true);
  model.traverse(part => {
    if (!part.isMesh) return;
    const { position, normal, color } = part.geometry.attributes;
    const transform = new THREE.Matrix3().getNormalMatrix(part.matrixWorld);
    const start = positions.length / 3;
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(part.matrixWorld);
      positions.push(v.x, v.y, v.z);
      v.fromBufferAttribute(normal, i).applyNormalMatrix(transform);
      normals.push(v.x, v.y, v.z);
      tint.copy(part.material.color);
      if (color) tint.multiply(new THREE.Color().fromBufferAttribute(color, i));
      colors.push(tint.r, tint.g, tint.b);
    }
    const index = part.geometry.index;
    for (let i = 0; i < (index?.count ?? position.count); i++) {
      indices.push(start + (index ? index.getX(i) : i));
    }
  });
  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries({ position: positions, normal: normals, color: colors })) {
    geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  }
  geometry.setIndex(indices);
  return geometry;
}

export function painted(scene, model, placements, options = {}) {
  const surface = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, ...options });
  return placements ? instances(scene, bake(model), surface, placements) : mesh(scene, bake(model), surface);
}

export function shade(geometry, bottom, top, amount) {
  const a = new THREE.Color(bottom);
  const b = new THREE.Color(top);
  const tint = new THREE.Color();
  const pos = geometry.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    tint.lerpColors(a, b, amount(pos.getY(i)));
    colors.push(tint.r, tint.g, tint.b);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}
