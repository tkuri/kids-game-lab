import { ellipse, path, star, heart, flower } from "./character-art.js";

export const rainbowColors = ["#ff7db6", "#ffbd75", "#ffeb76", "#8ee4ad", "#79d4ff", "#bc94f0"];

export function cloud(ctx, x, y, size, color = "#fffdf7") {
  ellipse(ctx, x, y, size, size * 0.3, color);
  ellipse(ctx, x - size * 0.35, y - size * 0.18, size * 0.4, size * 0.36, color);
  ellipse(ctx, x + size * 0.2, y - size * 0.24, size * 0.45, size * 0.4, color);
}

export function rainbow(ctx, x, y, width, height) {
  ctx.save();
  ctx.lineWidth = width * 0.025;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(x, y, width / 2 - i * width * 0.026, height - i * height * 0.051, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = rainbowColors[i];
    ctx.stroke();
  }
  ctx.restore();
}

function rounded(ctx, x, y, w, h, radius, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function makeGround(stage) {
  const canvas = document.createElement("canvas");
  const unit = 42;
  canvas.width = stage.width * unit;
  canvas.height = stage.height * unit * 0.68;
  const ctx = canvas.getContext("2d");
  ctx.scale(unit, unit * 0.68);
  ctx.fillStyle = stage.palette.ground;
  ctx.fillRect(0, 0, stage.width, stage.height);
  for (let i = 0; i < 160; i++) {
    const x = (i * 17.713) % stage.width;
    const y = (i * 11.417) % stage.height;
    ellipse(ctx, x, y, 1.8 + (i % 3), 1.1, i % 2 ? "#fff9d01c" : "#a5ce8c1c");
  }
  ctx.lineCap = "round";
  ctx.lineWidth = 2.2;
  if (stage.id === "candy") {
    for (const x of [10, 24, 38]) {
      path(
        ctx,
        [
          ["moveTo", x, 1],
          ["lineTo", x, 33],
        ],
        null,
        stage.palette.path,
      );
    }
    for (const y of [12, 23]) {
      path(
        ctx,
        [
          ["moveTo", 1, y],
          ["lineTo", 47, y],
        ],
        null,
        stage.palette.path,
      );
    }
  } else {
    path(
      ctx,
      [
        ["moveTo", 0, 17],
        ["bezierCurveTo", 8, 15, 14, 18, 22, 17],
        ["bezierCurveTo", 30, 16, 38, 18, 48, 19],
      ],
      null,
      stage.palette.path,
    );
    path(
      ctx,
      [
        ["moveTo", 17, 0],
        ["bezierCurveTo", 14, 13, 21, 21, 20, 34],
      ],
      null,
      stage.palette.path,
    );
    path(
      ctx,
      [
        ["moveTo", 38, 2],
        ["bezierCurveTo", 44, 15, 35, 23, 31, 34],
      ],
      null,
      stage.palette.path,
    );
  }
  for (let i = 0; i < 1600; i++) {
    const x = 0.6 + ((i * 13.437) % 46.8);
    const y = 0.6 + ((i * 7.863) % 32.8);
    if (i % 5 === 0) flower(ctx, x, y, 0.085, ["#fffbe9", "#f7c8d5", "#e6dcfa", "#fff0a4"][i % 4]);
    else ellipse(ctx, x, y, 0.025, 0.075, "#89b88244");
  }
  return canvas;
}

// Ground coordinates remain independent of the height of the illustrated object.
export function drawObject(ctx, object, x, y, unit, time, world = {}) {
  const art = object.art ?? object.kind;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(unit / 56, unit / 56);
  ctx.lineWidth = 2.5;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const w = (object.width ?? object.radius * 2 ?? 2) * 56;
  const h = (object.height ?? object.radius * 2 ?? 2) * 38;
  if (art === "biscuitBridge") {
    rounded(ctx, -w / 2, -h / 2, w, h, 16, "#bd773d", "#9f5d2d");
    rounded(ctx, -w / 2, -h / 2 - 7, w, h - 4, 16, "#ffe5a2", "#cb8d44");
    ctx.setLineDash([5, 6]);
    rounded(ctx, -w / 2 + 10, -h / 2 + 4, w - 20, h - 27, 12, "#f6cd7c", "#d7a04f");
    ctx.setLineDash([]);
    for (let i = 0; i < 12; i++) {
      ellipse(ctx, -w * 0.3 + (i % 3) * w * 0.3, -h * 0.3 + Math.floor(i / 3) * h * 0.17, 3, 3, "#bf833c");
    }
  } else if (art === "donutPlaza") {
    ctx.lineWidth = 20;
    ellipse(ctx, 0, 0, w * 0.43, h * 0.4, "#ffe9b5", "#cf8e4e");
    ctx.lineWidth = 15;
    ellipse(ctx, 0, 0, w * 0.38, h * 0.32, "#a7e5c1", "#ff83bd");
    for (let i = 0; i < 18; i++) {
      const angle = (i * Math.PI) / 9;
      star(ctx, Math.cos(angle) * w * 0.4, Math.sin(angle) * h * 0.37, 5, rainbowColors[i % 6]);
    }
  } else if (art === "donutArch") {
    ctx.lineWidth = 23;
    ctx.beginPath();
    ctx.ellipse(0, -38, 46, 52, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = "#c78a4e";
    ctx.stroke();
    ctx.lineWidth = 15;
    ctx.strokeStyle = "#ff8ac1";
    ctx.stroke();
    star(ctx, 0, -92, 11, "#fff27c");
  } else if (["pond", "chocolatePool", "chocolateRiver"].includes(art)) {
    rounded(
      ctx,
      -w / 2,
      -h / 2,
      w,
      h,
      40,
      art === "pond" ? "#6ecbe8" : "#82503c",
      art === "pond" ? "#449fc7" : "#936c5e",
    );
    rounded(ctx, -w / 2 + 8, -h / 2 + 7, w - 16, h - 14, 36, art === "pond" ? "#86e0f4" : "#a86343");
    if (art !== "pond") {
      const gloss = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
      gloss.addColorStop(0, "#5e3024");
      gloss.addColorStop(0.22, "#cd8860");
      gloss.addColorStop(0.45, "#82482f");
      gloss.addColorStop(0.72, "#af6a45");
      gloss.addColorStop(1, "#693526");
      rounded(ctx, -w / 2 + 5, -h / 2 + 4, w - 10, h - 8, 30, gloss);
      ctx.lineWidth = 3;
      for (let i = 0; i < Math.ceil(w / 65); i++) {
        const waveX = -w / 2 + 20 + ((i * 67 + time * 8) % (w - 55));
        const waveY = Math.sin(i * 4.3 + time * 0.6) * h * 0.23;
        path(
          ctx,
          [
            ["moveTo", waveX, waveY],
            ["quadraticCurveTo", waveX + 18, waveY + 7, waveX + 42, waveY],
          ],
          null,
          "#ffdaa57a",
        );
      }
    }
    for (let i = 0; i < 7 && art === "pond"; i++) {
      path(
        ctx,
        [
          ["moveTo", -w * 0.35 + i * w * 0.09, -h * 0.25 + (i % 3) * h * 0.2],
          [
            "quadraticCurveTo",
            -w * 0.27 + i * w * 0.09,
            -h * 0.25 + (i % 3) * h * 0.2 + 5,
            -w * 0.19 + i * w * 0.09,
            -h * 0.25 + (i % 3) * h * 0.2,
          ],
        ],
        null,
        "#fffaf374",
      );
    }
    if (art === "pond") {
      ellipse(ctx, w * 0.23, h * 0.22, 18, 9, "#a0cfa4");
      flower(ctx, w * 0.23, h * 0.22 - 3, 9, "#f8c3d7");
    }
  } else if (art === "tree" || art === "lollipopTree" || art === "treeTunnel" || art === "candyTunnel") {
    ellipse(ctx, 0, 0, 60, 20, "#82956823");
    rounded(ctx, -16, -94, 32, 94, 13, "#d8b18a", "#b99378");
    path(
      ctx,
      [
        ["moveTo", -3, -9],
        ["quadraticCurveTo", 6, -40, -5, -66],
      ],
      null,
      "#c19876",
    );
    if (art.includes("Tunnel")) {
      path(
        ctx,
        [
          ["moveTo", -18, 0],
          ["lineTo", -18, -25],
          ["bezierCurveTo", -20, -58, 23, -58, 21, -25],
          ["lineTo", 21, 0],
        ],
        "#947c70",
        "#c69b79",
      );
      flower(ctx, -22, -11, 10, "#fbd1dc");
    }
    const candy = art === "lollipopTree" || art === "candyTunnel";
    const green = object.id?.endsWith("3") ? "#ff95c9" : "#7edaa6";
    const grad = ctx.createRadialGradient(-28, -145, 4, 4, -111, 89);
    grad.addColorStop(0, candy ? "#fff1c7" : "#c3f3ad");
    grad.addColorStop(1, candy ? "#ff8ebf" : green);
    if (candy) {
      ellipse(ctx, 0, -125, 57, 58, grad, "#c99bb7");
      ctx.beginPath();
      for (let a = 0; a < 14; a += 0.08) ctx.lineTo(Math.cos(a) * a * 3.5, -125 + Math.sin(a) * a * 3.5);
      ctx.strokeStyle = "#f64c97";
      ctx.lineWidth = 8;
      ctx.stroke();
    } else {
      for (const [px, py, r] of [
        [-42, -108, 36],
        [-24, -145, 41],
        [18, -154, 40],
        [47, -123, 36],
        [14, -108, 46],
      ])
        ellipse(ctx, px, py, r, r * 0.84, grad, "#57ad8a");
      flower(ctx, -31, -126, 9, "#fff2cb");
      flower(ctx, 25, -157, 8, "#f9d1d8");
    }
  } else if (art === "flowerHouse" || art === "cookieHouse") {
    ellipse(ctx, 0, 12, w * 0.55, 26, "#9d8d8522");
    rounded(ctx, -w / 2, -h - 60, w, h + 60, 22, art === "cookieHouse" ? "#e4b88c" : "#fff0da", "#cca98c");
    path(
      ctx,
      [
        ["moveTo", -w * 0.57, -h - 52],
        ["quadraticCurveTo", -w * 0.48, -h - 101, 0, -h - 148],
        ["quadraticCurveTo", w * 0.48, -h - 101, w * 0.57, -h - 52],
        ["quadraticCurveTo", 0, -h - 20, -w * 0.57, -h - 52],
      ],
      art === "cookieHouse" ? "#bc8a71" : "#ff83b9",
      "#b45a9a",
    );
    for (let i = 0; i < 7; i++)
      ellipse(ctx, -w * 0.42 + i * w * 0.14, -h - 64 - Math.sin((i / 6) * Math.PI) * 53, 9, 6, "#fff1d9");
    rounded(ctx, -25, -71, 50, 72, [24, 24, 0, 0], "#caa7ba", "#b48f9c");
    ellipse(ctx, 14, -29, 3, 3, "#fff0a2");
    for (const side of [-1, 1]) {
      ellipse(ctx, side * w * 0.3, -h * 0.45 - 25, 29, 30, "#fff9e9", "#dbbd95");
      heart(ctx, side * w * 0.3, -h * 0.45 - 21, 25, "#f2b4c6");
      flower(ctx, side * w * 0.3, -h * 0.45 + 11, 12, "#c3d7ab");
    }
  } else if (["hedge", "hedgeDoor", "cookieFence", "cookieDoor", "fence", "candyFence"].includes(art)) {
    if ((art === "hedgeDoor" || art === "cookieDoor") && world.gateOpen) {
      flower(ctx, 0, -10, 18);
    } else {
      const cookie = art.startsWith("cookie") || art === "candyFence";
      if (art.includes("Fence") || art === "fence") {
        rounded(ctx, -w / 2, -34, w, 10, 5, "#efcfac", "#c6aa8b");
        for (let i = -w / 2; i <= w / 2; i += 30) rounded(ctx, i - 6, -48, 12, 52, 6, "#ffe9ca", "#cdb095");
      } else {
        rounded(
          ctx,
          -w / 2,
          -h / 2 - 28,
          w,
          h + 30,
          19,
          cookie ? "#dfbb90" : "#7fd39c",
          cookie ? "#c5a27f" : "#4f9f7c",
        );
        for (let i = 0; i < h; i += 30)
          flower(ctx, i % 60 ? -5 : 10, -h / 2 + i - 12, 6, cookie ? "#ba8f70" : "#f7d1d7");
      }
    }
  } else if (["mushroom", "puddingMountain"].includes(art)) {
    const near = world.actors?.some((a) => a.jumpZ > 0 && Math.hypot(a.x - object.x, a.y - object.y) < 2);
    const bounce = near ? Math.sin(time * 16) * 0.12 : 0;
    ctx.scale(1 + bounce, 1 - bounce);
    ellipse(ctx, 0, 2, 40, 12, "#b3988129");
    if (art === "puddingMountain") {
      path(
        ctx,
        [
          ["moveTo", -44, 0],
          ["lineTo", -28, -61],
          ["quadraticCurveTo", 0, -76, 28, -61],
          ["lineTo", 44, 0],
          ["quadraticCurveTo", 0, 17, -44, 0],
        ],
        "#f7d898",
        "#c9a375",
      );
      ellipse(ctx, 0, -61, 28, 10, "#a86343", "#a87b67");
      path(
        ctx,
        [
          ["moveTo", -24, -58],
          ["quadraticCurveTo", -18, -43, -13, -56],
          ["quadraticCurveTo", -4, -41, 2, -54],
          ["quadraticCurveTo", 17, -44, 24, -58],
        ],
        "#a86343",
      );
      cloud(ctx, 0, -73, 17, "#fff6df");
      ellipse(ctx, 6, -86, 6, 6, "#e7a4b3", "#c48a9c");
    } else {
      rounded(ctx, -17, -42, 34, 46, 13, "#fff1d6", "#c9a598");
      path(
        ctx,
        [
          ["moveTo", -48, -34],
          ["bezierCurveTo", -44, -105, 45, -105, 48, -34],
          ["quadraticCurveTo", 0, -14, -48, -34],
        ],
        "#ff83b8",
        "#c791a7",
      );
      for (const [px, py] of [
        [-22, -52],
        [8, -67],
        [28, -46],
      ])
        ellipse(ctx, px, py, 9, 6, "#fff4d8");
    }
    ellipse(ctx, -5, -21, 2, 3, "#9c7a7d");
    ellipse(ctx, 5, -21, 2, 3, "#9c7a7d");
  } else if (art === "hidingFlower" || art === "cottonCandyFlower") {
    path(
      ctx,
      [
        ["moveTo", 0, 4],
        ["quadraticCurveTo", 5, -22, 0, -45],
      ],
      null,
      "#9cbe87",
    );
    ellipse(ctx, -18, -12, 23, 10, "#b7d69b");
    ellipse(ctx, 21, -8, 24, 11, "#b7d69b");
    flower(ctx, 0, -52, 39, art === "hidingFlower" ? "#ff80c0" : "#cc9bf2");
    ellipse(ctx, -7, -55, 4, 5, "#a9967b");
    ellipse(ctx, 7, -55, 4, 5, "#a9967b");
  } else if (art === "flowerBed" || art === "waferBed") {
    rounded(ctx, -w / 2, -h / 2, w, h, 23, art === "waferBed" ? "#dfbf9b" : "#91dc9b", "#afc58f");
    for (let i = 0; i < 13; i++)
      flower(
        ctx,
        -w * 0.43 + (i * w) / 15,
        Math.sin(i * 7) * h * 0.2 - 13,
        14,
        i % 2 ? "#ff89c2" : "#fff0b3",
      );
  } else if (art === "slide" || art === "waferSlide" || art === "softHill") {
    ellipse(ctx, 0, 0, art === "softHill" ? 160 : 70, 50, "#8cdbad");
    if (art !== "softHill") {
      path(
        ctx,
        [
          ["moveTo", -29, -79],
          ["bezierCurveTo", 0, -67, 18, -9, 75, 14],
          ["lineTo", 98, 0],
          ["bezierCurveTo", 42, -28, 29, -91, -13, -99],
          ["closePath"],
        ],
        "#b5dced",
        "#8cb8d0",
      );
      path(
        ctx,
        [
          ["moveTo", -27, -90],
          ["bezierCurveTo", 20, -77, 30, -14, 92, 8],
        ],
        null,
        "#f6d799",
      );
    }
  } else if (art === "rainbowBridge") {
    if (world.bridgeT > 0) {
      for (let i = 0; i < 6; i++) {
        ctx.lineWidth = 10;
        path(
          ctx,
          [
            ["moveTo", -w / 2, 28 - i * 8],
            ["quadraticCurveTo", 0, -48 - i * 8, w / 2, 28 - i * 8],
          ],
          null,
          rainbowColors[i],
        );
      }
    }
  } else if (art === "presentBud") {
    ellipse(ctx, -9, 0, 16, 8, "#a8c88d");
    ellipse(ctx, 9, 0, 16, 8, "#a8c88d");
    rounded(ctx, -16, -31, 32, 29, 6, "#f7d7df", "#cdabb8");
    rounded(ctx, -3, -32, 6, 31, 2, "#fff0b9");
    heart(ctx, 0, -33, 13, "#f6b6c9");
  } else if (art === "flowerPatch") {
    for (let i = 0; i < 4; i++)
      flower(ctx, (i - 2) * 11, Math.sin(i * 3) * 5, 7, object.variant % 2 ? "#f5c1d5" : "#fff2c0");
  } else if (art === "bell") {
    rounded(ctx, -6, -83, 12, 86, 4, "#dfbe94");
    path(
      ctx,
      [
        ["moveTo", -26, -38],
        ["quadraticCurveTo", -23, -87, 0, -87],
        ["quadraticCurveTo", 23, -87, 26, -38],
        ["closePath"],
      ],
      "#ffe5a0",
      "#cfa76c",
    );
    ellipse(ctx, 0, -37, 29, 8, "#e5b964");
    ellipse(ctx, 0, -28, 6, 7, "#f8d68a");
  } else if (art === "switch") {
    flower(ctx, 0, -9, 27, "#d5b7ee");
    star(ctx, 0, -10, 12, "#fff4ba");
  }
  ctx.restore();
}

export function drawCage(ctx, cage, x, y, size, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#d99726";
  ellipse(ctx, 0, 5, 62, 17, "#fff1b646", "#be7d1e");
  for (const px of [-51, -29, 0, 29, 51]) {
    ctx.beginPath();
    ctx.moveTo(px, 4);
    ctx.bezierCurveTo(px, -49, px * 0.9, -111, 0, -118);
    ctx.stroke();
  }
  ellipse(ctx, 0, -25, 58, 11, null, "#e3a333");
  ellipse(ctx, 0, -83, 45, 10, null, "#e3a333");
  ellipse(ctx, 0, -127, 8, 9, null, "#e3a333");
  for (let i = 0; i < 7; i++)
    flower(ctx, -48 + i * 16, -93 - Math.sin((i / 6) * Math.PI) * 17, 10, i % 2 ? "#f8d8dd" : "#fff1bb");
  ctx.restore();
  if (cage.progress > 0 || cage.player) {
    // The rescue UI keeps a readable pixel size even when the world is zoomed out.
    ctx.save();
    const width = Math.max(110, size * 1.8);
    const top = y - size * 1.72;
    ctx.lineWidth = 2;
    rounded(ctx, x - width / 2, top, width, 18, 9, "#fffaff", "#ef67ac");
    rounded(ctx, x - width / 2 + 4, top + 4, Math.max(3, (width - 8) * cage.progress), 10, 5, "#f65ba1");
    ctx.fillStyle = "#6c2b7b";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("♥ おたすけ", x, top - 6);
    ctx.restore();
  }
}

export const itemIcons = {
  ball: "☁",
  wand: "✦",
  shoes: "🌈",
  barrier: "◯",
  hammer: "🔨",
  cookie: "❀",
  decoy: "♥",
};

export function drawItem(ctx, kind, x, y, size, time = 0) {
  ctx.save();
  ctx.translate(x, y - 10 - Math.sin(time * 3) * 2);
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, size);
  glow.addColorStop(0, "#fff7caca");
  glow.addColorStop(1, "#fff7ca00");
  ellipse(ctx, 0, 0, size, size, glow);
  if (kind === "ball") cloud(ctx, 0, 0, size * 0.65, "#fff6fc");
  else if (kind === "barrier") {
    ctx.lineWidth = 2;
    ellipse(ctx, 0, 0, size * 0.55, size * 0.55, "#bde8f480", "#fffafb");
    ellipse(ctx, -size * 0.2, -size * 0.2, size * 0.13, size * 0.07, "#fffafa");
  } else if (kind === "wand") {
    ctx.lineWidth = 4;
    path(
      ctx,
      [
        ["moveTo", -size * 0.3, size * 0.5],
        ["lineTo", size * 0.2, -size * 0.2],
      ],
      null,
      "#c2a4d6",
    );
    star(ctx, size * 0.2, -size * 0.25, size * 0.5);
  } else {
    ctx.font = `${size}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#d99cb7";
    ctx.fillText(itemIcons[kind] ?? "✦", 0, 0);
  }
  ctx.restore();
}
