import * as THREE from "three";
import { furTexture } from "./textures.js";

const geometryCache = new Map();
const materials = new Map();

// Keep some warm fill even below the chin. The rim fades on dark details.
function plush(map) {
  if (!materials.has(map)) {
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, map });
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
        float edge = 1.0 - max(dot(normal, normalize(vViewPosition)), 0.0);
        vec3 warm = vec3(1., .92, .88);
        outgoingLight = .66 * outgoingLight + .48 * diffuseColor.rgb * warm
          + .32 * edge * edge * sqrt(diffuseColor.rgb) * warm;
        #include <opaque_fragment>
      `);
    };
    materials.set(map, material);
  }
  return materials.get(map);
}

// Bake local transforms and linear colors once per moving joint.
export class Batch {
  position = [];
  normal = [];
  color = [];
  uv = [];
  index = [];

  add(g, tint, pos, scale, rotation = [0, 0, 0], atlas = -1) {
    const offset = this.position.length / 3;
    g.scale(...scale);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation)));
    g.translate(...pos);
    const { position, normal, uv } = g.attributes;
    this.position.push(...position.array);
    this.normal.push(...normal.array);
    const color = new THREE.Color();
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      color.set(typeof tint === "function" ? tint(u, v, i) : tint);
      this.color.push(color.r, color.g, color.b);
      if (atlas < 0) this.uv.push(.5, .5);
      else this.uv.push(u, (atlas + .046 + .908 * v) / 2);
    }
    for (const i of g.index.array) this.index.push(offset + i);
  }

  oval(color, pos, size, rotation, n = 10, taper = 0, atlas = -1) {
    if (n <= 10) n = Math.max(6, n - 2);
    const g = new THREE.SphereGeometry(1, n, Math.ceil(n * .55));
    const p = g.attributes.position;
    if (taper) {
      for (let i = 0; i < p.count; i++) {
        const k = 1 - taper * p.getY(i);
        p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
      }
      g.computeVertexNormals();
      // Average the duplicated meridian.
      const normal = g.attributes.normal;
      for (let i = 0; i < p.count; i += n + 1) {
        const a = new THREE.Vector3().fromBufferAttribute(normal, i);
        a.add(new THREE.Vector3().fromBufferAttribute(normal, i + n)).normalize();
        normal.setXYZ(i, a.x, a.y, a.z);
        normal.setXYZ(i + n, a.x, a.y, a.z);
      }
    }
    this.add(g, color, pos, size, rotation, atlas);
  }

  // Radius profile along a curved centerline, for tufts, tails and folds.
  sweep(color, points, radius, steps = 10, sides = 7, closed = false) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed);
    const g = new THREE.TubeGeometry(path, steps, 1, sides, closed);
    const p = g.attributes.position;
    const length = path.getLength();
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      const center = path.getPointAt(t);
      const tapered = typeof radius === "function";
      const r = tapered ? radius(t) : radius;
      const tangent = path.getTangentAt(t);
      const slope = tapered
        ? (radius(Math.min(1, t + .01)) - radius(Math.max(0, t - .01))) / (.02 * length)
        : 0;
      for (let k = 0; k <= sides; k++) {
        const i = j * (sides + 1) + k;
        const v = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, i);
        // Tilt the normals along tapered tips instead of shading them like cylinders.
        if (tapered) {
          const normal = v.clone().addScaledVector(tangent, -slope).normalize();
          g.attributes.normal.setXYZ(i, normal.x, normal.y, normal.z);
        }
        v.multiplyScalar(r).add(center);
        p.setXYZ(i, v.x, v.y, v.z);
      }
    }
    this.add(g, color, [0, 0, 0], [1, 1, 1]);
  }

  patch(points, y, z) {
    const shape = new THREE.Shape(points.map(([x, dy]) => new THREE.Vector2(x, dy)));
    const g = new THREE.ShapeGeometry(shape);
    g.rotateY(Math.PI);
    this.add(g, "#ffffff", [0, y, z], [1, 1, 1]);
  }

  // Warp a closed ellipsoid so both sides and the rounded hem catch light.
  fabric(color, side) {
    const g = new THREE.SphereGeometry(1, 12, 15);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (1 + p.getY(i)) / 2;
      const across = p.getX(i) * (.065 + .065 * t);
      const wave = .044 * Math.sin(7 * t) + .034 * Math.sin(11 * t + side) * t;
      const x = side * (.36 * t + .058 * Math.sin(4 * t)) + across;
      const y = wave - .073 * t - .4 * side * across - .023 * p.getZ(i);
      p.setXYZ(i, x, y, .55 * t - side * .43 * across);
    }
    g.computeVertexNormals();
    this.add(g, color, [0, 0, 0], [1, 1, 1]);
  }

  finish() {
    const g = new THREE.BufferGeometry();
    for (const key of ["position", "normal", "color", "uv"]) {
      g.setAttribute(key, new THREE.Float32BufferAttribute(this[key], key === "uv" ? 2 : 3));
    }
    g.setIndex(this.index);
    return g;
  }
}

export function joint(parent, key, build, coat) {
  if (!geometryCache.has(key)) {
    const batch = new Batch();
    build(batch);
    geometryCache.set(key, batch.finish());
  }
  const mesh = new THREE.Mesh(geometryCache.get(key), plush(coat ? furTexture(...coat) : null));
  parent.add(mesh);
  return mesh;
}
