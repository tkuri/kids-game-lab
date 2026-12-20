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
