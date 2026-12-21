import {
  oval,
  star,
  random,
  shade,
  box,
  shape,
  place,
  bloom,
  rose,
  cream,
  lilac,
  petals,
  sides,
  cloud,
  aqua,
  leaves,
} from "./stage-paint.js";
import { heart } from "./character-art.js";

import { prop } from "./stage-props.js";
import { rainbow } from "./stage-art.js";

function castle(c) {
  cloud(c, 0, 4, 102);
  oval(c, 0, 0, 73, 16, "#9bdeb3");
  for (const i of [-2, 2, 0, -1, 1]) {
    const h = i === 0 ? 99 : Math.abs(i) === 1 ? 52 : 67;
    place(c, i * 23, -h, 1, 0, () => {
      box(c, -15, 0, 30, h, 6, cream, "#dc93a3");
      shape(
        c,
        "M-21 1 Q-7 -13 0 -40 Q7 -13 21 1 Q0 10 -21 1",
        shade(c, -16, 0, 33, 0, i % 2 ? lilac : rose),
        "#d285b4",
      );
      star(c, 0, -40, 7, "#ffde65");
      box(c, -5, 10, 10, 18, 5, aqua);
    });
  }
  heart(c, 0, -34, 19);
  for (const s of sides) cloud(c, s * 60, 6, 41);
}
function wheel(c) {
  shape(c, "M-51 107 L0 0 L51 107", null, "#e793b4", 9);
  for (const radius of [83, 68]) {
    c.lineWidth = 6;
    oval(c, 0, 0, radius, radius, null, "#f6a3be");
    c.lineWidth = 2;
    oval(c, 0, 0, radius, radius, null, "#fff7ac");
  }
  for (let i = 0; i < 14; i++) {
    const x = Math.sin(i * 0.449) * 83,
      y = Math.cos(i * 0.449) * 83;
    shape(c, "M0 0 L" + x + " " + y, null, "#fff9dd", 3);
    box(c, x - 10, y - 2, 20, 20, 8, petals[i % 4], "#f095ae");
    oval(c, x, y + 4, 6, 4, "#fdfbff");
  }
  star(c, 0, 0, 45, "#ee9a98");
  star(c, 0, -2, 39, "#fff5a2");
}
export function landscape(w, h, dpr, candy, plaza, cover = false) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(dpr, 4000 / w, 4000 / h);
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  const c = canvas.getContext("2d");
  c.scale(scale, scale);
  const rand = random();
  const portrait = w < h;
  const horizon = h * (portrait ? 0.405 : 0.52);
  const u = Math.min(h / 720, w / 900);
  c.fillStyle = shade(c, 0, 0, 0, h, [
    candy ? "#f8afd9" : "#7bcafa",
    "#c6edff",
    "#ffe2f0",
    "#f1d8ff",
    "#99dcff",
  ]);
  c.fillRect(0, 0, w, h);
  const span = Math.min(w * 0.74, h * 0.98);
  c.globalAlpha = 0.7;
  rainbow(
    c,
    w * 0.37,
    portrait ? horizon * 0.77 : horizon * 0.94,
    span,
    Math.min(span * 0.52, horizon * 0.81),
  );
  c.globalAlpha = 1;
  for (let i = 0; i < 32; i++) {
    const x = rand() * w;
    const y = horizon * (0.69 + rand() * 0.48);
    cloud(c, x, y, u * (70 + rand() * 120));
  }
  place(c, w * (cover ? 0.16 : 0.81), horizon * 0.41, u * 0.78, 0, () => castle(c));
  place(c, w * 0.89, horizon * 0.74, u * 1.08, 0, () => wheel(c));
  for (let i = 0; i < 20; i++) {
    const x = rand() * w;
    cloud(c, x, horizon * (1 + rand() * 0.32), u * (60 + rand() * 110));
  }
  if (!plaza) {
    for (const s of sides) {
      place(c, w * (0.5 + s * 0.29), h * 0.79, u * 0.86, 0, () => (s < 0 ? castle(c) : wheel(c)));
      cloud(c, w * (0.5 + s * 0.29), h * 0.92, u * 153);
    }
    return canvas;
  }
  for (let i = 0; i < 55; i++) {
    const x = (i * w) / 54,
      y = horizon + Math.sin(i * 0.41) * u * 22;
    const k = u * (0.14 + rand() * 0.26);
    place(c, x, y, k, 0, () => prop(c, i % 9 ? "tree" : "flowerHouse", 210, 81, i % 3 !== 0));
  }
  c.fillStyle = shade(c, 0, horizon - 76 * u, 0, 140 * u, ["#fffbf200", "#fff8e5a8", "#fffff400"]);
  c.fillRect(0, horizon - 76 * u, w, 140 * u);
  const field = shade(c, 0, horizon, 0, h - horizon, ["#fff9b8", "#cdea8f", "#9adb87", "#7ccfa0"]);
  oval(c, w * 0.5, h * 1.5, w * 1.4, h * 1.5 - horizon, field);
  for (let i = 0; i < 550; i++) {
    const y = horizon + rand() * (h - horizon);
    oval(c, rand() * w, y, rand() * 52 * u, rand() * 9 * u, i % 3 ? "#ffffcd44" : "#85ba8130");
  }
  for (let i = 0; i < 100; i++) {
    const t = i / 99;
    const x = w * (0.48 + 0.21 * Math.sin(t * 5));
    const y = horizon + t * (h - horizon);
    oval(c, x, y, w * (0.02 + t * 0.185), 4 + t * 17, "#ffe5ac");
    oval(c, x + Math.cos(i) * w * 0.09 * t, y, rand() * 30 * u, 4 * u, "#fff6cc");
  }
  for (const s of sides) {
    const x = w * (s < 0 ? 0.102 : 0.93);
    place(c, x, horizon + u * 71, u * (s < 0 ? 0.91 : 1.02), 0, () =>
      prop(c, s < 0 ? "flowerHouse" : "tree", 230, 97, true),
    );
    for (let j = 0; j < 60; j++) {
      const x = w * (0.5 + s * (0.5 - rand() * 0.18)),
        y = horizon + u * (30 + rand() * 70);
      bloom(c, x, y, (4 + rand() * 12) * u, petals[j % 4]);
    }
  }
  for (let i = 0; i < 95; i++) {
    const x = rand() * w,
      y = horizon + rand() * (h - horizon);
    oval(c, x, y, rand() * 27 * u, rand() * 5 * u, "#fffbd480");
  }
  for (let i = 0; i < 250; i++) {
    const t = rand();
    const x = rand() * w,
      y = horizon + (h - horizon) * t;
    bloom(c, x, y, u * (2 + t * rand() * 9), petals[i % 4]);
  }
  for (const s of sides) {
    for (let i = 0; i < 90; i++) {
      const t = rand(),
        x = w * (0.5 + s * (0.51 - t * 0.27)),
        y = h - u * (rand() * (1 - t) * 160 - 10);
      leaves(c, x, y, u * 42);
      bloom(c, x, y, u * (10 + rand() * 26), petals[i % 3], true);
    }
    bloom(c, w * (0.5 + s * 0.46), h - 39 * u, 86 * u, rose, true);
    bloom(c, w * (0.5 + s * 0.386), h - 5 * u, 52 * u, cream, true);
  }
  return canvas;
}
