import { player, visibleEnemies, distance } from "./simulation.js";
import { ITEMS, SKINS } from "./data.js";
import { activeMissionNodes } from "./sim/missions.js";
const TILE = 56,
  Y = 0.76,
  SKEW = 0.2;
const project = (x, y) => ({ x: (x + y * SKEW) * TILE, y: y * TILE * Y });
const font = '"Hiragino Maru Gothic ProN","Meiryo",sans-serif';
function round(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}
function polygon(ctx, points, fill, stroke) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}
function label(ctx, text, x, y, color = "#fff", size = 13) {
  ctx.font = `900 ${size}px ${font}`;
  ctx.textAlign = "center";
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#203346aa";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawCharacter(
  ctx,
  a,
  x,
  y,
  time = 0,
  skin = "default",
  scale = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (a.buffs?.invincible > time && Math.floor(time * 10) % 2)
    ctx.globalAlpha = 0.45;
  if (a.type === "stealth") ctx.globalAlpha *= 0.72;
  if (skin === "ghost") ctx.globalAlpha *= 0.62;
  const hunter = a.role === "hunter",
    def = SKINS[a.role]?.find((s) => s[0] === skin),
    color =
      def?.[2] ||
      (hunter
        ? "#3b425b"
        : ["#3b9fe7", "#f5b740", "#dd7b9a", "#76b582"][a.id % 4]);
  const moving = Math.hypot(a.vx || 0, a.vy || 0) > 0.3,
    bob = moving
      ? Math.sin(time * 17 + a.id) * 2
      : Math.sin(time * 3 + a.id) * 0.5,
    leg = moving ? Math.sin(time * 17 + a.id) * 5 : 0;
  ellipse(ctx, 2, 2, 15, 6, "#26473635");
  if (a.buffs?.dash > time) {
    ctx.strokeStyle = hunter ? "#ff638c" : "#fff2a1";
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-25 - i * 6, -15 + i * 6);
      ctx.lineTo(-12 - i * 6, -15 + i * 6);
      ctx.stroke();
    }
  }
  ctx.translate(0, bob);
  // Rounded, expressive legs and shoes.
  round(ctx, -10, -12, 8, 13 + leg, 4, hunter ? "#555b71" : "#31496d");
  round(ctx, 3, -12, 8, 13 - leg, 4, hunter ? "#555b71" : "#31496d");
  round(ctx, -13, -3 + leg, 12, 6, 3, hunter ? "#242b41" : "#f8fcff");
  round(ctx, 3, -3 - leg, 12, 6, 3, hunter ? "#242b41" : "#f8fcff");
  round(ctx, -14, -32, 28, 23, 9, color, "#273447");
  round(ctx, -20, -29 + leg * 0.6, 8, 17, 4, hunter ? "#858da4" : "#ffce9d");
  round(ctx, 12, -29 - leg * 0.6, 8, 17, 4, hunter ? "#858da4" : "#ffce9d");
  if (hunter) {
    polygon(
      ctx,
      [
        [-13, -33],
        [0, -42],
        [13, -33],
        [12, -18],
        [0, -12],
        [-12, -18],
      ],
      "#727b94",
      "#263049",
    );
    round(ctx, -7, -28, 14, 7, 2, "#2a334b");
    round(ctx, -2, -26, 4, 3, 1, "#f6556c");
    const grd = ctx.createLinearGradient(-17, -62, 16, -35);
    grd.addColorStop(0, skin === "gold" ? "#ffe49a" : "#b5bed2");
    grd.addColorStop(0.4, color);
    grd.addColorStop(1, "#20273f");
    ellipse(ctx, 0, -44, 19, 18, grd);
    polygon(
      ctx,
      [
        [-19, -53],
        [-8, -65],
        [-9, -51],
      ],
      "#747f99",
    );
    polygon(
      ctx,
      [
        [19, -53],
        [8, -65],
        [9, -51],
      ],
      "#747f99",
    );
    round(ctx, -17, -48, 34, 13, 6, "#191c30");
    ctx.shadowColor = "#ff344f";
    ctx.shadowBlur = 8;
    polygon(
      ctx,
      [
        [-14, -45],
        [-3, -42],
        [-5, -38],
        [-13, -40],
      ],
      "#ff5368",
    );
    polygon(
      ctx,
      [
        [14, -45],
        [3, -42],
        [5, -38],
        [13, -40],
      ],
      "#ff5368",
    );
    ctx.shadowBlur = 0;
    if (skin === "samurai")
      polygon(
        ctx,
        [
          [-16, -56],
          [-23, -68],
          [-12, -61],
          [0, -67],
          [12, -61],
          [23, -68],
          [16, -56],
        ],
        "#eec967",
      );
    if (skin === "dragon")
      for (const side of [-1, 1])
        polygon(
          ctx,
          [
            [side * 11, -58],
            [side * 23, -72],
            [side * 19, -52],
          ],
          "#d9c480",
        );
    if (skin === "rainbow") {
      ctx.strokeStyle = `hsl(${(time * 70) % 360} 90% 70%)`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -44, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ellipse(ctx, 0, -43, 18, 18, skin === "ghost" ? "#d7f7f2" : "#ffdbb2");
    ellipse(ctx, 0, -53, 19, 11, "#62453d");
    ellipse(ctx, -16, -45, 5, 8, "#62453d");
    if (skin === "ninja") {
      round(ctx, -20, -55, 40, 20, 8, color);
      round(ctx, -16, -48, 32, 8, 4, "#ffdbb2");
      polygon(
        ctx,
        [
          [14, -55],
          [32, -48],
          [17, -48],
        ],
        color,
      );
    } else if (skin === "dino") {
      ellipse(ctx, 0, -57, 21, 14, color);
      ellipse(ctx, -10, -64, 5, 5, "#fff");
      ellipse(ctx, 10, -64, 5, 5, "#fff");
      ellipse(ctx, -10, -65, 2, 2, "#344a36");
      ellipse(ctx, 10, -65, 2, 2, "#344a36");
    } else if (skin === "detective" || skin === "pirate") {
      round(ctx, -24, -60, 48, 7, 3, color);
      round(ctx, -14, -74, 29, 17, 6, color);
      if (skin === "pirate") label(ctx, "★", 0, -61, "#fff", 12);
    } else if (skin === "astro") {
      ctx.strokeStyle = "#daeef8";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, -43, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#8ed4ee22";
      ctx.fill();
    } else {
      round(ctx, -19, -63, 38, 13, 7, color);
      round(ctx, -21, -54, 46, 6, 3, color);
      round(ctx, -5, -62, 10, 8, 3, "#ffffffaa");
    }
    ellipse(ctx, -7, -43, 2.4, 3.4, "#3a353d");
    ellipse(ctx, 7, -43, 2.4, 3.4, "#3a353d");
    ellipse(ctx, -11, -37, 4, 2, "#ef9d8a66");
    ellipse(ctx, 11, -37, 4, 2, "#ef9d8a66");
    ctx.strokeStyle = "#9c5d56";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -38, 4, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.strokeStyle = "#ffffffa0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(0, -15);
    ctx.stroke();
    if (skin === "soccer") label(ctx, "10", 0, -17, "#fff", 12);
  }
  if (a.buffs?.barrier > time) {
    ctx.strokeStyle = "#88edff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -29, 27, 40, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function house(ctx, o) {
  const p = project(o.x, o.y),
    w = o.w * TILE,
    h = o.h * TILE * Y,
    sk = o.h * SKEW * TILE,
    wall = 47,
    roof = 28;
  ctx.save();
  ctx.translate(p.x, p.y);
  polygon(
    ctx,
    [
      [12, 12],
      [w + 24, 16],
      [w + sk + 25, h + 25],
      [sk + 15, h + 28],
    ],
    "#304a3730",
  );
  const walls = ["#f3d5b5", "#e5e5cc", "#d9deed", "#e9c8c6"],
    roofs = ["#678da2", "#a76f65", "#7677a4", "#718e87"];
  polygon(
    ctx,
    [
      [0, -wall],
      [w, -wall],
      [w + sk, h - wall],
      [sk, h - wall],
    ],
    walls[o.color],
  );
  polygon(
    ctx,
    [
      [sk, h - wall],
      [w + sk, h - wall],
      [w + sk, h],
      [sk, h],
    ],
    walls[o.color],
    "#b0a58d",
  );
  polygon(
    ctx,
    [
      [w, -wall],
      [w + sk, h - wall],
      [w + sk, h],
      [w, 0],
    ],
    "#c5c2b0",
  );
  for (let i = 0; i < o.w; i++) {
    if (i === Math.floor(o.w / 2)) {
      round(ctx, sk + i * TILE + 13, h - 39, 26, 39, 4, "#7d736f");
      round(ctx, sk + i * TILE + 17, h - 34, 18, 20, 2, "#b4e0e1");
      ellipse(ctx, sk + i * TILE + 34, h - 15, 2, 2, "#ffdf8a");
    } else {
      round(ctx, sk + i * TILE + 11, h - 38, 29, 25, 3, "#f9f1db", "#a3a18f");
      round(ctx, sk + i * TILE + 14, h - 35, 23, 18, 2, "#9bd1df");
      ctx.strokeStyle = "#f3f2e2";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sk + i * TILE + 25, h - 35);
      ctx.lineTo(sk + i * TILE + 25, h - 17);
      ctx.stroke();
    }
  }
  polygon(
    ctx,
    [
      [-8, -wall - 2],
      [w + 5, -wall - 2],
      [w + sk + 13, h - wall - 3],
      [sk - 7, h - wall - 3],
    ],
    roofs[o.color],
    "#51667b",
  );
  polygon(
    ctx,
    [
      [-8, -wall - 2],
      [w + 5, -wall - 2],
      [w + sk * 0.5, h * 0.5 - wall - roof],
      [sk * 0.5 - 7, h * 0.5 - wall - roof],
    ],
    roofs[o.color],
    "#536375",
  );
  polygon(
    ctx,
    [
      [sk * 0.5 - 7, h * 0.5 - wall - roof],
      [w + sk * 0.5 + 5, h * 0.5 - wall - roof],
      [w + sk + 13, h - wall - 3],
      [sk - 7, h - wall - 3],
    ],
    roofs[o.color],
  );
  ctx.strokeStyle = "#ffffff25";
  ctx.lineWidth = 2;
  for (let i = 1; i < o.w * 3; i++) {
    const x = (i * w) / (o.w * 3);
    ctx.beginPath();
    ctx.moveTo(x + sk * 0.5, h * 0.5 - wall - roof);
    ctx.lineTo(x + sk, h - wall - 4);
    ctx.stroke();
  }
  ctx.strokeStyle = "#293e512c";
  for (let i = 1; i < 4; i++) {
    const yy = h * 0.5 + (i * h * 0.5) / 4;
    ctx.beginPath();
    ctx.moveTo((yy / h) * sk, yy - wall - roof * (1 - i / 4));
    ctx.lineTo(w + (yy / h) * sk, yy - wall - roof * (1 - i / 4));
    ctx.stroke();
  }
  round(ctx, w - 36, -wall - 21, 21, 28, 2, "#d9bdac");
  round(ctx, w - 39, -wall - 25, 27, 8, 2, "#f1e4cc");
  // Colorful striped awning gives the neighborhood its toy-town character.
  const ax = sk + w * 0.55;
  for (let i = 0; i < 5; i++)
    polygon(
      ctx,
      [
        [ax + i * 10, h - 46],
        [ax + (i + 1) * 10, h - 46],
        [ax + (i + 1) * 10 - 5, h - 35],
        [ax + i * 10 - 5, h - 35],
      ],
      i % 2 ? "#fff5e1" : ["#f29b92", "#88b9d3", "#b7a6d7", "#edbb71"][o.color],
    );
  ctx.restore();
}
function hedge(ctx, x, y) {
  const p = project(x + 0.5, y + 1);
  ellipse(ctx, p.x, p.y + 4, 31, 12, "#354f3830");
  round(ctx, p.x - 29, p.y - 25, 58, 26, 5, "#748d69");
  ellipse(ctx, p.x - 15, p.y - 28, 19, 15, "#4a8555");
  ellipse(ctx, p.x + 12, p.y - 30, 22, 17, "#5b9e60");
  ellipse(ctx, p.x, p.y - 38, 20, 15, "#71ae63");
  ellipse(ctx, p.x - 12, p.y - 41, 12, 8, "#95c76a");
}
function tree(ctx, o) {
  const p = project(o.x + 0.5, o.y + 1);
  ellipse(ctx, p.x + 5, p.y + 7, 37, 14, "#25473533");
  round(ctx, p.x - 6, p.y - 65, 13, 65, 5, "#9b7b59");
  ellipse(ctx, p.x - 17, p.y - 69, 28, 27, "#4b9061");
  ellipse(ctx, p.x + 16, p.y - 79, 30, 29, "#6ba65b");
  ellipse(ctx, p.x, p.y - 99, 29, 26, "#82b966");
  ellipse(ctx, p.x - 10, p.y - 105, 16, 13, "#aad578");
}
function fountain(ctx, o, time) {
  const p = project(o.x + o.w * 0.5, o.y + o.h * 0.5);
  ellipse(ctx, p.x + 7, p.y + 18, 90, 50, "#48675530");
  ellipse(ctx, p.x, p.y + 5, 88, 47, "#b4bcb9");
  ellipse(ctx, p.x, p.y - 2, 83, 44, "#e0e3d4");
  ellipse(ctx, p.x, p.y - 5, 70, 34, "#57b6c2");
  ellipse(ctx, p.x, p.y - 8, 65, 30, "#84d5dc");
  ctx.strokeStyle = "#e8fcff";
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const xx = (i - 2) * 14;
    ctx.beginPath();
    ctx.moveTo(p.x + xx * 2, p.y - 2);
    ctx.quadraticCurveTo(
      p.x + xx * 1.6,
      p.y - 70 + Math.sin(time * 4 + i) * 4,
      p.x,
      p.y - 40,
    );
    ctx.stroke();
  }
  ellipse(ctx, p.x, p.y - 35, 21, 8, "#d8e8de");
  round(ctx, p.x - 5, p.y - 44, 10, 20, 3, "#d9ece4");
  for (let i = 0; i < 9; i++) {
    const t = time * 2 + i;
    ellipse(
      ctx,
      p.x + Math.sin(t * 2) * 52,
      p.y - 15 + Math.cos(t) * 15,
      2,
      2,
      "#e9fdff",
    );
  }
}

export class Renderer {
  constructor(canvas, minimap) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.minimap = minimap;
    this.camera = { x: 900, y: 600 };
    this.particles = [];
    this.lastEvent = 0;
    this.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.resize();
  }
  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.width = r.width;
    this.height = r.height;
    const dpr = Math.min(2, devicePixelRatio || 1);
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    this.dpr = dpr;
    this.zoom = r.height < 450 ? 0.77 : r.width < 500 ? 0.83 : 1;
    this.snapCamera = true;
  }
  prepare(stage) {
    this.stage = stage;
    const c = document.createElement("canvas");
    c.width = (stage.width + stage.height * SKEW) * TILE + 20;
    c.height = stage.height * TILE * Y + 30;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#83ad80";
    ctx.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < stage.height; y++)
      for (let x = 0; x < stage.width; x++) {
        const p = project(x, y),
          tile = stage.grid[y][x];
        const tone = (x * 7 + y * 11) % 5;
        polygon(
          ctx,
          [
            [p.x, p.y],
            [p.x + TILE, p.y],
            [p.x + TILE + SKEW * TILE, p.y + TILE * Y],
            [p.x + SKEW * TILE, p.y + TILE * Y],
          ],
          tile === 3
            ? ["#77a96e", "#81b076"][tone % 2]
            : tile === 1
              ? "#9aaf87"
              : ["#d2cdb6", "#d5d0bc", "#c9c9b5", "#d9d1bd", "#cfcab4"][tone],
        );
        if (tile === 0 || tile === 2) {
          ctx.strokeStyle = "#b7b9a34f";
          ctx.lineWidth = 1;
          for (let j = 1; j <= 2; j++) {
            const yy = p.y + (j * TILE * Y) / 2,
              xx = p.x + (j * SKEW * TILE) / 2;
            ctx.beginPath();
            ctx.moveTo(xx, yy);
            ctx.lineTo(xx + TILE, yy);
            ctx.stroke();
            for (let k = 1; k < 3; k++) {
              const bx = xx + (k * TILE) / 3 + (j % 2 ? 5 : 0);
              ctx.beginPath();
              ctx.moveTo(bx, yy);
              ctx.lineTo(bx - (SKEW * TILE) / 2, yy - (TILE * Y) / 2);
              ctx.stroke();
            }
          }
        }
        if (tile === 3)
          for (let i = 0; i < 6; i++) {
            const xx = p.x + 8 + ((i * 19) % 48),
              yy = p.y + 8 + ((i * 13) % 31);
            ctx.strokeStyle = i % 2 ? "#a6c87b" : "#5e955c";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(xx, yy + 5);
            ctx.lineTo(xx - 2, yy - 3);
            ctx.lineTo(xx + 3, yy + 1);
            ctx.stroke();
          }
        if (tile === 2) {
          label(ctx, "»", p.x + 33, p.y + 27, "#edf9aa", 21);
        }
      }
    for (const d of stage.decor) {
      const p = project(d.x, d.y);
      if (d.kind === "flowers") {
        round(ctx, p.x - 22, p.y - 7, 49, 22, 5, "#9eaa8e");
        round(ctx, p.x - 21, p.y - 14, 47, 19, 5, "#658c5e");
        for (let i = 0; i < 11; i++) {
          const xx = p.x - 17 + ((i * 11) % 39),
            yy = p.y - 12 + ((i * 7) % 13);
          ellipse(ctx, xx, yy, 4, 3, ["#f5c3cd", "#f9df89", "#e9e4b8"][i % 3]);
          ellipse(ctx, xx, yy, 1.2, 1.2, "#f8eda9");
        }
      } else {
        round(ctx, p.x - 24, p.y - 8, 50, 10, 2, "#a37c51");
        round(ctx, p.x - 24, p.y - 23, 50, 10, 2, "#c39864");
        round(ctx, p.x - 18, p.y, 4, 10, 1, "#5b6e68");
        round(ctx, p.x + 17, p.y, 4, 10, 1, "#5b6e68");
      }
    }
    this.ground = c;
    this.scenery = [];
    for (const o of stage.solids) {
      if (o.kind === "hedge") {
        for (let y = o.y; y < o.y + o.h; y++)
          for (let x = o.x; x < o.x + o.w; x++)
            if (stage.grid[y][x] !== 2)
              this.scenery.push({
                depth: y + 1,
                draw: (ctx) => hedge(ctx, x, y),
              });
        continue;
      }
      if (o.kind === "fountain") {
        this.scenery.push({
          depth: o.y + o.h - 0.3,
          draw: (ctx, time) => fountain(ctx, o, time),
        });
        continue;
      }
      // Prerender expensive buildings / trees independently, preserving depth sorting.
      const sprite = document.createElement("canvas");
      sprite.width = o.w * TILE + o.h * SKEW * TILE + 160;
      sprite.height = o.h * TILE * Y + 180;
      const sc = sprite.getContext("2d"),
        p = project(o.x, o.y);
      sc.translate(70 - p.x, 140 - p.y);
      if (o.kind === "house") house(sc, o);
      else tree(sc, o);
      this.scenery.push({
        depth: o.y + o.h,
        draw: (ctx) => ctx.drawImage(sprite, p.x - 70, p.y - 140),
      });
    }
  }
  focus(a, instant = false) {
    const p = project(a.x, a.y),
      target = { x: p.x + (a.vx || 0) * 22, y: p.y - 20 + (a.vy || 0) * 16 };
    if (this.stage) {
      const minY = (this.height * 0.55) / this.zoom + 25,
        maxY =
          this.stage.height * TILE * Y - (this.height * 0.45) / this.zoom - 25;
      target.y = Math.max(minY, Math.min(maxY, target.y));
      const skew = (target.y / Y) * SKEW,
        minX = (this.width * 0.5) / this.zoom + skew + 20,
        maxX =
          this.stage.width * TILE + skew - (this.width * 0.5) / this.zoom - 20;
      target.x = Math.max(minX, Math.min(maxX, target.x));
      // Keeping the player visible takes precedence over hiding the map boundary.
      const safeTop = this.width < 600 ? 315 : this.height < 450 ? 200 : 240;
      target.x = Math.max(
        p.x - (this.width * 0.5 - 48) / this.zoom,
        Math.min(p.x + (this.width * 0.5 - 48) / this.zoom, target.x),
      );
      target.y = Math.min(
        p.y + (this.height * 0.55 - safeTop) / this.zoom,
        target.y,
      );
    }
    const ease = instant ? 1 : this.reduced ? 0.17 : 0.08;
    this.camera.x += (target.x - this.camera.x) * ease;
    this.camera.y += (target.y - this.camera.y) * ease;
  }
  screen(pos) {
    const p = project(pos.x, pos.y);
    return {
      x: (p.x - this.camera.x) * this.zoom + this.width * 0.5,
      y: (p.y - this.camera.y) * this.zoom + this.height * 0.55,
    };
  }
  render(s, { demo = false, skin = "default", spectator } = {}) {
    if (this.stage !== s.stage) this.prepare(s.stage);
    const ctx = this.ctx,
      p = player(s),
      focus = s.actors.find((a) => a.id === spectator) || p;
    this.focus(focus, this.snapCamera);
    this.snapCamera = false;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = "#7fa985";
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.save();
    ctx.translate(
      this.width * 0.5 - this.camera.x * this.zoom,
      this.height * 0.55 - this.camera.y * this.zoom,
    );
    ctx.scale(this.zoom, this.zoom);
    ctx.drawImage(this.ground, 0, 0);
    const seen = visibleEnemies(s, p),
      known = new Set(seen.map((a) => a.id)),
      radar = p.buffs.radar > s.time;
    const visible = (a) =>
      demo ||
      a.role === p.role ||
      a.status === "captured" ||
      known.has(a.id) ||
      radar ||
      a.buffs.reveal > s.time;
    // Mission and item glows live on the ground, below the actors and roofs.
    const activeNodes = activeMissionNodes(s.mission);
    for (const n of s.mission.nodes) {
      const at = project(n.x, n.y),
        pulse = 1 + Math.sin(s.time * 4 + n.id) * 0.08;
      ellipse(
        ctx,
        at.x,
        at.y,
        29 * pulse,
        16 * pulse,
        n.done
          ? "#a2dfa95a"
          : activeNodes.includes(n)
            ? "#ffdc6260"
            : "#a6b1c126",
      );
      ctx.save();
      ctx.translate(at.x, at.y);
      round(
        ctx,
        -17,
        -25,
        34,
        26,
        7,
        n.done ? "#65af88" : "#788cb6",
        "#e1e6ed",
      );
      round(ctx, -11, -32, 22, 12, 5, n.done ? "#a8f5a7" : "#ffe37e");
      if (s.mission.type === 1)
        label(ctx, n.done ? "✓" : "?", 0, -9, "#fff6bf", 21);
      else label(ctx, n.done ? "✓" : String(n.id + 1), 0, -8, "#fff", 18);
      ctx.restore();
      if (n.progress > 0 && !n.done) {
        round(ctx, at.x - 25, at.y - 49, 50, 6, 3, "#31485d");
        round(
          ctx,
          at.x - 24,
          at.y - 48,
          (48 * n.progress) / s.mission.required,
          4,
          2,
          "#ffe479",
        );
      }
    }
    for (const item of s.items)
      if (item.active) {
        const at = project(item.x, item.y),
          def = ITEMS.find((d) => d.id === item.type);
        ellipse(ctx, at.x, at.y + 2, 17, 7, "#fff5c970");
        const bob = Math.sin(s.time * 3 + item.id) * 3;
        ctx.shadowColor = def.color;
        ctx.shadowBlur = 12;
        round(
          ctx,
          at.x - 13,
          at.y - 34 + bob,
          26,
          26,
          8,
          "#fafff2dd",
          def.color,
        );
        ctx.shadowBlur = 0;
        label(ctx, def.icon, at.x, at.y - 14 + bob, def.color, 18);
      }
    const gate = project(s.goal.x, s.goal.y);
    ellipse(
      ctx,
      gate.x,
      gate.y,
      47,
      20,
      s.mission.open ? "#faffac9a" : "#d8d7b74a",
    );
    if (s.mission.open) {
      ctx.shadowColor = "#faff91";
      ctx.shadowBlur = 20;
      round(ctx, gate.x - 34, gate.y - 89, 68, 88, 10, "#f5ff9a55", "#f6ffe3");
      ctx.shadowBlur = 0;
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = "#faffc688";
        ctx.fillRect(gate.x - 28 + i * 11, gate.y - 80, 3, 76);
      }
    }
    for (const side of [-1, 1])
      round(
        ctx,
        gate.x + side * 38 - 6,
        gate.y - 78,
        12,
        80,
        4,
        s.mission.open ? "#e1d06e" : "#828c92",
        "#f4efd2",
      );
    round(
      ctx,
      gate.x - 48,
      gate.y - 97,
      96,
      26,
      8,
      s.mission.open ? "#82bb79" : "#607f8b",
      "#fff5c7",
    );
    label(
      ctx,
      s.mission.open ? "ゴール！" : "ゴール",
      gate.x,
      gate.y - 79,
      "#fff6c9",
      15,
    );
    const box = project(s.stage.box.x, s.stage.box.y);
    round(ctx, box.x - 63, box.y - 35, 126, 53, 8, "#46556c", "#a6b1c1");
    label(
      ctx,
      s.time < s.prep ? "ハンター ボックス" : "ほうしゅつ！",
      box.x,
      box.y + 82,
      "#ffc3b4",
      11,
    );
    if (s.special && !s.special.done && !s.special.failed) {
      const at = project(s.special.x, s.special.y);
      ellipse(ctx, at.x, at.y, 36, 18, "#f5b4fe55");
      round(ctx, at.x - 21, at.y - 38, 42, 37, 7, "#ac7bb3", "#ffdfed");
      label(
        ctx,
        s.special.type === "release" ? "！" : "★",
        at.x,
        at.y - 10,
        "#fff2a4",
        26,
      );
    }
    const drawables = [...this.scenery];
    for (const a of s.actors)
      if (visible(a))
        drawables.push({
          depth: a.y,
          draw: () => {
            const at = project(a.x, a.y);
            drawCharacter(
              ctx,
              a,
              at.x,
              at.y,
              s.time,
              a.id === s.playerId ? skin : null,
            );
            if (a.status === "captured") {
              round(
                ctx,
                at.x - 26,
                at.y - 65,
                52,
                67,
                5,
                "#b1bccc22",
                "#73859c",
              );
              round(ctx, at.x - 29, at.y - 69, 58, 9, 3, "#a2b3c7", "#d9e8ea");
              round(ctx, at.x - 29, at.y, 58, 8, 3, "#8495ad");
              ctx.strokeStyle = "#c3d2df";
              ctx.lineWidth = 3;
              for (let i = 0; i < 5; i++) {
                ctx.beginPath();
                ctx.moveTo(at.x - 22 + i * 11, at.y - 60);
                ctx.lineTo(at.x - 22 + i * 11, at.y);
                ctx.stroke();
              }
              label(
                ctx,
                "★",
                at.x + Math.sin(s.time * 3) * 25,
                at.y - 77,
                "#ffe79b",
                15,
              );
              if (a.rescue > 0) {
                round(ctx, at.x - 30, at.y - 84, 60, 7, 3, "#29485b");
                round(
                  ctx,
                  at.x - 29,
                  at.y - 83,
                  (58 * a.rescue) / 6,
                  5,
                  2,
                  "#7ceadc",
                );
                label(ctx, "たすける…", at.x, at.y - 92, "#fff", 10);
              }
            }
            if (a.id === s.playerId && !demo) {
              label(ctx, "▼", at.x, at.y - 88, "#fff3a3", 21);
              label(
                ctx,
                a.status === "captured" ? "たすけて！" : "きみ",
                at.x,
                at.y + 22,
                "#fff",
                11,
              );
            }
            if (a.role === "hunter" && a.state === "chase") {
              label(ctx, "！", at.x + 18, at.y - 69, "#ffed9a", 25);
            }
            if (a.buffs.freeze > s.time)
              label(ctx, "❄", at.x, at.y - 79, "#b9f7ff", 24);
            if (
              !this.reduced &&
              Math.hypot(a.vx, a.vy) > 1 &&
              a.status === "active"
            )
              for (let i = 0; i < 2; i++) {
                const phase = (s.time * 6 + i * 0.5) % 1;
                ellipse(
                  ctx,
                  at.x - a.vx * phase * 10,
                  at.y - a.vy * phase * 5,
                  5 * (1 - phase),
                  3 * (1 - phase),
                  "#fff5de55",
                );
              }
          },
        });
    drawables.sort((a, b) => a.depth - b.depth);
    for (const d of drawables) d.draw(ctx, s.time);
    for (const smoke of s.smoke) {
      const at = project(smoke.x, smoke.y);
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4 + s.time * 0.2;
        ellipse(
          ctx,
          at.x + Math.cos(angle) * 63,
          at.y - 25 + Math.sin(angle) * 32,
          50,
          37,
          "#c0bfd775",
        );
      }
    }
    for (const decoy of s.decoys) {
      const at = project(decoy.x, decoy.y);
      drawCharacter(
        ctx,
        { id: 8, role: "runner", vx: 0, vy: 0, buffs: {} },
        at.x,
        at.y,
        s.time,
        "astro",
      );
      label(ctx, "♪", at.x + 24, at.y - 70, "#ffedb0", 22);
    }
    for (const trap of s.traps) {
      const at = project(trap.x, trap.y);
      ellipse(ctx, at.x, at.y, 15, 6, "#e4a2b977");
      label(ctx, "⌖", at.x, at.y + 3, "#e87d96", 20);
    }
    // Event effects are deterministic visual functions of event age and id.
    for (const e of s.events) {
      const age = s.time - e.time;
      if (age < 0 || age > 2) continue;
      const at = project(e.x, e.y);
      if (
        [
          "rescue",
          "gate",
          "finish",
          "special-success",
          "capture",
          "pickup",
        ].includes(e.type)
      )
        for (let i = 0; i < (this.reduced ? 3 : 16); i++) {
          const angle = i * 2.4 + e.id,
            r = age * 45;
          ctx.globalAlpha = Math.max(0, 1 - age / 2);
          const xx = at.x + Math.cos(angle) * r,
            yy = at.y - 30 + Math.sin(angle) * r * 0.5 - age * 20;
          if (e.type === "capture") label(ctx, "★", xx, yy, "#fff2b0", 12);
          else {
            ctx.fillStyle = ["#fff8b0", "#93ecd9", "#ffb3cf"][i % 3];
            ctx.fillRect(xx, yy, 5, 7);
          }
        }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (!demo) {
      const threat = seen
        .filter((a) => a.role === "hunter")
        .sort((a, b) => distance(a, p) - distance(b, p))[0];
      if (threat && distance(threat, p) < 5) {
        const grad = ctx.createRadialGradient(
          this.width / 2,
          this.height / 2,
          this.height * 0.25,
          this.width / 2,
          this.height / 2,
          this.width * 0.65,
        );
        grad.addColorStop(0, "#ec536000");
        grad.addColorStop(
          1,
          `rgba(239,67,91,${this.reduced ? 0.23 : 0.18 + Math.sin(s.time * 7) * 0.08})`,
        );
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);
        const at = this.screen(threat),
          dx = at.x - this.width / 2,
          dy = at.y - this.height / 2,
          ratio = Math.min(
            (this.width / 2 - 30) / Math.abs(dx || 1),
            (this.height / 2 - 100) / Math.abs(dy || 1),
            1,
          );
        label(
          ctx,
          "！",
          this.width / 2 + dx * ratio,
          this.height / 2 + dy * ratio,
          "#ffe6a3",
          28,
        );
      }
      const target =
        p.role === "runner"
          ? s.mission.open
            ? s.goal
            : activeMissionNodes(s.mission).sort(
                (a, b) => distance(p, a) - distance(p, b),
              )[0]
          : radar
            ? s.actors
                .filter((a) => a.role === "runner" && a.status === "active")
                .sort((a, b) => distance(p, a) - distance(p, b))[0]
            : null;
      if (target) {
        const at = this.screen(target),
          from = this.screen(p),
          angle = Math.atan2(at.y - from.y, at.x - from.x);
        ctx.save();
        ctx.translate(
          from.x + Math.cos(angle) * 74,
          from.y + Math.sin(angle) * 57,
        );
        ctx.rotate(angle);
        polygon(
          ctx,
          [
            [12, 0],
            [-8, -8],
            [-3, 0],
            [-8, 8],
          ],
          "#fff1a9",
          "#c19d48",
        );
        ctx.restore();
      }
    }
    this.drawMinimap(s, known, radar, demo);
  }
  drawMinimap(s, known, radar, demo) {
    if (!this.minimap) return;
    const c = this.minimap,
      ctx = c.getContext("2d"),
      w = c.width,
      h = c.height,
      scale = Math.min(w / s.stage.width, h / s.stage.height),
      p = player(s);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#33475b";
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < s.stage.height; y++)
      for (let x = 0; x < s.stage.width; x++) {
        const tile = s.stage.grid[y][x];
        ctx.fillStyle =
          tile === 1
            ? "#506375"
            : tile === 3
              ? "#629780"
              : tile === 2
                ? "#a6c89e"
                : "#a4b8bd";
        ctx.fillRect(x * scale, y * scale, Math.ceil(scale), Math.ceil(scale));
      }
    for (const n of s.mission.nodes)
      if (!n.done) ellipse(ctx, n.x * scale, n.y * scale, 3.5, 3.5, "#ffeaa3");
    label(
      ctx,
      "★",
      s.goal.x * scale,
      s.goal.y * scale + 4,
      s.mission.open ? "#fff69b" : "#a7b4c2",
      12,
    );
    for (const a of s.actors)
      if (
        demo ||
        a.role === p.role ||
        known.has(a.id) ||
        radar ||
        a.buffs.reveal > s.time
      ) {
        const color =
          a.id === p.id
            ? "#fff5ad"
            : a.status === "captured"
              ? "#a9a4bc"
              : a.role === "hunter"
                ? "#ff6f86"
                : "#69d5ff";
        ellipse(
          ctx,
          a.x * scale,
          a.y * scale,
          a.id === p.id ? 4 : 3,
          a.id === p.id ? 4 : 3,
          color,
        );
        if (a.id === p.id) {
          ctx.strokeStyle = "#fff";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
  }
}
