import { ellipse as oval, star } from "./character-art.js";
export { oval, star };
export const cream = ["#fff", "#fffadf", "#ffc891", "#ffe7b3"];
export const rose = ["#fff2f2", "#ff98c3", "#db518d", "#ff9abe"];
export const gold = ["#ffffde", "#ffe572", "#dd8127", "#ffd96b"];
export const leaf = ["#f4ffae", "#aada70", "#489b77", "#92d889"];
export const cocoa = ["#ffd697", "#d88956", "#8a4750", "#cf7564"];
export const lilac = ["#fffaff", "#deb5ff", "#a071cd", "#edb5fc"];
export const aqua = ["#fff", "#a0f4ff", "#549bd7", "#78eccc"];
export const ink = "#ae6064";
export const petals = [rose, cream, lilac, gold];
export const sides = [-1, 1];
export function random(seed = 21) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function blend(g, colors) {
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}
export function shade(c, x, y, w, h, p) {
  return blend(c.createLinearGradient(x, y, x + w, y + h), p);
}
export function ball(c, x, y, r, h, p, line) {
  const g = blend(c.createRadialGradient(x - r * 0.35, y - h * 0.45, 0, x, y, r * 1.1), p);
  oval(c, x, y, r, h, g, line);
}
export function box(c, x, y, w, h, r, p, line) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = Array.isArray(p) ? shade(c, x, y, w * 0.2, h, p) : p;
  c.fill();
  if (line) {
    c.strokeStyle = line;
    c.stroke();
  }
}
export function shape(c, d, fill, line, width = 2) {
  const path = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.stroke(path);
  }
}
export function place(c, x, y, s, angle, fn) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(s, s);
  fn();
  c.restore();
}
export function shine(c, x, y, r) {
  oval(c, x, y, r, r * 0.53, "#ffffffce");
  oval(c, x + r * 1.45, y + r * 0.55, r * 0.31, r * 0.31, "#fff");
}
export function leaves(c, x, y, r) {
  place(c, x, y, r / 20, 0, () => {
    for (const side of sides) {
      c.scale(side, 1);
      shape(c, "M0 0 Q -2 -20 21 -18 Q22 1 0 0", shade(c, 10, -18, 3, 19, leaf), "#639b64", 1);
      shape(c, "M1 -1 Q9 -11 16 -14", null, "#fffbafa6", 1.4);
    }
  });
}
// The four recurring meadow colours share small, oversampled flower stamps.
const blossoms = new Map();
export function bloom(c, x, y, r, p = rose, rich = false) {
  if (!rich && r <= 18 && petals.includes(p)) {
    if (!blossoms.has(p)) {
      const tile = document.createElement("canvas");
      tile.width = tile.height = 88;
      paintBloom(tile.getContext("2d"), 44, 44, 40, p, false);
      blossoms.set(p, tile);
    }
    c.drawImage(blossoms.get(p), x - r * 1.1, y - r * 1.1, r * 2.2, r * 2.2);
    return;
  }
  paintBloom(c, x, y, r, p, rich);
}

function paintBloom(c, x, y, r, p, rich) {
  place(c, x, y, r / 20, 0.18, () => {
    c.lineWidth = 0.65;
    for (let i = 0; i < 7; i++) {
      c.rotate((Math.PI * 2) / 7);
      oval(c, 0, -11, 7, 10, shade(c, -2, -21, 4, 21, p), p[2]);
      if (rich) oval(c, -2, -14, 1.3, 4, "#fff8");
    }
    ball(c, 0, 0, 7, 6.5, gold, "#ed9a45");
    if (rich)
      for (let i = 0; i < 12; i++)
        oval(
          c,
          Math.sin(i * 2.4) * Math.sqrt(i) * 1.6,
          Math.cos(i * 2.4) * Math.sqrt(i) * 1.5,
          1,
          1,
          "#fff6b3",
        );
  });
}
export function spray(c, x, y, s, rand) {
  place(c, x, y, s, rand() * 3, () => {
    box(
      c,
      -5,
      -2,
      10,
      4,
      2,
      ["#ff7097", "#fffcef", "#ffdf58", "#6fdcd1", "#b991fa"][Math.floor(rand() * 5)],
    );
    oval(c, -2, -0.8, 2, 0.6, "#fffb");
  });
}
export function cloud(c, x, y, r, color = "#fffdfa") {
  place(c, x, y, r / 100, 0, () => {
    const p = ["#fff", color, "#e6dbfc", "#fff2fc"];
    oval(c, 0, 0, 96, 29, shade(c, 0, -16, 0, 48, p));
    for (const [u, v, b] of [
      [-65, -7, 32],
      [-32, -18, 43],
      [13, -25, 49],
      [58, -10, 34],
      [30, 1, 29],
      [-19, 4, 26],
    ]) {
      oval(c, u, v, b, b * 0.87, shade(c, u, v - b * 0.86, b * 0.42, b * 1.86, p));
    }
  });
}
