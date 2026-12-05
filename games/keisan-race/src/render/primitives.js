import * as THREE from "three";

const materials = new Map();
export function material(color, roughness = 0.65) {
  const key = `${color}:${roughness}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness }));
  return materials.get(key);
}

// Cached materials are shared between courses and must never be disposed.
export function isSharedMaterial(value) {
  return [...materials.values()].includes(value);
}

// Frees GPU memory of a course that is being replaced.
export function disposeTree(root) {
  root.traverse((child) => {
    child.geometry?.dispose();
    const list = Array.isArray(child.material) ? child.material : child.material ? [child.material] : [];
    for (const value of list) {
      if (isSharedMaterial(value)) continue;
      value.map?.dispose();
      value.dispose();
    }
  });
}

export function mesh(parent, geometry, surface, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, typeof surface === "string" ? material(surface) : surface);
  object.position.set(x, y, z);
  object.castShadow = true;
  object.receiveShadow = true;
  parent.add(object);
  return object;
}

export function box(parent, width, height, depth, color, x = 0, y = 0, z = 0) {
  return mesh(parent, new THREE.BoxGeometry(width, height, depth), color, x, y, z);
}

export function sphere(parent, radius, color, x = 0, y = 0, z = 0) {
  return mesh(parent, new THREE.SphereGeometry(radius, 16, 10), color, x, y, z);
}

export function roundBox(width, height, depth, radius = 0.15) {
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -height / 2;
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + height - radius);
  shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  shape.lineTo(x + radius, y + height);
  shape.quadraticCurveTo(x, y + height, x, y + height - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - radius * 2, bevelEnabled: true, bevelSegments: 2,
    steps: 1, bevelSize: radius, bevelThickness: radius, curveSegments: 4,
  });
  geometry.translate(0, 0, -depth / 2 + radius);
  return geometry;
}

export function starGeometry(radius = 0.3, depth = 0.07) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5 + Math.PI / 2;
    const r = i % 2 ? radius * 0.46 : radius;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (!i) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 1, steps: 1 });
}

export function instances(parent, geometry, color, transforms) {
  const batch = new THREE.InstancedMesh(geometry, typeof color === "string" ? material(color) : color, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach((value, index) => {
    dummy.position.set(value.x, value.y, value.z);
    dummy.rotation.set(value.rx || 0, value.ry || 0, value.rz || 0);
    dummy.scale.set(value.sx ?? 1, value.sy ?? 1, value.sz ?? 1);
    dummy.updateMatrix();
    batch.setMatrixAt(index, dummy.matrix);
  });
  batch.castShadow = true;
  batch.receiveShadow = true;
  parent.add(batch);
  return batch;
}
