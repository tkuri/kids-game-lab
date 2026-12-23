import { player, visibleEnemies, distance } from "./simulation.js";
import { ITEMS } from "./data.js";
import { drawCharacter } from "./render-character.js";
export { drawCharacter } from "./render-character.js";
import { Effects, makeDangerFrame } from "./render-effects.js";
import { activeMissionNodes } from "./sim/missions.js";
import {
  TILE,
  Y,
  SKEW,
  project,
  hash,
  label,
  poly as polygon,
  oval as ellipse,
} from "./render-paint.js";
import { GROUND_MARGIN, LAWN, makeGround, makeScenery } from "./render-town.js";
import {
  drawMission,
  drawHunterDock,
  drawItemName,
  makeItemBadge,
  makeGateSprite,
  drawGateFlow,
  makeCageSprite,
  makeCageDoorSprite,
  drawCage,
} from "./render-art.js";

const CAGE = [-60, -130, 120, 150];
const DOOR = [-6, -65, 70, 76];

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
    this.light = null;
  }
  prepare(stage) {
    this.stage = stage;
    this.effects.reset();
    this.resultStarted = null;
    this.finishEvent = 0;
    this.previewRescueAt = null;
    // The town never changes, so a new match on the same map keeps the painted art.
    if (this.paintedStage === stage.id) return;
    this.paintedStage = stage.id;
    const sharp = this.dpr > 1;
    this.ground = makeGround(stage, sharp ? 1.25 : 1);
    this.groundScale = sharp ? 1.25 : 1;
    this.scenery = makeScenery(stage, sharp ? 1.6 : 1);
  }
  // Soft sunlight from the upper left and a cooler far corner tie the scene together.
  drawLight(ctx) {
    if (!this.light) {
      this.light = ctx.createLinearGradient(0, 0, this.width, this.height);
      this.light.addColorStop(0, "#ffe9a838");
      this.light.addColorStop(0.45, "#ffe9a800");
      this.light.addColorStop(1, "#3c2f8a30");
    }
    ctx.fillStyle = this.light;
    ctx.fillRect(0, 0, this.width, this.height);
  }
  drawPetals(ctx, time) {
    if (this.reduced) return;
    const w = this.width + 60;
    const h = this.height + 60;
    for (let i = 0; i < 16; i++) {
      // Petals belong to the town, so they also slide past while the camera moves.
      const x = hash(i) * w + time * (16 + hash(i * 3) * 18) - this.camera.x * this.zoom;
      const y = hash(i * 7) * h + time * (20 + hash(i * 5) * 14) - this.camera.y * this.zoom;
      ctx.save();
      ctx.translate((((x % w) + w) % w) - 30, (((y % h) + h) % h) - 30);
      ctx.rotate(time * (0.6 + hash(i)) + i);
      ctx.scale(1, 0.55 + Math.sin(time * 2 + i) * 0.35);
      ellipse(ctx, 0, 0, 4.4, 2.8, i % 3 ? "#ffc3d6d0" : "#fff3c2c0");
      ctx.restore();
    }
  }
  /** Static scenery inside the view. Roofs in front of the followed actor turn see-through. */
  visibleScenery(ctx, time, focus) {
    const halfW = this.width / 2 / this.zoom;
    const left = this.camera.x - halfW;
    const right = this.camera.x + halfW;
    const top = this.camera.y - (this.height * 0.55) / this.zoom;
    const bottom = this.camera.y + (this.height * 0.45) / this.zoom;
    const at = project(focus.x, focus.y);
    const list = [];
    for (const item of this.scenery) {
      if (item.x > right || item.x + item.w < left || item.y > bottom || item.y + item.h < top)
        continue;
      const c = item.cover;
      const hides =
        c &&
        focus.y < item.depth &&
        at.x > c.left &&
        at.x < c.right &&
        at.y > c.top &&
        at.y - 80 < c.bottom;
      list.push({
        depth: item.depth,
        draw: () => {
          if (item.sway !== undefined && !this.reduced) {
            ctx.save();
            ctx.translate(item.x, item.y + item.h);
            ctx.transform(1, 0, Math.sin(time * 1.9 + item.sway) * 0.09, 1, 0, 0);
            ctx.drawImage(item.image, 0, -item.h, item.w, item.h);
            ctx.restore();
            return;
          }
          if (hides) ctx.globalAlpha = 0.45;
          ctx.drawImage(item.image, item.x, item.y, item.w, item.h);
          ctx.globalAlpha = 1;
          item.after?.(ctx, time);
        },
      });
    }
    return list;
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
    ctx.fillStyle = LAWN;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.save();
    ctx.translate(
      this.width * 0.5 - this.camera.x * this.zoom,
      this.height * 0.55 - this.camera.y * this.zoom,
    );
    ctx.scale(this.zoom, this.zoom);
    ctx.drawImage(
      this.ground,
      -GROUND_MARGIN,
      -GROUND_MARGIN,
      this.ground.width / this.groundScale,
      this.ground.height / this.groundScale,
    );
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
    const time = this.reduced ? 0 : s.time;
    const drawables = this.visibleScenery(ctx, time, focus);
    const activeNodes = activeMissionNodes(s.mission);
    const hunted =
      p.role === "runner" &&
      seen.some((a) => a.role === "hunter" && (a.state === "chase" || distance(a, p) < 5));
    for (const n of s.mission.nodes) {
      drawables.push({
        depth: n.y,
        draw: () => {
          const at = project(n.x, n.y);
          ctx.save();
          // Leave the interaction spot visible beside the device when an actor operates it.
          ctx.translate(at.x + 46, at.y);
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
          ellipse(ctx, at.x, at.y + 2, 20, 7, "#33285538");
          const bob = Math.sin(time * 3 + item.id) * 4;
          ctx.drawImage(this.itemBadges.get(item.type), at.x - 50, at.y - 82 + bob, 100, 100);
          // Names appear when they matter; far-away plates only hid the town.
          if (p.role !== "runner" || distance(item, focus) > 4.5) return;
          ctx.save();
          ctx.translate(at.x, at.y);
          drawItemName(ctx, ITEMS.find((def) => def.id === item.type), 14);
          ctx.restore();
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
        ctx.drawImage(this.gateSprites[Number(open)], -110, -155, 220, 190);
        if (open) drawGateFlow(ctx, time);
        ctx.restore();
      },
    });
    const box = project(s.stage.box.x, s.stage.box.y);
    const waiting = s.time < s.prep;
    ctx.save();
    ctx.translate(box.x, box.y + 30);
    drawHunterDock(ctx, waiting, time);
    ctx.restore();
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
            ctx.drawImage(this.cageBack, ...CAGE);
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
            a.id === s.playerId && hunted && !captured ? "scared" : null,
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
          if (a.role === "hunter" && a.state === "chase") {
            const pop = this.reduced ? 0 : Math.abs(Math.sin(time * 5)) * 5;
            label(ctx, "！", at.x + 28, at.y - 106 - pop - leap, "#fff0a0", 38);
          }
          if (a.buffs.freeze > s.time)
            label(ctx, "❄", at.x, at.y - 124, "#b9f7ff", 26);
        },
      });
    }
    for (const decoy of s.decoys) {
      drawables.push({
        depth: decoy.y,
        draw: () => {
          const at = project(decoy.x, decoy.y);
          drawCharacter(
            ctx,
            { id: 8, role: "runner", vx: 0, vy: 0, buffs: {} },
            at.x,
            at.y,
            s.time,
            "astro",
          );
          label(ctx, "♪", at.x + 34, at.y - 92, "#ffedb0", 22);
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
          ctx.drawImage(this.cageFrame, ...CAGE);
          ctx.translate(-28, 0);
          const opening = this.reduced ? 1 : Math.min(1, age * 2);
          ctx.transform(Math.cos(opening * 1.8), 0.25 * opening, 0, 1, 0, 0);
          ctx.drawImage(this.cageDoor, ...DOOR);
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
    this.effects.draw(ctx, effectTime, this.reduced, false, true);
    drawables.sort((a, b) => a.depth - b.depth);
    for (const d of drawables) d.draw(ctx, s.time);
    if (!demo && p.status !== "escaped") this.drawPlayerMarker(ctx, p);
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
    this.drawPetals(ctx, s.time);
    this.drawLight(ctx);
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
  // Drawn after the scenery, so tall grass and roofs never hide where you are.
  drawPlayerMarker(ctx, p) {
    const at = project(p.x, p.y);
    label(ctx, "▼", at.x, at.y - 119, p.role === "hunter" ? "#ff6982" : "#75ddff", 25);
    label(ctx, p.status === "captured" ? "たすけて！" : "きみ", at.x, at.y + 28, "#fff", 12);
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
