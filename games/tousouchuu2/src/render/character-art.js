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

// 足元を (0, 0)、顔の中心を (0, -57) とする。固定の型紙だけを共有する。
const patterns = new Map();
const sides = [-1, 1];

function shape(ctx, d, fill, ink, width = 2, edge = false) {
  if (!patterns.has(d)) patterns.set(d, new Path2D(d));
  paintShape(ctx, patterns.get(d), fill, ink, width, edge);
}

function paintShape(ctx, p, fill, ink, width, edge) {
  if (edge) {
    ctx.lineWidth = width + 4;
    ctx.strokeStyle = "#fffefa";
    ctx.stroke(p);
  }
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(p);
  }
  if (!ink) return;
  ctx.lineWidth = width;
  if (ink === "#525158") {
    ctx.strokeStyle = "#cccbd1";
    ctx.stroke(p);
    ctx.setLineDash([4.5, 5.5]);
  }
  ctx.strokeStyle = ink;
  ctx.stroke(p);
  if (ink === "#525158") ctx.setLineDash([]);
}

function satin(ctx, y, height, color, shade, light = "#fffefa") {
  const g = ctx.createLinearGradient(-height * .22, y, height * .22, y + height);
  g.addColorStop(0, light);
  g.addColorStop(.45, color);
  g.addColorStop(.86, shade);
  g.addColorStop(1, color);
  return g;
}

function bow(ctx, x, y, color, scale = 1, button = color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const blue = color.startsWith("#a") || color === "#82bdf9";
  const ink = blue ? "#657ba8" : "#bd577b";
  const fabric = satin(ctx, -12, 24, color, blue ? "#759edd" : "#ef759d");
  for (const side of sides) {
    ctx.save();
    ctx.scale(side, 1);
    shape(ctx, "M0 0 Q18 -21 20 -6 Q25 14 13 9Z", fabric, ink);
    shape(ctx, "M4 1 Q9 -3 13 -2 L6 3Z", ink + "66");
    ellipse(ctx, 15, -6, 3, 1.6, "#ffffffba");
    ctx.restore();
  }
  ctx.lineWidth = 2;
  ellipse(ctx, 0, 0, 5.8, 6, satin(ctx, -6, 12, button, color), ink);
  ellipse(ctx, -2, -2, 1.6, 1.6, "white");
  ctx.restore();
}

function headwear(ctx, c) {
  ctx.save();
  ctx.translate(-5, -82);
  ctx.rotate(-.14);
  const gold = satin(ctx, -26, 32, "#ffe572", "#ffa246");
  const brown = "#be7843";
  if (c.hat === "knit") {
    ellipse(ctx, -24, -12, 11, 11, "#fff7d9", brown);
    flower(ctx, -24, -13, 10, "#fffdf4");
    shape(ctx, "M-32 7 C-31 -28 14 -33 33 5 Q2 -7 -32 7Z", gold, brown, 2, true);
    shape(ctx, "M-19 1 Q-16 -12 -6 -16 M-6 -1 Q-4 -14 0 -16 M8 -1 Q9 -11 5 -15", null, "#db943d");
    shape(ctx, "M-31 11 Q-42 5 -29 0 Q2 -14 32 1 Q40 6 34 11 Q1 0 -31 11Z", gold, brown);
  } else if (c.hat === "beret") {
    const blue = satin(ctx, -20, 27, "#9ccafa", "#718ad9");
    ellipse(ctx, -7, -18, 6, 5, blue, "#6863ab");
    shape(ctx, "M-29 6 C-52 -17 12 -31 32 -5 Q38 0 31 5 Q2 -6 -29 6Z", blue, "#6863ab", 2, true);
    shape(ctx, "M-29 6 Q0 -9 31 5", null, "#535caa", 4);
    ellipse(ctx, -21, -9, 7, 2, "#ffffff99");
  } else if (c.hat === "wizard") {
    shape(ctx, "M-26 2 Q-12 -34 18 -25 Q7 -20 26 1 Q44 10 7 9 Q-54 10 -26 2Z",
      satin(ctx, -25, 36, "#bfa0fb", "#8365c0"), "#775799", 2, true);
    shape(ctx, "M-24 1 Q-2 -6 23 1", null, "#ffe289", 5);
    star(ctx, 16, -24, 8);
  } else if (c.hat === "flowers") {
    for (let i = -2; i <= 2; i++) {
      flower(ctx, i * 14, i * i * 2, 10, "#bd748c");
      flower(ctx, i * 14, i * i * 2 - 1, 8.7, i % 2 ? "#ffb5cc" : "#fff7e3");
    }
  } else if (c.hat === "crown") {
    ctx.translate(19, -2);
    ctx.rotate(.45);
    shape(ctx, "M-14 4 L-20 -17 -8 -11 0 -24 8 -11 20 -17 14 4 Q0 8 -14 4Z", gold, brown, 2, true);
    shape(ctx, "M-14 0 Q0 4 14 0", null, "#fff5ac", 3);
    heart(ctx, 0, -6, 6, "#fa7690");
  }
  ctx.restore();
  if (c.ribbon === "pink") {
    ctx.save();
    ctx.translate(-24, -79);
    ctx.rotate(-.48);
    bow(ctx, 0, 0, "#ff91b6", .9);
    ctx.restore();
  }
}

function ears(ctx, c, ink, sway, lean) {
  for (const side of sides) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.translate(23, -74);
    const swing = sway * .13 + lean * side * .45;
    const fur = satin(ctx, -12, 57, c.color, c.accent);
    if (c.ears === "antenna") {
      ctx.save();
      ctx.translate(8, 12);
      ctx.rotate(swing * .65);
      shape(ctx, "M-9 -5 C4 -7 7 3 19 13 C34 30 13 42 -3 21Z", satin(ctx, 0, 34, c.color, "#ceb3f8"), ink, 2, true);
      shape(ctx, "M10 10 Q18 14 21 19", null, "#ffffffcc", 3);
      ctx.restore();
      ctx.rotate(-swing);
      shape(ctx, "M0 0 Q1 -19 9 -27", null, ink, 4, true);
      ctx.lineWidth = 2;
      ellipse(ctx, 9, -27, 9, 9, satin(ctx, -36, 18, "#ffe879", "#ec983d"), "#be7946");
      ellipse(ctx, 6, -31, 3, 2.5, "white");
    } else if (c.ears === "bunny") {
      const trail = lean * side;
      ctx.translate(-Math.abs(lean) * 6, trail < 0 ? 3 * Math.abs(lean) : -8 * Math.abs(lean));
      ctx.scale(1, 1 + Math.abs(lean) * .22);
      const rest = (side < 0 ? -.66 : .06) * (1 - Math.abs(lean));
      ctx.rotate(-sway * .12 + rest - trail * (trail < 0 ? 1.66 : 1.1));
      shape(ctx, "M-13 2 C-25 -58 20 -60 12 -22 Q10 -9 5 4Z", satin(ctx, -47, 51, c.color, c.accent), ink, 2, true);
      shape(ctx, "M-7 -4 C-14 -44 9 -47 6 -23 Q5 -12 1 -4Z", satin(ctx, -38, 35, "#ffcad8", "#e88daf"));
    } else if (c.ears === "droop") {
      ctx.rotate(swing);
      shape(ctx, "M-9 3 C13 -20 27 5 40 22 C59 48 20 58 11 34Z", fur, ink, 2, true);
      shape(ctx, "M9 8 Q48 39 29 40 Q16 39 9 8", "#f99fb66e");
      shape(ctx, "M10 -2 Q20 0 23 8", null, "#ffffffcc", 4);
    } else if (c.ears !== "stitched") {
      ctx.rotate(swing * .4);
      const tuft = c.ears === "spiky" ? "M-24 0 L-18 -20 -5 -9 10 -15 12 0 26 3 13 24Z"
        : "M-13 4 C-15 -18 9 -17 10 -6 Q30 -6 19 10 Q32 25 9 32Z";
      shape(ctx, tuft, fur, ink, 2, true);
    }
    ctx.restore();
  }
}

function stitchedEars(ctx, fur, ink, sway) {
  ctx.save();
  ctx.translate(0, -88);
  ctx.rotate(sway * .045);
  shape(ctx, "M0 0 C-25 -5 -55 3 -55 31 C-56 63 -36 62 -35 42 Q-34 10 0 0Z", fur, ink, 2, true);
  shape(ctx, "M0 0 Q28 -12 66 15 Q64 21 46 39 Q42 17 0 0Z", fur, ink, 2, true);
  ctx.restore();
}

const lenses = {
  round: "M-17 -3 C-17 -18 16 -18 17 -4 C19 17 -14 22 -17 -3Z",
  square: "M-17 -12 H17 V5 Q17 13 10 13 H-9 Q-17 13 -17 6Z",
  heart: "M0 15 C-39 -8 -10 -23 0 -10 C12 -24 36 -7 0 15Z",
  star: "M0 -18 L6 -6 18 -5 9 4 11 16 0 10 -12 16 -9 4 -18 -5 -6 -6Z",
  zigzag: "M-18 -10 L-4 -7 0 -16 6 -8 20 -14 4 4 13 2 -6 18 -4 6 -13 9Z",
};

function shades(ctx, kind) {
  shape(ctx, "M-38 -6 Q0 -1 38 -6", null, "#483856", 5);
  for (const side of sides) {
    ctx.save();
    ctx.translate(side * 18, 0);
    const d = lenses[kind];
    shape(ctx, d, satin(ctx, -14, 29, "#30253e", "#574669", "#806988"), "#35293d", 3);
    ctx.clip(patterns.get(d));
    shape(ctx, "M-19 4 L0 -16 H6 L-16 8Z M-10 11 L13 -13 H16 L-7 11Z", "#fffaff64");
    ellipse(ctx, -8, -6, 3, 1.8, "#fff9ef");
    ctx.restore();
  }
}

function face(ctx, c, actor, sleep, smile) {
  const mu = c.id === "muuchan";
  const cocoa = "#643937";
  for (const side of sides) {
    const x = side * 25;
    const blush = ctx.createRadialGradient(x, 9, 0, x, 9, 11);
    blush.addColorStop(0, mu ? "#ffd8d7" : "#ff9aa9");
    blush.addColorStop(1, "#ff9ba900");
    ellipse(ctx, x, 9, 11, 10, blush);
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.translate(x + i * 3, 9);
      shape(ctx, "M-1 2 L1 -2", null, "#e9758666", 1.2);
      ctx.restore();
    }
  }
  if (c.glasses && !sleep && actor.state !== "dizzy") {
    ctx.save();
    ctx.translate(0, -3);
    ctx.scale(.94, .91);
    shades(ctx, c.glasses);
    ctx.restore();
  }
  else for (const side of sides) {
    ctx.save();
    ctx.translate(side * 15, 0);
    if (actor.state === "dizzy") {
      shape(ctx, "M0 0 C4 -4 6 4 0 4 C-9 4 -7 -9 1 -8 Q8 -8 8 2", null, cocoa, 2.6);
    } else if (sleep) {
      shape(ctx, "M-7 0 Q0 7 7 0", null, cocoa, 2.6);
    } else if (mu) {
      shape(ctx, "M0 -11 C9 -11 9 11 0 11 C-9 11 -9 -11 0 -11Z", "white", "#484750");
      shape(ctx, "M-6 -4 Q0 -2 6 -4 C9 15 -9 15 -6 -4", "#393943");
      ellipse(ctx, 2, 6, 1.5, 1.3, "#ffffff80");
    } else {
      if (actor.mood === "surprised" || c.id === "poron") ctx.scale(1.14, 1.13);
      ctx.lineWidth = 1.8;
      ellipse(ctx, 0, 0, 6.4, 10, satin(ctx, -9, 20, "#492124", "#bb6945", "#371d27"), cocoa);
      ellipse(ctx, -2, -5, 3.1, 3.6, "white");
      ellipse(ctx, 2, 4, 1.6, 1.7, "#fff6e5");
    }
    ctx.restore();
  }
  if (c.glasses) ctx.translate(0, mu ? 4 : 5);
  if (mu) shape(ctx, "M6 11 H-5 V18", null, "#44424a", 2.6);
  else if (actor.state === "caged" || actor.mood === "surprised") ellipse(ctx, 0, 12, 4, 5, cocoa);
  else if (smile && !sleep) {
    shape(ctx, "M-6 7 Q0 10 6 7 Q6 19 0 19 Q-6 19 -6 7Z", "#a44853", cocoa);
    ellipse(ctx, 0, 15, 4, 2.8, "#ff9393");
  } else shape(ctx, "M-7 9 Q-5 15 0 10 Q5 15 7 9", null, cocoa, 2.3);
}

function foot(ctx, c, ink, side, stride, direction) {
  ctx.save();
  const reach = side * stride;
  const lift = Math.max(0, reach);
  const kick = Math.max(0, -reach);
  const spread = 10 + Math.abs(stride) * (8 - 16 * Math.abs(direction));
  const x = side * spread + direction * (lift * 25 - kick * 34);
  ctx.translate(x, -7 - lift * 5 - kick * 10 - x * direction * .14 * Math.abs(stride));
  ctx.rotate(side * .12 + direction * (lift * .53 + kick * .96));
  ctx.scale(.8 + lift * .48, .69 + lift * .52 + kick * .26);
  const shoe = c.shoes === "rainbow";
  const sole = "M-10 1 C-11 -20 10 -18 11 -1 Q12 10 1 10 Q-10 10 -10 1Z";
  const fill = satin(ctx, -14, 25, c.color, c.accent);
  if (shoe) {
    const rainbow = ctx.createLinearGradient(-10, -9, 10, 6);
    ["#ec86af", "#ffb872", "#fff796", "#79e7ba", "#8fcfff", "#c995fa"].forEach((color, i) => rainbow.addColorStop(i / 5, color));
    shape(ctx, sole, rainbow, "#8066ae", 2, true);
    shape(ctx, "M-9 4 Q1 10 10 2", null, "white", 3);
  } else shape(ctx, sole, fill, ink, 2, true);
  if (lift > .32) {
    ellipse(ctx, 0, 2, 5, 4, "#f48e9c");
    for (const x of [-5, 0, 5]) ellipse(ctx, x, -7 + Math.abs(x) / 3, 1.8, 2.4, "#f48e9c");
  } else ellipse(ctx, -3, -7, 4, 2, "#ffffffad");
  ctx.restore();
}

function back(ctx, c, ink, sway, dir) {
  ctx.save();
  ctx.scale(dir < 0 ? -1 : 1, 1);
  ctx.translate(-37, -13 + sway * 5);
  const fill = satin(ctx, -11, 23, "#fff3ba", "#ffb34a");
  if (c.tail === "star") {
    star(ctx, 0, 0, 16, "#bc783c");
    star(ctx, 0, 0, 13, fill);
    ellipse(ctx, -2, -3, 2, 2, "white");
  }
  else if (c.tail === "heart") {
    heart(ctx, 0, 0, 19, "#be5676");
    heart(ctx, 0, 0, 16, satin(ctx, -12, 17, "#ffa7c3", "#ee5981"));
    ellipse(ctx, -6, -9, 2, 2, "white");
  }
  else if (c.tail || c.id === "piko") {
    ctx.lineWidth = 2;
    ellipse(ctx, 0, 0, 11, 10, satin(ctx, -10, 20, c.color, c.accent), ink);
  }
  ctx.restore();
  if (c.wings) for (const side of sides) {
    ctx.save();
    ctx.translate(side * 23, -30);
    ctx.scale(side, 1);
    ctx.rotate(sway * .16);
    shape(ctx, "M0 2 C21 -2 37 -32 33 -9 Q32 -4 27 0 Q34 5 20 9 Q22 19 0 13Z",
      satin(ctx, -9, 26, "#fffdf5", "#ffde83"), "#d98d47", 2, true);
    shape(ctx, "M14 4 L23 -1 M11 9 L17 7", null, "#f6be64");
    ctx.restore();
  }
}

function stitchedBody(ctx, c, ink, stride, dir) {
  const fill = satin(ctx, -53, 57, c.color, "#e4e3e8");
  const step = Math.abs(stride);
  const sideView = Math.abs(dir) * step;
  const hip = 10 + 5 * step - 12 * sideView;
  const swing = 25 * stride * dir;
  const left = -hip - swing;
  const right = hip + swing;
  const ly = -step * 6 - stride * 4 - left * dir * .13;
  const ry = -step * 6 + stride * 4 - right * dir * .13;
  const body = new Path2D();
  body.moveTo(-17, -58);
  // 脚が交差するときだけ奥の脚を先に描く。
  if (left > right - 14) {
    const far = new Path2D();
    far.moveTo(17, -40);
    far.bezierCurveTo(18, -17, right + 12, ry - 3, right + 3, ry);
    far.bezierCurveTo(right - 6, ry + 3, right - 12, ry - 6, right - 8, ry - 13);
    far.quadraticCurveTo(-9, -25, -14, -40);
    paintShape(ctx, far, "#e6e5eb", ink, 2, true);
    body.bezierCurveTo(-23, -19, left - 13, ly - 4, left - 4, ly);
    body.bezierCurveTo(left + 6, ly + 4, left + 12, ly - 5, left + 8, ly - 14);
    body.quadraticCurveTo(18, -32, 17, -58);
  } else {
    const split = -13 - step * 6;
    body.quadraticCurveTo(-19, -28, left - 8, ly - 12);
    body.bezierCurveTo(left - 11, ly - 3, left - 5, ly + 2, left + 2, ly);
    body.quadraticCurveTo(left + 6, ly - 1, 0, split);
    body.quadraticCurveTo(right - 6, ry - 1, right - 2, ry);
    body.bezierCurveTo(right + 5, ry + 2, right + 11, ry - 3, right + 8, ry - 12);
    body.quadraticCurveTo(19, -28, 17, -58);
  }
  body.closePath();
  paintShape(ctx, body, fill, ink, 2, true);
}

function torso(ctx, c, ink, ghost, stride, dir, sway) {
  if (ghost) {
    ctx.save();
    ctx.scale(dir < 0 ? -1 : 1, 1);
    ctx.rotate(sway * .08);
    shape(ctx, "M-30 -49 Q-31 -20 -51 -13 Q-48 -5 -33 -6 Q-31 3 -18 -3 Q-3 5 13 -4 Q37 -8 35 -51Z",
      satin(ctx, -48, 49, c.color, "#c6afeed9"), ink, 2, true);
    shape(ctx, "M-33 -12 Q-6 -3 19 -15 Q2 2 -33 -12", "#ffffff8c");
    ctx.restore();
  } else if (c.id === "muuchan") {
    stitchedBody(ctx, c, ink, stride, dir);
  } else {
    shape(ctx, "M-18 -48 C-48 2 48 2 18 -48Z", satin(ctx, -36, 31, c.color, c.accent), ink, 2, true);
    ellipse(ctx, 0, -21, 13, 9, "#fffef7b0");
  }
  if (c.id !== "muuchan") ellipse(ctx, 0, -29, 21, 6, "#6a35402b");
}

function arms(ctx, c, ink, ghost, stride, dir, chase, dance) {
  const sleeve = c.id === "muuchan";
  for (const side of sides) {
    ctx.save();
    ctx.translate(side * (ghost ? 28 : sleeve ? 17 : 23) + (chase ? dir * 16 : 0), ghost ? -23 : sleeve ? -48 : -29);
    ctx.scale(side, 1);
    ctx.rotate(dance ? -1 : side * stride * (sleeve ? .35 : .65) - (chase ? .75 : 0));
    const d = sleeve ? "M-6 -6 C5 -11 19 5 27 13 C39 26 24 35 13 25 L-6 8" : "M-3 -5 C11 -11 24 10 11 15 Q1 19 -5 6";
    shape(ctx, d, satin(ctx, -7, 25, ghost ? "#fff" : c.color, ghost ? "#dfdaff" : sleeve ? "#e9e9eb" : c.accent), ink, 2, true);
    if (!sleeve) shape(ctx, "M8 15 L7 12 M13 13 L11 10", null, ink, 1.3);
    ctx.restore();
  }
}

function plush(ctx, actor, c, ink, motion) {
  const { ghost, dir, sway, stride, sleep, dance, moving } = motion;
  const mu = c.id === "muuchan";
  const chase = ghost && (actor.reachT > 0 || actor.aiState?.task === "chase");
  back(ctx, c, ink, sway, dir);
  const front = stride < 0 ? -1 : 1;
  if (mu) arms(ctx, c, ink, ghost, stride, dir, chase, dance);
  const running = moving > .15;
  if (!ghost && !mu && running) foot(ctx, c, ink, -front, stride, dir);
  torso(ctx, c, ink, ghost, stride, dir, sway);
  if (!ghost && !mu) {
    arms(ctx, c, ink, ghost, stride, dir, chase, dance);
    if (!running) foot(ctx, c, ink, -front, stride, dir);
    foot(ctx, c, ink, front, stride, dir);
  }
  ctx.save();
  if (mu) {
    ctx.translate(0, -31);
    ctx.scale(.77, .77);
  } else if (!ghost) ctx.translate(0, -5);
  if (!mu) ears(ctx, c, ink, sway, dir * moving);
  const fur = ctx.createRadialGradient(-15, -76, 1, 0, -57, 41);
  fur.addColorStop(0, "#fffefa");
  fur.addColorStop(.62, c.color);
  fur.addColorStop(.91, ghost ? "#d9c6f5ed" : mu ? "#e7e6eb" : c.accent + "bb");
  fur.addColorStop(1, c.color);
  const head = "M0 -89 C24 -89 37 -75 40 -55 C46 -18 -44 -18 -40 -54 Q-37 -89 0 -89Z";
  shape(ctx, head, fur, ink, 2.3, true);
  shape(ctx, "M-28 -71 Q-22 -81 -10 -82", null, "#ffffffb3", 4);
  ellipse(ctx, -31, -65, 2, 2, "#ffffffbd");
  if (mu) stitchedEars(ctx, fur, ink, sway + dir * moving);
  ctx.save();
  ctx.translate(dir * (moving ? 6 : 2), -57 + Math.sin(actor.facing ?? 0) * 3);
  face(ctx, c, actor, sleep, moving > .2 || ghost || dance || actor.emoteT > 0);
  ctx.restore();
  headwear(ctx, c);
  if (ghost) arms(ctx, c, ink, ghost, stride, dir, chase, dance);
  if (c.scarf) {
    const silk = satin(ctx, -31, 20, "#bc8ef5", "#815ab4");
    shape(ctx, "M-15 -26 Q-34 -25 -45 -12 L-32 -14 -36 -6 Q-21 -8 -15 -26Z", silk, ink);
    shape(ctx, "M-24 -30 Q0 -22 24 -30 L21 -22 Q0 -13 -22 -22Z", silk, ink);
  }
  if (mu && (!c.ribbon || c.ribbon === "pink")) bow(ctx, 0, -27, c.accent, .64, "#fff1a1");
  if (c.ribbon && c.ribbon !== "pink") bow(ctx, 0, -25, c.ribbon === "blue" ? "#82bdf9" : "#ffd864", .8);
  ctx.restore();
}

export function drawCharacter(ctx, actor, x, y, size, time = 0, options = {}) {
  const c = { ...actor.character, ...options.look };
  c.color = pastelColors[c.color] ?? c.color ?? "#fff5de";
  const ghost = actor.role === "hunter";
  const inks = { muuchan: "#525158", ribbon: "#bb5b6e", mint: "#458977", poron: "#6268a5", hoshi: "#b47745" };
  const outline = ghost ? "#80639c" : inks[c.id] ?? "#a56144";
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
      : wave * wave * -6 + Math.sin(time * 2) * 0.8;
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
  const stretch = reduced
    ? 0
    : (jump > 3 ? 0.06 : moving ? -Math.abs(wave) * 0.025 : Math.sin(time * 2) * 0.014) -
      (options.squash ?? 0);
  ctx.scale(1 - stretch, 1 + stretch);
  ctx.lineWidth = 2.8;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const glance = idle && !reduced ? Math.sin(time * 1.6 + phase) : Math.cos(actor.facing ?? 0);
  const dir = options.portrait ? 0 : glance;
  const sway = reduced ? 0 : (options.sway ?? (wave || Math.sin(time * 2) * .25));
  ctx.rotate(dir * moving * .16);
  plush(ctx, actor, c, outline, { ghost, dir, sway, stride: wave, sleep, dance, moving });
  ctx.lineWidth = 2;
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
      size * .93,
      size * (character.ears === "bunny" ? .72 : character.ears === "antenna" || look.hat === "wizard" ? .77 : .79),
      0,
      { look, portrait: true, reduced: true },
    );
    portraits.set(key, canvas.toDataURL());
  }
  return portraits.get(key);
}
