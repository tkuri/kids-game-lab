import { SKINS } from "./data.js";

const INK = "#242b40";
const sprites = new Map();
const directions = new WeakMap();
const TAU = Math.PI * 2;

function oval(ctx, x, y, rx, ry, fill, stroke = INK) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function box(ctx, x, y, w, h, fill, radius = 4) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function shape(ctx, points, fill) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function stripe(ctx, points, color, width = 2) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function word(ctx, value, x, y, size, fill) {
  ctx.font = `900 ${size}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = fill;
  ctx.fillText(value, x, y);
}

function palette(role, skin, variant) {
  if (role === "runner" && skin === "default") {
    return ["#ee5055", "#ffd248", "#399fe9", "#71c259"][variant];
  }
  return SKINS[role].find((s) => s[0] === skin)?.[2] || "#3b425b";
}

function runner(ctx, skin, color, variant, view) {
  const back = view === "back";
  const side = view === "side";
  const girl = skin === "default" && variant === 1;
  if (girl) {
    shape(
      ctx,
      [
        [-12, -53],
        [-31, -55],
        [-30, -39],
        [-20, -42],
      ],
      "#73492f",
    );
    oval(ctx, -17, -53, 4, 5, "#ffd94a");
  }
  if (skin === "dino") {
    shape(
      ctx,
      [
        [-9, -17],
        [-31, -8],
        [-23, -21],
        [-18, -29],
      ],
      color,
    );
    for (let i = 0; i < 3; i++)
      shape(
        ctx,
        [
          [-20 - i * 3, -18 + i * 3],
          [-23 - i * 3, -24 + i * 3],
          [-27 - i * 3, -14 + i * 3],
        ],
        "#ffcd67",
      );
  }
  if (skin === "astro") box(ctx, -20, -31, 16, 23, "#93a8be");
  box(ctx, -13, -32, 26, 22, color, 8);
  if (skin === "ghost") {
    shape(
      ctx,
      [
        [-14, -24],
        [14, -24],
        [18, 1],
        [8, -5],
        [0, 1],
        [-8, -5],
        [-18, 1],
      ],
      "#d9fff5",
    );
  } else if (back) {
    box(ctx, -9, -29, 18, 17, "#435671", 5);
    stripe(
      ctx,
      [
        [-5, -26],
        [5, -26],
      ],
      "#b8d8ee",
    );
  } else if (skin === "soccer") {
    stripe(
      ctx,
      [
        [-8, -31],
        [-8, -12],
      ],
      "#fff6df",
      4,
    );
    stripe(
      ctx,
      [
        [8, -31],
        [8, -12],
      ],
      "#fff6df",
      4,
    );
    word(ctx, "10", 0, -17, 11, "#fff");
  } else if (skin === "detective") {
    shape(
      ctx,
      [
        [-12, -31],
        [0, -20],
        [12, -31],
        [9, -15],
        [-9, -15],
      ],
      "#ffe0a2",
    );
    oval(ctx, 0, -17, 1, 1, INK, null);
  } else if (skin === "pirate") {
    stripe(
      ctx,
      [
        [-10, -24],
        [10, -24],
      ],
      "#fff0d5",
      4,
    );
    box(ctx, -14, -14, 28, 5, "#80522e", 1);
    box(ctx, -3, -15, 6, 6, "#ffe070", 1);
  } else if (skin === "astro") {
    box(ctx, -8, -29, 16, 12, "#647f9e", 2);
    oval(ctx, -4, -24, 2, 2, "#ff6d68", null);
    oval(ctx, 4, -24, 2, 2, "#69dbeb", null);
  } else {
    stripe(
      ctx,
      [
        [0, -29],
        [0, -12],
      ],
      "#fff1c9",
      2,
    );
    stripe(
      ctx,
      [
        [-9, -14],
        [-4, -16],
      ],
      "#ffffff90",
    );
    stripe(
      ctx,
      [
        [4, -16],
        [9, -14],
      ],
      "#ffffff90",
    );
  }
  const face = skin === "ghost" ? "#e1fff6" : "#ffdab1";
  oval(ctx, 0, -45, 20, 18, back ? "#68432f" : face);
  if (!back) {
    oval(ctx, -18, -43, 4, 5, face);
    shape(
      ctx,
      [
        [-19, -51],
        [-15, -61],
        [8, -62],
        [20, -53],
        [14, -44],
        [10, -52],
        [2, -46],
        [2, -53],
        [-8, -47],
        [-10, -53],
      ],
      "#68432f",
    );
    const eyes = side ? [7, 15] : [-7, 8];
    for (const x of eyes) {
      oval(ctx, x, -43, side ? 2.6 : 3.8, 5.6, "#fff", null);
      oval(ctx, x + 1, -42, 2.2, 4, "#323243", null);
      oval(ctx, x + 1.5, -44, 0.9, 1.5, "#fff", null);
    }
    oval(ctx, side ? 6 : -12, -36, 3, 1.8, "#f49a87", null);
    oval(ctx, side ? 12 : 1, -35, 3, 2.5, "#ba645c", null);
  }
  if (skin === "ninja") {
    oval(ctx, 0, -48, 22, 19, color);
    box(ctx, -17, -48, 34, 11, face, 5);
    if (!back) {
      oval(ctx, -6, -43, 2.5, 3.5, INK, null);
      oval(ctx, 8, -43, 2.5, 3.5, INK, null);
    }
    box(ctx, -20, -58, 40, 7, "#ee7673", 2);
    shape(
      ctx,
      [
        [-17, -55],
        [-32, -48],
        [-27, -62],
      ],
      "#ee7673",
    );
  } else if (skin === "dino") {
    oval(ctx, 0, -58, 23, 13, color);
    for (const x of [-10, 11]) {
      oval(ctx, x, -66, 6, 6, "#fff9dc");
      oval(ctx, x + 1, -66, 2, 3, INK, null);
    }
    for (let i = 0; i < 5; i++)
      shape(
        ctx,
        [
          [-17 + i * 7, -53],
          [-14 + i * 7, -48],
          [-11 + i * 7, -53],
        ],
        "#fff9dc",
      );
  } else if (skin === "detective") {
    box(ctx, -17, -72, 34, 17, color, 7);
    box(ctx, -17, -59, 34, 5, "#735344", 1);
    box(ctx, -25, -55, 50, 5, color, 2);
  } else if (skin === "pirate") {
    shape(
      ctx,
      [
        [-26, -55],
        [-18, -64],
        [-12, -72],
        [10, -72],
        [19, -63],
        [26, -55],
      ],
      "#394258",
    );
    word(ctx, "★", 0, -58, 13, "#fff5d5");
    if (!back) {
      stripe(
        ctx,
        [
          [-13, -51],
          [13, -35],
        ],
        INK,
        2,
      );
      oval(ctx, -7, -43, 5, 5, INK);
    }
  } else if (skin === "astro") {
    oval(ctx, 0, -47, 25, 24, "#b1edff26", "#f5f7ff");
    stripe(
      ctx,
      [
        [-17, -54],
        [-13, -62],
        [-5, -66],
      ],
      "#fff",
      3,
    );
    box(ctx, -27, -51, 7, 15, "#c0cedb", 3);
    box(ctx, 20, -51, 7, 15, "#c0cedb", 3);
  } else if (skin === "ghost") {
    shape(
      ctx,
      [
        [-20, -48],
        [-18, -62],
        [-8, -70],
        [11, -67],
        [22, -51],
        [16, -56],
        [11, -60],
        [-7, -60],
      ],
      "#effff8",
    );
  } else if (skin === "soccer") {
    box(ctx, -20, -55, 40, 6, "#fff2db", 2);
    stripe(
      ctx,
      [
        [-13, -53],
        [-2, -53],
      ],
      color,
      3,
    );
  } else if (girl) {
    oval(ctx, -11, -61, 5, 5, "#ffd848");
    oval(ctx, -19, -61, 5, 4, "#ffd848");
  } else {
    box(ctx, -20, -65, 40, 15, color, 9);
    box(ctx, side ? 2 : -17, -54, side ? 27 : 39, 6, color, 3);
    box(ctx, -6, -62, 12, 8, skin === "gold" ? "#fff4af" : "#fff4df", 3);
  }
  if (skin === "gold") word(ctx, "✦", 15, -59, 12, "#fff9ce");
}

function hunter(ctx, skin, color, view) {
  const silver = skin === "gold" ? "#fff0a1" : "#bdc9dd";
  const back = view === "back";
  box(ctx, -15, -32, 30, 23, "#292e45", 7);
  shape(
    ctx,
    [
      [-13, -31],
      [0, -37],
      [13, -31],
      [9, -16],
      [0, -12],
      [-9, -16],
    ],
    silver,
  );
  box(ctx, -8, -29, 16, 10, color, 3);
  oval(ctx, 0, -24, 3, 3, back ? "#81daf5" : "#ff6574", null);
  oval(ctx, 0, -46, 22, 20, color);
  shape(
    ctx,
    [
      [-22, -52],
      [-12, -67],
      [-8, -55],
      [-13, -44],
      [-12, -33],
      [-20, -39],
    ],
    silver,
  );
  shape(
    ctx,
    [
      [22, -52],
      [12, -67],
      [8, -55],
      [13, -44],
      [12, -33],
      [20, -39],
    ],
    silver,
  );
  shape(
    ctx,
    [
      [-12, -64],
      [1, -70],
      [14, -62],
      [8, -57],
      [-4, -61],
    ],
    "#65718c",
  );
  if (back) {
    box(ctx, -9, -55, 18, 18, "#47536b", 5);
    stripe(
      ctx,
      [
        [-5, -49],
        [5, -49],
      ],
      "#96cde4",
      2,
    );
    stripe(
      ctx,
      [
        [-5, -44],
        [5, -44],
      ],
      "#96cde4",
      2,
    );
  } else {
    box(ctx, -18, -50, 36, 16, "#191e31", 6);
    shape(
      ctx,
      [
        [-16, -47],
        [0, -41],
        [16, -47],
        [11, -37],
        [0, -34],
        [-11, -37],
      ],
      "#ff3c5a",
    );
    stripe(
      ctx,
      [
        [-12, -44],
        [0, -39],
        [12, -44],
      ],
      "#fff0c5",
      2.5,
    );
    if (view === "side") box(ctx, -19, -48, 12, 12, silver, 3);
  }
  if (skin === "red") {
    stripe(
      ctx,
      [
        [-6, -65],
        [0, -56],
        [6, -65],
      ],
      "#fff1dc",
      3,
    );
    stripe(
      ctx,
      [
        [-10, -19],
        [10, -19],
      ],
      "#ffac6c",
      3,
    );
  } else if (skin === "white") {
    box(ctx, -4, -68, 8, 13, "#5a9ce1", 2);
    stripe(
      ctx,
      [
        [-9, -27],
        [9, -27],
      ],
      "#58c7ed",
      3,
    );
  } else if (skin === "cyber") {
    for (const side of [-1, 1]) {
      stripe(
        ctx,
        [
          [side * 13, -59],
          [side * 27, -70],
        ],
        "#5effeb",
        3,
      );
      oval(ctx, side * 27, -70, 3, 3, "#dcfffd");
      stripe(
        ctx,
        [
          [side * 8, -29],
          [side * 12, -23],
          [side * 8, -17],
        ],
        "#5effeb",
        2,
      );
    }
  } else if (skin === "dragon") {
    for (const side of [-1, 1])
      shape(
        ctx,
        [
          [side * 13, -59],
          [side * 28, -78],
          [side * 25, -56],
          [side * 19, -49],
        ],
        "#ffdd8b",
      );
    shape(
      ctx,
      [
        [-8, -65],
        [0, -78],
        [8, -65],
      ],
      "#d980a3",
    );
  } else if (skin === "samurai") {
    shape(
      ctx,
      [
        [-25, -64],
        [-16, -81],
        [-15, -65],
        [0, -59],
        [15, -65],
        [16, -81],
        [25, -64],
        [0, -52],
      ],
      "#f9d271",
    );
    for (const side of [-1, 1]) box(ctx, side * 16 - 6, -37, 12, 14, color, 2);
  } else if (skin === "gold") {
    shape(
      ctx,
      [
        [-17, -63],
        [-19, -76],
        [-7, -68],
        [0, -80],
        [7, -68],
        [19, -76],
        [17, -63],
      ],
      "#ffe88d",
    );
    oval(ctx, 0, -68, 3, 4, "#ff7082");
  } else if (skin === "rainbow") {
    const colors = ["#ff747f", "#ffe071", "#80e29e", "#72caff", "#be96ff"];
    colors.forEach((c, i) => box(ctx, -15 + i * 6, -64, 6, 9, c, 1));
    colors.forEach((c, i) =>
      stripe(
        ctx,
        [
          [-10, -29 + i * 3],
          [10, -29 + i * 3],
        ],
        c,
        2,
      ),
    );
  }
}

function sprite(role, skin, variant, view) {
  const key = `${role}:${skin}:${variant}:${view}`;
  if (!sprites.has(key)) {
    const canvas = document.createElement("canvas");
    canvas.width = 160;
    canvas.height = 190;
    const ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    ctx.translate(40, 86);
    ctx.lineJoin = "round";
    const color = palette(role, skin, variant);
    if (role === "hunter") hunter(ctx, skin, color, view);
    else runner(ctx, skin, color, variant, view);
    sprites.set(key, canvas);
  }
  return sprites.get(key);
}

function limb(ctx, x, y, angle, length, color, shoe) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  box(ctx, -4, 0, 8, length, color, 4);
  box(ctx, -5, length - 3, shoe ? 13 : 9, 6, shoe || "#ffdab1", 3);
  if (shoe)
    stripe(
      ctx,
      [
        [-3, length + 2],
        [6, length + 2],
      ],
      "#fff3e0",
      1.5,
    );
  ctx.restore();
}

// Only visual state is remembered; movement and collision data remain untouched.
export function drawCharacter(
  ctx,
  a,
  x,
  y,
  time = 0,
  skin = "default",
  scale = 1,
  reduced = false,
) {
  skin ||= "default";
  const hunter = a.role === "hunter";
  const variant = hunter ? 0 : a.id % 4;
  const speed = Math.hypot(a.vx || 0, a.vy || 0);
  const moving = speed > 0.3 && a.status !== "captured";
  let direction = directions.get(a) || { flip: 1, view: "front" };
  if (moving) {
    direction = {
      flip: a.vx < -0.15 ? -1 : a.vx > 0.15 ? 1 : direction.flip,
      view:
        a.vy < -Math.abs(a.vx) * 0.6
          ? "back"
          : Math.abs(a.vx) > Math.abs(a.vy) * 1.4
            ? "side"
            : "front",
    };
    directions.set(a, direction);
  }
  const phase = reduced ? 0 : time * 17 + a.id;
  const swing = moving ? Math.sin(phase) * 0.8 : 0;
  const bob = reduced
    ? 0
    : moving
      ? -Math.abs(Math.sin(phase)) * 2.5
      : Math.sin(time * 2.8 + a.id) * 0.5;
  const color = palette(a.role, skin, variant);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * 1.4, scale * 1.4);
  ctx.lineJoin = "round";
  oval(ctx, 1, 3, 17, 5, "#27374935", null);
  if (a.buffs?.invincible > time && (reduced || Math.floor(time * 10) % 2))
    ctx.globalAlpha *= 0.5;
  if (a.type === "stealth") ctx.globalAlpha *= 0.72;
  if (skin === "ghost") ctx.globalAlpha *= 0.72;
  if (!reduced && moving && (hunter || a.buffs?.dash > time)) {
    ctx.save();
    ctx.translate(0, -30);
    ctx.rotate(Math.atan2((a.vy || 0) * 0.76, (a.vx || 0) + (a.vy || 0) * 0.2));
    for (let i = 0; i < 3; i++) {
      const offset = (time * 8 + i * 0.34) % 1;
      stripe(
        ctx,
        [
          [-22 - offset * 30, -12 + i * 11],
          [-15 - offset * 12, -12 + i * 11],
        ],
        hunter ? "#ff476a99" : "#fff5cacc",
        3 - i * 0.6,
      );
    }
    ctx.restore();
  }
  ctx.scale(direction.flip, 1);
  ctx.translate(0, bob);
  if (skin !== "ghost") {
    limb(
      ctx,
      -6,
      -13,
      swing,
      11,
      hunter ? "#9baac3" : "#3d5275",
      hunter ? "#30384f" : color,
    );
    limb(
      ctx,
      6,
      -13,
      -swing,
      11,
      hunter ? "#9baac3" : "#3d5275",
      hunter ? "#30384f" : color,
    );
  }
  limb(
    ctx,
    -14,
    -29,
    -swing * 0.8 - 0.2,
    12,
    hunter ? "#a6b4ca" : color,
    hunter ? "#343e55" : null,
  );
  limb(
    ctx,
    14,
    -29,
    swing * 0.8 + 0.2,
    12,
    hunter ? "#a6b4ca" : color,
    hunter ? "#343e55" : null,
  );
  ctx.drawImage(
    sprite(a.role, skin, variant, direction.view),
    -40,
    -86,
    80,
    95,
  );
  if (a.buffs?.barrier > time) {
    ctx.beginPath();
    ctx.ellipse(0, -31, 28, 41, 0, 0, TAU);
    ctx.strokeStyle = "#c9fcff";
    ctx.lineWidth = 2;
    ctx.stroke();
    stripe(
      ctx,
      [
        [-22, -47],
        [-18, -57],
        [-12, -61],
      ],
      "#fff",
      2,
    );
  }
  ctx.restore();
}
