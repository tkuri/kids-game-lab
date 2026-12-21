import {
  ball,
  oval,
  star,
  random,
  shade,
  box,
  shape,
  place,
  bloom,
  leaf,
  rose,
  cream,
  lilac,
  petals,
  sides,
  spray,
  cloud,
  blend,
} from "./stage-paint.js";
export const margin = 3;

function meadow(c, x, y, rand, candy, flowers) {
  if (candy) {
    for (let i = 0; i < 4; i++) spray(c, x + rand() * 30, y + rand() * 18, 0.45 + rand() * 0.42, rand);
    if (flowers)
      star(c, x, y, 6 + rand() * 4, ["#fffcee", "#ffb1ca", "#cfaff4"][Math.floor(rand() * 3)], 8);
    return;
  }
  place(c, x, y, 0.55 + rand() * 0.65, rand() * 0.7 - 0.35, () => {
    shape(
      c,
      "M0 0 Q-5 -8 -9 -8 Q-3 -9 0 -4 Q0 -12 3 -14 L2 -4 Q6 -10 10 -7 L4 0",
      rand() < 0.52 ? "#79ba6990" : "#fffdb597",
    );
    if (flowers) {
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2);
        oval(c, 10, -4, 3, 4, "#66ae6e88");
      }
      for (let i = 0; i < 3; i++) bloom(c, rand() * 32 - 16, rand() * 16 - 8, 2 + rand() * 4, petals[i]);
    } else if (rand() < 0.25) oval(c, 3, -13, 1.4, 3, "#fff7a0");
  });
}

// Sample the same meandering centre line for the road, stones and verge.
function road(c, length, offset, vertical, candy, rand) {
  c.save();
  if (vertical) c.transform(0, 1, 1, 0, 0, 0);
  const mid = (x) => offset + Math.sin(x / 182 + offset) * 19 + Math.cos(x / 89) * 8;
  const width = vertical ? 57 : 41;
  const edge = (x) => width + Math.sin(x / 31) * 5 + Math.cos(x / 9) * 2;
  c.beginPath();
  for (const side of sides) {
    for (let i = 0; i <= length; i += 4) {
      const x = side < 0 ? i : length - i;
      c.lineTo(x, mid(x) + side * edge(x));
    }
  }
  c.closePath();
  c.lineWidth = 9;
  c.strokeStyle = candy ? "#d88f63" : "#accd77";
  c.stroke();
  c.fillStyle = candy ? "#f6c380" : "#f5d694";
  c.fill();
  for (let x = 0; x < length; x += 6) {
    for (const sign of sides) {
      const y = mid(x) + sign * edge(x);
      if (candy) {
        oval(c, x, y, 6, 5, "#e8a161");
        oval(c, x, y + sign * (4 + rand() * 4), 7, 5 + rand() * 8, "#ffe8ed");
      }
      if (rand() < 0.28) meadow(c, x, y + sign * rand() * 22, rand, candy, rand() < 0.18);
      oval(c, x, y - sign * rand() * 16, rand() * 2 + 1, 1.6, "#cd905866");
    }
  }
  for (const row of [-1, 0, 1]) {
    for (let x = rand() * 20; x < length;) {
      const w = 25 + rand() * 27;
      const h = width * 0.51;
      place(c, x, mid(x) + row * width * 0.57 + rand() * 6 - 3, 1, rand() * 0.26 - 0.13, () => {
        box(
          c,
          -w / 2,
          -h / 2,
          w,
          h,
          9,
          candy ? ["#ffe9a8", "#ffcf86", "#ecaa69"] : ["#fff1bd", "#ffe5aa", "#f8d89e"],
        );
        if (candy) for (const sign of sides) oval(c, sign * w * 0.22, 0, 2.1, 1.7, "#cc875466");
      });
      x += w + rand() * 10;
    }
  }
  for (let i = 0; i < length / 6; i++) {
    const x = rand() * length;
    oval(c, x, mid(x) + (rand() - 0.5) * width * 2, 1 + rand() * 4, 1.9, i % 3 ? "#ffffdc9e" : "#f19f984f");
  }
  c.restore();
}
function border(c, w, h, candy, rand) {
  for (const layer of [0, 1])
    for (const vertical of [true, false]) {
      const length = vertical ? h : w;
      for (const sign of sides) {
        c.save();
        if (vertical) c.transform(0, 1, 1, 0, 0, 0);
        c.translate(0, sign === 1 ? (vertical ? w : h) : 0);
        c.scale(1, sign);
        for (let x = -60; x < length + 80; x += 40) {
          const y = 49 + rand() * 31;
          place(c, x, y, 0.75 + rand() * 0.38, 0, () => {
            if (layer) return;
            c.scale(1, sign);
            if (vertical) c.transform(0, 1, 1, 0, 0, 0);
            cloud(c, 0, 0, vertical ? 59 : 74);
          });
        }
        for (let x = -14; x < length + 27; x += 21) {
          if (!layer) continue;
          const r = 20 + rand() * 21;
          const p = candy ? (rand() < 0.6 ? rose : lilac) : rand() < 0.84 ? leaf : rose;
          ball(c, x, r + rand() * 7 - 4, r, r, p);
          for (let i = 0; i < 5; i++) oval(c, x + rand() * 18, r * rand() + 7, 3, 2, "#fff9b865");
        }
        if (layer)
          for (let x = 0; x < length; x += 9 + rand() * 14)
            bloom(c, x, 9 + rand() * 23, 6 + rand() * 10, petals[Math.floor(rand() * 4)]);
        c.restore();
      }
    }
}
function chocolate(c, w, h, rand) {
  c.fillStyle = shade(c, 0, -h / 2, 0, h, [
    "#642f41",
    "#bb7151",
    "#995044",
    "#813f3e",
    "#b9684c",
    "#663842",
  ]);
  c.fillRect(-w / 2, -h / 2, w, h);
  for (let x = -w / 2 + 7; x < w / 2; x += 12) {
    for (const sign of sides) {
      const y = sign * (h / 2 + Math.sin(x / 35) * 4);
      oval(c, x, y, 12, 7 + rand() * 7, shade(c, x, y - 10, 4, 22, cream));
    }
    if (rand() < 0.28) oval(c, x, rand() * 74 - 37, rand() * 24 + 4, 1.6, "#ffcb9760");
  }
}
export function makeGround(stage, scale = 88) {
  const canvas = document.createElement("canvas");
  const unit = Math.min(75, Math.ceil(scale));
  const w = stage.width * 56;
  const h = stage.height * 56 * 0.68;
  canvas.width = (stage.width + 2 * margin) * unit;
  canvas.height = Math.ceil((stage.height * 0.68 + 2 * margin) * unit);
  const c = canvas.getContext("2d");
  c.translate(margin * unit, margin * unit);
  c.scale(unit / 56, unit / 56);
  const rand = random();
  const candy = stage.id === "candy";
  // Diffuse sunlight needs much less resolution than blades and petals.
  const wash = document.createElement("canvas");
  wash.width = Math.ceil((w + 40) / 8);
  wash.height = Math.ceil((h + 40) / 8);
  const light = wash.getContext("2d");
  light.scale(1 / 8, 1 / 8);
  light.translate(20, 20);
  light.fillStyle = candy ? "#ffc4db" : "#bde789";
  light.fillRect(-20, -20, w + 40, h + 40);
  for (let i = 0; i < 380; i++) {
    const x = rand() * w,
      y = rand() * h,
      r = 60 + rand() * 155;
    const p = candy ? ["#fff3e8aa", "#e9a0eb88"] : ["#fffc998f", "#55cdaab0"];
    light.fillStyle = blend(light.createRadialGradient(x, y, 0, x, y, r), [
      p[i % 2],
      p[i % 2].slice(0, 7) + "00",
    ]);
    light.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  c.drawImage(wash, -20, -20, w + 40, h + 40);
  for (let i = 0; i < 2600; i++) {
    const x = rand() * w,
      y = rand() * h;
    oval(c, x, y, rand() * 18, rand() * 5, "#ffffdc35");
    if (i % 3 === 0 || !candy) meadow(c, x, y, rand, candy, rand() < 0.035);
  }
  for (const x of candy ? [10, 24, 38] : [17, 37]) road(c, h, x * 56, true, candy, rand);
  for (const y of candy ? [12, 23] : [17]) road(c, w, y * 38, false, candy, rand);
  for (const o of stage.decorations) {
    if (/House|tree|Bed|Tree|Tunnel/.test(o.art)) {
      const r = (o.width ?? 2) * 31;
      place(c, o.x * 56, o.y * 56 * 0.68, 1, 0, () => {
        oval(c, 14, 4, r, r * 0.24, "#68537421");
        for (let i = 0; i < 28; i++)
          meadow(c, (rand() - 0.5) * 2 * r, rand() * 35 - 10, rand, candy, i % 3 === 0);
      });
    }
    if (o.art === "chocolateRiver")
      place(c, w / 2, h / 2, 1, 0, () => chocolate(c, w, o.height * 38, rand));
  }
  border(c, w, h, candy, rand);
  return canvas;
}
