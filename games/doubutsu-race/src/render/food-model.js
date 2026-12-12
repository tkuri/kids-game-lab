// Little dishes for the eating contest: donut, rice ball, watermelon and cake.
import * as THREE from "three";

const lambert = (color) => new THREE.MeshLambertMaterial({ color });
const geo = {
  torus: new THREE.TorusGeometry(1, 0.36, 8, 16),
  cone: new THREE.ConeGeometry(1, 1, 12),
  box: new THREE.BoxGeometry(1, 1, 1),
  dome: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  tube: new THREE.CylinderGeometry(1, 1, 1, 14),
  ball: new THREE.SphereGeometry(1, 10, 8),
};
const paint = {
  dough: lambert("#e9a95c"),
  icing: lambert("#ff8fc7"),
  rice: lambert("#ffffff"),
  nori: lambert("#2b2230"),
  melon: lambert("#ff5a5a"),
  rind: lambert("#3cae5a"),
  cream: lambert("#fff1d6"),
  berry: lambert("#ff3d5a"),
};

function add(parent, geometry, material, [x, y, z], [sx, sy, sz], rotX = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.rotation.x = rotX;
  parent.add(mesh);
}

export function createFood(i) {
  const root = new THREE.Group();
  const kind = i % 4;
  if (kind === 0) {
    add(root, geo.torus, paint.dough, [0, 0.12, 0], [0.2, 0.2, 0.24], Math.PI / 2);
    add(root, geo.torus, paint.icing, [0, 0.17, 0], [0.2, 0.2, 0.18], Math.PI / 2);
  } else if (kind === 1) {
    add(root, geo.cone, paint.rice, [0, 0.2, 0], [0.28, 0.42, 0.2]);
    add(root, geo.box, paint.nori, [0, 0.1, 0.1], [0.2, 0.2, 0.18]);
  } else if (kind === 2) {
    add(root, geo.dome, paint.melon, [0, 0.05, 0], [0.3, 0.3, 0.12]);
    add(root, geo.box, paint.rind, [0, 0.04, 0], [0.62, 0.08, 0.26]);
  } else {
    add(root, geo.tube, paint.cream, [0, 0.14, 0], [0.24, 0.28, 0.24]);
    add(root, geo.ball, paint.berry, [0, 0.34, 0], [0.09, 0.09, 0.09]);
  }
  return root;
}
