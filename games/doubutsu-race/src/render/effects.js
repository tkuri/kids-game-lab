// One pooled particle system (single draw call): puffs, stars, hearts and confetti.
import * as THREE from "three";
import { particleAtlas } from "./textures.js";

const MAX = 700;
export const TILE = { puff: 0, star: 1, heart: 2, square: 3, drop: 4, bubble: 5, z: 6, ray: 7 };

const vertex = `
attribute float size;
attribute float alpha;
attribute float tile;
attribute vec3 color;
varying float vAlpha;
varying float vTile;
varying vec3 vColor;
uniform float scale;
void main() {
  vTile = tile;
  vColor = color;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float depth = max(-mv.z, 0.1);
  // Fade particles right in front of the lens and cap their size so they never cover the screen.
  vAlpha = alpha * clamp((depth - 1.5) / 2.0, 0.0, 1.0);
  gl_PointSize = min(size * scale / depth, scale * 0.12);
  gl_Position = projectionMatrix * mv;
}`;

const fragment = `
uniform sampler2D atlas;
varying float vAlpha;
varying float vTile;
varying vec3 vColor;
void main() {
  vec2 uv = gl_PointCoord;
  uv.y = 1.0 - uv.y;
  vec2 cell = (vec2(mod(vTile, 4.), 1. - floor(vTile / 4.)) + .02 + .96 * uv) / vec2(4., 2.);
  vec4 tex = texture2D(atlas, cell);
  if (tex.a * vAlpha < 0.02) discard;
  gl_FragColor = vec4(vColor * tex.rgb, tex.a * vAlpha);
  #include <colorspace_fragment>
}`;

export function createEffects(scene) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(MAX * 3);
  const colors = new Float32Array(MAX * 3);
  const sizes = new Float32Array(MAX);
  const alphas = new Float32Array(MAX);
  const tiles = new Float32Array(MAX);
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("size", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("alpha", new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute("tile", new THREE.BufferAttribute(tiles, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { atlas: { value: particleAtlas() }, scale: { value: 600 } },
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  scene.add(points);
  const parts = [];
  for (let i = 0; i < MAX; i++) parts.push({ life: 0 });
  let cursor = 0;
  const color = new THREE.Color();

  function spawn(o) {
    const p = parts[cursor];
    cursor = (cursor + 1) % MAX;
    p.life = o.life ?? 0.8;
    p.max = p.life;
    p.x = o.x;
    p.y = o.y + ((o.tile ?? 0) === TILE.puff ? .08 : 0);
    p.z = o.z;
    p.vx = o.vx ?? 0;
    p.vy = o.vy ?? 0;
    p.vz = o.vz ?? 0;
    p.g = o.g ?? 0;
    p.drag = o.drag ?? 1.5;
    p.size = o.size ?? 1;
    p.grow = o.grow ?? 0;
    p.tile = o.tile ?? 0;
    color.set(o.color ?? "#ffffff");
    p.r = color.r;
    p.gg = color.g;
    p.b = color.b;
  }

  function burst(n, base, spread, make) {
    for (let i = 0; i < n; i++) spawn({ ...base, ...make(i), x: base.x + (Math.random() - 0.5) * spread, z: base.z + (Math.random() - 0.5) * spread });
  }

  return {
    points,
    spawn,
    burst,
    setScale(px) {
      material.uniforms.scale.value = px;
    },
    update(dt) {
      for (let i = 0; i < MAX; i++) {
        const p = parts[i];
        if (p.life > 0) {
          p.life -= dt;
          const k = Math.exp(-p.drag * dt);
          p.vx *= k;
          p.vz *= k;
          p.vy = p.vy * k - p.g * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          p.size += p.grow * dt;
        }
        const alive = p.life > 0;
        positions[i * 3] = alive ? p.x : 0;
        positions[i * 3 + 1] = alive ? p.y : -999;
        positions[i * 3 + 2] = alive ? p.z : 0;
        sizes[i] = alive ? p.size : 0;
        alphas[i] = alive ? p.tile === TILE.puff ? .74 * p.life / p.max : Math.min(1, (p.life / p.max) * 2.2) : 0;
        tiles[i] = alive ? p.tile : 0;
        colors[i * 3] = alive ? p.r : 0;
        colors[i * 3 + 1] = alive ? p.gg : 0;
        colors[i * 3 + 2] = alive ? p.b : 0;
      }
      for (const name of ["position", "color", "size", "alpha", "tile"]) geometry.attributes[name].needsUpdate = true;
    },
    clear() {
      for (const p of parts) p.life = 0;
    },
  };
}
