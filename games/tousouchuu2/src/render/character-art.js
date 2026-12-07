import { pastelColors } from "../data/cosmetics.js";

export function ellipse(ctx, x, y, rx, ry, fill, stroke = null) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function path(ctx, commands, fill, stroke) {
  ctx.beginPath();
  for (const [method, ...args] of commands) ctx[method](...args);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function star(ctx, x, y, r, color = "#ffe484", points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const size = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

export function heart(ctx, x, y, size, color = "#f597b6") {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  path(
    ctx,
    [
      ["moveTo", 0, 7],
      ["bezierCurveTo", -25, -8, -9, -23, 0, -12],
      ["bezierCurveTo", 9, -23, 25, -8, 0, 7],
    ],
    color,
  );
  ctx.restore();
}

function bow(ctx, x, y, color) {
  path(
    ctx,
    [
      ["moveTo", x, y],
      ["bezierCurveTo", x - 25, y - 23, x - 27, y + 21, x, y + 4],
      ["bezierCurveTo", x + 27, y + 21, x + 25, y - 23, x, y],
    ],
    color,
    "#b47c95",
  );
  ellipse(ctx, x, y + 2, 5, 6, color, "#b47c95");
}

function hat(ctx, kind, accent) {
  if (kind === "knit") {
    path(
      ctx,
      [["moveTo", -29, -71], ["bezierCurveTo", -30, -106, 13, -111, 30, -78], ["closePath"]],
      "#ffe18c",
      "#b58b5c",
    );
    for (let x = -21; x < 24; x += 9) {
      path(
        ctx,
        [
          ["moveTo", x, -79],
          ["quadraticCurveTo", x - 7, -94, x + 4, -98],
        ],
        null,
        "#ebbf68",
      );
    }
    ctx.lineWidth = 7;
    path(
      ctx,
      [
        ["moveTo", -30, -75],
        ["quadraticCurveTo", 2, -85, 31, -76],
      ],
      null,
      "#f4ca72",
    );
    ctx.lineWidth = 2.8;
    ellipse(ctx, 24, -102, 11, 10, "#fffae9", "#b58b5c");
  } else if (kind === "beret") {
    ellipse(ctx, 0, -81, 34, 12, "#99c3ed", "#6c88b9");
    path(
      ctx,
      [
        ["moveTo", -7, -92],
        ["quadraticCurveTo", -2, -101, 3, -94],
      ],
      null,
      "#6c88b9",
    );
    path(
      ctx,
      [
        ["moveTo", -26, -76],
        ["quadraticCurveTo", 0, -68, 28, -78],
      ],
      null,
      "#6c88b9",
    );
  } else if (kind === "crown") {
    path(
      ctx,
      [
        ["moveTo", -18, -83],
        ["lineTo", -22, -104],
        ["lineTo", -8, -95],
        ["lineTo", 0, -111],
        ["lineTo", 9, -95],
        ["lineTo", 23, -104],
        ["lineTo", 18, -82],
        ["closePath"],
      ],
      "#ffe28b",
      "#bf965f",
    );
    heart(ctx, 0, -91, 8, "#f79fb8");
  } else if (kind === "wizard") {
    path(
      ctx,
      [
        ["moveTo", -30, -79],
        ["quadraticCurveTo", -5, -112, 10, -119],
        ["quadraticCurveTo", 8, -95, 30, -79],
        ["closePath"],
      ],
      "#b9a2e0",
      "#8975ad",
    );
    star(ctx, 2, -96, 7);
  } else if (kind === "flowers") {
    for (let i = 0; i < 7; i++)
      flower(ctx, -29 + i * 10, -78 - Math.sin((i / 6) * Math.PI) * 12, 7, i % 2 ? "#fff5ac" : "#f8bdce");
  }
}

export function flower(ctx, x, y, size, color = "#f9b7d1") {
  for (let i = 0; i < 5; i++)
    ellipse(
      ctx,
      x + Math.cos(i * 1.257) * size * 0.6,
      y + Math.sin(i * 1.257) * size * 0.6,
      size * 0.52,
      size * 0.52,
      color,
    );
  ellipse(ctx, x, y, size * 0.35, size * 0.35, "#ffeaa3");
}

function appendages(ctx, c, fill, outline, sway) {
  if (c.wings) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      path(
        ctx,
        [
          ["moveTo", 31, -34],
          ["bezierCurveTo", 68, -57, 65, -31, 51, -31],
          ["bezierCurveTo", 72, -32, 60, -11, 35, -20],
        ],
        "#fffbed",
        "#d5bb8a",
      );
      ctx.restore();
    }
  }
  if (["antenna", "droop", "bunny"].includes(c.ears)) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 24, -69);
      ctx.rotate(side * (0.05 + sway * 0.13));
      if (c.ears === "bunny") {
        if (side === 1)
          path(
            ctx,
            [
              ["moveTo", -10, 7],
              ["bezierCurveTo", -21, -42, -8, -75, 6, -67],
              ["bezierCurveTo", 24, -55, 35, -31, 19, -30],
              ["quadraticCurveTo", 14, -35, 11, -42],
              ["quadraticCurveTo", 20, -8, 10, 7],
            ],
            fill,
            outline,
          );
        else
          path(
            ctx,
            [
              ["moveTo", -10, 7],
              ["bezierCurveTo", -27, -54, -9, -78, 6, -57],
              ["bezierCurveTo", 17, -27, 20, -4, 10, 7],
            ],
            fill,
            outline,
          );
        ellipse(ctx, 0, -29, 6, 20, "#f8c7d6");
      } else {
        const length = c.ears === "antenna" ? 24 : 49;
        path(
          ctx,
          [
            ["moveTo", -7, -6],
            ["bezierCurveTo", side * 32, -14, side * 50, length, side * 29, length],
            ["bezierCurveTo", side * 9, length + 3, side * 4, 17, -7, 10],
          ],
          fill,
          outline,
        );
        path(
          ctx,
          [
            ["moveTo", side * 24, 12],
            ["quadraticCurveTo", side * 40, length - 2, side * 25, length - 8],
          ],
          null,
          "#f0c8d3",
        );
      }
      ctx.restore();
    }
  }
  if (c.ears === "antenna") {
    for (const side of [-1, 1]) {
      const tip = side * (25 + sway * 5);
      path(
        ctx,
        [
          ["moveTo", side * 17, -76],
          ["quadraticCurveTo", side * 18, -99, tip, -112],
        ],
        null,
        outline,
      );
      ellipse(ctx, tip, -113, 8, 8, "#ffe284", "#c39c60");
      ellipse(ctx, tip - 2, -116, 2.7, 2.7, "#fffdf0");
    }
  }
  if (c.tail) {
    if (c.tail === "heart") heart(ctx, -43, -10, 18);
    else if (c.tail === "star") star(ctx, -43, -12, 15);
    else ellipse(ctx, -41, -10, 15, 12, fill, outline);
  }
}

function glasses(ctx, kind) {
  ctx.lineWidth = 3;
  for (const side of [-1, 1]) {
    const x = side * 19;
    if (kind === "heart") {
      heart(ctx, x, -40, 22, "#413748");
    } else if (kind === "star") {
      star(ctx, x, -47, 18, "#413748");
    } else if (kind === "square" || kind === "zigzag") {
      ctx.beginPath();
      ctx.roundRect(x - 17, -60, 33, 25, kind === "zigzag" ? 2 : 6);
      ctx.fillStyle = "#413748";
      ctx.fill();
      ctx.strokeStyle = "#786d82";
      ctx.stroke();
    } else {
      ellipse(ctx, x, -48, 17, 14, "#413748", "#786d82");
    }
    path(
      ctx,
      [
        ["moveTo", x - 7, -54],
        ["lineTo", x + 2, -45],
      ],
      null,
      "#b1a4ba",
    );
  }
  path(
    ctx,
    [
      ["moveTo", -4, -50],
      ["quadraticCurveTo", 0, -54, 4, -50],
    ],
    null,
    "#54435e",
  );
}

function body(ctx, ghost, fill, stroke) {
  if (ghost) {
    path(
      ctx,
      [
        ["moveTo", 0, -84],
        ["bezierCurveTo", -36, -85, -39, -64, -40, -43],
        ["bezierCurveTo", -41, -20, -49, -11, -51, -5],
        ["quadraticCurveTo", -34, 4, -23, -4],
        ["quadraticCurveTo", -8, 9, 4, -2],
        ["quadraticCurveTo", 20, 7, 28, -5],
        ["quadraticCurveTo", 43, 0, 51, -11],
        ["bezierCurveTo", 35, -18, 42, -39, 39, -57],
        ["bezierCurveTo", 36, -76, 19, -85, 0, -84],
        ["closePath"],
      ],
      fill,
      stroke,
    );
  } else {
    path(
      ctx,
      [
        ["moveTo", 0, -83],
        ["bezierCurveTo", -39, -85, -48, -60, -46, -32],
        ["bezierCurveTo", -46, -3, -24, 0, 0, -2],
        ["bezierCurveTo", 26, 0, 47, -6, 46, -32],
        ["bezierCurveTo", 48, -61, 37, -83, 0, -83],
        ["closePath"],
      ],
      fill,
      stroke,
    );
  }
}

// All actors, portrait icons and wardrobe previews share this billboard artwork.
export function drawCharacter(ctx, actor, x, y, size, time = 0, options = {}) {
  const c = { ...actor.character, ...options.look };
  c.color = pastelColors[c.color] ?? c.color ?? "#fff5de";
  const ghost = actor.role === "hunter";
  const outline = ghost ? "#9e87b7" : "#aa8271";
  const reduced = options.reduced;
  const phase = actor.animPhase ?? time * 3;
  const moving = actor.speed01 ?? 0;
  const wave = reduced ? 0 : Math.sin(phase * 2) * moving;
  const dance = options.dance;
  const idle = !moving && options.idle;
  const sleep = actor.state === "sleeping" || (idle && Math.sin(time * 0.13 + x) > 0.75);
  const jump = (actor.jumpZ ?? 0) * 25 + (options.hop ?? 0);
  const bob = reduced
    ? 0
    : ghost
      ? Math.sin(time * 3 + phase) * 3 - 6
      : Math.abs(wave) * -4 + Math.sin(time * 2) * 0.8;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ellipse(ctx, 0, 1, ghost ? 27 : 33, ghost ? 6 : 8, ghost ? "#9485a529" : "#8d957638");
  if (actor.player && !options.portrait) {
    ctx.lineWidth = 3;
    ellipse(ctx, 0, 0, 43, 13, "#fff3a252", "#e3b74f");
    for (const side of [-1, 1]) star(ctx, side * 39, 0, 9, "#edbf57");
  }
  const danceHop =
    c.dance === "sway"
      ? 0
      : Math.abs(Math.sin(time * (c.dance === "hop" ? 6 : 4) + phase)) * (c.dance === "hop" ? 16 : 7);
  ctx.translate(0, bob - jump - (dance && !reduced ? danceHop : 0));
  ctx.rotate(dance && !reduced ? Math.sin(time * (c.dance === "spin" ? 6 : 3) + phase) * 0.18 : wave * 0.025);
  if (dance && c.dance === "spin" && !reduced)
    ctx.scale(0.35 + Math.abs(Math.cos(time * 3 + phase)) * 0.65, 1);
  ctx.scale(Math.cos(actor.facing ?? 0) < -0.15 ? -1 : 1, 1);
  const stretch = reduced
    ? 0
    : (jump > 3 ? 0.06 : moving ? -Math.abs(wave) * 0.025 : Math.sin(time * 2) * 0.014) -
      (options.squash ?? 0);
  ctx.scale(1 - stretch, 1 + stretch);
  ctx.lineWidth = 2.8;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const gradient = ctx.createRadialGradient(-21, -72, 3, 8, -36, 68);
  gradient.addColorStop(0, "#fffefa");
  gradient.addColorStop(0.55, c.color);
  gradient.addColorStop(1, ghost ? "#d9c9ed" : "#f7d8dc");
  appendages(ctx, c, gradient, outline, reduced ? 0 : (options.sway ?? (wave || Math.sin(time * 2) * 0.25)));
  if (!ghost) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * 22, -3 - side * wave * 5);
      ctx.rotate(side * wave * 0.35);
      const shoe = c.shoes === "rainbow" ? (side < 0 ? "#b4d9ef" : "#f6b8d5") : c.color;
      ellipse(ctx, 0, 0, 15, 10, shoe, outline);
      ellipse(ctx, 1, 0, 5, 4, "#e9a4b99c");
      for (let i = -1; i <= 1; i++) ellipse(ctx, i * 5, -5, 1.8, 2, "#e6a6bd");
      if (c.shoes === "rainbow")
        path(
          ctx,
          [
            ["moveTo", -10, 3],
            ["quadraticCurveTo", 0, 8, 10, 3],
          ],
          null,
          "#ffe497",
        );
      ctx.restore();
    }
    body(ctx, false, gradient, outline);
  } else {
    body(ctx, true, gradient, outline);
  }
  path(
    ctx,
    [
      ["moveTo", -30, -63],
      ["quadraticCurveTo", -25, -76, -9, -77],
    ],
    null,
    "#fffdfaaf",
  );
  // Sparse, fixed flecks suggest soft fabric without shimmering while moving.
  for (let i = 0; i < 17; i++) {
    const px = -28 + ((i * 13.7) % 56);
    const py = -68 + ((i * 17.3) % 54);
    ellipse(ctx, px, py, 0.65, 0.55, "#b9928030");
  }
  if (c.ears === "puff" || c.ears === "spiky") {
    for (let i = 0; i < 7; i++) {
      const px = -31 + i * 10;
      const py = -74 - Math.sin((i / 6) * Math.PI) * 12;
      if (c.ears === "spiky")
        path(
          ctx,
          [
            ["moveTo", px - 8, py + 7],
            ["quadraticCurveTo", px - 8, py - 10, px, py - 12],
            ["lineTo", px + 9, py + 4],
          ],
          gradient,
          outline,
        );
      else ellipse(ctx, px, py, 11, 10, gradient, outline);
    }
    ellipse(ctx, 0, -69, 31, 8, gradient);
  }
  const faceY = Math.sin(actor.facing ?? 0) * 3;
  ctx.save();
  ctx.translate(2, faceY);
  for (const side of [-1, 1]) {
    const blush = ctx.createRadialGradient(side * 29, -30, 1, side * 29, -30, 13);
    blush.addColorStop(0, "#f4a5b78c");
    blush.addColorStop(1, "#f4a5b700");
    ellipse(ctx, side * 29, -30, 13, 9, blush);
  }
  if (actor.state === "dizzy") {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      for (let a = 0; a < 13; a += 0.15)
        ctx.lineTo(side * 18 + Math.cos(a) * a * 0.65, -47 + Math.sin(a) * a * 0.65);
      ctx.strokeStyle = "#655268";
      ctx.stroke();
    }
  } else if (sleep) {
    for (const side of [-1, 1])
      path(
        ctx,
        [
          ["moveTo", side * 18 - 8, -46],
          ["quadraticCurveTo", side * 18, -39, side * 18 + 8, -46],
        ],
        null,
        "#68545a",
      );
  } else if (ghost || c.glasses) glasses(ctx, c.glasses ?? "round");
  else {
    for (const side of [-1, 1]) {
      const big = actor.mood === "surprised" ? 1.15 : 1;
      ellipse(ctx, side * 18, -47, 7.5 * big, 12 * big, "#513e40");
      ellipse(ctx, side * 18 - 2, -51, 2.9, 4, "#fffdf4");
      ellipse(ctx, side * 18 + 2, -43, 1.5, 2, "#fff3d7");
    }
  }
  if (moving > 0.2 || ghost || dance || actor.emoteT > 0) {
    path(
      ctx,
      [
        ["moveTo", -7, -29],
        ["quadraticCurveTo", 0, -24, 7, -29],
        ["bezierCurveTo", 9, -8, -9, -8, -7, -29],
      ],
      "#a75c72",
      "#8d6270",
    );
    ellipse(ctx, 0, -18, 4.5, 4, "#f8a5ba");
  } else
    path(
      ctx,
      [
        ["moveTo", -5, -27],
        ["quadraticCurveTo", 0, -21, 5, -27],
      ],
      null,
      "#8a6063",
    );
  ctx.restore();
  // Mitten hands wave inside the cage and reach forward during a tag.
  for (const side of [-1, 1]) {
    const reach = ghost && (actor.reachT > 0 || actor.aiState?.task === "chase") ? 10 : 0;
    const handY =
      actor.state === "caged" || dance
        ? -39 - (reduced ? 0 : Math.sin(time * 7 + side) * 7)
        : -24 + side * wave * 4;
    ellipse(ctx, side * (41 + reach), handY, 10, 11, "#fff9f1", outline);
  }
  if (c.scarf)
    path(
      ctx,
      [
        ["moveTo", -25, -17],
        ["quadraticCurveTo", 0, -5, 27, -18],
        ["lineTo", 30, -9],
        ["lineTo", 14, -4],
        ["lineTo", 20, 13],
        ["lineTo", 5, 6],
        ["lineTo", 2, -5],
        ["quadraticCurveTo", -18, -5, -25, -17],
      ],
      "#b79ada",
    );
  hat(ctx, c.hat, c.accent);
  if (c.ribbon)
    bow(
      ctx,
      ghost || c.id === "poron" ? 0 : 26,
      ghost || c.id === "poron" ? -18 : -76,
      c.ribbon === "blue" ? "#8fbce9" : c.ribbon === "yellow" ? "#ffe28c" : "#f7a3c3",
    );
  if (actor.barrierT > 0 || actor.invulnT > 0) {
    const bubble = ctx.createRadialGradient(-20, -64, 5, 0, -42, 64);
    bubble.addColorStop(0, "#ffffff00");
    bubble.addColorStop(0.85, "#c9effa15");
    bubble.addColorStop(1, "#b9ddf380");
    ellipse(ctx, 0, -44, 59, 61, bubble, "#e9fbff");
    path(
      ctx,
      [
        ["moveTo", -43, -65],
        ["quadraticCurveTo", -31, -91, -10, -94],
      ],
      null,
      "#ffffff",
    );
  }
  if (actor.state === "floating") {
    for (let i = 0; i < 5; i++) ellipse(ctx, -37 + i * 18, -8 - (i % 2) * 5, 20, 12, "#fffafaee", "#ded2ec");
  }
  if (sleep || actor.state === "dizzy") {
    ctx.fillStyle = "#9b83b8";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(sleep ? "Z z z" : "✦ ✦", 24, -96);
  }
  if (actor.mood === "surprised" && !ghost) {
    path(
      ctx,
      [
        ["moveTo", 47, -65],
        ["quadraticCurveTo", 34, -45, 47, -45],
        ["quadraticCurveTo", 59, -45, 47, -65],
      ],
      "#a9dbea",
      "#88b7ce",
    );
  }
  if (ghost && (actor.reachT > 0 || actor.aiState?.task === "chase")) star(ctx, 33, -57, 10, "#fff5b2", 4);
  if (actor.player && !options.portrait) {
    path(ctx, [["moveTo", -6, -129], ["lineTo", 6, -129], ["lineTo", 0, -119], ["closePath"]], "#e9b94e");
  }
  ctx.restore();
}

const portraits = new Map();
export function portrait(character, look = {}, size = 96) {
  const key = JSON.stringify([character.id, look, size]);
  if (!portraits.has(key)) {
    const canvas = document.createElement("canvas");
    canvas.width = size * 2;
    canvas.height = size * 2;
    const ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    drawCharacter(
      ctx,
      { character, role: character.role, facing: 0 },
      size / 2,
      size * 0.89,
      size * 0.65,
      0,
      { look, portrait: true, reduced: true },
    );
    portraits.set(key, canvas.toDataURL());
  }
  return portraits.get(key);
}
