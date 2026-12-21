// Shared shapes and helpers for the event models (event-view.js, sky-view.js).
import * as THREE from "three";

export const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
export const glow = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });

export const GEO = {
  ball: new THREE.SphereGeometry(1, 18, 12),
  low: new THREE.SphereGeometry(1, 10, 8),
  dome: new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  box: new THREE.BoxGeometry(1, 1, 1),
  tube: new THREE.CylinderGeometry(1, 1, 1, 16),
  cone: new THREE.ConeGeometry(1, 1, 14),
  gem: new THREE.OctahedronGeometry(1, 0),
  torus: new THREE.TorusGeometry(1, 0.36, 10, 20),
};

// Adds a mesh; positions are in three.js space relative to the parent.
export function add(parent, geometry, material, [x, y, z], scale = 1, rotation = null) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  if (typeof scale === "number") mesh.scale.setScalar(scale);
  else mesh.scale.set(...scale);
  if (rotation) mesh.rotation.set(...rotation);
  parent.add(mesh);
  return mesh;
}
