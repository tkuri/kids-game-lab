import * as THREE from "three";
import { drawPaw } from "./textures.js";

// Top and vertical faces share a tile unless a cut exposes another material.
const surfaces = {
  ground: "grass soil", disc: "grass soil", moss: "grass rock", leaf: "grass",
  path: "sand soil", sand: "sand", arena: "sand", picnic: "check", circus: "check",
  bridge: "wood", pier: "wood", plank: "wood", climb: "wood", rail: "fence",
  trunk: "rings bark", log: "rings bark", stump: "rings bark",
  stone: "stone", castle: "stone", rockTile: "rock", rockClimb: "rock", rockPath: "rock",
  cave: "rock", caveWall: "rock", road: "road", snow: "snow", cloud: "snow", gym: "panel", backFloor: "panel", geyser: "ice",
  slide: "gloss", crystalSlide: "ice", belt: "back", beltFwd: "forward",
  bouncy: "paw", mushroom: "dots", mover: "panel", tile: "panel", tile2: "panel",
  block: "panel", block2: "panel", pudding: "caramel custard", biscuit: "cookie",
  cake: "icing sponge", choco: "chocolate", none: "plain",
};
const tiles = [...new Set(Object.values(surfaces).join(" ").split(" ")), "candy"];
const grid = 6;
const size = 256;
const pad = 16;
let atlas;

export function surfacePair(mat, theme) {
  if (theme === "sweets") {
    if (mat === "rail") return ["candy", "candy"];
    if (mat === "ground" || mat === "path") mat = "cake";
  }
  if (theme === "jungle" && mat === "mover") mat = "plank";
  const [top, side = top] = (surfaces[mat] || "plain").split(" ");
  return [top, side];
}

export function randomFrom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function paint(c, name) {
  const rand = randomFrom(3487);
  const rect = (color, x, y, w, h, radius = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fill();
  };
  const oval = (color, x, y, w, h, angle = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
    c.fill();
  };
  const line = (color, width, points) => {
    c.beginPath();
    for (const [x, y] of points) c.lineTo(x, y);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  };
  const dark = "#45233542";
  const light = "#ffffff90";
  rect("#ededed", 0, 0, 256, 256);
  if (name === "grass") {
    rect("#d4e5be", 0, 0, 256, 128);
    for (let i = 0; i < 410; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const color = rand() < 0.5 ? "#26762550" : "#ffffacaa";
      for (let j = -1; j <= 1; j++) oval(color, x + j * 2, y, 0.9, 2 + rand() * 3, j * 0.6);
    }
  } else if (["soil", "sponge", "custard"].includes(name)) {
    for (let i = 0; i < 4; i++) {
      const y = i * 64;
      rect(i % 2 ? "#ffcb8855" : dark, 0, y, 256, 15);
      if (name === "sponge") rect("#fff", 0, y, 256, 12);
      if (name === "soil") {
        for (let j = 0; j < 12; j++) {
          const x = rand() * 256;
          const v = y + rand() * 60;
          oval(dark, x, v, 4 + rand() * 10, 5);
          oval(light, x, v - 3, 6, 2);
        }
      }
    }
  } else if (["wood", "bark", "fence"].includes(name)) {
    if (name !== "wood") {
      c.translate(256, 0);
      c.rotate(Math.PI / 2);
    }
    for (let y = 0; y < 256; y += 32) {
      rect("#674232", 0, y, 256, 32);
      rect(rand() < 0.5 ? "#fff0dc" : "#e4d3c4", 0, y + 1, 256, 29, 2);
      rect("#fff", 0, y + 1, 256, 2);
      for (let j = 0; j < 7; j++) {
        const v = y + 4 + rand() * 22;
        line("#652e112d", 1.4, Array.from({ length: 17 }, (_, i) => [16 * i, v + Math.sin(i * Math.PI / 4 + j) * 2]));
      }
      if (name !== "bark") {
        for (const x of [8, 248]) oval("#685053", x, y + 16, 2.4, 2.4);
      }
    }
    if (name === "fence") {
      for (const x of [32, 148]) {
        rect("#995d41", x, 0, 26, 256);
        rect("#ffe8c5", x, 0, 21, 256);
      }
    }
  } else if (name === "rings") {
    for (let r = 180; r > 1; r -= 6) oval(r % 12 ? "#dfb287" : "#fff1d4", 128, 128, r, r * 0.96);
  } else if (["stone", "rock", "chocolate", "panel", "cookie"].includes(name)) {
    const rough = name === "stone" || name === "rock";
    const step = name === "rock" ? 64 : 32;
    rect(rough ? "#858491" : "#826366", 0, 0, 256, 256);
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256;) {
        const w = rough ? Math.min(256 - x, step * (0.8 + rand() * 1.6)) : 64;
        rect("#fff", x + 1, y + 1, w - 2, step - 3, rough ? 8 : 3);
        rect(rough && rand() < 0.5 ? "#c6c4ce" : "#eae6df", x + 2, y + 3, w - 4, step - 6, 5);
        if (name === "cookie") {
          for (let j = 0; j < 3; j++) oval("#a66a44", x + 16 + j * 16, y + 16, 3, 3);
        }
        x += w;
      }
    }
  } else if (name === "back" || name === "forward") {
    if (name === "back") {
      c.translate(0, 256);
      c.scale(1, -1);
    }
    for (let y = 0; y < 256; y += 64) {
      rect("#37324b", 0, y, 256, 60);
      line("#ffef86", 16, [[22, y + 49], [128, y + 10], [234, y + 49]]);
    }
  } else if (name === "candy" || name === "check") {
    for (let i = -256; i < 256; i += 64) {
      if (name === "candy") line("#ff5797", 22, [[i, 0], [i + 256, 256]]);
      else for (let j = 0; j < 256; j += 64) rect("#ff8698", i + j % 128 / 2, j, 32, 64);
    }
  } else if (name === "paw") {
    drawPaw(c, 128, 128, 100, "#ffffff");
  } else if (["gloss", "ice", "caramel"].includes(name)) {
    for (let i = 0; i < 256; i++) rect(`rgba(255,255,255,${0.5 + 0.5 * Math.cos(i * Math.PI / 64)})`, i, 0, 1, 256);
    rect(name === "caramel" ? "#e37629aa" : "#73cff836", 0, 0, 256, 256);
  }
  const count = { road: 3800, sand: 1900, snow: 450, sponge: 900, dots: 22, icing: 145 }[name] ?? 90;
  for (let i = 0; i < count; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    if (name === "icing") oval(["#ff4286", "#36cdfb", "#ffffff", "#ffa216"][i % 4], x, y, 2, 5, rand() * 3);
    else if (name === "dots") oval("#fff", x, y, 12, 12);
    else oval(i % 2 ? dark : light, x, y, rand() * 2, rand() * 1.5);
  }
}

function makeAtlas() {
  const sheet = document.createElement("canvas");
  const stride = size + 2 * pad;
  sheet.width = sheet.height = grid * stride;
  const ctx = sheet.getContext("2d");
  tiles.forEach((name, i) => {
    const tile = document.createElement("canvas");
    tile.width = tile.height = size;
    paint(tile.getContext("2d"), name);
    const x = (i % grid) * stride;
    const y = Math.floor(i / grid) * stride;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, stride, stride);
    ctx.clip();
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) ctx.drawImage(tile, x + pad + dx, y + pad + dy);
    }
    ctx.restore();
  });
  const map = new THREE.CanvasTexture(sheet);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function tileIndex(name) {
  return tiles.indexOf(name);
}

export function floorMaterial() {
  atlas ??= makeAtlas();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas });
  // Differentiate before wrapping. The gutter protects adjacent tiles through mip 4.
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = "attribute float tile; attribute vec3 tileState; varying float warning; varying float cell;\n" + shader.vertexShader.replace(
      "#include <uv_vertex>", `#include <uv_vertex>
      cell = tile;
      warning = 0.;
      #ifdef USE_INSTANCING
        warning = tileState.z;
        vec2 shift = abs(normal.y) > .5 ? tileState.xy : vec2(abs(normal.x) > .5 ? tileState.y : tileState.x, 0.);
        vMapUv += shift * .25;
      #endif
      `
    );
    shader.fragmentShader = "varying float warning; varying float cell;\n" + shader.fragmentShader.replace("#include <map_fragment>", `
      totalEmissiveRadiance += warning * vec3(1.,.06,.06);
      diffuseColor.gb *= 1. - warning;
      vec2 index = vec2(mod(floor(cell+.5), 6.), 5.-floor((cell+.5)/6.));
      vec2 coord = (index + (fract(vMapUv)*256.+16.)/288.)/6.;
      vec2 grad = vMapUv*(256./1728.);
      vec3 pattern = textureGrad(map, coord, clamp(dFdx(grad),-.005,.005), clamp(dFdy(grad),-.005,.005)).rgb;
      diffuseColor.rgb *= cell < -.5 ? vec3(1.) : pattern * 1.14;
    `);
  };
  return material;
}

export function isAtlas(map) {
  return map === atlas;
}
