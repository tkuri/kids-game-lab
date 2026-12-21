import { oval, star, shade, shape, sides, cloud, ball, shine } from "./stage-paint.js";
import { heart } from "./character-art.js";

import { prop, vine } from "./stage-props.js";
export { makeGround, margin } from "./stage-ground.js";
export { cloud };
export const rainbowColors = ["#ff7db6", "#ffbd75", "#ffeb76", "#8ee4ad", "#79d4ff", "#bc94f0"];

export function rainbow(ctx, x, y, width, height) {
  ctx.save();
  ctx.lineWidth = width * 0.025;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(x, y, width / 2 - i * width * 0.026, height - i * height * 0.051, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = rainbowColors[i];
    ctx.stroke();
  }
  ctx.restore();
}

function rounded(ctx, x, y, w, h, radius, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

const sprites = new Map();
export function clearSprites() {
  sprites.clear();
}
function stamp(c, key, x, y, unit, rx, top, bottom, paint, bounce = 0) {
  const density = Math.min(2.5, (unit / 56) * c.getTransform().a);
  key += ":" + density;
  let canvas = sprites.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = Math.ceil(rx * 2 * density);
    canvas.height = Math.ceil((top + bottom) * density);
    const pen = canvas.getContext("2d");
    pen.scale(density, density);
    pen.translate(rx, top);
    paint(pen);
    if (sprites.size >= 80) sprites.delete(sprites.keys().next().value);
    sprites.set(key, canvas);
  }
  const k = unit / 56;
  c.drawImage(
    canvas,
    x - rx * k,
    y - top * k * (1 + bounce),
    (canvas.width * k) / density,
    ((canvas.height * k) / density) * (1 + bounce),
  );
}
export function drawObject(c, o, x, y, unit, time = 0, world = {}) {
  const art = o.art ?? o.kind;
  const w = (o.width ?? (o.radius ?? 1) * 2) * 56,
    h = (o.height ?? (o.radius ?? 1) * 2) * 38;
  if (art === "rainbowBridge" && !(world.bridgeT > 0)) return;
  if (art === "chocolateRiver") {
    for (let i = 0; i < 62; i++) {
      const u = x + ((((i * 113 + time * 12) % (w - 85)) - w / 2 + 20) * unit) / 56;
      const v = y + Math.sin(i * 3.4 + time * 0.46) * unit * 0.63;
      shape(c, "M" + u + " " + v + " q20 6 43 -2", null, "#ffe5ad77", 1.6);
    }
    return;
  }
  const house = art.endsWith("House");
  const pink = o.id === "tree3";
  const open = art.endsWith("Door") && world.gateOpen;
  const rx = Math.max(108, w * 0.58 + 16);
  const top = house ? h + 182 : Math.max(204, h / 2 + 45);
  const bottom = Math.max(68, h / 2 + 35);
  const near =
    /mushroom|pudding/.test(art) &&
    world.actors?.some((a) => a.jumpZ > 0 && Math.hypot(a.x - o.x, a.y - o.y) < 2);
  stamp(
    c,
    [art, w, h, pink, open].join(),
    x,
    y,
    unit,
    rx,
    top,
    bottom,
    (pen) => prop(pen, art, w, h, pink, open),
    near ? Math.sin(time * 16) * 0.12 : 0,
  );
  if (art === "pond")
    for (let i = 0; i < 10; i++)
      star(
        c,
        x + Math.cos(i * 5) * unit * 2.8,
        y + Math.sin(i * 7) * unit,
        5 + Math.sin(time * 2 + i) * 3,
        "#fff",
        4,
      );
}

export { drawItem, itemIcon } from "./stage-items.js";
export function drawCageBack(c, x, y, size) {
  stamp(c, "back", x, y, size, 82, 152, 40, (pen) => {
    oval(pen, 0, 0, 77, 30, "#fff78e77", "#fff");
    oval(pen, 0, 0, 60, 21, "#ffe1ab", "#d99638");
    for (const x of [-48, -25, 0, 25, 48]) {
      shape(pen, "M" + x + " -10 V-75 Q" + x + " -113 0 -119", null, "#dc9d4a", 4);
    }
  });
}
export function drawCage(ctx, cage, x, y, size, time) {
  stamp(ctx, "cage", x, y, size, 84, 156, 44, (c) => {
    c.lineCap = "round";
    const metal = shade(c, -60, 0, 120, 0, [
      "#c98024",
      "#ffeb79",
      "#fffad7",
      "#ffbc33",
      "#fffaaf",
      "#bf7628",
    ]);
    for (const s of sides) {
      for (const col of [44, 58]) {
        const u = s * col;
        const d = "M" + u + " 10 V-67 Q" + u + " -112 0 -118";
        shape(c, d, null, "#b26b33", 8);
        shape(c, d, null, metal, 5);
      }
      vine(c, s * 56, -93, 3, 16);
      vine(c, s * 56, -16, 3, 15);
    }
    for (const d of ["M-58 -70 Q0 -92 58 -70", "M-59 4 Q0 32 59 4", "M-59 11 Q0 39 59 11"]) {
      shape(c, d, null, "#b86c27", 8);
      shape(c, d, null, metal, 5);
    }
    heart(c, 0, -117, 29, "#b56d29");
    heart(c, 0, -117, 25, metal);
    heart(c, 0, -118, 17, "#ff729e");
    shine(c, -7, -128, 4);
    star(c, 0, -83, 12, "#ffe06b");
  });
  if (cage.progress > 0 || cage.player) {
    // The rescue UI keeps a readable pixel size even when the world is zoomed out.
    ctx.save();
    const width = Math.max(110, size * 1.8);
    const above = y - size * 2.67;
    const belowHud = above < 122;
    const top = belowHud ? y + size * 0.19 : above;
    ctx.lineWidth = 2;
    rounded(ctx, x - width / 2, top, width, 18, 9, "#fffaff", "#ef67ac");
    rounded(ctx, x - width / 2 + 4, top + 4, Math.max(3, (width - 8) * cage.progress), 10, 5, "#f65ba1");
    ctx.fillStyle = "#6c2b7b";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    const baseline = top + (belowHud ? 14 : -6);
    ctx.strokeStyle = "#fffaff";
    ctx.lineWidth = belowHud ? 2.5 : 4;
    ctx.strokeText("♥ おたすけ", x, baseline);
    ctx.fillText("♥ おたすけ", x, baseline);
    ctx.restore();
  }
}

export const itemIcons = {
  ball: "☁",
  wand: "✦",
  shoes: "🌈",
  barrier: "◯",
  hammer: "🔨",
  cookie: "❀",
  decoy: "♥",
};
