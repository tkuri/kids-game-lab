// Every image in the game is drawn here with a 2D canvas (no image files needed).
import * as THREE from "three";

const FONT = '"Hiragino Maru Gothic ProN", "Yu Gothic", "Meiryo", system-ui, sans-serif';

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function texture(c, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  return t;
}

const cache = new Map();
const shared = new WeakSet();

export function isCachedTexture(map) {
  return shared.has(map);
}
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
  shared.add(cache.get(key));
  return cache.get(key);
}

export function drawPaw(ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.25, s * 0.42, s * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of [[-0.42, -0.2], [-0.15, -0.45], [0.15, -0.45], [0.42, -0.2]]) {
    ctx.beginPath();
    ctx.ellipse(x + dx * s, y + dy * s, s * 0.14, s * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function itemBoxTexture(label = false) {
  if (label) return cached("question", () => {
    const [c, ctx] = canvas(128, 128);
    const glow = ctx.createRadialGradient(64, 64, 20, 64, 64, 63);
    glow.addColorStop(0, "#fffabfbb");
    glow.addColorStop(1, "#ffffcc00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "1000 58px " + FONT;
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#912481";
    ctx.strokeText("?", 64, 67);
    ctx.fillStyle = "white";
    ctx.fillText("?", 64, 67);
    return texture(c);
  });
  return cached("itembox", () => {
    const [c, ctx] = canvas(128, 128);
    const g = ctx.createLinearGradient(0, 0, 128, 128);
    g.addColorStop(0, "#fe5fa5");
    g.addColorStop(.28, "#ffbc28");
    g.addColorStop(.53, "#5affd4");
    g.addColorStop(.75, "#499dff");
    g.addColorStop(1, "#ca55ff");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 8;
    ctx.strokeRect(5, 5, 118, 118);
    return texture(c);
  });
}

export function boostTexture() {
  return cached("boost", () => {
    const [c, ctx] = canvas(64, 128);
    ctx.fillStyle = "#ff9d1c";
    ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = "#fffde5";
    ctx.shadowBlur = 9;
    ctx.shadowColor = "#ffff22";
    for (let i = 0; i < 2; i++) {
      const y = i * 64;
      ctx.beginPath();
      ctx.moveTo(8, y + 54);
      ctx.lineTo(32, y + 18);
      ctx.lineTo(56, y + 54);
      ctx.lineTo(44, y + 54);
      ctx.lineTo(32, y + 36);
      ctx.lineTo(20, y + 54);
      ctx.closePath();
      ctx.fill();
    }
    return texture(c, true);
  });
}

// White arrows with a shaft, like the ones the child drew on the backward floor.
export function arrowTexture() {
  return cached("arrow", () => {
    const [c, ctx] = canvas(128, 128);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 17;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(64, 108);
    ctx.lineTo(64, 24);
    ctx.moveTo(28, 58);
    ctx.lineTo(64, 22);
    ctx.lineTo(100, 58);
    ctx.stroke();
    return texture(c, true);
  });
}

export function signTexture(text, icon = "") {
  const [c, ctx] = canvas(512, 160);
  const wood = ctx.createLinearGradient(0, 0, 0, 160);
  wood.addColorStop(0, "#ffce81");
  wood.addColorStop(.49, "#e19a50");
  wood.addColorStop(.51, "#b96d32");
  wood.addColorStop(.55, "#edaa5f");
  wood.addColorStop(1, "#cc7f37");
  ctx.fillStyle = wood;
  roundRect(ctx, 6, 6, 500, 148, 20);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#8a5a35";
  ctx.stroke();
  ctx.fillStyle = "#3b2a1a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const label = icon ? `${icon} ${text}` : text;
  let size = 64;
  ctx.font = `900 ${size}px ${FONT}`;
  while (ctx.measureText(label).width > 460 && size > 30) {
    size -= 4;
    ctx.font = `900 ${size}px ${FONT}`;
  }
  ctx.strokeStyle = "#fff0c4";
  ctx.lineJoin = "round";
  ctx.lineWidth = 7;
  ctx.strokeText(label, 256, 84);
  ctx.fillText(label, 256, 84);
  for (const x of [17, 495]) {
    ctx.strokeStyle = "#40712a";
    ctx.beginPath();
    ctx.moveTo(x, 6);
    ctx.bezierCurveTo(x - 32, 50, x + 28, 80, x, 159);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? "#529732" : "#90cb33";
      ctx.beginPath();
      ctx.ellipse(x, 16 + i * 40, 18, 9, i % 2 ? .7 : -.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return texture(c);
}

// `aspect` (width / height of the cloth) keeps letters and checks from being stretched.
export function bannerTexture(text, colors = ["#ffffff", "#222222"], aspect = 4) {
  const cell = 32;
  const width = Math.max(4, Math.round(aspect * 4)) * cell;
  const [c, ctx] = canvas(width, 128);
  for (let x = 0; x < width; x += cell) {
    for (let y = 0; y < 128; y += cell) {
      ctx.fillStyle = (x / cell + y / cell) % 2 ? colors[0] : colors[1];
      ctx.fillRect(x, y, cell, cell);
    }
  }
  if (text) {
    ctx.font = `900 68px ${FONT}`;
    const plate = Math.min(width - 64, ctx.measureText(text).width + 96);
    ctx.fillStyle = "#ffffffee";
    roundRect(ctx, (width - plate) / 2, 14, plate, 100, 34);
    ctx.fill();
    ctx.fillStyle = "#e8433f";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, width / 2, 68, plate - 32);
  }
  return texture(c);
}

export function iconTexture(icon, bg = "#ffffff") {
  return cached(`icon:${icon}:${bg}`, () => {
    const [c, ctx] = canvas(128, 128);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `84px ${FONT}, "Segoe UI Emoji", "Apple Color Emoji"`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(icon, 64, 70);
    return texture(c);
  });
}

export function textSprite(text, color = "#ffffff", size = 48) {
  const [c, ctx] = canvas(256, 80);
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 15;
  ctx.strokeStyle = "white";
  ctx.strokeText(text, 128, 42, 236);
  ctx.lineWidth = 9;
  ctx.strokeStyle = "#482537";
  ctx.strokeText(text, 128, 42, 236);
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 42, 236);
  return texture(c);
}

export function playerTagTexture(name) {
  const [c, ctx] = canvas(512, 128);
  ctx.font = `900 48px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#000000aa";
  ctx.fillStyle = "#ffe14a";
  // Fit by measured width too: wide emoji and mixed scripts must stay inside.
  ctx.strokeText(name, 256, 35, 488);
  ctx.fillText(name, 256, 35, 488);
  ctx.strokeText("▼", 256, 96);
  ctx.fillText("▼", 256, 96);
  return texture(c);
}

export function shadowTexture() {
  return cached("shadow", () => {
    const [c, ctx] = canvas(64, 64);
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, "rgba(20,30,40,0.55)");
    g.addColorStop(0.7, "rgba(20,30,40,0.28)");
    g.addColorStop(1, "rgba(20,30,40,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return texture(c);
  });
}

export function ringTexture() {
  return cached("ring", () => {
    const [c, ctx] = canvas(128, 128);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.stroke();
    return texture(c);
  });
}

export function waterTexture(color) {
  return cached(`water:${color}`, () => {
    const [c, ctx] = canvas(128, 128);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 4;
    for (let i = 0; i < 9; i++) {
      const x = (i * 47) % 128;
      const y = (i * 71) % 128;
      ctx.beginPath();
      ctx.arc(x, y, 10, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    return texture(c, true);
  });
}

// Particle atlas, 2x2: soft puff, star, heart, square (confetti).
export function particleAtlas() {
  return cached("atlas", () => {
    const [c, ctx] = canvas(256, 128);
    ctx.fillStyle = "white";
    for (const [x, y, r] of [[19, 36, 13], [32, 26, 16], [45, 36, 13], [32, 41, 13]]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    star(ctx, 96, 32, 27, 13);
    ctx.beginPath();
    ctx.moveTo(160, 55);
    ctx.bezierCurveTo(111, 22, 149, 0, 160, 19);
    ctx.bezierCurveTo(171, 0, 209, 22, 160, 55);
    ctx.fill();
    ctx.save();
    ctx.translate(224, 32);
    ctx.rotate(.53);
    ctx.fillRect(-12, -22, 24, 44);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(32, 70);
    ctx.bezierCurveTo(27, 80, 0, 117, 32, 119);
    ctx.bezierCurveTo(64, 117, 37, 80, 32, 70);
    ctx.fill();
    ctx.strokeStyle = "white";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(96, 96, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(89, 89, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "900 54px sans-serif";
    ctx.fillText("z", 145, 110);
    ctx.beginPath();
    ctx.ellipse(224, 96, 3, 27, .3, 0, Math.PI * 2);
    ctx.fill();
    // Each point samples one cell. Mip levels would mix adjacent silhouettes.
    const t = texture(c);
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.anisotropy = 1;
    return t;
  });
}

function star(ctx, x, y, r1, r2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? r2 : r1;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

export function zzzTexture() {
  return cached("zzz", () => {
    const [c, ctx] = canvas(128, 128);
    ctx.font = `900 54px ${FONT}`;
    ctx.textAlign = "center";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#5b2ea6";
    ctx.fillStyle = "#e9d8ff";
    for (const [text, x, y, s] of [["Z", 40, 100, 54], ["z", 78, 66, 40], ["z", 104, 34, 30]]) {
      ctx.font = `900 ${s}px ${FONT}`;
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
    return texture(c);
  });
}

export function dizzyTexture() {
  return cached("dizzy", () => {
    const [c, ctx] = canvas(128, 64);
    ctx.fillStyle = "#ffe14a";
    ctx.strokeStyle = "#c98a00";
    ctx.lineWidth = 3;
    for (const x of [24, 64, 104]) {
      star(ctx, x, 32, 18, 8);
      ctx.stroke();
    }
    return texture(c);
  });
}

export function holdTexture() {
  return cached("holds", () => {
    const [c, ctx] = canvas(256, 256);
    ctx.fillStyle = "#c98d52";
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = "rgba(90,50,20,0.25)";
    ctx.lineWidth = 3;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    const colors = ["#ff5a5a", "#4aa3ff", "#ffd23f", "#3cc47a", "#b26bff"];
    for (let i = 0; i < 14; i++) {
      const x = 20 + ((i * 97) % 220);
      const y = 18 + ((i * 61) % 220);
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.ellipse(x, y, 13, 10, i, 0, Math.PI * 2);
      ctx.fill();
    }
    drawPaw(ctx, 128, 128, 46, "rgba(255,255,255,0.85)");
    return texture(c, true);
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Head above torso. SphereGeometry faces -Z at u=.75.
export function furTexture(animal, base, mark) {
  return cached(`plush:${animal}:${base}:${mark}`, () => {
    const [c, ctx] = canvas(512, 512);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    const oval = (x, y, w, h, color, angle = 0) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, w, h, angle, 0, 2 * Math.PI);
      ctx.fill();
    };
    if (animal === "cheetah") {
      for (let part = 0; part < 2; part++) {
        for (let row = 0; row < 8; row++) {
          const lat = (row - 3.5) * .33;
          const stretch = 1 / Math.cos(lat);
          const count = Math.round(19 / stretch);
          for (let i = 0; i < count; i++) {
            const seed = i * 43 + row * 79 + part * 5;
            const x = (i + .5 + .22 * Math.sin(seed)) * 512 / count;
            if (!part && Math.abs(x - 384) < 76 && row >= 2) continue;
            const y = 128 + 256 * part + lat * 81 + 5 * Math.cos(seed);
            const r = 5.7 + 2.4 * Math.sin(seed * 7);
            oval(x, y, r * stretch, r * 1.12, mark);
            if (r > 7) oval(x + 1, y, r * .53 * stretch, r * .55, base);
          }
        }
      }
    } else if (animal === "cat") {
      for (const side of [-1, 1]) {
        oval(384 + side * 8, 72, 5, 29, mark, side * .32);
        oval(384 + side * 20, 79, 5, 23, mark, -side * .2);
        for (let j = 0; j < 3; j++) {
          oval(384 + side * 107, 115 + j * 24, 42, 6, mark, -side * .19);
        }
      }
      for (let i = -2; i <= 2; i++) {
        oval(128 + i * 33, 64, 9, 74 - Math.abs(i) * 10, mark, -.1 * i);
        oval(128 + i * 42, 336, 12, 77, mark, -.15 * i);
      }
    } else if (animal === "dog") {
      oval(384, 117, 16, 81, "#fffaf1");
      oval(384, 172, 57, 42, "#fffaf1");
      oval(95, 339, 60, 43, mark, -.4);
      oval(189, 379, 37, 46, "#fffaf1");
    } else if (animal === "squirrel") {
      for (const side of [-1, 1]) oval(128 + side * 24, 332, 8, 74, mark);
    }
    for (let i = 0; i < 24000; i++) {
      oval(Math.random() * 512, Math.random() * 512, .48, 1.6,
        i % 2 ? "#ffffff14" : "#773c150b", .25);
    }
    // Solid-color pieces sample this blank swatch.
    ctx.fillStyle = "white";
    ctx.fillRect(246, 246, 20, 20);
    return texture(c);
  });
}
