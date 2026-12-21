import {
  oval,
  star,
  shade,
  box,
  shape,
  place,
  rose,
  cream,
  sides,
  blend,
  ball,
  gold,
  cocoa,
  ink,
  shine,
} from "./stage-paint.js";
import { heart } from "./character-art.js";

function icon(c, kind) {
  c.lineWidth = 2.6;
  c.lineCap = c.lineJoin = "round";
  if (kind === "ball") {
    for (let i = 0; i < 13; i++) {
      const t = (i * 6.28) / 13;
      ball(c, Math.cos(t) * 23, Math.sin(t) * 23, 12, 12, rose);
    }
    ball(c, 0, 0, 29, 29, rose);
    star(c, 3, 1, 16, "#fffbc2");
    shine(c, -12, -17, 7);
  } else if (kind === "wand") {
    shape(c, "M-26 33 L9 -11", null, ink, 15);
    shape(c, "M-26 33 L9 -11", null, "#ff8dc8", 10);
    star(c, 10, -11, 32, "#b36742");
    star(c, 10, -11, 27, shade(c, 2, -34, 9, 49, gold));
    star(c, 10, -11, 13, "#fff");
    star(c, -25, -17, 9, "#ff79ad", 4);
  } else if (kind === "barrier") {
    ball(c, 0, 0, 34, 34, ["#dcffff", "#88f8ff", "#b38ef9", "#ffa2da"], "#6c99e3");
    oval(c, 0, 0, 29, 29, null, "#fff");
    shine(c, -11, -18, 10);
    star(c, 16, 12, 11, "#fff", 4);
  } else if (kind === "shoes") {
    for (let i = 0; i < 4; i++)
      shape(
        c,
        "M-38 " + (i * 7 - 14) + " l36 -10",
        null,
        ["#ff6385", "#ffd456", "#58e4a2", "#6eb5fc"][i],
        7,
      );
    shape(
      c,
      "M-24 -11 L2 -24 Q7 -6 25 -6 Q43 -4 35 18 Q10 27 -25 24Z",
      shade(c, 0, -22, 6, 48, rose),
      ink,
      3,
    );
    shape(c, "M-24 18 Q0 22 34 14", null, "#fff4ca", 8);
    star(c, -10, 0, 10, "#fff78a");
    for (let i = 0; i < 3; i++)
      shape(c, "M" + (4 + i * 7) + " " + (-10 + i * 3) + " l-4 8", null, "#fff", 4);
  } else if (kind === "hammer") {
    place(c, 0, 0, 1, 0.59, () => {
      box(c, -7, -9, 14, 50, 6, gold, ink);
      box(c, -32, -29, 64, 33, 6, rose, ink);
      for (const x of [-28, -19, 12, 21]) box(c, x, -33, 8, 41, 4, rose, ink);
      star(c, 0, -12, 12, "#fff284");
    });
  } else if (kind === "cookie") {
    ball(c, 0, 0, 34, 34, ["#fff4ac", "#ffcb7d", "#c47238", "#fed382"], ink);
    for (let i = 0; i < 12; i++) {
      const t = i * 2.4,
        r = Math.sqrt(i) * 8;
      ball(c, Math.sin(t) * r, Math.cos(t) * r, 5, 5, cocoa, ink);
    }
  } else {
    for (const s of sides) {
      ball(c, s * 22, -24, 12, 12, cocoa, ink);
      ball(c, s * 18, 24, 13, 12, cocoa, ink);
    }
    ball(c, 0, 14, 18, 20, cream, ink);
    ball(c, 0, -9, 28, 24, ["#fff5ce", "#efb27c", "#c87759", "#ffca83"], ink);
    for (const s of sides) oval(c, s * 11, -11, 3, 4, "#603a48");
    oval(c, 0, -3, 9, 7, "#fff1c6");
    oval(c, 0, -6, 4, 3, "#683443");
    heart(c, 0, 22, 17, "#fa5599");
  }
}
const icons = new Map();
function sticker(kind, size) {
  const key = kind + size;
  if (icons.has(key)) return icons.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d");
  c.translate(size / 2, size / 2);
  c.scale(size / 96, size / 96);
  icon(c, kind);
  const mask = document.createElement("canvas");
  mask.width = mask.height = size;
  const pen = mask.getContext("2d");
  pen.drawImage(canvas, 0, 0);
  pen.globalCompositeOperation = "source-in";
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, size, size);
  c.globalCompositeOperation = "destination-over";
  for (let i = 0; i < 16; i++)
    c.drawImage(mask, -48 + Math.sin(i * 0.393) * 5, -48 + Math.cos(i * 0.393) * 5, 96, 96);
  if (icons.size >= 42) icons.delete(icons.keys().next().value);
  icons.set(key, canvas);
  return canvas;
}
const urls = new WeakMap();
export function itemIcon(kind, size = 64) {
  const canvas = sticker(kind, Math.max(1, Math.min(512, Math.round(size))));
  if (!urls.has(canvas)) urls.set(canvas, canvas.toDataURL());
  return urls.get(canvas);
}
export function drawItem(c, kind, x, y, size, time = 0) {
  const d = size * 1.78;
  y -= 12 + Math.sin(time * 3) * 2;
  oval(c, x, y + size * 0.69, size * 0.59, size * 0.16, "#a14b772e");
  c.fillStyle = blend(c.createRadialGradient(x, y, 0, x, y, d * 0.73), ["#fff", "#fff9b9be", "#fffbc300"]);
  c.fillRect(x - d, y - d, d * 2, d * 2);
  c.drawImage(sticker(kind, Math.ceil(d * c.getTransform().a)), x - d / 2, y - d / 2, d, d);
  star(c, x + d * 0.43, y - d * 0.29, d * 0.12, "#fff", 4);
}
