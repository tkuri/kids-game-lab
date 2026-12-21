import {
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
  ball,
  gold,
  cocoa,
  ink,
  aqua,
  shine,
  leaves,
} from "./stage-paint.js";
import { heart } from "./character-art.js";

export function vine(c, x, y, n, step) {
  for (let i = 0; i < n; i++) {
    const u = x + Math.sin(i * 1.6) * 6;
    leaves(c, u, y + i * step, 13);
    bloom(c, u, y + i * step, 8 + (i % 4), petals[i % 3]);
  }
}
function house(c, w, h, cookie, rand) {
  const r = w / 2;
  const roof = -h - 17;
  c.lineWidth = 2.4;
  box(
    c,
    -r,
    roof,
    w,
    -roof,
    25,
    cookie ? ["#f9d398", "#eda96e", "#be7050", "#ffbe82"] : ["#ffd08c", "#fff5cd", "#ffd69c", "#ec9683"],
    ink,
  );
  for (let i = 0; i < 80; i++) {
    const x = (rand() - 0.5) * (w - 25),
      y = roof + rand() * (-roof - 22) + 10;
    oval(c, x, y, rand() * 4 + 1, 2, cookie ? "#9a4a3d66" : "#fffbe088");
  }
  for (const side of sides) {
    const x = side * r * 0.64;
    const y = roof * 0.44;
    ball(c, x, y, 30, 34, cocoa, ink);
    oval(c, x, y - 2, 27, 30, "#fff2bf");
    heart(c, x, y + 5, 26, ink);
    heart(c, x, y + 5, 22, shade(c, x, y - 14, 0, 26, cookie ? rose : aqua));
    shine(c, x - 9, y - 9, 4);
    box(c, x - 32, y + 22, 64, 9, 4, cream, ink);
    vine(c, side * (r - 12), roof + 34, Math.floor((-roof - 22) / 17), 17);
    for (let j = -1; j <= 1; j++) {
      leaves(c, x + j * 14, -4, 18);
      bloom(c, x + j * 14, -11, 11, petals[j + 1]);
    }
  }
  box(c, -36, -87, 72, 87, [36, 36, 6, 6], cocoa, ink);
  for (let i = 0; i < 11; i++) {
    const t = (i - 5) * 0.3;
    place(c, Math.sin(t) * 37, -51 - Math.cos(t) * 37, 1, t, () =>
      box(c, -5, -8, 10, 16, 3, i % 2 ? cream : rose, ink),
    );
  }
  for (const side of sides)
    for (let i = 0; i < 4; i++) box(c, side * 37 - 7, -50 + i * 12, 14, 11, 3, i % 2 ? cream : rose, ink);
  box(
    c,
    -28,
    -78,
    56,
    78,
    [28, 28, 3, 3],
    cookie ? cocoa : ["#ffcbaf", "#fa9290", "#cb6779", "#ffad98"],
    ink,
  );
  for (let x = -18; x <= 18; x += 9) box(c, x, -61, 2, 60, 1, "#863e5038");
  oval(c, 0, -55, 13, 13, "#acf3fc", "#fff4cf");
  heart(c, 0, -52, 12, "#fff");
  ball(c, 17, -27, 6, 6, gold, ink);
  box(c, -44, -6, 88, 10, 5, cream, ink);
  // Sugar chimney and spired dormer
  box(c, r * 0.48, roof - 88, 34, 62, 6, cocoa, ink);
  box(c, r * 0.48 - 5, roof - 94, 44, 17, 7, cream, ink);
  box(c, -r * 0.69, roof - 83, 44, 58, 10, cream, ink);
  place(c, -r * 0.69 + 22, roof - 78, 1, 0, () => {
    shape(c, "M-32 0 Q-9 -18 0 -49 Q9 -18 32 0 Q0 11 -32 0", shade(c, -20, 0, 46, 0, lilac), ink);
    ball(c, 0, -49, 7, 7, gold);
  });
  place(c, 0, roof, 1, 0, () => {
    c.scale(w / 260, 1);
    const dome =
      "M-145 8 C-132 -54 -45 -53 0 -119 C48 -55 133 -54 145 8 " +
      "Q139 28 113 18 Q96 44 72 22 Q55 40 35 19 Q0 39 -35 19 Q-56 40 -72 22 Q-95 44 -113 18 Q-139 28 -145 8Z";
    shape(c, dome, shade(c, -60, -90, 39, 130, cookie ? cocoa : rose), ink, 3);
    for (let i = -5; i <= 5; i++) {
      const x = i * 24;
      shape(c, "M0 -112 Q" + x * 0.64 + " -46 " + x + " 11", null, "#fff3d763", 4);
    }
    shape(
      c,
      "M-142 3 Q-121 -14 -105 3 Q-95 18 -84 1 Q-65 -10 -52 1 Q-43 27 -34 2 Q0 -13 36 3 Q44 33 55 2 Q75 -8 94 3 Q113 20 119 2 Q126 -7 142 4",
      null,
      "#fffae4",
      13,
    );
    for (let i = 0; i < 34; i++) {
      const x = rand() * 210 - 105;
      const y = -12 - rand() * (80 - Math.abs(x) * 0.65);
      if (cookie) spray(c, x, y, 1, rand);
      else oval(c, x, y, 3, 2.5, "#fff6da9c");
    }
    ball(c, 0, -44, 32, 33, cream, ink);
    heart(c, 0, -37, 30, ink);
    heart(c, 0, -37, 26, shade(c, 0, -57, 4, 28, rose));
    shine(c, -10, -52, 5);
    for (let i = -5; i <= 5; i++) ball(c, i * 24, 17, 4, 4, gold);
    bloom(c, 0, -116, 17, gold, true);
  });
}
function tree(c, art, pink, rand) {
  const tunnel = art.endsWith("Tunnel");
  const sweet = art === "lollipopTree" || art === "candyTunnel";
  const p = pink ? rose : leaf;
  shape(
    c,
    "M-38 1 Q-9 -15 -22 -102 L22 -102 Q10 -8 37 1 Q24 6 9 0 Q2 14 -10 1Z",
    shade(c, -20, -50, 44, 3, sweet ? cream : cocoa),
    ink,
  );
  oval(c, -4, -31, 8, 12, "#ae6041", "#ffdc99");
  oval(c, -4, -31, 4, 7, "#db8955");
  if (tunnel) {
    box(c, -51, -104, 102, 107, [50, 50, 12, 12], sweet ? rose : cocoa, ink);
    box(c, -36, -80, 72, 84, [36, 36, 4, 4], ["#62375b", "#805086", "#d798dc", "#fffcb6"], "#ffdd99");
    for (const s of sides) vine(c, s * 44, -52, 4, 16);
    star(c, 0, -42, 14, "#fff29f", 4);
  }
  if (sweet) {
    ball(c, 0, -128, 61, 61, rose, ink);
    c.beginPath();
    for (let i = 0; i < 170; i++) {
      const t = i * 0.1;
      c.lineTo(Math.sin(t) * i * 0.316, -128 + Math.cos(t) * i * 0.316);
    }
    c.lineWidth = 10;
    c.strokeStyle = "#fff3c5";
    c.stroke();
    shine(c, -24, -162, 12);
    bloom(c, 39, -89, 16, lilac);
  } else {
    for (const [x, y, r] of [
      [-33, -106, 39],
      [31, -112, 45],
      [0, -145, 49],
      [-46, -135, 34],
      [42, -144, 32],
      [0, -113, 45],
    ]) {
      c.lineWidth = 1.4;
      oval(
        c,
        x,
        y,
        r,
        r * 0.9,
        shade(c, x - r * 0.48, y - r * 0.8, r * 0.65, r * 1.8, p),
        pink ? "#d5749a" : "#6baa70",
      );
      for (let i = 0; i < 9; i++) {
        const t = i * 0.69;
        oval(
          c,
          x + Math.cos(t) * r * 0.78,
          y + Math.sin(t) * r * 0.68,
          r * 0.32,
          r * 0.31,
          shade(c, x - r * 0.48, y - r * 0.8, r * 0.65, r * 1.8, p),
        );
      }
      for (let j = 0; j < 21; j++) {
        const t = rand() * 6.28,
          d = rand() * r * 0.84;
        place(c, x + Math.sin(t) * d, y + Math.cos(t) * d * 0.8, 1, t, () =>
          oval(c, 0, 0, 3, 6, j % 2 ? "#fffbc564" : "#fffef237"),
        );
      }
    }
    for (let i = 0; i < 19; i++) {
      const x = Math.sin(i * 2.4) * Math.sqrt(i) * 15;
      bloom(c, x, -129 + Math.cos(i * 2.4) * Math.sqrt(i) * 11, 5 + (i % 6), petals[i % 3]);
    }
  }
  for (const s of sides) leaves(c, s * (tunnel ? 51 : 24), 4, 18);
}
function water(c, w, h, pond, rand) {
  box(c, -w / 2, -h / 2, w, h, 42, pond ? ["#4085bd", "#62dbef", "#84e6ea", "#abf1db"] : cocoa, "#94c18a");
  for (let i = 0; i < 90; i++) {
    const x = (rand() - 0.5) * (w - 64),
      y = (rand() - 0.5) * (h - 45);
    oval(c, x, y, rand() * 19, rand() * 3, "#ffffff46");
  }
  for (const sign of sides) {
    for (let x = -w / 2 + 26; x < w / 2 - 15; x += 21) {
      ball(
        c,
        x,
        sign * (h / 2 - 9 + rand() * 13),
        10 + rand() * 8,
        8 + rand() * 6,
        pond ? ["#fffbe2", "#f6d6af", "#b38f98", "#ecc5bc"] : cream,
      );
      if (rand() < 0.22) leaves(c, x, (sign * h) / 2, 13);
    }
    for (let y = -h / 2 + 23; y < h / 2 - 12; y += 17) ball(c, sign * (w / 2 - 8), y, 12, 12, cream);
    if (pond)
      for (let i = 0; i < 4; i++) {
        const x = sign * (w * 0.28 + rand() * 44),
          y = sign * (h * 0.27 - i * 17);
        oval(c, x, y, 28, 11, null, "#fff9");
        oval(c, x, y, 18, 9, "#63bb86", "#b9ee9c");
        if (i % 2) bloom(c, x, y - 6, 11, rose, true);
      }
  }
}

function pastry(c, w, h, art, rand) {
  if (art === "biscuitBridge") {
    box(c, -w / 2 + 6, -h / 2 + 8, w, h, 20, "#60254272");
    box(c, -w / 2, -h / 2, w, h, 18, cocoa, ink);
    box(c, -w / 2, -h / 2 - 7, w, h - 5, 20, ["#fff7c0", "#ffd884", "#d68a49", "#ffc16a"], ink);
    c.setLineDash([4, 5]);
    box(c, -w / 2 + 11, -h / 2 + 5, w - 22, h - 29, 13, "#ffda95", "#cc7d48");
    c.setLineDash([]);
    for (let i = 0; i < 24; i++) {
      const x = (i % 6) * 32 - 80,
        y = Math.floor(i / 6) * 32 - 56;
      oval(c, x, y + 2, 4, 4, "#fff7be");
      oval(c, x, y, 4, 4, "#c87e44");
    }
    for (let i = 0; i < 22; i++)
      oval(c, rand() * w - w / 2, rand() * h - h / 2 - 6, rand() * 3, 2, "#ab634569");
    for (let i = 0; i < 3; i++) oval(c, w / 2, -42 + i * 9, 6 + i, 6, "#ac6744");
    return;
  }
  const arch = art === "donutArch";
  const r = arch ? 55 : w * 0.43,
    b = arch ? 70 : h * 0.41;
  for (const [width, color, y] of [
    [arch ? 38 : 42, ink, 4],
    [36, "#efa657", 3],
    [30, shade(c, 0, -b, 0, b + 12, rose), -3],
    [5, "#fff6dc90", -11],
  ]) {
    c.beginPath();
    c.ellipse(0, y, r, b, 0, Math.PI, arch ? Math.PI * 2 : Math.PI * 3);
    if (!arch && y === 4) {
      c.fillStyle = shade(c, 0, -b, 0, b * 2, ["#e79c67", "#ffdf99", "#fff3be"]);
      c.fill();
    }
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  for (let i = 0; i < (arch ? 23 : 74); i++) {
    const t = i * (arch ? 0.14 : 0.085);
    spray(c, -Math.cos(t) * r, -Math.sin(t) * b - 5 + rand() * 11, 1, rand);
  }
  if (arch) bloom(c, 0, -76, 17, gold, true);
  else {
    place(c, 0, -5, 1, 0, () => {
      c.scale(1, 0.43);
      c.lineWidth = 6;
      oval(c, 0, 0, 139, 139, "#ffedbf", "#fff9e8");
      for (let i = 0; i < 24; i++) {
        c.rotate(Math.PI / 12);
        shape(c, "M0 63 L0 132", null, "#e3ac6f99", 3);
        ball(c, 14, 111, 8, 10, petals[i % 3]);
      }
      oval(c, 0, 0, 66, 66, "#ffb1b4", "#fffcdd");
      star(c, 0, 0, 56, "#fff7cc");
    });
  }
}
function barrier(c, w, h, art, open, rand) {
  const cookie = art.startsWith("cookie");
  if (open) {
    for (const s of sides) ball(c, 0, s * (h / 2 - 6), 25, 17, gold, ink);
  } else if (w > h) {
    for (const y of [-29, -10]) box(c, -w / 2, y, w, 10, 4, cocoa, ink);
    for (let x = -w / 2 + 10; x < w / 2; x += 32) {
      box(c, x - 9, -43, 18, 48, 8, cream, "#c78766");
      heart(c, x, -26, 7);
      if (rand() > 0.4) bloom(c, x, 0, 9, rose);
    }
  } else {
    box(c, -w / 2, -h / 2, w, h, 14, cookie ? cocoa : leaf, ink);
    for (let y = -h / 2 + 12; y < h / 2; y += 18) {
      for (const s of sides) {
        const x = s * w * 0.23;
        if (cookie) box(c, x - 12, y - 11, 24, 21, 5, cocoa, ink);
        else ball(c, x, y, 19, 16, leaf);
      }
      bloom(c, rand() * 32 - 16, y, 8, petals[Math.floor(rand() * 3)]);
    }
    if (art.endsWith("Door")) {
      box(c, -w * 0.45, -35, w * 0.9, 70, 12, cocoa, ink);
      heart(c, 0, 7, 26, "#fff5b9");
      ball(c, 17, 0, 5, 5, gold);
    }
  }
}
export function prop(c, art, w, h, pink, open) {
  const rand = random();
  c.lineJoin = c.lineCap = "round";
  c.lineWidth = 2;
  const r = /House|Bed|fence/.test(art) ? w * 0.52 : art === "flowerPatch" ? 24 : 42;
  if (!/pond|Pool|Bridge|Hill|Plaza/.test(art)) {
    oval(c, 5, 4, r, Math.min(20, r * 0.37), "#78466926");
    oval(c, 2, 2, r * 0.73, 8, "#74455e29");
  }
  if (art.endsWith("House")) house(c, w, h, art === "cookieHouse", rand);
  else if (/tree|Tree|Tunnel/.test(art)) tree(c, art, pink, rand);
  else if (art === "pond" || art === "chocolatePool") water(c, w, h, art === "pond", rand);
  else if (/donut|biscuit/.test(art)) pastry(c, w, h, art, rand);
  else if (/hedge|Door|fence|Fence/.test(art)) barrier(c, w, h, art, open, rand);
  else if (art === "flowerPatch") {
    for (let i = 0; i < 7; i++) bloom(c, rand() * 56 - 28, rand() * 18 - 9, 4 + rand() * 6, petals[i % 3]);
  } else if (art.endsWith("Bed")) {
    const wafer = art === "waferBed";
    box(c, -w / 2, -h / 2, w, h, 18, wafer ? cocoa : leaf, "#b3906d");
    for (let x = -w / 2 + 9; x < w / 2; x += 18)
      box(c, x - 9, h / 2 - 15, 18, 20, 5, wafer ? cocoa : cream, "#cd925c");
    for (let j = 0; j < 3; j++)
      for (let x = -w / 2 + 14; x < w / 2 - 4; x += 22) {
        const y = -h / 2 + j * 22 + rand() * 10;
        leaves(c, x, y + 13, 17);
        bloom(c, x, y, 10 + rand() * 7, petals[Math.floor(rand() * 4)], true);
      }
  } else if (art.endsWith("Flower")) {
    leaves(c, 0, 1, 41);
    bloom(c, 0, -52, 47, art === "hidingFlower" ? rose : lilac, true);
    for (const s of sides) oval(c, s * 6, -53, 2.8, 4, "#924d48");
  } else if (art === "mushroom") {
    box(c, -17, -48, 34, 50, 13, cream, ink);
    shape(c, "M-44 -31 C-39 -99 38 -99 44 -31 Q0 -14 -44 -31Z", shade(c, -19, -81, 25, 62, rose), ink);
    for (let i = -2; i <= 2; i++) oval(c, i * 16, -63 + i * i * 5, 6, 7, "#fff8d5");
    shine(c, -18, -66, 6);
  } else if (art === "puddingMountain") {
    shape(c, "M-43 -4 L-28 -62 H28 L43 -4 Q0 11 -43 -4", shade(c, -41, -30, 82, 0, gold), ink);
    shape(
      c,
      "M-32 -48 Q-26 -90 31 -55 Q25 -39 15 -45 Q7 -16 0 -46 Q-12 -54 -20 -43Z",
      shade(c, -22, -69, 32, 24, cocoa),
      ink,
    );
    ball(c, 0, -70, 13, 13, rose, ink);
    shine(c, -5, -76, 4);
  } else if (/slide|Slide/.test(art)) {
    box(c, -33, -85, 23, 87, 6, cocoa, ink);
    const d = "M-29 -88 C24 -79 21 -18 80 4";
    shape(c, d, null, ink, 40);
    shape(c, d, null, art === "slide" ? "#75c8ed" : "#ed9654", 35);
    shape(c, d, null, "#fff3af", 21);
    shape(c, d, null, "#fffefa", 5);
    star(c, -29, -90, 17, "#ff879e");
  } else if (art === "softHill") {
    oval(c, 0, 0, 160, 53, shade(c, 0, -55, 0, 110, ["#c5ee8d90", "#78cc8f60", "#96d89d00"]));
  } else if (art === "bell") {
    ball(c, 0, -5, 10, 10, gold, ink);
    shape(
      c,
      "M-31 -13 C-14 -34 -32 -61 0 -64 C32 -61 14 -34 31 -13 Q0 1 -31 -13",
      shade(c, -26, -29, 52, 0, gold),
      ink,
    );
    oval(c, 0, -13, 33, 8, shade(c, -28, 0, 56, 0, gold), ink);
    shine(c, -11, -43, 6);
    for (const s of sides) ball(c, s * 13, -65, 13, 10, rose, ink);
    ball(c, 0, -65, 8, 8, gold, ink);
  } else if (art === "switch") {
    oval(c, 0, 0, 30, 14, "#ad789f", ink);
    oval(c, 0, -6, 29, 14, "#fff6dd", ink);
    ball(c, 0, -11, 23, 13, aqua, ink);
    star(c, 0, -13, 11, "#fff");
  } else if (art === "presentBud") {
    leaves(c, 0, 2, 22);
    box(c, -18, -41, 36, 34, 7, rose, ink);
    box(c, -5, -42, 10, 35, 2, gold);
    box(c, -20, -43, 40, 10, 4, cream, ink);
    heart(c, 0, -43, 14, "#ee598a");
  } else if (art === "rainbowBridge") {
    for (let i = 0; i < 6; i++) {
      const y = 27 - i * 11;
      shape(
        c,
        "M" + -w / 2 + " " + y + " q" + w / 2 + " -60 " + w + " 0",
        null,
        ["#b993ff", "#74ccff", "#76edbc", "#fff587", "#ffb068", "#ff7ba8"][i],
        12,
      );
    }
    for (const s of sides) {
      cloud(c, (s * w) / 2, 3, 39);
      for (let j = 0; j < 7; j++) star(c, (s * w * j) / 14, -26 + j * j * 0.56, 6, "#fff", 4);
    }
  }
}
