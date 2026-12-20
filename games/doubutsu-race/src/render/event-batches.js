import * as THREE from "three";

// Keep event-view's animated hierarchy intact. Only batch plain opaque parts.
// Visibility, transforms and team colors can all change during an event.
export function batchEvents(root, group) {
  const sets = new Map();
  root.traverse((part) => {
    const mat = part.material;
    if (!part.isMesh || !mat || mat.transparent || mat.map || mat.vertexColors) return;
    if (!mat.isMeshLambertMaterial && !mat.isMeshBasicMaterial) return;
    if (mat.side !== THREE.FrontSide || (mat.emissive?.getHex() && !mat.emissiveIntensity)) return;
    const key = [part.geometry.id, mat.type, mat.emissive?.getHex(), mat.emissiveIntensity].join(":");
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push(part);
  });
  const batches = [];
  for (const items of sets.values()) {
    if (items.length < 3) continue;
    const first = items[0];
    const material = first.material.clone();
    material.color.set("#ffffff");
    const mesh = new THREE.InstancedMesh(first.geometry, material, items.length);
    mesh.frustumCulled = false;
    for (const part of items) part.layers.disable(0);
    group.add(mesh);
    batches.push({ mesh, items });
  }

  return (camera) => {
    root.updateMatrixWorld();
    for (const { mesh, items } of batches) {
      let count = 0;
      for (const part of items) {
        const z = part.matrixWorld.elements[14];
        if (Math.abs(camera.position.z - z) > camera.far + 32) continue;
        let parent = part;
        while (parent && parent.visible) parent = parent.parent;
        if (parent) continue;
        mesh.setMatrixAt(count, part.matrixWorld);
        mesh.setColorAt(count, part.material.color);
        count++;
      }
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}
