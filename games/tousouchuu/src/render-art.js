// Small, canvas-only scenery and objective illustrations. No simulation state is changed.
import {
  INK,
  FONT,
  LEAF_TONES,
  hash,
  makeCanvas,
  gradient,
  glow,
  foliage,
} from "./render-paint.js";

function rect(ctx, x, y, w, h, color, radius = 4, stroke = INK) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  if (color) {
    ctx.fillStyle = color;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}
function oval(ctx, x, y, rx, ry, color, stroke) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (color) {
    ctx.fillStyle = color;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
function path(ctx, points, color, stroke = INK) {
  ctx.beginPath();
  for (const [i, point] of points.entries()) {
    if (i === 0) ctx.moveTo(...point);
    else ctx.lineTo(...point);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
function text(ctx, value, x, y, size = 14, color = "#fff9d9") {
  ctx.font = `900 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.strokeText(value, x, y);
  ctx.fillStyle = color;
  ctx.fillText(value, x, y);
}
function line(ctx, points, color, width = 3) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function shadow(ctx, x, y, rx = 28, ry = 10) {
  oval(ctx, x + 3, y + 3, rx + 4, ry + 2, "#49344712");
  oval(ctx, x, y, rx, ry, "#49344729");
}

export function drawStreetProps(ctx, x, y, variant) {
  ctx.save();
  ctx.translate(x, y);
  shadow(ctx, 2, 0, 24, 8);
  if (variant === 0) drawVendingMachine(ctx);
  else if (variant === 1) drawCrates(ctx);
  else if (variant === 2) drawBench(ctx);
  else drawFlowerPlanter(ctx);
  ctx.restore();
}

function drawVendingMachine(ctx) {
  path(ctx, [[-20, -54], [-15, -61], [21, -61], [17, -54]], "#ff9a94");
  path(ctx, [[-20, -54], [-20, 0], [-15, -4], [-15, -61]], "#a92f49");
  rect(ctx, -17, -56, 34, 57, gradient(ctx, -17, 0, 17, 0, "#ff6a6c", "#d93c54"), 3);
  glow(ctx, 0, -38, 26, 26, "#d9fbff", 0.7);
  rect(ctx, -13, -51, 26, 27, "#eafcff", 2);
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const color = ["#ff7a8a", "#ffd25a", "#59b8ee", "#7fcf72"][(row + col) % 4];
      rect(ctx, -11 + col * 6, -49 + row * 8, 4, 6, color, 1.5, null);
    }
  }
  rect(ctx, -12, -19, 17, 9, "#7d2438", 2);
  rect(ctx, 8, -21, 5, 11, "#ffe28b", 1);
  rect(ctx, -14, -4, 28, 3, "#ffffff44", 1, null);
}

function drawCrates(ctx) {
  const crate = (x, y, size) => {
    rect(ctx, x, y - size, size, size, gradient(ctx, x, y - size, x + size, y, "#e9b96f", "#b9803f"), 2);
    rect(ctx, x + 4, y - size + 4, size - 8, size - 8, "#a56f38", 1, null);
    line(ctx, [[x + 5, y - size + 5], [x + size - 5, y - 5]], "#e2ad62", 4);
    rect(ctx, x, y - size, size, 5, "#f7cf8b", 1);
  };
  crate(-22, 1, 28);
  crate(4, 3, 20);
  crate(-15, -26, 18);
}

function drawBench(ctx) {
  for (const x of [-23, 18]) {
    rect(ctx, x, -34, 5, 37, "#4c4a68", 2);
  }
  for (let i = 0; i < 2; i++) {
    rect(ctx, -29, -36 + i * 9, 58, 7, gradient(ctx, 0, -36, 0, -20, "#f0bd78", "#cf8c4e"), 3);
  }
  path(ctx, [[-31, -9], [-27, -17], [30, -17], [31, -9]], "#f3c684");
  rect(ctx, -31, -10, 62, 5, "#c07c45", 2);
  line(ctx, [[-28, -13], [29, -13]], "#b9783f", 1.5);
}

function drawFlowerPlanter(ctx) {
  foliage(
    ctx,
    [[-14, -15, 9, 0.4], [0, -17, 10, 0.6], [14, -15, 9, 0.45]],
    LEAF_TONES.hedge,
    4,
  );
  for (let i = 0; i < 9; i++) {
    const x = -18 + i * 4.5;
    const y = -17 - hash(i * 3 + 1) * 11;
    const color = ["#ff7da8", "#ffdf66", "#ffffff", "#b79bff"][i % 4];
    for (let petal = 0; petal < 5; petal++) {
      const angle = (petal * Math.PI * 2) / 5;
      oval(ctx, x + Math.cos(angle) * 2.7, y + Math.sin(angle) * 2.7, 2.5, 2.5, color);
    }
    oval(ctx, x, y, 1.8, 1.8, i % 4 === 1 ? "#f08f3f" : "#ffe27c");
  }
  rect(ctx, -23, -11, 46, 13, gradient(ctx, 0, -11, 0, 2, "#e79d78", "#b5654f"), 3);
  rect(ctx, -25, -13, 50, 5, "#f6bd98", 2);
}

export function drawLamp(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  shadow(ctx, 0, 0, 13, 5);
  glow(ctx, 0, -86, 46, 46, "#ffe08a", 0.75);
  rect(ctx, -8, -6, 16, 8, "#3c4163", 3);
  rect(ctx, -5, -12, 10, 7, "#4f5680", 2);
  rect(ctx, -2.5, -74, 5, 63, gradient(ctx, -3, 0, 3, 0, "#7580ab", "#3c4163"), 1);
  rect(ctx, -8, -74, 16, 4, "#5a6390", 2);
  path(ctx, [[-10, -97], [10, -97], [7, -74], [-7, -74]], gradient(ctx, 0, -97, 0, -74, "#fffbe0", "#ffcf62"));
  line(ctx, [[0, -96], [0, -75]], "#4f5680", 1.5);
  path(ctx, [[-14, -96], [0, -109], [14, -96]], "#4f5680");
  oval(ctx, 0, -110, 2.6, 2.6, "#ffe28b", INK);
  ctx.restore();
}

function ring(ctx, progress, y = -30) {
  ctx.beginPath();
  ctx.arc(0, y, 38, 0, Math.PI * 2);
  ctx.strokeStyle = "#34374f";
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(
    0,
    y,
    38,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress),
  );
  ctx.strokeStyle = "#ffe66a";
  ctx.lineWidth = 4;
  ctx.stroke();
}

export function drawMission(ctx, type, node, required, active, time, cache) {
  if (cache) {
    const key = `${type}:${node.id}:${node.done ? "done" : active ? "active" : "waiting"}`;
    if (!cache.has(key)) {
      const { canvas: sprite, ctx: sc } = makeCanvas(140, 145, 2);
      sc.translate(70, 105);
      drawMission(sc, type, { ...node, progress: 0 }, required, active, 0);
      cache.set(key, sprite);
    }
    ctx.save();
    const bob = active ? Math.sin(time * 2.5 + node.id) * 2 : 0;
    ctx.translate(0, bob);
    ctx.drawImage(cache.get(key), -70, -105, 140, 145);
    if (node.progress > 0 && !node.done) ring(ctx, node.progress / required);
    ctx.restore();
    return;
  }
  ctx.save();
  shadow(ctx, 0, 0, 30, 11);
  oval(
    ctx,
    0,
    0,
    34,
    15,
    node.done ? "#62e7a248" : active ? "#ffd64365" : "#bac7f02b",
  );
  const bob = Math.sin(time * 2.5 + node.id) * (active ? 2 : 0);
  ctx.translate(0, bob);
  if (node.progress > 0 && !node.done) ring(ctx, node.progress / required);
  const color = node.done ? "#399d77" : active ? "#e69a37" : "#637c9e";
  if (type === 1) {
    rect(ctx, -25, -33, 50, 33, color, 5);
    rect(ctx, -27, -49, 54, 24, node.done ? "#6ac58b" : "#efb248", 10);
    rect(ctx, -19, -47, 5, 45, "#ffe29a", 1);
    rect(ctx, 14, -47, 5, 45, "#ffe29a", 1);
    rect(ctx, -6, -28, 12, 16, "#fff1aa", 3);
    text(ctx, node.done ? "✓" : "⚿", 0, -15, 15);
  } else {
    rect(ctx, -25, -8, 50, 10, "#53627b", 4);
    rect(ctx, -21, -45, 42, 38, color, 6);
    rect(ctx, -16, -40, 32, 20, "#263c57", 3);
    text(
      ctx,
      node.done ? "✓" : type === 2 ? "ϟ" : "⏻",
      0,
      -24,
      22,
      node.done ? "#8bffb1" : "#ffeb88",
    );
    for (let i = 0; i < 3; i++)
      oval(ctx, -10 + i * 10, -13, 2, 2, node.done ? "#8bffb1" : "#fff2bc");
    if (type === 0) {
      rect(ctx, -12, -55, 24, 10, node.done ? "#70e49f" : "#f06468", 5);
      oval(ctx, -2, -54, 7, 2, "#ffcc99");
    } else {
      line(
        ctx,
        [
          [-15, -46],
          [-15, -58],
        ],
        INK,
        3,
      );
      line(
        ctx,
        [
          [15, -46],
          [15, -58],
        ],
        INK,
        3,
      );
      oval(ctx, -15, -59, 4, 4, "#68dff2", INK);
      oval(ctx, 15, -59, 4, 4, "#68dff2", INK);
    }
  }
  text(
    ctx,
    node.done
      ? "できた！"
      : `${node.id + 1} ${type === 1 ? "かぎ" : type === 2 ? "そうち" : "スイッチ"}`,
    0,
    19,
    10,
    active ? "#fff4b2" : "#ecf0ff",
  );
  ctx.restore();
}

// Pictures replace emoji so items look the same on the street and in the buttons.
const ITEM_ART = {
  dash(ctx) {
    path(ctx, [[-1, -9], [18, -20], [15, -13], [21, -12], [14, -6], [17, -3], [6, 0]], "#ffffff");
    path(ctx, [[-17, -6], [-6, -8], [2, 1], [15, 4], [19, 9], [18, 13], [-17, 13], [-19, 4]], "#f0474f");
    rect(ctx, -19, 10, 39, 6, "#fff8ea", 3);
    line(ctx, [[-5, -1], [1, -5]], "#ffffff", 2.4);
    line(ctx, [[-1, 3], [6, -1]], "#ffffff", 2.4);
  },
  freeze(ctx) {
    oval(ctx, 0, 0, 19, 19, gradient(ctx, -12, -15, 12, 17, "#c9f9ff", "#55c2f7", "#2878dc"), INK);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      line(ctx, [[0, 0], [0, -13]], "#ffffff", 2.6);
      line(ctx, [[-4, -12], [0, -8], [4, -12]], "#ffffff", 2.2);
      ctx.restore();
    }
    oval(ctx, -9, -11, 4, 2.4, "#ffffffcc");
  },
  smoke(ctx) {
    for (const [x, y, r] of [[8, -11, 9], [15, -4, 7], [2, -16, 7]]) oval(ctx, x, y, r, r, "#cfa9f5", "#7b58ad");
    oval(ctx, -3, 6, 14, 13, gradient(ctx, -14, -5, 10, 18, "#8d93b8", "#3d4166"), INK);
    rect(ctx, -9, -11, 12, 7, "#5b6190", 2);
    rect(ctx, -16, 4, 26, 5, "#c79bff", 1, null);
    oval(ctx, -8, 0, 3, 2, "#ffffff99");
  },
  barrier(ctx) {
    path(ctx, [[0, -20], [16, -14], [15, 3], [9, 13], [0, 20], [-9, 13], [-15, 3], [-16, -14]], "#eafcff");
    path(ctx, [[0, -15], [11, -10], [11, 2], [6, 10], [0, 14], [-6, 10], [-11, 2], [-11, -10]], gradient(ctx, -8, -12, 8, 14, "#7ff0ff", "#2f8fe0"));
    path(ctx, [[0, -15], [0, 14], [-6, 10], [-11, 2], [-11, -10]], "#ffffff55", null);
  },
  radar(ctx) {
    rect(ctx, -18, -17, 36, 34, gradient(ctx, 0, -17, 0, 17, "#e6edf5", "#94a3bb"), 8);
    oval(ctx, 0, 0, 13, 13, "#0f5a3c", INK);
    oval(ctx, 0, 0, 8, 8, "#0f5a3c", "#5df08e");
    line(ctx, [[-12, 0], [12, 0]], "#5df08e88", 1.4);
    line(ctx, [[0, -12], [0, 12]], "#5df08e88", 1.4);
    path(ctx, [[0, 0], [4, -12], [11, -6]], "#8dffae99", null);
    oval(ctx, -5, 5, 2.4, 2.4, "#ff5a76");
  },
  decoy(ctx) {
    line(ctx, [[0, -14], [0, -20]], INK, 3);
    oval(ctx, 0, -20, 3, 3, "#ffdf66", INK);
    rect(ctx, -15, -14, 30, 20, gradient(ctx, 0, -14, 0, 6, "#ffd3e5", "#f28fb8"), 7);
    rect(ctx, -11, -10, 22, 11, "#3b3a5e", 4);
    oval(ctx, -5, -5, 2.4, 3, "#8ffcff");
    oval(ctx, 5, -5, 2.4, 3, "#8ffcff");
    rect(ctx, -10, 7, 20, 11, "#f7f3ff", 4);
    oval(ctx, 0, 12, 2.6, 2.6, "#ff6d8d");
  },
  rescue(ctx) {
    rect(ctx, -7, -17, 14, 8, null, 4);
    rect(ctx, -19, -12, 38, 28, gradient(ctx, 0, -12, 0, 16, "#ffffff", "#d7e6ee"), 6);
    rect(ctx, -4, -7, 8, 18, "#2fbf87", 2, null);
    rect(ctx, -9, -2, 18, 8, "#2fbf87", 2, null);
  },
  warp(ctx) {
    oval(ctx, 0, 0, 19, 19, gradient(ctx, -12, -14, 12, 16, "#d9b8ff", "#8a5df0", "#4a37b0"), INK);
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      for (let i = 0; i <= 14; i++) {
        const angle = arm * 2.094 + i * 0.27;
        ctx.lineTo(Math.cos(angle) * i * 1.12, Math.sin(angle) * i * 1.12);
      }
      ctx.strokeStyle = "#f7ecff";
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    oval(ctx, -9, -11, 4, 2.4, "#ffffffbb");
  },
};

/** A picture inside a 48px square. `scale` sets the resolution. */
export function makeItemIcon(id, scale = 2) {
  const { canvas, ctx } = makeCanvas(48, 48, scale);
  ctx.translate(24, 25);
  ITEM_ART[id]?.(ctx);
  return canvas;
}

export function makeItemBadge(def, scale = 2) {
  const { canvas, ctx } = makeCanvas(100, 100, scale);
  ctx.translate(50, 50);
  glow(ctx, 0, 0, 48, 48, def.color, 0.95);
  // A pale halo separates the picture from both paving and grass.
  oval(ctx, 0, 0, 27, 27, "#ffffff66", "#ffffffcc");
  ctx.translate(0, 1);
  ctx.scale(1.08, 1.08);
  ITEM_ART[def.id](ctx);
  return canvas;
}

export function drawItemName(ctx, def, y) {
  ctx.font = `900 11px ${FONT}`;
  const width = ctx.measureText(def.name).width + 18;
  rect(ctx, -width / 2, y - 13, width, 19, "#2b3154e8", 9, def.color);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(def.name, 0, y + 1);
}

// The release dock is flat, so actors can stand on it without hiding.
export function drawHunterDock(ctx, waiting, time) {
  ctx.save();
  ctx.transform(1, 0, 0.26, 1, 0, 0);
  rect(ctx, -68, -31, 136, 62, "#262b47", 12);
  rect(ctx, -63, -27, 126, 53, gradient(ctx, 0, -27, 0, 26, "#6c7698", "#444c70"), 9);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-63, -27, 126, 53, 9);
  ctx.roundRect(-52, -18, 104, 35, 6);
  ctx.clip("evenodd");
  for (let i = -8; i < 9; i++) {
    path(ctx, [[i * 16, -28], [i * 16 + 8, -28], [i * 16 - 6, 27], [i * 16 - 14, 27]], "#ffcf4a", null);
  }
  ctx.restore();
  rect(ctx, -52, -18, 104, 35, "#333a5c", 6);
  ctx.restore();
  const pulse = waiting ? 0.75 + Math.sin(time * 5) * 0.25 : 0.4;
  glow(ctx, 0, 0, 52, 21, "#ff4566", pulse);
  oval(ctx, 0, 0, 31, 12, null, "#ff8d98");
  oval(ctx, 0, 0, 19, 7, null, "#ffd0cd");
}

export function makeGateSprite(open) {
  const { canvas, ctx } = makeCanvas(220, 190, 2);
  ctx.translate(110, 155);
  drawGate(ctx, open);
  return canvas;
}

export function drawGateFlow(ctx, time) {
  oval(ctx, 0, -35, 53, 62, "#ffe67c20");
  for (let i = 0; i < 6; i++) {
    const phase = (time * 0.55 + i / 6) % 1;
    const x = Math.sin(i * 2.4) * 39;
    const y = -12 - phase * 88;
    const size = 2 + Math.sin(phase * Math.PI) * 3;
    path(
      ctx,
      [
        [x, y - size],
        [x + size * 0.4, y - 1],
        [x + size, y],
        [x + 1, y + 1],
        [x, y + size],
        [x - 1, y + 1],
        [x - size, y],
        [x - 1, y - 1],
      ],
      "#fffad1",
      null,
    );
  }
  for (let i = 0; i < 7; i++) {
    const yy = (time * 27 + i * 17) % 95;
    rect(ctx, -32 + i * 10, -yy, 3, 24, "#fff2a491", 2, null);
  }
  for (let i = 0; i < 3; i++) {
    const yy = 15 + ((((i * 21 - time * 18) % 63) + 63) % 63);
    path(
      ctx,
      [
        [-22, yy],
        [0, yy - 12],
        [22, yy],
        [22, yy + 7],
        [0, yy - 5],
        [-22, yy + 7],
      ],
      "#ffe158",
      "#b97838",
    );
  }
}

function drawGate(ctx, open) {
  shadow(ctx, 0, 3, 66, 18);
  if (open) {
    oval(ctx, 0, 2, 67, 24, "#ffce3b38");
    const glow = ctx.createLinearGradient(0, -100, 0, 0);
    glow.addColorStop(0, "#fff6a42b");
    glow.addColorStop(0.55, "#ffe56b9c");
    glow.addColorStop(1, "#ffd84cd9");
    rect(ctx, -39, -100, 78, 100, glow, 12, null);
  } else {
    rect(ctx, -39, -99, 78, 100, "#34425435", 5);
    for (let i = 0; i < 7; i++)
      rect(ctx, -35 + i * 11, -97, 4, 96, "#9ca9ba", 1);
    rect(ctx, -40, -52, 80, 6, "#70839b", 1);
    rect(ctx, -10, -51, 20, 23, "#ffd46a", 4);
    text(ctx, "●", 0, -35, 12, INK);
  }
  for (const side of [-1, 1]) {
    rect(ctx, side * 46 - 7, -108, 14, 110, open ? "#f4be3f" : "#d84953", 4);
    rect(ctx, side * 46 - 10, -11, 20, 15, "#f4cf72", 3);
    rect(ctx, side * 46 - 3, -103, 4, 86, "#fff1b6", 1, null);
    const fx = side === -1 ? -91 : 57;
    line(
      ctx,
      [
        [side * 57, -69],
        [side * 57, -124],
      ],
      INK,
      4,
    );
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 4; col++)
        rect(
          ctx,
          fx + col * 8,
          -121 + row * 8,
          8,
          8,
          (row + col) % 2 ? "#304e89" : "#fff8e7",
          0,
          null,
        );
    }
  }
  path(
    ctx,
    [
      [-59, -106],
      [-54, -134],
      [0, -147],
      [54, -134],
      [59, -106],
      [0, -115],
    ],
    "#d93e4e",
  );
  line(
    ctx,
    [
      [-51, -111],
      [-47, -129],
      [0, -140],
      [47, -129],
      [51, -111],
    ],
    "#ffda73",
    3,
  );
  text(ctx, "ゴール", 0, -122, 24);
  for (let i = 0; i < 7; i++)
    oval(
      ctx,
      -42 + i * 14,
      -112 - (3 - Math.abs(i - 3)) * 2,
      2,
      2,
      open ? "#fff9a4" : "#ffb870",
    );
}

export function makeCageSprite(back = false, open = false) {
  const { canvas, ctx } = makeCanvas(120, 150, 2);
  ctx.translate(60, 130);
  if (back) {
    shadow(ctx, 0, 5, 36, 12);
    // Opaque rear panel prevents unrelated actors from looking imprisoned.
    rect(ctx, -29, -72, 58, 74, "#44536d", 3);
    rect(ctx, -26, -68, 52, 67, "#697e96", 2);
    for (let i = 0; i < 5; i++) {
      rect(ctx, -24 + i * 12, -67, 3, 65, "#a1b5c6", 1);
    }
  } else {
    drawCage(ctx, 0, 0, null, open);
  }
  return canvas;
}

export function makeCageDoorSprite() {
  const { canvas, ctx } = makeCanvas(70, 76, 2);
  ctx.translate(34, 65);
  drawCageDoor(ctx);
  return canvas;
}

function drawCageDoor(ctx) {
  for (let i = 0; i < 5; i++) {
    rect(ctx, -27 + i * 13, -60, 3, 61, "#b9cada", 1);
    rect(ctx, -26 + i * 13, -58, 1, 56, "#edf8ff", 0, null);
  }
  rect(ctx, 15, -28, 15, 20, "#ffdb62", 3);
  text(ctx, "●", 22, -15, 10, INK);
}

export function drawCage(ctx, rescue, time, sprite, open = false) {
  if (sprite) {
    ctx.drawImage(sprite, -60, -130, 120, 150);
  } else {
    shadow(ctx, 0, 5, 36, 12);
    path(
      ctx,
      [
        [25, -65],
        [35, -75],
        [35, -5],
        [25, 5],
      ],
      "#48566f",
    );
    path(
      ctx,
      [
        [-32, -69],
        [-23, -79],
        [36, -79],
        [29, -69],
      ],
      "#9aacc3",
    );
    rect(ctx, -33, -70, 66, 9, "#7a8da8", 2);
    if (!open) drawCageDoor(ctx);
    rect(ctx, -33, 0, 66, 9, "#7c8ca6", 2);
    oval(ctx, 18, -82, 19, 11, "#ff51532b");
    rect(ctx, 7, -90, 22, 13, "#ee4f60", 6);
    oval(ctx, 15, -87, 6, 2, "#ffbd99");
  }
  if (Math.sin(time * 4) > 0) oval(ctx, 18, -90, 3, 2, "#fff4a5");
  if (rescue > 0) {
    rect(ctx, -36, -111, 72, 10, "#26394f", 5, "#fff4cf");
    rect(ctx, -33, -108, 66 * Math.min(1, rescue / 6), 4, "#4ce4ef", 2, null);
    text(ctx, "たすける…！", 0, -118, 11);
  }
}
