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
function cached(key, make) {
  if (!cache.has(key)) cache.set(key, make());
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

export function itemBoxTexture() {
  return cached("itembox", () => {
    const [c, ctx] = canvas(128, 128);
    const g = ctx.createLinearGradient(0, 0, 128, 128);
    g.addColorStop(0, "#ff7eb6");
    g.addColorStop(0.5, "#ffd23f");
    g.addColorStop(1, "#4ad0ff");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);
    ctx.fillStyle = "#ffffff";
    ctx.font = `900 84px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#e0447f";
    ctx.strokeText("?", 64, 70);
    ctx.fillText("?", 64, 70);
    return texture(c);
  });
}

export function boostTexture() {
  return cached("boost", () => {
    const [c, ctx] = canvas(64, 128);
    ctx.fillStyle = "#ff9d1c";
    ctx.fillRect(0, 0, 64, 128);
    ctx.fillStyle = "#fff36b";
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

export function signTexture(text, icon = "") {
  const [c, ctx] = canvas(512, 160);
  ctx.fillStyle = "#fff8e6";
  roundRect(ctx, 6, 6, 500, 148, 34);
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
  ctx.fillText(label, 256, 84);
  return texture(c);
}

export function bannerTexture(text, colors = ["#ffffff", "#222222"]) {
  const [c, ctx] = canvas(512, 128);
  const cell = 32;
  for (let x = 0; x < 512; x += cell) {
    for (let y = 0; y < 128; y += cell) {
      ctx.fillStyle = (x / cell + y / cell) % 2 ? colors[0] : colors[1];
      ctx.fillRect(x, y, cell, cell);
    }
  }
  if (text) {
    ctx.fillStyle = "#ffffffee";
    roundRect(ctx, 96, 18, 320, 92, 30);
    ctx.fill();
    ctx.fillStyle = "#e8433f";
    ctx.font = `900 64px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 68);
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
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#00000088";
  ctx.strokeText(text, 128, 42);
  ctx.fillStyle = color;
  ctx.fillText(text, 128, 42);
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

// Fur patterns wrap around a sphere (equirectangular): spots for the cheetah, stripes for the cat.
export function furTexture(kind, base, mark) {
  return cached(`fur:${kind}:${base}:${mark}`, () => {
    const [c, ctx] = canvas(256, 128);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = mark;
    if (kind === "spots") {
      for (let i = 0; i < 46; i++) {
        const x = (i * 53.7) % 256;
        const y = 14 + ((i * 37.3) % 100);
        ctx.beginPath();
        ctx.ellipse(x, y, 6 + (i % 3), 5 + (i % 2), i, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === "stripes") {
      for (let i = 0; i < 9; i++) {
        const x = 10 + i * 28;
        ctx.beginPath();
        ctx.moveTo(x, 6);
        ctx.quadraticCurveTo(x + 10, 64, x - 2, 122);
        ctx.lineTo(x + 8, 122);
        ctx.quadraticCurveTo(x + 18, 64, x + 8, 6);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === "belly") {
      ctx.fillStyle = mark;
      ctx.beginPath();
      ctx.ellipse(192, 80, 40, 50, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    return texture(c);
  });
}

// Particle atlas, 2x2: soft puff, star, heart, square (confetti).
export function particleAtlas() {
  return cached("atlas", () => {
    const [c, ctx] = canvas(128, 128);
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.6, "rgba(255,255,255,0.8)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "#ffffff";
    star(ctx, 96, 32, 28, 12);
    ctx.beginPath();
    ctx.moveTo(32, 112);
    ctx.bezierCurveTo(4, 92, 8, 68, 32, 80);
    ctx.bezierCurveTo(56, 68, 60, 92, 32, 112);
    ctx.fill();
    ctx.fillRect(76, 76, 40, 40);
    const t = texture(c);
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
