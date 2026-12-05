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
  asphalt: { base: "#63778d", grain: ["#ffffff0b", "#172e480b"], edge: "#fff9d8", center: "#e7edf270" },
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
    for (let i = 0; i < 6000; i++) {
      ctx.fillStyle = look.grain[i % 2];
      ctx.fillRect((i * 127.31) % w, (i * 73.73) % h, 1.6, 1.6);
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
  return canvasTexture(256, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    starPath(ctx, 64, 64, 32, null, "#fffbeac9");
    starPath(ctx, 192, 64, 32, null, "#fffbeac9");
    ctx.fillStyle = "#ffffff62";
    ctx.beginPath();
    ctx.ellipse(39, 32, 5, 12, 0.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function driverTexture(racer, id) {
  return canvasTexture(256, 256, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#1579ad");
    gradient.addColorStop(1, "#c4f6ff");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = racer.color;
    ctx.beginPath();
    ctx.ellipse(128, 239, 82, 74, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#643e37";
    ctx.beginPath();
    ctx.ellipse(128, 100, 77, 77, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ["#ffce9e", "#d89569", "#f4b583", "#ffe1b3"][id % 4];
    ctx.beginPath();
    ctx.ellipse(128, 133, 65, 66, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = racer.accent;
    ctx.beginPath();
    ctx.ellipse(128, 66, 74, 49, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(200, 88);
    ctx.lineTo(54, 88);
    ctx.fill();
    ctx.fillStyle = racer.color;
    ctx.fillRect(117, 18, 22, 61);
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#604535";
    for (const x of [94, 161]) {
      ctx.beginPath();
      ctx.arc(x, 130, 12, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
    }
    ctx.fillStyle = "#9b3938";
    ctx.beginPath();
    ctx.arc(128, 157, 29, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = "#fffdf1";
    ctx.fillRect(105, 157, 46, 7);
    ctx.fillStyle = "#f18d86";
    ctx.beginPath();
    ctx.ellipse(80, 150, 13, 7, 0, 0, 7);
    ctx.ellipse(176, 150, 13, 7, 0, 0, 7);
    ctx.fill();
    ctx.strokeStyle = "#b58b43";
    ctx.lineWidth = 7;
    for (const x of [101, 155]) {
      ctx.fillStyle = "#7dd4f4";
      ctx.beginPath();
      ctx.ellipse(x, 62, 24, 17, -0.15, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = "#3d485d";
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.ellipse(128, 240, 53, 36, 0, 0, 7);
    ctx.stroke();
    ctx.fillStyle = "#ffd059";
    ctx.beginPath();
    ctx.arc(128, 239, 13, 0, 7);
    ctx.fill();
    ctx.fillStyle = "#ffffff3a";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(35, 0);
    ctx.lineTo(160, 256);
    ctx.lineTo(125, 256);
    ctx.fill();
  });
}

export function labelTexture(text, background = "#216d95", foreground = "#fffce8") {
  return canvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#fff5cc";
    ctx.lineWidth = 8;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.fillStyle = foreground;
    ctx.font = "900 65px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, h / 2, w - 36);
  });
}
