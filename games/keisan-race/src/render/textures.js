import { seededRandom } from "../sim/rng.js";
import * as THREE from "three";

export function canvasTexture(width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function starPath(ctx, x, y, radius, fill, stroke) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5 - Math.PI / 2;
    const r = i % 2 ? radius * 0.46 : radius;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = radius * 0.1;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
}

// Road looks per course theme: base colour, grain colours and line colours.
const ROAD_STYLES = {
  asphalt: { base: "#726e86", grain: ["#ffffff1c", "#172e4820"], edge: "#ffcf46", center: "#fff6e6ba" },
  choco: { base: "#8a5233", grain: ["#ffd9b00f", "#3d1a0a14"], edge: "#ffe9f4", center: "#ff9ccd90" },
  snow: { base: "#7d8fb2", grain: ["#ffffff16", "#2c3f6a0e"], edge: "#ffffff", center: "#d9f2ff90" },
  cloud: { base: "#a495e6", grain: ["#ffffff14", "#4a3a9a10"], edge: "#fff5c4", center: "#ffffffa0" },
};

export function roadTexture(style = "asphalt") {
  const look = ROAD_STYLES[style] || ROAD_STYLES.asphalt;
  const texture = canvasTexture(512, 512, (ctx, w, h) => {
    ctx.fillStyle = look.base;
    ctx.fillRect(0, 0, w, h);
    // Deterministic stippling gives the road a fine grain without image assets.
    const random = seededRandom(884);
    for (const x of [84, 132, 215, 297, 380, 428]) {
      const wear = ctx.createLinearGradient(x - 26, 0, x + 26, 0);
      wear.addColorStop(0, "#30213d00");
      wear.addColorStop(0.5, "#30213d35");
      wear.addColorStop(1, "#30213d00");
      ctx.fillStyle = wear;
      ctx.fillRect(x - 26, 0, 52, h);
      for (let i = 0; i < 65; i++) {
        ctx.fillStyle = look.grain[i % 2];
        ctx.fillRect(x - 17 + random() * 34, random() * h, 0.7, random() * 62);
      }
    }
    for (let i = 0; i < 26000; i++) {
      ctx.fillStyle = look.grain[i % 2];
      ctx.fillRect(random() * w, random() * h, 1.6, 1.6);
    }
    if (style === "choco") {
      // Chocolate bar squares.
      ctx.strokeStyle = "#5e321c55";
      ctx.lineWidth = 5;
      for (let y = 0; y < h; y += 128) ctx.strokeRect(40, y + 8, w - 80, 112);
    }
    ctx.fillStyle = look.edge;
    ctx.fillRect(14, 0, 4, h);
    ctx.fillRect(w - 18, 0, 4, h);
    ctx.fillStyle = look.center;
    ctx.fillRect(w / 2 - 3, 62, 6, 150);
    ctx.fillRect(w / 2 - 3, 318, 6, 150);
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

export function stripeTexture(color, accent) {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(68, 0, 35, h);
    ctx.fillRect(153, 0, 35, h);
  });
}

export function balloonTexture(color) {
  return canvasTexture(512, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    const sheen = ctx.createLinearGradient(0, 0, 0, h);
    sheen.addColorStop(0, "#ffffff60");
    sheen.addColorStop(0.45, "#ffffff00");
    sheen.addColorStop(0.79, "#49073a46");
    sheen.addColorStop(1, "#ffdbca42");
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);
    starPath(ctx, 128, 128, 48, null, "#fffbeadc");
    starPath(ctx, 384, 128, 48, null, "#fffbeadc");
    ctx.fillStyle = "#ffffff62";
    ctx.beginPath();
    ctx.ellipse(78, 64, 10, 24, 0.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function labelTexture(text, background = "#216d95", foreground = "#fffce8", compact = false) {
  return canvasTexture(compact ? 288 : 512, 128, (ctx, w, h) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#fff5cc";
    ctx.lineWidth = 8;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.fillStyle = foreground;
    ctx.font = compact ? "900 98px system-ui, sans-serif" : "900 65px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, h / 2, w - 36);
  });
}

export function boostTexture() {
  return canvasTexture(512, 256, ctx => {
    const glow = ctx.createLinearGradient(0, 0, 0, 256);
    for (const [t, color] of [[0, "#47fcff"], [0.1, "#1148fe"], [0.5, "#018fff"], [0.9, "#1148fe"], [1, "#47fcff"]]) {
      glow.addColorStop(t, color);
    }
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 256);
    ctx.shadowColor = "#00ffff";
    ctx.shadowBlur = 18;
    ctx.strokeStyle = "#bcffff";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 236);
    for (const x of [128, 384]) {
      for (const y of [42, 136]) {
        ctx.beginPath();
        ctx.moveTo(x - 92, y + 55);
        ctx.lineTo(x, y);
        ctx.lineTo(x + 92, y + 55);
        ctx.lineWidth = 38;
        ctx.strokeStyle = "#21ffff";
        ctx.stroke();
        ctx.lineWidth = 19;
        ctx.strokeStyle = "#f6ffff";
        ctx.stroke();
      }
    }
  });
}

export function fieldTexture(base, candy = false) {
  const random = seededRandom(558);
  const map = canvasTexture(512, 512, ctx => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < (candy ? 1900 : 340); i++) {
      const large = i < 24;
      const radius = large ? 35 + random() * 62 : 1 + random() * 3;
      const x = random() * 512;
      const y = random() * 512;
      ctx.fillStyle = i % 2 ? "#fff96635" : "#27895523";
      if (candy) ctx.fillStyle = large ? "#fff6ec42" : i % 11 ? "#fffef2ce" : "#873f32";
      for (const dx of [-512, 0, 512]) {
        for (const dy of [-512, 0, 512]) {
          ctx.beginPath();
          ctx.ellipse(x + dx, y + dy, radius, radius * 0.54, i, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(46, 46);
  return map;
}

export function chevrons(direction) {
  return canvasTexture(384, 96, (ctx, w, h) => {
    ctx.fillStyle = "#fff4d4";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#d92136";
    ctx.fillRect(4, 4, w - 8, h - 8);
    ctx.translate(w / 2, h / 2);
    ctx.scale(direction, 1);
    ctx.strokeStyle = "#ffe339";
    ctx.lineWidth = 22;
    for (const x of [-128, -64, 0, 64, 128]) {
      ctx.beginPath();
      ctx.moveTo(x - 18, -37);
      ctx.lineTo(x + 13, 0);
      ctx.lineTo(x - 18, 37);
      ctx.stroke();
    }
  });
}
