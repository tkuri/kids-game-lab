import * as THREE from "three";
import { randomFrom } from "./surface-textures.js";

// A second layer of short highlights crosses the long ripples.
function pattern(kind) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const rand = randomFrom(789);
  const falls = kind === "falls";
  if (kind !== "glints") {
    ctx.fillStyle = falls ? "#65d3ff" : "#ffffff";
    ctx.fillRect(0, 0, 256, 256);
  }
  for (let i = 0; i < 90; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = kind === "sea" ? "#5093ba38" : "#ffffff88";
    ctx.beginPath();
    ctx.ellipse(x, y, falls ? rand() * 6 : rand() * 16, falls ? 8 + rand() * 70 : rand() * 2, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function waterways(group, course, theme, add) {
  const dry = course.theme === "savanna";
  const sea = pattern("sea");
  const light = pattern("glints");
  const fall = pattern("falls");
  const surface = new THREE.MeshBasicMaterial({ color: theme.water, map: sea });
  const glints = new THREE.MeshBasicMaterial({ map: light, transparent: true, opacity: 0.72, depthWrite: false });
  const cascade = new THREE.MeshBasicMaterial({ map: fall, side: THREE.DoubleSide });
  function sheet(mat, x, y, z, w, d, pitch, yaw, scale) {
    const geo = new THREE.PlaneGeometry(w, d);
    const uv = geo.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * w / scale, uv.getY(i) * d / scale);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, -z);
    mesh.rotation.set(pitch, yaw, 0);
    group.add(mesh);
  }
  const pools = course.decor.filter(d => d.type === "water");
  const bottom = Math.min(-7, ...pools.map(d => d.y - 1));
  for (const { x, y, z, w, d } of [...pools, { x: 0, y: bottom, z: course.length / 2, w: 540, d: course.length + 520 }]) {
    sheet(surface, x, y, z, w, d, -Math.PI / 2, 0, 7);
    if (!dry || y !== bottom) sheet(glints, x, y + 0.015, z, w, d, -Math.PI / 2, 0, 10);
    if (y === bottom) continue;
    for (const side of [-1, 1]) {
      for (let i = 0; i < w; i++) {
        add("foam", "#e5ffff", x - w / 2 + i, y + 0.04, z + side * (d / 2 - 0.2), [0.87, 0.12, 0.3 + 0.18 * Math.sin(i)]);
      }
    }
  }
  return {
    waterfall(x, y, z, radius) {
      const h = y - bottom;
      const side = Math.sign(x);
      const bank = x - side * radius * 0.86;
      sheet(cascade, bank, y - h / 2, z - radius * 0.55, radius * 0.63, h, 0, -side * 0.99, 6);
      for (let i = -5; i <= 5; i++) {
        const t = i * radius * 0.065;
        for (const level of [bottom, y]) {
          add("foam", "#f4ffff", bank + t * side * 0.55, level, z - radius * 0.55 + t * 0.84, [1, level === y ? 0.4 : 1.4, 1]);
        }
      }
    },
    update(time) {
      sea.offset.set(time * 0.025, time * 0.043);
      light.offset.set(-time * 0.055, time * 0.02);
      fall.offset.y = time * 0.82;
    },
  };
}
