// Characters: cached heads and bodies, with jointed limbs drawn live each frame.
import { SKINS } from "./data.js";
import { TAU, makeCanvas, box, oval, poly, line, gradient, glow } from "./render-paint.js";

const INK = "#262a45";
const SKIN = "#ffdcb8";
const SKIN_SHADE = "#f3b993";
const HEAD_Y = -46;
const SPRITE = { width: 96, height: 100, x: 48, y: 88, scale: 3 };
const sprites = new Map();
const poses = new WeakMap();

const KIDS = [
  { top: "#ee4b52", dark: "#b52c45", shorts: "#35549a", hair: "#5d3a2b", cap: true, pack: "#3c3f5c" },
  { top: "#ffcc3f", dark: "#dc9328", shorts: "#4a4f74", hair: "#7a4a2c", ponytail: true, pack: "#f3f4fa" },
  { top: "#3d9bec", dark: "#2768b9", shorts: "#3c4263", hair: "#4a3330", cap: true, pack: "#e9743f" },
  { top: "#68bf55", dark: "#3b8c4b", shorts: "#7a5b46", hair: "#6b4128", cap: true, pack: "#5b4a86" },
];

function outfit(role, skin, variant) {
  if (role === "hunter") {
    const color = SKINS.hunter.find((s) => s[0] === skin)?.[2] || "#3b425b";
    return { top: color, dark: "#1d2138" };
  }
  if (skin === "default") return KIDS[variant];
  const color = SKINS.runner.find((s) => s[0] === skin)?.[2] || "#42a6ef";
  const looks = {
    ninja: { dark: "#3d3560", shorts: "#4b4175", hair: "#2f2a45", pack: "#8b3f52" },
    soccer: { dark: "#2a8a74", shorts: "#f7f7ff", hair: "#3b2c2a" },
    detective: { dark: "#8f6540", shorts: "#6b4c3a", hair: "#4b3026" },
    dino: { dark: "#4a9340", shorts: "#79c957", hair: "#5d3a2b" },
    astro: { dark: "#a9b4cc", shorts: "#e9eaf2", hair: "#5d3a2b", pack: "#8fa3c2" },
    pirate: { dark: "#99404f", shorts: "#3f4668", hair: "#3e2a28" },
    gold: { dark: "#d9982e", shorts: "#fff3c2", hair: "#7a4a2c", cap: true, pack: "#fff0ad" },
    ghost: { dark: "#83d6d4", shorts: "#d9fff5", hair: "#d9fff5" },
  };
  return { top: color, ...looks[skin] };
}

function curve(ctx, start, segments, fill, stroke = INK, width = 2) {
  ctx.beginPath();
  ctx.moveTo(...start);
  for (const s of segments) {
    if (s.length === 2) ctx.lineTo(...s);
    else if (s.length === 4) ctx.quadraticCurveTo(...s);
    else ctx.bezierCurveTo(...s);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

// One rounded limb: a dark pass underneath gives the same outline as the body.
function tube(ctx, points, color, width) {
  line(ctx, points, INK, width + 3.2);
  line(ctx, points, color, width);
}

/* ---------- children ---------- */

function kidBody(ctx, look, skin, view) {
  const back = view === "back";
  const side = view === "side";
  const w = side ? 10 : 12;
  if (skin === "dino") {
    curve(ctx, [-6, -20], [[-20, -18, -31, -6], [-20, -6, -6, -9]], look.top);
    for (const [x, y] of [[-14, -18], [-21, -14]]) {
      poly(ctx, [[x - 3, y + 2], [x - 4, y - 6], [x + 4, y]], "#ffcd67", INK, 1.5);
    }
  }
  if (look.pack && side) box(ctx, -17, -31, 11, 17, look.pack, 5, INK, 2);
  // Shorts, then a hoodie that widens slightly toward the hem.
  curve(ctx, [-w + 2, -17], [[w - 2, -17], [w - 1, -9], [1.5, -9], [0, -11.5], [-1.5, -9], [-w + 1, -9]], look.shorts);
  const cloth = gradient(ctx, -w, -32, w, -13, look.top, look.top, look.dark);
  if (skin === "ghost") {
    curve(ctx, [-11, -31], [[0, -36, 11, -31], [15, -12, 16, 2], [11, -4, 7, 1], [2, -4, -2, 1], [-7, -4, -11, 1], [-14, -4, -16, 1], [-15, -14, -11, -31]], gradient(ctx, 0, -32, 0, 2, "#f2fffb", "#a6ebe6"));
    return;
  }
  curve(ctx, [-w + 3, -32], [[0, -35, w - 3, -32], [w, -28, w + 0.5, -14], [0, -11, -w - 0.5, -14], [-w, -28, -w + 3, -32]], cloth);
  line(ctx, [[-w + 1.6, -15.6], [0, -13.7], [w - 1.6, -15.6]], look.dark, 2);
  if (back && look.pack) {
    box(ctx, -9.5, -32, 19, 18, look.pack, 6, INK, 2);
    box(ctx, -6.5, -23, 13, 7, "#ffffff33", 3, INK, 1.4);
    line(ctx, [[-5, -29], [5, -29]], "#ffffff66", 1.6);
    return;
  }
  if (back) return;
  if (look.pack) {
    const at = side ? [-2] : [-8, 8];
    for (const x of at) line(ctx, [[x, -31], [x * 1.1, -17]], look.pack === "#f3f4fa" ? "#c98b2d" : look.pack, 3);
  }
  const mid = side ? 4 : 0;
  if (skin === "soccer") {
    line(ctx, [[mid - 7, -31], [mid - 7, -14]], "#fff6df", 2.6);
    line(ctx, [[mid + 7, -31], [mid + 6, -14]], "#fff6df", 2.6);
    ctx.font = "900 10px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fff";
    ctx.fillText("10", mid, -18);
  } else if (skin === "detective") {
    poly(ctx, [[mid - 7, -32], [mid, -21], [mid + 7, -32]], "#fff4dd", INK, 1.4);
    poly(ctx, [[mid - 2, -28], [mid + 2, -28], [mid + 1.5, -18], [mid - 1.5, -18]], "#b94b52", INK, 1);
    box(ctx, -w + 1, -18, w * 2 - 2, 3, "#7b5437", 1);
  } else if (skin === "pirate") {
    for (const y of [-28, -23]) line(ctx, [[-w + 3, y], [w - 3, y]], "#fff0d5", 2.4);
    box(ctx, -w, -17, w * 2, 4, "#80522e", 1, INK, 1.2);
    box(ctx, mid - 3, -18, 6, 6, "#ffe070", 1, INK, 1.2);
  } else if (skin === "astro") {
    box(ctx, mid - 6.5, -29, 13, 10, "#5f779c", 3, INK, 1.4);
    oval(ctx, mid - 3, -24, 1.8, 1.8, "#ff6d68");
    oval(ctx, mid + 3, -24, 1.8, 1.8, "#69dbeb");
  } else if (skin === "ninja") {
    line(ctx, [[mid - 6, -32], [mid + 4, -20]], "#e8dff8", 2.4);
    line(ctx, [[mid + 6, -32], [mid - 2, -24]], "#e8dff8", 2.4);
    box(ctx, -w, -18, w * 2, 4.5, "#ee7673", 1, INK, 1.2);
  } else if (skin === "dino") {
    oval(ctx, mid, -20, 6.5, 8, "#e9f7b8");
    for (const y of [-24, -20, -16]) line(ctx, [[mid - 4, y], [mid + 4, y]], "#b9d987", 1.2);
  } else {
    // White shirt under an open hood collar, with a zip and pockets.
    poly(ctx, [[mid - 4.5, -33], [mid, -27], [mid + 4.5, -33]], "#fffaf0", INK, 1.2);
    line(ctx, [[mid, -27], [mid, -14]], "#fff3d6", 1.6);
    if (!side) {
      line(ctx, [[-8, -18], [-4.5, -20]], look.dark, 1.6);
      line(ctx, [[8, -18], [4.5, -20]], look.dark, 1.6);
    }
  }
}

function eye(ctx, x, y, w, h, mood) {
  if (mood === "blink") {
    ctx.beginPath();
    ctx.arc(x, y - 1, w, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    return;
  }
  oval(ctx, x, y, w + 1.1, h + 0.9, "#fffdf8");
  oval(ctx, x + 0.3, y + 0.3, w, h, "#33263a");
  oval(ctx, x + 0.3, y + h * 0.45, w * 0.72, h * 0.45, "#93583f");
  oval(ctx, x - w * 0.25, y - h * 0.42, w * 0.46, h * 0.34, "#ffffff");
  oval(ctx, x + w * 0.42, y + h * 0.42, w * 0.24, h * 0.17, "#ffffffcc");
  line(ctx, [[x - w - 0.7, y - h * 0.5], [x - w * 0.3, y - h - 0.6], [x + w + 0.7, y - h * 0.55]], INK, 1.7);
}

function kidFace(ctx, side, mood, brow) {
  const eyes = side ? [[5.2, 3.1], [14, 2.1]] : [[-6.6, 3.1], [6.6, 3.1]];
  const worried = mood === "scared" || mood === "sad";
  eyes.forEach(([x, w], i) => {
    eye(ctx, x, 3, w, 5, mood);
    // Raised inner brows look worried, lowered ones look determined.
    const inner = i === 0 ? 1 : -1;
    const slope = worried ? -1.7 : 0.5;
    line(ctx, [[x - 3 * inner, -4.8 - slope * -0.5], [x + 3 * inner, -4.8 + slope]], brow, 2);
  });
  const mid = side ? 10 : 0;
  oval(ctx, side ? 1 : -11, 9, 3, 1.8, "#ff9b8c99");
  if (!side) oval(ctx, 11, 9, 3, 1.8, "#ff9b8c99");
  if (mood === "sad") {
    ctx.beginPath();
    ctx.arc(mid, 13.5, 3, 1.15 * Math.PI, 1.85 * Math.PI);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    oval(ctx, eyes[0][0] - 3.6, 9, 1.4, 2.2, "#8fdcff", "#4fa5d8", 0.8);
  } else {
    const open = mood === "scared" ? 4.2 : 3;
    curve(ctx, [mid - 3.6, 9.6], [[mid, 8.8, mid + 3.6, 9.6], [mid + 3.4, 9.6 + open * 1.5, mid, 9.8 + open * 1.2], [mid - 3.4, 9.6 + open * 1.5, mid - 3.6, 9.6]], "#a9324a", INK, 1.4);
    oval(ctx, mid, 9.8 + open * 0.75, 1.8, 1.1, "#ff8f8f");
  }
  if (mood === "scared") {
    for (const [x, y] of side ? [[-12, -8], [-15, -1]] : [[17, -9], [20, -2]]) {
      curve(ctx, [x, y - 4], [[x + 3.4, y + 1, x, y + 2.4], [x - 3.4, y + 1, x, y - 4]], "#9be4ff", "#3f9fd2", 1.1);
    }
  }
}

function capHat(ctx, look, view, badge = "#fff8e8") {
  const back = view === "back";
  const side = view === "side";
  const fill = gradient(ctx, -14, -24, 14, -4, look.top, look.top, look.dark);
  curve(ctx, [-18, -4], [[-19, -23, 0, -24], [19, -23, 18, -4], [0, -9, -18, -4]], fill);
  line(ctx, [[0, -23], [side ? 5 : 0, -8]], look.dark, 1.3);
  oval(ctx, -8, -17, 3.6, 2.2, "#ffffff66");
  oval(ctx, 0, -23.6, 2.6, 1.6, look.dark, INK, 1.2);
  if (back) {
    curve(ctx, [-7, -6], [[0, -15, 7, -6]], look.hair, INK, 1.6);
    line(ctx, [[-7, -6], [7, -6]], look.dark, 2.6);
  } else if (side) {
    curve(ctx, [4, -9], [[18, -13, 30, -4], [20, -1.5, 5, -4]], look.top);
    line(ctx, [[8, -4.4], [26, -3.6]], look.dark, 1.8);
  } else {
    oval(ctx, 0, -14.5, 5.2, 4.6, badge, INK, 1.3);
    curve(ctx, [-17, -5], [[0, -15, 17, -5], [0, -0.5, -17, -5]], look.top);
    curve(ctx, [-14, -4.8], [[0, -2.4, 14, -4.8], [0, -0.6, -14, -4.8]], look.dark, null);
  }
}

function kidHead(ctx, look, skin, view, mood) {
  const back = view === "back";
  const side = view === "side";
  const face = skin === "ghost" ? "#effffb" : SKIN;
  const hair = gradient(ctx, -14, -18, 14, 14, look.hair, look.hair, "#2f2233");
  if (look.ponytail) {
    if (side) curve(ctx, [-13, -9], [[-27, -17, -31, -2], [-31, 8, -24, 13], [-24, 2, -13, 3]], hair);
    else if (back) curve(ctx, [-5, -12], [[-11, 6, -4, 19], [0, 23, 4, 19], [11, 6, 5, -12]], hair);
    else curve(ctx, [12, -13], [[28, -19, 29, -3], [30, 7, 23, 12], [23, 2, 14, -1]], hair);
  }
  if (skin === "ghost") {
    curve(ctx, [-18, 10], [[-23, -21, 0, -22], [23, -21, 18, 10], [0, 22, -18, 10]], gradient(ctx, -14, -18, 14, 14, "#ffffff", "#b5f0ea"));
    if (!back) kidFace(ctx, side, mood, "#77bcbf");
    return;
  }
  oval(ctx, side ? -2.5 : 0, -1.5, 18.5, 17.5, hair, INK, 2);
  if (!back) {
    if (!side) {
      for (const s of [-1, 1]) oval(ctx, s * 16.8, 4, 3.4, 4.4, face, INK, 1.7);
    }
    const x = side ? 3.5 : 0;
    curve(ctx, [x - 15.5, 0], [[x - 15, -14, x, -14], [x + 15, -14, x + 15.5, 1], [x + 14, 15.5, x, 16], [x - 14, 15.5, x - 15.5, 0]], gradient(ctx, 0, -8, 0, 17, face, face, SKIN_SHADE), INK, 1.7);
    if (side) oval(ctx, -8, 5, 3.4, 4.3, face, INK, 1.6);
    kidFace(ctx, side, mood, look.hair);
    // Spiky fringe, with a highlight that follows the crown.
    if (side) {
      curve(ctx, [-15, 3], [[-19, -17, 2, -17], [17, -17, 18.5, -5], [14, -5, 12, -9], [11, -4, 7, -3], [7, -7, 4, -9], [1, -4, -4, -3], [-3, -6, -5, -8], [-8, -3, -10, 4]], hair, INK, 1.7);
    } else {
      curve(ctx, [-17, 2], [[-20, -17, 0, -18], [20, -17, 17, 2], [14, -3, 13, -7], [10, -4, 6, -3], [6, -6, 4, -9], [0, -4, -5, -3], [-4, -6, -6, -8], [-11, -5, -13, -2]], hair, INK, 1.7);
    }
    line(ctx, [[-9, -12], [-3, -14.5]], "#ffffff40", 2.4);
  } else {
    line(ctx, [[-10, 9], [-8, 13]], "#ffffff22", 2);
    line(ctx, [[2, 11], [2, 15]], "#ffffff22", 2);
  }
  kidHat(ctx, look, skin, view);
}

function kidHat(ctx, look, skin, view) {
  const back = view === "back";
  const side = view === "side";
  if (look.cap) {
    capHat(ctx, look, view, skin === "gold" ? "#fffbe0" : "#fff8e8");
    if (skin === "gold") {
      ctx.font = "900 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fffde8";
      ctx.fillText("✦", 13, -16);
    }
  } else if (look.ponytail) {
    const x = side ? -13 : back ? 0 : 13;
    poly(ctx, [[x, -11], [x - 8, -17], [x - 7, -6]], "#ff6d8d", INK, 1.5);
    poly(ctx, [[x, -11], [x + 8, -16], [x + 7, -6]], "#ff6d8d", INK, 1.5);
    oval(ctx, x, -11, 2.4, 2.4, "#ffb3c4", INK, 1.2);
  } else if (skin === "ninja") {
    curve(ctx, [-18, 6], [[-22, -23, 0, -23], [22, -23, 18, 6], [16, 0, 14, -3], [0, -6, -14, -3], [-16, 0, -18, 6]], gradient(ctx, -14, -20, 14, 6, look.top, look.dark));
    curve(ctx, [-16, 8], [[0, 4, 17, 8], [14, 18, 0, 19], [-14, 18, -16, 8]], look.top);
    curve(ctx, [-18, -8], [[0, -13, 18, -8], [18, -3], [0, -8, -18, -3]], "#ee7673");
    if (!back) box(ctx, side ? 3 : -5, -12, 10, 6.5, "#dfe6f2", 2, INK, 1.3);
    poly(ctx, [[-17, -7], [-31, -14], [-28, -5]], "#ee7673", INK, 1.6);
    poly(ctx, [[-17, -5], [-30, 0], [-24, 3]], "#d95560", INK, 1.6);
  } else if (skin === "soccer") {
    curve(ctx, [-18, -9], [[0, -15, 18, -9], [18, -4], [0, -10, -18, -4]], "#fff8e4", INK, 1.7);
    line(ctx, [[-12, -8.8], [0, -11.4], [12, -8.8]], look.top, 1.7);
    for (const x of [-9, -1, 7]) poly(ctx, [[x - 5, -15], [x + 1, -25], [x + 6, -15]], look.hair, INK, 1.6);
    curve(ctx, [-14, -12], [[-9, -19, 0, -19], [9, -19, 14, -12], [0, -17, -14, -12]], look.hair, null);
  } else if (skin === "detective") {
    curve(ctx, [-17, -6], [[-18, -25, 0, -26], [18, -25, 17, -6], [0, -11, -17, -6]], gradient(ctx, -12, -24, 14, -6, "#dcae76", look.dark));
    for (const x of [-8, 0, 8]) line(ctx, [[x, -23], [x * 1.15, -9]], "#8f65404d", 1.5);
    line(ctx, [[-16, -14], [0, -18], [16, -14]], "#8f65404d", 1.5);
    curve(ctx, [-16, -7], [[0, -13, side ? 28 : 19, -5], [0, -1, -16, -7]], look.top);
    oval(ctx, 0, -25, 4, 2.4, "#735344", INK, 1.4);
  } else if (skin === "dino") {
    curve(ctx, [-19, 6], [[-24, -25, 0, -26], [24, -25, 19, 6], [16, -3, 13, -5], [0, -9, -13, -5], [-16, -2, -19, 6]], gradient(ctx, -14, -22, 14, 6, "#9be072", look.top, look.dark));
    for (const x of [-9, 9]) {
      oval(ctx, x, -23, 5.6, 5.6, "#fffde8", INK, 1.7);
      if (!back) {
        oval(ctx, x + 1, -22.5, 2.6, 3.2, INK);
        oval(ctx, x, -24, 1, 1.1, "#fff");
      }
    }
    for (const x of [-9, -3, 3, 9]) {
      if (!back) poly(ctx, [[x - 2.6, -6.8], [x, -2.4], [x + 2.6, -6.8]], "#fffde8", INK, 1);
    }
    for (const y of [-27, -21]) poly(ctx, [[-3.5, y + 5], [0, y - 3], [3.5, y + 5]], "#ffcd67", INK, 1.3);
  } else if (skin === "pirate") {
    if (!back) {
      line(ctx, [[-16, -6], [side ? 9 : -3, 4]], INK, 1.7);
      oval(ctx, side ? 5 : -6.6, 3, 4.8, 5, "#2f3150", INK, 1.4);
    }
    curve(ctx, [-25, -5], [[-17, -24, 0, -25], [17, -24, 25, -5], [0, -13, -25, -5]], gradient(ctx, 0, -25, 0, -6, "#4d567e", "#2b3050"));
    line(ctx, [[-21, -7.4], [0, -13.8], [21, -7.4]], "#ffd66b", 2);
    if (!back) {
      oval(ctx, 0, -18.4, 3.4, 3.1, "#fff8e4");
      oval(ctx, -1.2, -18.6, 0.8, 0.9, INK);
      oval(ctx, 1.2, -18.6, 0.8, 0.9, INK);
    }
  } else if (skin === "astro") {
    oval(ctx, 0, 0, 24, 22.5, "#bfefff30", "#f7f9ff", 4);
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 24.5, 0, 0, TAU);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    line(ctx, [[-16, -7], [-12, -13], [-5, -17]], "#ffffffdd", 3.4);
    for (const s of [-1, 1]) box(ctx, s * 25 - 3.5, -6, 7, 13, "#ff8a5c", 3, INK, 1.6);
  }
}

/* ---------- hunters ---------- */

function hunterBody(ctx, look, skin, view) {
  const back = view === "back";
  const side = view === "side";
  const metal = skin === "gold" ? ["#fff6c4", "#e0a63e"] : ["#eef3fb", "#8d99b8"];
  const w = side ? 10 : 13;
  curve(ctx, [-w + 5, -19], [[w - 5, -19], [w - 3, -10], [0, -7, -w + 3, -10]], "#252a44");
  curve(ctx, [-w, -32], [[0, -37, w, -32], [w - 1, -21, w - 5, -16], [0, -13, -w + 5, -16], [-w + 1, -21, -w, -32]], gradient(ctx, -w, -34, w, -14, "#4b5377", "#2a2f4b", "#1b1f36"));
  if (back) {
    box(ctx, -8, -32, 16, 14, look.top, 4, INK, 1.8);
    for (const y of [-28, -24]) line(ctx, [[-4.5, y], [4.5, y]], "#7fd8f5", 1.8);
    return;
  }
  const mid = side ? 3 : 0;
  // Two chest plates around a round power lamp.
  poly(ctx, [[-w + 2, -31], [mid - 2.5, -33], [mid - 4, -23], [-w + 4, -21]], gradient(ctx, 0, -33, 0, -21, ...metal), INK, 1.5);
  poly(ctx, [[w - 2, -31], [mid + 2.5, -33], [mid + 4, -23], [w - 4, -21]], gradient(ctx, 0, -33, 0, -21, ...metal), INK, 1.5);
  glow(ctx, mid, -26, 9, 9, "#ff4566", 0.8);
  oval(ctx, mid, -26, 3.4, 3.4, "#ff4566", INK, 1.4);
  oval(ctx, mid - 0.9, -27, 1.2, 1.1, "#ffd9d2");
  line(ctx, [[mid - 4, -17.5], [mid + 4, -17.5]], look.top === "#3b425b" ? "#7a86ab" : look.top, 2.4);
  if (skin === "samurai") {
    for (const y of [-21, -17, -13]) line(ctx, [[-w + 4, y], [w - 4, y]], "#f9d271", 1.6);
  }
  if (skin === "rainbow") {
    ["#ff747f", "#ffe071", "#80e29e", "#72caff", "#be96ff"].forEach((c, i) =>
      line(ctx, [[-6 + i * 3, -20], [-6 + i * 3, -15]], c, 2.6),
    );
  }
}

function hunterHead(ctx, look, skin, view) {
  const back = view === "back";
  const side = view === "side";
  const metal = skin === "gold" ? ["#fffbe0", "#f2c04e"] : ["#f7faff", "#93a0bf"];
  const shell = gradient(ctx, -15, -20, 15, 16, look.top === "#3b425b" ? "#626c94" : look.top, look.top, "#23273f");
  // Swept fins make the running silhouette readable from far away.
  const fins = side ? [[-6, -13, -25, -23, -13, -2]] : [[-13, -12, -25, -27, -18, 0], [13, -12, 25, -27, 18, 0]];
  for (const [x0, y0, x1, y1, x2, y2] of fins) {
    curve(ctx, [x0, y0], [[(x0 + x1) / 2, y1 + 4, x1, y1], [x1 * 0.96, y1 + 14, x2, y2]], gradient(ctx, x1, y1, x2, y2, ...metal), INK, 1.9);
  }
  curve(ctx, [-18, 0], [[-19, -20, 0, -21], [19, -20, 18, 0], [16, 14, 5, 17], [0, 18, -5, 17], [-16, 14, -18, 0]], shell);
  oval(ctx, -8, -12, 5.5, 3, "#ffffff40");
  if (back) {
    curve(ctx, [-4, -20], [[0, -23, 4, -20], [6, 4, 3, 12], [-3, 12], [-6, 4, -4, -20]], gradient(ctx, 0, -20, 0, 12, ...metal), INK, 1.7);
    for (const y of [2, 6]) line(ctx, [[-13, y], [-8, y + 1]], "#7fd8f5", 1.8);
    for (const y of [2, 6]) line(ctx, [[13, y], [8, y + 1]], "#7fd8f5", 1.8);
  } else {
    const m = side ? 5 : 0;
    // Silver crest, dark face plate and one friendly glowing visor.
    curve(ctx, [m - 4, -20], [[m, -24, m + 4, -20], [m + 3, -9], [m, -5], [m - 3, -9]], gradient(ctx, 0, -22, 0, -5, ...metal), INK, 1.7);
    curve(ctx, [m - 15, -5], [[m, -1, m + (side ? 13 : 15), -5], [m + (side ? 13 : 15), 6, m + 7, 10], [m, 12, m - 7, 10], [m - 15, 6, m - 15, -5]], "#15182c", INK, 1.6);
    glow(ctx, m, 2, 19, 10, "#ff3d62", 0.7);
    const eyes = side ? [[-9, 0], [3, 11]] : [[-12, -2], [2, 12]];
    for (const [from, to] of eyes) {
      const a = m + from;
      const b = m + to;
      const outer = Math.abs(from) > Math.abs(to) ? a : b;
      const inner = outer === a ? b : a;
      curve(ctx, [outer, -2], [[inner, 2.4], [inner, 5, (inner + outer) / 2, 5.8], [outer, 5, outer, -2]], gradient(ctx, 0, -2, 0, 6, "#ff9a8a", "#ff2f58"), null);
      line(ctx, [[outer, -0.6], [inner, 3.4]], "#fff1dc", 1.2);
    }
    // Cheek guards
    for (const s of side ? [-1] : [-1, 1]) {
      curve(ctx, [s * 18, 0], [[s * 17, 12, s * 8, 16], [s * 8, 11], [s * 13, 6]], gradient(ctx, 0, 0, 0, 16, ...metal), INK, 1.6);
    }
  }
  hunterCrest(ctx, look, skin, back);
}

function hunterCrest(ctx, look, skin, back) {
  if (skin === "cyber") {
    for (const s of [-1, 1]) {
      line(ctx, [[s * 14, -13], [s * 24, -27]], INK, 4.6);
      line(ctx, [[s * 14, -13], [s * 24, -27]], "#5effeb", 2.2);
      glow(ctx, s * 24, -28, 8, 8, "#5effeb", 0.9);
      oval(ctx, s * 24, -28, 2.6, 2.6, "#e7fffd", INK, 1.2);
    }
  } else if (skin === "dragon") {
    for (const s of [-1, 1]) {
      curve(ctx, [s * 9, -17], [[s * 18, -24, s * 17, -36], [s * 27, -26, s * 18, -11]], gradient(ctx, 0, -34, 0, -12, "#fff2b8", "#eab04f"), INK, 1.8);
    }
    for (const [y, r] of [[-22, 5], [-15, 4]]) if (back) poly(ctx, [[-r, y + 5], [0, y - 5], [r, y + 5]], "#ffcf6b", INK, 1.4);
  } else if (skin === "samurai") {
    curve(ctx, [-3, -19], [[-20, -22, -22, -38], [-15, -29, 0, -26], [15, -29, 22, -38], [20, -22, 3, -19]], gradient(ctx, 0, -36, 0, -18, "#fff3b0", "#eab13c"), INK, 1.8);
    oval(ctx, 0, -21, 3.4, 3.4, "#e5525f", INK, 1.4);
  } else if (skin === "gold") {
    poly(ctx, [[-14, -17], [-16, -32], [-7, -24], [0, -36], [7, -24], [16, -32], [14, -17]], gradient(ctx, 0, -34, 0, -17, "#fffbd0", "#f0b93d"), INK, 1.8);
    oval(ctx, 0, -23, 2.6, 3.2, "#ff6d85", INK, 1.2);
  } else if (skin === "rainbow") {
    ["#ff747f", "#ffb35c", "#ffe071", "#80e29e", "#72caff", "#be96ff"].forEach((c, i) => {
      ctx.beginPath();
      ctx.arc(0, -11, 22 - i * 1.9, 1.2 * Math.PI, 1.8 * Math.PI);
      ctx.strokeStyle = c;
      ctx.lineWidth = 2.1;
      ctx.stroke();
    });
  } else if (skin === "white") {
    line(ctx, [[-14, -10], [-9, -15]], "#5a9ce1", 2.6);
    line(ctx, [[14, -10], [9, -15]], "#5a9ce1", 2.6);
  } else if (skin === "red") {
    line(ctx, [[-13, -12], [-8, -16]], "#ffd9a8", 2.6);
    line(ctx, [[13, -12], [8, -16]], "#ffd9a8", 2.6);
  }
}

/* ---------- assembly ---------- */

function paintPart(ctx, part, role, skin, variant, view, mood) {
  const look = outfit(role, skin, variant);
  if (part === "body") {
    if (role === "hunter") hunterBody(ctx, look, skin, view);
    else kidBody(ctx, look, skin, view);
    return;
  }
  ctx.translate(0, HEAD_Y);
  if (role === "hunter") hunterHead(ctx, look, skin, view);
  else kidHead(ctx, look, skin, view, mood);
}

function drawPart(ctx, part, role, skin, variant, view, mood, large) {
  // Title-sized art is painted directly, because enlarging a sprite would blur it.
  if (large) {
    ctx.save();
    paintPart(ctx, part, role, skin, variant, view, mood);
    ctx.restore();
    return;
  }
  const key = `${part}:${role}:${skin}:${variant}:${view}:${part === "head" ? mood : ""}`;
  if (!sprites.has(key)) {
    const made = makeCanvas(SPRITE.width, SPRITE.height, SPRITE.scale);
    made.ctx.translate(SPRITE.x, SPRITE.y);
    paintPart(made.ctx, part, role, skin, variant, view, mood);
    sprites.set(key, made.canvas);
  }
  ctx.drawImage(sprites.get(key), -SPRITE.x, -SPRITE.y, SPRITE.width, SPRITE.height);
}

function shoe(ctx, x, y, angle, color, view) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (view === "side") {
    curve(ctx, [-4, -4], [[1, -5, 3, -2], [9, -1.5, 9.5, 3], [-4.5, 3], [-5.5, -1, -4, -4]], color, INK, 1.7);
    line(ctx, [[-4, 2.6], [9, 2.6]], "#fffaf0", 1.7);
  } else {
    curve(ctx, [-4.4, 0], [[-4.4, -5, 0, -5], [4.4, -5, 4.4, 0], [4.6, 3.4, 0, 3.6], [-4.6, 3.4, -4.4, 0]], color, INK, 1.7);
    line(ctx, [[-3.4, 2.4], [3.4, 2.4]], "#fffaf0", 1.6);
  }
  ctx.restore();
}

// Joint positions for one run cycle. `phase` advances with distance-like time.
function legPose(view, phase, moving, sideSign) {
  const hip = [sideSign * (view === "side" ? 2 : 5), -12];
  if (!moving) return { points: [hip, [hip[0], -5], [hip[0] + (view === "side" ? 0 : sideSign * 0.6), 0]], angle: 0 };
  const swing = Math.sin(phase);
  const lift = Math.max(0, Math.cos(phase));
  if (view === "side") {
    const thigh = swing * 1.05 + 0.15;
    const shin = thigh - 0.25 - lift * 1.35;
    const knee = [hip[0] + Math.sin(thigh) * 7, hip[1] + Math.cos(thigh) * 7];
    const foot = [knee[0] + Math.sin(shin) * 7, knee[1] + Math.cos(shin) * 7];
    return { points: [hip, knee, foot], angle: -shin * 0.8 };
  }
  const up = Math.max(0, swing) * 7;
  return {
    points: [hip, [hip[0] + sideSign, -6 - up * 0.45], [hip[0], -up]],
    angle: 0,
  };
}

function armPose(view, phase, moving, sideSign, captured) {
  const shoulder = [sideSign * (view === "side" ? 1.5 : 11), -28];
  if (captured) return [shoulder, [sideSign * 14, -22], [sideSign * 10, -29]];
  if (!moving) {
    return view === "side"
      ? [shoulder, [shoulder[0] - 1, -22], [shoulder[0] + 2, -16]]
      : [shoulder, [sideSign * 14.5, -22], [sideSign * 14, -16]];
  }
  const swing = Math.sin(phase);
  if (view === "side") {
    const upper = swing * 1.15;
    const elbow = [shoulder[0] + Math.sin(upper) * 7.5, shoulder[1] + Math.cos(upper) * 7.5];
    const fore = upper + 1.5;
    return [shoulder, elbow, [elbow[0] + Math.sin(fore) * 7, elbow[1] + Math.cos(fore) * 7]];
  }
  return [shoulder, [sideSign * 16, -23 + swing * 2], [sideSign * (12 - swing * 2), -20 - swing * 7]];
}

function drawLeg(ctx, pose, hunter, look, view) {
  const [hip, knee, foot] = pose.points;
  if (hunter) {
    tube(ctx, [hip, knee], "#7f8bab", 5);
    tube(ctx, [knee, foot], "#3d4566", 5.4);
    oval(ctx, knee[0], knee[1], 2.6, 2.6, "#dbe3f3", INK, 1.2);
    shoe(ctx, foot[0], foot[1], pose.angle, "#343b5c", view);
    return;
  }
  tube(ctx, [knee, foot], look.bare ? SKIN : "#fff8ee", 4.4);
  tube(ctx, [hip, [(hip[0] + knee[0] * 2) / 3, (hip[1] + knee[1] * 2) / 3]], look.shorts, 6.4);
  shoe(ctx, foot[0], foot[1], pose.angle, look.shorts === "#35549a" ? "#e8434f" : look.top, view);
}

function drawArm(ctx, points, hunter, look) {
  const [shoulder, elbow, hand] = points;
  if (hunter) {
    tube(ctx, [shoulder, elbow], "#7f8bab", 4.8);
    tube(ctx, [elbow, hand], "#3d4566", 5);
    oval(ctx, shoulder[0], shoulder[1], 4.4, 4.2, "#dbe3f3", INK, 1.5);
    oval(ctx, hand[0], hand[1], 3.6, 3.6, "#565f84", INK, 1.5);
    return;
  }
  tube(ctx, [shoulder, elbow, hand], look.top, 5.4);
  oval(ctx, hand[0], hand[1], 3.3, 3.3, SKIN, INK, 1.5);
}

function directionOf(a, moving) {
  let direction = poses.get(a) || { flip: 1, view: "front" };
  if (moving) {
    const across = Math.abs(a.vx);
    direction = {
      flip: a.vx < -0.15 ? -1 : a.vx > 0.15 ? 1 : direction.flip,
      view: across > Math.abs(a.vy) * 0.75 ? "side" : a.vy < 0 ? "back" : "front",
    };
    poses.set(a, direction);
  }
  return direction;
}

function moodOf(a, time, reduced, mood) {
  if (mood) return mood;
  if (a.status === "captured") return "sad";
  if (a.state === "flee") return "scared";
  return !reduced && (time + a.id * 0.83) % 3.6 < 0.13 ? "blink" : "happy";
}

function drawSpeedLines(ctx, a, time, color) {
  ctx.save();
  ctx.translate(0, -30);
  ctx.rotate(Math.atan2((a.vy || 0) * 0.76, (a.vx || 0) + (a.vy || 0) * 0.2));
  for (let i = 0; i < 5; i++) {
    const offset = (time * 6 + i * 0.37) % 1;
    const y = -20 + i * 10;
    line(ctx, [[-24 - offset * 34, y], [-16 - offset * 14, y]], color, 3 - Math.abs(i - 2) * 0.6);
  }
  ctx.restore();
}

function drawBarrier(ctx, time, reduced) {
  const pulse = reduced ? 0 : Math.sin(time * 4) * 0.8;
  const g = ctx.createRadialGradient(0, -33, 18, 0, -33, 42);
  g.addColorStop(0, "#9befff00");
  g.addColorStop(1, "#7fe6ff66");
  ctx.beginPath();
  ctx.ellipse(0, -32, 29 + pulse, 41 + pulse, 0, 0, TAU);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "#d6fbff";
  ctx.lineWidth = 1.8;
  ctx.stroke();
  line(ctx, [[-21, -47], [-17, -57], [-11, -63]], "#ffffffdd", 2.6);
}

// Only visual state is remembered; movement and collision data remain untouched.
export function drawCharacter(ctx, a, x, y, time = 0, skin = "default", scale = 1, reduced = false, mood = null) {
  skin ||= "default";
  const hunter = a.role === "hunter";
  const variant = hunter ? 0 : a.id % 4;
  const captured = a.status === "captured";
  const moving = Math.hypot(a.vx || 0, a.vy || 0) > 0.3 && !captured;
  const { flip, view } = directionOf(a, moving);
  const look = outfit(a.role, skin, variant);
  const face = hunter ? "" : moodOf(a, time, reduced, mood);
  const large = scale > 1.8;
  const phase = reduced ? 0.6 : time * 15 + a.id;
  const bounce = reduced ? 0 : moving ? -Math.abs(Math.cos(phase)) * 3.2 : 0;
  const breath = reduced || moving ? 0 : Math.sin(time * 2.8 + a.id) * 0.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * 1.4, scale * 1.4);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const spread = 1 + bounce * 0.03;
  oval(ctx, 1, 3, 17 * spread, 5.4 * spread, "#33285540");
  if (a.buffs?.invincible > time && (reduced || Math.floor(time * 10) % 2)) ctx.globalAlpha *= 0.5;
  if (a.type === "stealth") ctx.globalAlpha *= 0.72;
  if (skin === "ghost") ctx.globalAlpha *= 0.86;
  const dashing = a.buffs?.dash > time;
  if (!reduced && moving && (hunter || dashing)) {
    drawSpeedLines(ctx, a, time, hunter ? "#ff476aa0" : "#fff6cde0");
  }
  ctx.save();
  ctx.scale(flip, 1);
  ctx.translate(0, bounce);
  if (view === "side" && moving) ctx.rotate(dashing ? 0.24 : 0.15);
  const ghost = skin === "ghost";
  const legs = [legPose(view, phase, moving, -1), legPose(view, phase + Math.PI, moving, 1)];
  const arms = [armPose(view, phase + Math.PI, moving, -1, captured), armPose(view, phase, moving, 1, captured)];
  if (view === "side" || view === "back") drawArm(ctx, arms[0], hunter, look);
  if (view === "back") drawArm(ctx, arms[1], hunter, look);
  if (!ghost) for (const leg of legs) drawLeg(ctx, leg, hunter, look, view);
  ctx.translate(0, breath);
  drawPart(ctx, "body", a.role, skin, variant, view, face, large);
  if (view === "side") drawArm(ctx, arms[1], hunter, look);
  if (view === "front") for (const arm of arms) drawArm(ctx, arm, hunter, look);
  ctx.translate(0, reduced ? 0 : moving ? Math.sin(phase * 2) * 0.7 : breath * 0.5);
  drawPart(ctx, "head", a.role, skin, variant, view, face, large);
  ctx.restore();
  if (a.buffs?.barrier > time) drawBarrier(ctx, time, reduced);
  ctx.restore();
}
