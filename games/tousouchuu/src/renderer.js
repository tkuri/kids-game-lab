import { player, visibleEnemies, distance } from "./simulation.js";
import { ITEMS } from "./data.js";
import { drawCharacter } from "./render-character.js";
export { drawCharacter } from "./render-character.js";
import { Effects, makeDangerFrame } from "./render-effects.js";
import { activeMissionNodes } from "./sim/missions.js";
import {
  drawLeaves,
  drawStreetProps,
  drawLamp,
  drawMission,
  makeItemBadge,
  makeGateSprite,
  drawGateFlow,
  makeCageSprite,
  makeCageDoorSprite,
  drawCage,
} from "./render-art.js";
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

function house(ctx, o) {
  const p = project(o.x, o.y),
    w = o.w * TILE,
    h = o.h * TILE * Y,
    sk = o.h * SKEW * TILE,
    wall = 64,
    roof = 35;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.lineWidth = 2.5;
  ellipse(ctx, (w + sk) * 0.5, h, (w + sk) * 0.52, 23, "#49344720");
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
  const walls = ["#ffc987", "#ffde99", "#b6dced", "#f6afaa"],
    roofs = ["#3a85bb", "#db6357", "#7760b8", "#31a693"];
  const roofFill = ctx.createLinearGradient(
    0,
    h * 0.5 - wall - roof,
    0,
    h - wall,
  );
  roofFill.addColorStop(
    0,
    ["#60a6dc", "#f28a67", "#9a7bd4", "#57c2a3"][o.color],
  );
  roofFill.addColorStop(1, roofs[o.color]);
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
    "#424259",
  );
  polygon(
    ctx,
    [
      [w, -wall],
      [w + sk, h - wall],
      [w + sk, h],
      [w, 0],
    ],
    "#d89b79",
  );
  for (let i = 0; i < o.w; i++) {
    if (i === Math.floor(o.w / 2)) {
      round(ctx, sk + i * TILE + 13, h - 39, 26, 39, 4, "#7d4e51", "#34374f");
      round(ctx, sk + i * TILE + 17, h - 34, 18, 20, 2, "#ffde79");
      ellipse(ctx, sk + i * TILE + 34, h - 15, 2, 2, "#ffdf8a");
    } else {
      round(ctx, sk + i * TILE + 11, h - 38, 29, 25, 3, "#fff0ba", "#494257");
      round(ctx, sk + i * TILE + 14, h - 35, 23, 18, 2, "#ffc74e");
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
    "#34374f",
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
    "#34374f",
  );
  polygon(
    ctx,
    [
      [sk * 0.5 - 7, h * 0.5 - wall - roof],
      [w + sk * 0.5 + 5, h * 0.5 - wall - roof],
      [w + sk + 13, h - wall - 3],
      [sk - 7, h - wall - 3],
    ],
    roofFill,
  );
  ctx.strokeStyle = "#ffffff43";
  ctx.lineWidth = 2;
  for (let i = 1; i < o.w * 3; i++) {
    const x = (i * w) / (o.w * 3);
    ctx.beginPath();
    ctx.moveTo(x + sk * 0.5, h * 0.5 - wall - roof);
    ctx.lineTo(x + sk, h - wall - 4);
    ctx.stroke();
  }
  ctx.strokeStyle = "#25375262";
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
  const ax = sk + w * 0.45;
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    polygon(
      ctx,
      [
        [ax + i * 10, h - 46],
        [ax + (i + 1) * 10, h - 46],
        [ax + (i + 1) * 10 - 5, h - 35],
        [ax + i * 10 - 5, h - 35],
      ],
      i % 2 ? "#fff5e1" : ["#e9576e", "#349ccc", "#8d64c6", "#f18543"][o.color],
      "#34374f60",
    );
    round(
      ctx,
      ax + i * 10 - 5,
      h - 36,
      10,
      7,
      [0, 0, 5, 5],
      i % 2 ? "#fff5e1" : ["#e9576e", "#349ccc", "#8d64c6", "#f18543"][o.color],
    );
  }
  round(ctx, ax - 2, h - 66, 82, 17, 4, "#724d53", "#ffd27d");
  label(
    ctx,
    ["パンや", "おはな", "カフェ", "おみせ"][o.color],
    ax + 39,
    h - 53,
    "#fff0ad",
    11,
  );
  drawStreetProps(ctx, sk + w - 24, h - 2, (o.x + o.y) % 4);
  drawStreetProps(ctx, sk + 26, h - 2, 3);
  drawLamp(ctx, sk + w - 7, h - 8);
  ctx.restore();
}
function hedge(ctx, x, y) {
  const p = project(x + 0.5, y + 1);
  ellipse(ctx, p.x, p.y + 4, 32, 12, "#35463835");
  ctx.lineWidth = 2;
  round(ctx, p.x - 29, p.y - 20, 58, 22, 4, "#b9b8a1", "#34374f");
  round(ctx, p.x - 30, p.y - 34, 60, 29, 8, "#247e47", "#294b3e");
  drawLeaves(ctx, p.x, p.y - 28, x + y);
  drawLeaves(ctx, p.x, p.y - 41, x * 3 + y);
}
function tree(ctx, o) {
  const p = project(o.x + 0.5, o.y + 1);
  ellipse(ctx, p.x + 5, p.y + 7, 37, 14, "#25473533");
  round(ctx, p.x - 6, p.y - 65, 13, 65, 5, "#a16b40", "#34374f");
  ellipse(ctx, p.x - 17, p.y - 69, 30, 29, "#294b3e");
  ellipse(ctx, p.x + 16, p.y - 79, 32, 31, "#294b3e");
  ellipse(ctx, p.x, p.y - 99, 31, 28, "#294b3e");
  ellipse(ctx, p.x - 17, p.y - 69, 28, 27, "#238846");
  ellipse(ctx, p.x + 16, p.y - 79, 30, 29, "#39a14a");
  ellipse(ctx, p.x, p.y - 99, 29, 26, "#6ebc3c");
  ellipse(ctx, p.x - 10, p.y - 105, 16, 13, "#b8df51");
  drawLeaves(ctx, p.x - 8, p.y - 80, o.x);
  drawLeaves(ctx, p.x + 7, p.y - 100, o.y);
}
function fountain(ctx, o, time, baseOnly = false) {
  const p = project(o.x + o.w * 0.5, o.y + o.h * 0.5);
  if (baseOnly) {
    ellipse(ctx, p.x + 7, p.y + 18, 90, 50, "#48675530");
    ellipse(ctx, p.x, p.y + 5, 90, 49, "#34374f");
    ellipse(ctx, p.x, p.y + 5, 87, 46, "#a6b3c9");
    ellipse(ctx, p.x, p.y - 2, 83, 44, "#f1dec6");
    ellipse(ctx, p.x, p.y - 5, 72, 36, "#485d7c");
    ellipse(ctx, p.x, p.y - 8, 68, 32, "#2cbed9");
    ellipse(ctx, p.x - 5, p.y - 12, 57, 23, "#62dcdf");
    return;
  }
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
    this.effects = new Effects();
    this.itemBadges = new Map(ITEMS.map((def) => [def.id, makeItemBadge(def)]));
    this.missionSprites = new Map();
    this.gateSprites = [makeGateSprite(false), makeGateSprite(true)];
    this.cageSprite = makeCageSprite();
    this.cageBack = makeCageSprite(true);
    this.cageFrame = makeCageSprite(false, true);
    this.cageDoor = makeCageDoorSprite();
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
    this.dangerFrame = makeDangerFrame(this.width, this.height);
  }
  prepare(stage) {
    this.stage = stage;
    this.effects.reset();
    this.resultStarted = null;
    this.finishEvent = 0;
    this.previewRescueAt = null;
    const c = document.createElement("canvas");
    c.width = (stage.width + stage.height * SKEW) * TILE + 20;
    c.height = stage.height * TILE * Y + 30;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#84bd4b";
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
            ? ["#6dba4e", "#78c74f"][tone % 2]
            : tile === 1
              ? "#8fc853"
              : ["#e9b7a5", "#f0c3ab", "#e4ae9e", "#f4cdb5", "#e9baa8"][tone],
        );
        if (tile === 0 || tile === 2) {
          ctx.strokeStyle = "#a17e807d";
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
        if (tile === 3) {
          drawLeaves(ctx, p.x + 31, p.y + 20, x + y);
        } else if (tile === 1) {
          for (let i = 0; i < 4; i++) {
            const xx = p.x + 10 + i * 12;
            const yy = p.y + 10 + (i % 2) * 17;
            ellipse(ctx, xx, yy, 3, 1.5, "#cae6766a");
          }
        }
        if (tile === 2) {
          label(ctx, "»", p.x + 33, p.y + 27, "#edf9aa", 21);
        }
      }
    for (const d of stage.decor) {
      const p = project(d.x, d.y);
      drawStreetProps(ctx, p.x, p.y, d.kind === "flowers" ? 3 : 2);
    }
    this.ground = c;
    this.scenery = [];
    const hedgeSprite = document.createElement("canvas");
    hedgeSprite.width = 100;
    hedgeSprite.height = 100;
    const hc = hedgeSprite.getContext("2d");
    const hp = project(0.5, 1);
    hc.translate(50 - hp.x, 82 - hp.y);
    hedge(hc, 0, 0);
    for (const o of stage.solids) {
      if (o.kind === "hedge") {
        for (let y = o.y; y < o.y + o.h; y++)
          for (let x = o.x; x < o.x + o.w; x++)
            if (stage.grid[y][x] !== 2)
              this.scenery.push({
                depth: y + 1,
                draw: (ctx) => {
                  const at = project(x + 0.5, y + 1);
                  ctx.drawImage(hedgeSprite, at.x - 50, at.y - 82);
                },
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
      else if (o.kind === "fountain") fountain(sc, o, 0, true);
      else tree(sc, o);
      this.scenery.push({
        depth: o.y + o.h - (o.kind === "fountain" ? 0.3 : 0),
        draw: (ctx, time) => {
          ctx.drawImage(sprite, p.x - 70, p.y - 140);
          if (o.kind === "fountain") fountain(ctx, o, this.reduced ? 0 : time);
        },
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
  drawCelebration(time, active) {
    // Keep goal confetti visible above the blurred result backdrop.
    // A single low-resolution overlay is allocated lazily and reused.
    if (!active) {
      if (this.celebration) this.celebration.hidden = true;
      return;
    }
    if (!this.celebration) {
      this.celebration = document.createElement("canvas");
      this.celebration.setAttribute("aria-hidden", "true");
      Object.assign(this.celebration.style, {
        position: "fixed",
        inset: "0",
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: "11",
      });
      document.body.append(this.celebration);
    }
    const c = this.celebration;
    if (
      c.width !== Math.round(this.width) ||
      c.height !== Math.round(this.height)
    ) {
      c.width = Math.round(this.width);
      c.height = Math.round(this.height);
    }
    c.hidden = false;
    const ctx = c.getContext("2d");
    ctx.clearRect(0, 0, c.width, c.height);
    this.effects.draw(ctx, time, this.reduced, true);
  }
  render(
    s,
    {
      demo = false,
      skin = "default",
      spectator,
      focusPoint,
      previewGate,
      previewRescue = false,
    } = {},
  ) {
    if (this.stage !== s.stage) this.prepare(s.stage);
    const ctx = this.ctx,
      p = player(s),
      focus = focusPoint || s.actors.find((a) => a.id === spectator) || p;
    if (focusPoint) {
      const at = project(focusPoint.x, focusPoint.y);
      this.camera.x = at.x;
      this.camera.y = at.y - 30;
    } else {
      this.focus(focus, this.snapCamera);
    }
    this.snapCamera = false;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = "#84bd4b";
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
    if (s.phase === "result") this.resultStarted ??= performance.now();
    const effectTime =
      s.time +
      (this.resultStarted === null
        ? 0
        : (performance.now() - this.resultStarted) / 1000);
    // This debug-only preview feeds presentation events without editing the game.
    const visualState = previewRescue
      ? {
          ...s,
          events: [
            ...s.events,
            {
              id: s.eventSeq + 1,
              type: "rescue",
              x: focus.x,
              y: focus.y,
              time: (this.previewRescueAt ??= s.time),
            },
          ],
        }
      : s;
    this.effects.update(visualState, project, this.reduced, effectTime);
    const finish = s.events.findLast((e) => e.type === "finish");
    if (finish && finish.id !== this.finishEvent && s.reason === "escape") {
      this.finishEvent = finish.id;
      this.effects.emit(
        "finish",
        this.width / 2,
        this.height * 0.3,
        finish.time,
        finish.id,
        48,
        this.reduced,
        effectTime,
        true,
      );
    }
    const drawables = [...this.scenery];
    const activeNodes = activeMissionNodes(s.mission);
    const time = this.reduced ? 0 : s.time;
    for (const n of s.mission.nodes) {
      drawables.push({
        depth: n.y,
        draw: () => {
          const at = project(n.x, n.y);
          ctx.save();
          // Leave the interaction spot visible beside the device when an actor operates it.
          ctx.translate(at.x + 35, at.y);
          drawMission(
            ctx,
            s.mission.type,
            n,
            s.mission.required,
            activeNodes.includes(n),
            time,
            this.missionSprites,
          );
          ctx.restore();
        },
      });
    }
    for (const item of s.items) {
      if (!item.active) continue;
      drawables.push({
        depth: item.y,
        draw: () => {
          const at = project(item.x, item.y);
          ellipse(ctx, at.x, at.y + 2, 24, 9, "#49344729");
          const bob = Math.sin(time * 3 + item.id) * (this.reduced ? 0 : 3);
          ctx.drawImage(
            this.itemBadges.get(item.type),
            at.x - 72,
            at.y - 77 + bob,
          );
        },
      });
    }
    drawables.push({
      depth: s.goal.y,
      draw: () => {
        const at = project(s.goal.x, s.goal.y);
        ctx.save();
        ctx.translate(at.x, at.y);
        const open = previewGate ?? s.mission.open;
        ctx.drawImage(this.gateSprites[Number(open)], -110, -155);
        if (open) drawGateFlow(ctx, time);
        ctx.restore();
      },
    });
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
      const special = s.special;
      drawables.push({
        depth: special.y,
        draw: () => {
          const at = project(special.x, special.y);
          ctx.save();
          ctx.translate(at.x, at.y);
          drawMission(
            ctx,
            special.type === "release" ? 2 : 1,
            { ...special, id: 0 },
            4,
            true,
            time,
            this.missionSprites,
          );
          label(
            ctx,
            special.type === "release"
              ? "ほうしゅつを とめよう"
              : "ひみつの たから",
            0,
            -80,
            "#ffe49b",
            11,
          );
          ctx.restore();
        },
      });
    }
    for (const a of s.actors) {
      if (!visible(a) || a.status === "escaped") continue;
      this.effects.trail(a, s.time, project, this.reduced);
      drawables.push({
        // The cage is one closed volume. Nearby active actors pass in front of it.
        depth: a.y - (a.status === "captured" ? 0.6 : 0),
        draw: () => {
          const at = project(a.x, a.y);
          const captured = a.status === "captured";
          const capture = captured
            ? s.events.findLast((e) => e.type === "capture" && e.actor === a.id)
            : null;
          const captureAge = capture ? s.time - capture.time : 10;
          const drop = this.reduced
            ? 0
            : captureAge < 0.22
              ? -100 * (1 - captureAge / 0.22) ** 2
              : captureAge < 0.5
                ? -Math.sin(((captureAge - 0.22) / 0.28) * Math.PI) * 7
                : 0;
          const releaseAge = s.time - (a.releaseAt ?? s.prep);
          const leap =
            !this.reduced &&
            a.role === "hunter" &&
            releaseAge >= 0 &&
            releaseAge < 0.8
              ? Math.sin((releaseAge / 0.8) * Math.PI) * 40
              : 0;
          if (a.id === s.playerId && !demo) {
            ctx.save();
            ctx.translate(at.x, at.y + 4);
            ctx.strokeStyle = a.role === "hunter" ? "#ff4765" : "#36beff";
            ctx.lineWidth = 8;
            ctx.globalAlpha = 0.25;
            ctx.beginPath();
            ctx.ellipse(0, 0, 32, 12, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.strokeStyle = "#fff5e3";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.restore();
          }
          if (captured) {
            ctx.save();
            ctx.translate(at.x, at.y);
            ctx.scale(1.4, 1.4);
            ctx.translate(0, drop);
            ctx.drawImage(this.cageBack, -60, -130);
            ctx.restore();
          }
          drawCharacter(
            ctx,
            a,
            at.x,
            at.y - leap,
            s.time,
            a.id === s.playerId ? skin : "default",
            1,
            this.reduced,
          );
          if (captured) {
            ctx.save();
            ctx.translate(at.x, at.y);
            ctx.scale(1.4, 1.4);
            ctx.translate(0, drop);
            drawCage(ctx, a.rescue, time, this.cageSprite);
            ctx.restore();
            if (captureAge < 0.9)
              label(ctx, "ポンッ！", at.x, at.y - 140, "#fff0a2", 22);
          }
          if (a.id === s.playerId && !demo) {
            label(
              ctx,
              "▼",
              at.x,
              at.y - 119 - leap,
              a.role === "hunter" ? "#ff6982" : "#75ddff",
              25,
            );
            label(
              ctx,
              captured ? "たすけて！" : "きみ",
              at.x,
              at.y + 28,
              "#fff",
              11,
            );
          }
          if (a.role === "hunter" && a.state === "chase") {
            const pop = this.reduced ? 0 : Math.abs(Math.sin(time * 5)) * 5;
            label(ctx, "！", at.x + 28, at.y - 106 - pop - leap, "#fff0a0", 38);
          }
          if (a.buffs.freeze > s.time)
            label(ctx, "❄", at.x, at.y - 124, "#b9f7ff", 26);
        },
      });
    }
    // An opening cage stays at the rescue location while the freed child runs away.
    for (const e of visualState.events) {
      const age = s.time - e.time;
      if (e.type !== "rescue" || age < 0 || age > 1) continue;
      const at = project(e.x, e.y);
      drawables.push({
        depth: e.y - 0.01,
        draw: () => {
          ctx.save();
          ctx.globalAlpha = 1 - age;
          ctx.translate(at.x, at.y);
          ctx.scale(1.4, 1.4);
          ctx.drawImage(this.cageFrame, -60, -130);
          ctx.translate(-28, 0);
          const opening = this.reduced ? 1 : Math.min(1, age * 2);
          ctx.transform(Math.cos(opening * 1.8), 0.25 * opening, 0, 1, 0, 0);
          ctx.drawImage(this.cageDoor, -6, -65);
          ctx.restore();
          label(
            ctx,
            "きゅうしゅつ！",
            at.x,
            at.y - 135 - age * 15,
            "#b7ffe4",
            20,
          );
        },
      });
    }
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
    this.effects.draw(ctx, effectTime, this.reduced);
    for (const e of s.events) {
      const age = effectTime - e.time;
      if (
        age < 0 ||
        age > 1.2 ||
        !["release", "gate", "finish"].includes(e.type)
      )
        continue;
      const at = project(
        e.type === "finish" && s.reason === "escape" ? s.goal.x : e.x,
        e.type === "finish" && s.reason === "escape" ? s.goal.y : e.y,
      );
      const r = this.reduced ? 55 : 25 + age * 90;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age / 1.2);
      ctx.strokeStyle = e.type === "release" ? "#ff6886" : "#fff3ab";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(at.x, at.y, r, r * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
      label(
        ctx,
        e.type === "release"
          ? "ほうしゅつ！"
          : e.type === "gate"
            ? "ゴール オープン！"
            : s.reason === "escape"
              ? "ゴール！"
              : "フィニッシュ！",
        at.x,
        at.y - 155 - age * 20,
        "#fff2ac",
        e.type === "finish" ? 38 : 26,
      );
      ctx.restore();
    }
    ctx.restore();
    if (!demo) {
      const threat =
        p.role === "runner" && p.status === "active"
          ? seen
              .filter(
                (a) => a.role === "hunter" && s.time >= (a.releaseAt ?? s.prep),
              )
              .sort((a, b) => distance(a, p) - distance(b, p))[0]
          : null;
      if (threat && (distance(threat, p) < 5 || threat.state === "chase")) {
        ctx.save();
        ctx.globalAlpha = this.reduced
          ? 0.65
          : 0.62 + Math.sin(s.time * 7) * 0.25;
        ctx.drawImage(this.dangerFrame, 0, 0);
        ctx.restore();
        const from = this.screen(p);
        const at = this.screen(threat);
        const dx = at.x - from.x;
        const dy = at.y - from.y;
        const length = Math.hypot(dx, dy) || 1;
        const nx = dx / length;
        const ny = dy / length;
        const radius = Math.min(
          (this.width / 2 - 28) / Math.max(0.001, Math.abs(nx)),
          (this.height / 2 - 28) / Math.max(0.001, Math.abs(ny)),
        );
        ctx.save();
        ctx.translate(
          this.width / 2 + nx * radius,
          this.height / 2 + ny * radius,
        );
        ctx.rotate(Math.atan2(dy, dx));
        ctx.lineWidth = 3;
        polygon(
          ctx,
          [
            [18, 0],
            [-12, -16],
            [-6, 0],
            [-12, 16],
          ],
          "#ff3b5e",
          "#fff5df",
        );
        ctx.restore();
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
    this.drawCelebration(
      effectTime,
      !demo &&
        s.phase === "result" &&
        s.reason === "escape" &&
        effectTime - s.time < 3.5,
    );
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
    // Only actors and objectives change; cache the street plan once per stage.
    if (this.mapStage !== s.stage) {
      this.mapStage = s.stage;
      this.mapTerrain = document.createElement("canvas");
      this.mapTerrain.width = w;
      this.mapTerrain.height = h;
      const terrain = this.mapTerrain.getContext("2d");
      terrain.fillStyle = "#111e36";
      terrain.fillRect(0, 0, w, h);
      for (let y = 0; y < s.stage.height; y++) {
        for (let x = 0; x < s.stage.width; x++) {
          const tile = s.stage.grid[y][x];
          terrain.fillStyle = ["#8dacc4", "#263e5b", "#76b4be", "#3d7e73"][tile];
          terrain.fillRect(x * scale, y * scale, Math.ceil(scale), Math.ceil(scale));
        }
      }
    }
    ctx.drawImage(this.mapTerrain, 0, 0);
    for (const n of s.mission.nodes)
      if (!n.done) ellipse(ctx, n.x * scale, n.y * scale, 3.5, 3.5, "#ffe16a");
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
            ? "#ffe16a"
            : a.status === "captured"
              ? "#a9a4bc"
              : a.role === "hunter"
                ? "#ff4168"
                : "#36ceff";
        ellipse(
          ctx,
          a.x * scale,
          a.y * scale,
          a.id === p.id ? 4 : 3,
          a.id === p.id ? 4 : 3,
          color,
        );
        ctx.strokeStyle = a.id === p.id ? "#fff" : "#101d3b";
        ctx.lineWidth = a.id === p.id ? 2 : 1;
        ctx.stroke();
      }
  }
}
