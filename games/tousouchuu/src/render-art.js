// Small, canvas-only scenery and objective illustrations. No simulation state is changed.
const INK = "#34374f";
const FONT = '"Hiragino Maru Gothic ProN","Meiryo",sans-serif';

function rect(ctx, x, y, w, h, color, radius = 4, stroke = INK) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
}
function oval(ctx, x, y, rx, ry, color, stroke) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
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

export function drawLeaves(ctx, x, y, variant = 0) {
  for (let i = 0; i < 12; i++) {
    const xx = x + ((i * 17 + variant * 5) % 46) - 23;
    const yy = y + ((i * 11) % 25) - 13;
    ctx.save();
    ctx.translate(xx, yy);
    ctx.rotate(((i % 3) - 1) * 0.65);
    oval(ctx, 0, 0, 5, 10, ["#237a43", "#319b49", "#64bd45"][i % 3], "#246441");
    line(
      ctx,
      [
        [0, 5],
        [0, -5],
      ],
      "#a4db56",
      1,
    );
    ctx.restore();
  }
}

export function drawStreetProps(ctx, x, y, variant) {
  ctx.save();
  ctx.translate(x, y);
  shadow(ctx, 0, 0, 23, 8);
  if (variant === 0) {
    rect(ctx, -17, -57, 34, 57, "#e95264");
    rect(ctx, -13, -51, 25, 33, "#243e64", 2);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        rect(
          ctx,
          -10 + col * 7,
          -47 + row * 9,
          4,
          7,
          ["#ffdc6a", "#72e4f5", "#ed9aca"][(row + col) % 3],
          1,
          null,
        );
      }
    }
    rect(ctx, -10, -11, 17, 6, "#25334c", 1);
    oval(ctx, 11, -18, 2, 2, "#ffe28b");
    text(ctx, "のみもの", 0, -60, 9);
  } else if (variant === 1) {
    rect(ctx, -15, -29, 30, 29, "#dba04d", 2);
    rect(ctx, -11, -25, 22, 21, "#bb7d3d", 1);
    line(
      ctx,
      [
        [-10, -24],
        [10, -5],
      ],
      "#edbf70",
      3,
    );
    line(
      ctx,
      [
        [10, -24],
        [-10, -5],
      ],
      "#edbf70",
      3,
    );
    rect(ctx, -18, -32, 36, 6, "#f2bd65", 1);
  } else if (variant === 2) {
    rect(ctx, -25, -5, 5, 10, INK, 1);
    rect(ctx, 19, -5, 5, 10, INK, 1);
    rect(ctx, -29, -16, 58, 11, "#d99550", 2);
    rect(ctx, -29, -37, 58, 17, "#edb86c", 3);
    line(
      ctx,
      [
        [-26, -28],
        [26, -28],
      ],
      "#b77740",
      2,
    );
    line(
      ctx,
      [
        [-25, -12],
        [25, -12],
      ],
      "#ffe0a0",
      2,
    );
  } else {
    rect(ctx, -22, -13, 44, 15, "#d18b69", 3);
    oval(ctx, 0, -14, 21, 8, "#277c47", INK);
    for (let i = 0; i < 7; i++) {
      const xx = -16 + i * 5;
      const yy = -20 - (i % 3) * 4;
      line(
        ctx,
        [
          [xx, -11],
          [xx, yy],
        ],
        "#2b7743",
        2,
      );
      const color = ["#ff6a9d", "#ffdc50", "#b096ff"][i % 3];
      for (let petal = 0; petal < 5; petal++) {
        const angle = (petal * Math.PI * 2) / 5;
        oval(
          ctx,
          xx + Math.cos(angle) * 3,
          yy + Math.sin(angle) * 3,
          3,
          3,
          color,
        );
      }
      oval(ctx, xx, yy, 2, 2, "#fff4a6");
    }
  }
  ctx.restore();
}

export function drawLamp(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  shadow(ctx, 0, 0, 14, 5);
  rect(ctx, -8, -5, 16, 7, "#3b4658", 3);
  rect(ctx, -3, -70, 6, 67, "#49586b", 2);
  oval(ctx, 0, -76, 18, 20, "#ffda671c");
  path(
    ctx,
    [
      [-12, -88],
      [12, -88],
      [8, -66],
      [-8, -66],
    ],
    "#ffe197",
  );
  rect(ctx, -2, -86, 4, 18, "#fff4bf", 1, null);
  path(
    ctx,
    [
      [-16, -88],
      [0, -100],
      [16, -88],
    ],
    "#46586b",
  );
  oval(ctx, 0, -100, 3, 3, "#4c596c", INK);
  rect(ctx, -10, -67, 20, 4, "#526279", 1);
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
      const sprite = document.createElement("canvas");
      sprite.width = 140;
      sprite.height = 145;
      const sc = sprite.getContext("2d");
      sc.translate(70, 105);
      drawMission(sc, type, { ...node, progress: 0 }, required, active, 0);
      cache.set(key, sprite);
    }
    ctx.save();
    const bob = active ? Math.sin(time * 2.5 + node.id) * 2 : 0;
    ctx.translate(0, bob);
    ctx.drawImage(cache.get(key), -70, -105);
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

export function makeItemBadge(def) {
  const canvas = document.createElement("canvas");
  canvas.width = 144;
  canvas.height = 100;
  const ctx = canvas.getContext("2d");
  ctx.translate(72, 47);
  oval(ctx, 0, 0, 30, 30, `${def.color}36`);
  oval(ctx, 0, 0, 24, 24, def.color, INK);
  oval(ctx, 0, 0, 20, 20, "#30415a", "#fff8d6");
  oval(ctx, -8, -11, 9, 4, "#ffffff20");
  text(ctx, def.icon, 0, 8, 26, def.color);
  rect(ctx, -67, 30, 134, 19, "#30394deF", 8, "#fff2cc");
  text(ctx, def.name, 0, 43, 10);
  return canvas;
}

export function makeGateSprite(open) {
  const canvas = document.createElement("canvas");
  canvas.width = 220;
  canvas.height = 190;
  const ctx = canvas.getContext("2d");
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
  const canvas = document.createElement("canvas");
  canvas.width = 120;
  canvas.height = 150;
  const ctx = canvas.getContext("2d");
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
  const canvas = document.createElement("canvas");
  canvas.width = 70;
  canvas.height = 76;
  const ctx = canvas.getContext("2d");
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
    ctx.drawImage(sprite, -60, -130);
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
