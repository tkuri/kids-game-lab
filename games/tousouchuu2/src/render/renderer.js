import { landscape } from "./stage-sky.js";
import { drift } from "./effects.js";
import { Camera } from "./camera.js";
import { drawCharacter, ellipse, flower, heart, path, star } from "./character-art.js";
import {
  clearSprites,
  margin,
  makeGround,
  drawObject,
  drawCageBack,
  drawCage,
  drawItem,
  rainbowColors,
  cloud,
} from "./stage-art.js";
import { Effects } from "./effects.js";
import { hidesCharacter, fadeScenery } from "./occlusion.js";

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.camera = new Camera();
    this.effects = new Effects();
    this.grounds = new Map();
    this.springs = new Map();
    this.plazaHits = [];
    this.sceneryOpacity = new Map();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = innerWidth;
    const height = innerHeight;
    if (this.canvas.width !== Math.round(width * dpr) || this.canvas.height !== Math.round(height * dpr)) {
      clearSprites();
      this.grounds.clear();
      this.fieldView = null;
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
    }
    this.width = width;
    this.height = height;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  backdrop(time, candy = false, plaza = false) {
    const dpr = this.ctx.getTransform().a;
    const key = [this.width, this.height, dpr, candy, plaza].join();
    if (this.skyKey !== key) {
      this.sky = landscape(this.width, this.height, dpr, candy, plaza);
      this.skyKey = key;
    }
    this.ctx.drawImage(this.sky, 0, 0, this.width, this.height);
    if (plaza) {
      cloud(
        this.ctx,
        this.width * 0.19 + Math.sin(time * 0.16) * 16,
        this.height * 0.19,
        this.width * 0.07,
      );
      drift(this.ctx, this.width, this.height, time);
    }
  }
  plaza(actors, time, screen, progress, reduced) {
    this.resize();
    this.backdrop(reduced ? 0 : time, false, true);
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const portrait = w < 600;
    const baseline = portrait ? h * 0.68 : h * 0.76;
    if (screen !== "plaza") return;
    this.plazaHits = [];
    const size = portrait ? 75 : h < 450 ? 80 : 116;
    for (let i = 0; i < actors.length; i++) {
      const actor = actors[i];
      const column = i % 3;
      const row = Math.floor(i / 3);
      const cycle = time * 0.45 + i * 2.1;
      const pair = i === 2 || i === 5;
      const chasing = !reduced && pair && time % 30 < 12;
      const chaseTime = Math.floor(time / 30) * 12 + Math.min(time % 30, 12);
      let x = portrait ? w * (0.18 + column * 0.32) : w * (0.22 + column * 0.27 + row * 0.055);
      let y = portrait ? h * (0.53 + row * 0.15) : baseline - (1 - row) * h * 0.105;
      const wander = reduced ? 0 : Math.sin(cycle) * (portrait ? 12 : 24);
      const chaseX = !reduced && pair ? 0 : wander;
      const wanderY = reduced ? 0 : Math.cos(cycle) * 7;
      if (!reduced && pair) {
        // A runner leads a friendly hunter around the same small oval.
        const phase = chaseTime * 0.8 - (i === 5 ? 2.2 : 0);
        const radiusX = portrait ? 40 : h < 450 ? 60 : 90;
        const radiusY = h * (h < 450 ? 0.1 : 0.07);
        const chaseTargetX = w * (portrait ? 0.75 : 0.79) + Math.cos(phase) * radiusX;
        const chaseTargetY =
          (portrait ? h * 0.61 : baseline - (h < 450 ? 45 : 24)) + Math.sin(phase) * radiusY;
        x = chaseTargetX;
        y = chaseTargetY;
      }
      const hop =
        actor.plazaHop > time && !reduced ? Math.sin(((actor.plazaHop - time) / 0.7) * Math.PI) * 30 : 0;
      const moving = chasing ? 0.75 : pair ? 0 : Math.sin(cycle) > 0.2 ? 0.3 : 0;
      const pose = {
        ...actor,
        speed01: moving,
        animPhase: time * (chasing ? 7 : 3) + i,
        facing: chasing ? (Math.sin(chaseTime * 0.8 - (i === 5 ? 2.2 : 0)) > 0 ? Math.PI : 0) : cycle,
        state: !moving && Math.sin(cycle * 0.6) > 0.5 ? "sleeping" : "free",
      };
      drawCharacter(ctx, pose, x + chaseX, y + wanderY, size * (row ? 1 : 0.85), time, {
        idle: true,
        hop,
        look: progress.looks[actor.character.id],
        reduced,
      });
      if (actor.plazaHop > time) heart(ctx, x + 20, y - size * 1.1 - hop, 16);
      this.plazaHits.push({ actor, x: x + chaseX, y: y + wanderY - size * 0.45, radius: size * 0.6 });
    }
  }
  drawField(stage, corner, unit) {
    const field = this.grounds.get(stage.id);
    const dpr = this.ctx.getTransform().a;
    const { width, height } = this.canvas;
    const ratio = field.width / ((stage.width + margin * 2) * unit * dpr);
    const x = Math.round((margin * unit - corner.x) * dpr);
    const y = Math.round((margin * unit - corner.y) * dpr);
    if (ratio === 1 || width > 3500 || height > 3500) {
      this.ctx.drawImage(
        field,
        x * ratio,
        y * ratio,
        width * ratio,
        height * ratio,
        0,
        0,
        this.width,
        this.height,
      );
      return;
    }
    // Pan a native-resolution window. Scaling the entire map every frame is costly on software Canvas.
    const pad = 224;
    if (!this.fieldView || this.fieldView.field !== field) {
      const tile = document.createElement("canvas");
      tile.width = width + pad * 2;
      tile.height = height + pad * 2;
      this.fieldView = { tile, field, left: Infinity, top: Infinity };
    }
    const view = this.fieldView;
    const { tile } = view;
    if (Math.abs(x - view.left - pad) > pad || Math.abs(y - view.top - pad) > pad) {
      view.left = x - pad;
      view.top = y - pad;
      const pen = tile.getContext("2d");
      pen.clearRect(0, 0, tile.width, tile.height);
      pen.drawImage(
        field,
        view.left * ratio,
        view.top * ratio,
        tile.width * ratio,
        tile.height * ratio,
        0,
        0,
        tile.width,
        tile.height,
      );
    }
    this.ctx.drawImage(tile, x - view.left, y - view.top, width, height, 0, 0, width / dpr, height / dpr);
  }

  game(game, time, dt, progress, reduced, immediate = false) {
    this.resize();
    const ctx = this.ctx;
    const player = game.actors.find((a) => a.player);
    this.camera.update(player, this.width, this.height, dt, immediate);
    const camera = this.camera;
    const stage = game.world.stage;
    for (const actor of game.actors) {
      const spring = this.springs.get(actor.id) ?? { value: 0, velocity: 0, squash: 0, moving: 0 };
      const target = Math.sin(actor.animPhase * 2) * actor.speed01 + Math.sin(time * 2) * 0.12;
      const elapsed = game.paused || reduced ? 0 : dt;
      spring.velocity += (target - spring.value) * 48 * elapsed;
      spring.velocity *= Math.exp(-8 * elapsed);
      spring.value += spring.velocity * elapsed;
      if (spring.moving > 0.25 && actor.speed01 < 0.15) spring.squash = 0.09;
      spring.squash *= Math.exp(-9 * elapsed);
      if (spring.air && !actor.jumpZ) spring.ring = 1;
      spring.air = actor.jumpZ > 0;
      spring.ring = Math.max(0, (spring.ring ?? 0) - elapsed * 2.6);
      spring.moving = actor.speed01;
      this.springs.set(actor.id, spring);
    }
    const corner = camera.project(0, 0);
    const end = camera.project(stage.width, stage.height);
    if (corner.x > 0 || corner.y > 0 || end.x < this.width || end.y < this.height)
      this.backdrop(time, stage.id === "candy");
    if (!this.grounds.has(stage.id)) {
      this.grounds.clear();
      this.grounds.set(stage.id, makeGround(stage, camera.scale * ctx.getTransform().a));
    }
    this.drawField(stage, corner, camera.scale);
    const objects = stage.decorations.filter((o) => o.art !== "rainbowBridge" && o.art !== "softHill");
    const groundArts = [
      "pond",
      "chocolatePool",
      "chocolateRiver",
      "biscuitBridge",
      "donutPlaza",
      "flowerPatch",
    ];
    for (const object of stage.decorations
      .filter((o) => groundArts.includes(o.art) || o.art === "softHill" || o.art === "rainbowBridge")
      .sort((a, b) => Number(a.art !== "flowerPatch") - Number(b.art !== "flowerPatch"))) {
      const p = camera.project(object.x, object.y);
      const reach = (object.width ?? 3) * camera.scale * 0.65;
      if (p.x < -reach || p.x > this.width + reach || p.y < -180 || p.y > this.height + 190) continue;
      drawObject(ctx, object, p.x, p.y, camera.scale, reduced ? 0 : time, game.world);
    }
    for (const item of game.items) {
      const p = camera.project(item.x, item.y);
      if (p.x < -60 || p.x > this.width + 60 || p.y < -60 || p.y > this.height + 75) continue;
      drawItem(ctx, item.kind, p.x, p.y, camera.scale * 0.5, reduced ? 0 : time);
    }
    const mission = game.runnerMission;
    for (const target of mission?.targets ?? []) {
      if (target.done || target.collected || target.active === false) continue;
      const source = target.carrierId
        ? (game.actors.find((a) => a.id === target.carrierId) ?? target)
        : target;
      const p = camera.project(source.x, source.y);
      const beam = ctx.createLinearGradient(0, p.y - 128, 0, p.y);
      beam.addColorStop(0, "#fff9ae00");
      beam.addColorStop(1, "#fff7a397");
      ctx.fillStyle = beam;
      ctx.fillRect(p.x - 21, p.y - 128, 42, 128);
      ellipse(ctx, p.x, p.y, Math.max(28, target.radius * camera.scale), 15, "#fff2ab70");
      if (mission.id === "stars") {
        star(ctx, p.x, p.y - 23, 19, "#e1b86a");
        star(ctx, p.x, p.y - 24, 15, "#fff0ab");
      } else if (mission.id === "drops") {
        const offset = target.carrierId ? 85 : 25;
        path(
          ctx,
          [
            ["moveTo", p.x, p.y - offset - 15],
            [
              "bezierCurveTo",
              p.x - 23,
              p.y - offset + 13,
              p.x + 23,
              p.y - offset + 13,
              p.x,
              p.y - offset - 15,
            ],
          ],
          "#a7d9eb",
          "#8dc0d0",
        );
        ellipse(ctx, p.x - 3, p.y - offset - 1, 2, 4, "#fffbed");
      } else if (mission.id === "gather") heart(ctx, p.x, p.y - 36, 25);
      else if (mission.id === "flower")
        drawObject(ctx, { art: "hidingFlower", radius: 1 }, p.x, p.y, camera.scale, reduced ? 0 : time);
      else star(ctx, p.x, p.y - 58, 14, "#fff1b8", 4);
    }
    if (mission?.id === "drops" && mission.status === "active") {
      const delivery = camera.project(stage.missionPoints.delivery[0].x, stage.missionPoints.delivery[0].y);
      ellipse(ctx, delivery.x, delivery.y, 50, 19, "#c3edfb99", "#fffcdf");
      heart(ctx, delivery.x, delivery.y - 15, 19, "#9fcbde");
    }
    const billboards = [
      ...objects.filter((o) => !groundArts.includes(o.art)).map((object) => ({ y: object.y, object })),
      ...game.actors.filter((a) => !a.inactive).map((actor) => ({ y: actor.y, actor })),
      ...game.cages.filter((c) => !c.open).map((cage) => ({ y: cage.y + 0.02, cage })),
      {
        y: stage.missionPoints.bell[0].y,
        object: { ...stage.missionPoints.bell[0], art: "bell", radius: 0.8 },
      },
      ...stage.missionPoints.switches.map((p) => ({
        y: p.y,
        object: { ...p, art: "switch", radius: 0.6 },
      })),
    ].sort((a, b) => a.y - b.y);
    for (const entry of billboards) {
      const source = entry.object ?? entry.actor ?? entry.cage;
      const p = camera.project(source.x, source.y);
      if (p.x < -350 || p.x > this.width + 350 || p.y < -100 || p.y > this.height + 350) continue;
      if (entry.object) {
        const key = `${stage.id}:${entry.object.id ?? entry.object.art}`;
        const hidden = game.actors.some((actor) => hidesCharacter(entry.object, actor, camera));
        const alpha = fadeScenery(this.sceneryOpacity.get(key) ?? 1, hidden, dt, reduced);
        this.sceneryOpacity.set(key, alpha);
        ctx.save();
        ctx.globalAlpha = alpha;
        drawObject(ctx, entry.object, p.x, p.y, camera.scale, reduced ? 0 : time, {
          ...game.world,
          actors: game.actors,
        });
        ctx.restore();
      }
      if (entry.actor?.state === "caged") drawCageBack(ctx, p.x, p.y, camera.scale * 1.1);
      if (entry.actor) this.actor(entry.actor, p, camera.scale, time, progress, reduced, game);
      if (entry.cage)
        drawCage(
          ctx,
          {
            ...entry.cage,
            player: entry.cage.actorId === player.id,
          },
          p.x,
          p.y,
          camera.scale * 1.1,
          time,
        );
    }
    const marker = camera.project(player.x, player.y);
    if (player.state !== "caged") {
      const markerY =
        marker.y - camera.scale * (1.85 * (game.event?.scale ?? 1)) - (player.jumpZ ?? 0) * 25;
      const custom = progress.names?.[player.character.id];
      const name =
        typeof custom === "string" && custom.trim()
          ? Array.from(custom.trim()).slice(0, 8).join("")
          : "じぶん";
      const label = "▼ " + name;
      ctx.save();
      ctx.font = "900 13px system-ui,sans-serif";
      const width = Math.min(124, ctx.measureText(label).width) + 18;
      ctx.fillStyle = "#cc427f";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(marker.x - width / 2, markerY - 12, width, 24, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.fillText(label, marker.x, markerY + 5, 124);
      ctx.restore();
    }
    for (const projectile of game.projectiles) {
      const p = camera.project(projectile.x, projectile.y);
      if (projectile.kind === "decoy")
        drawCharacter(ctx, { ...player, player: false }, p.x, p.y, camera.scale * 0.65, 0, {
          reduced: true,
        });
      else drawItem(ctx, "ball", p.x, p.y - 20, camera.scale * 0.35);
    }
    if (!reduced) drift(ctx, this.width, this.height, time);
    this.effects.draw(ctx, camera, game.paused ? 0 : dt, reduced);
    if (game.event) {
      ctx.fillStyle = "#f8c9ef13";
      ctx.fillRect(0, 0, this.width, this.height);
    }
  }
  actor(actor, p, unit, time, progress, reduced, game) {
    if (actor.transformT > 0) {
      drawObject(this.ctx, { art: "hidingFlower", radius: 0.7 }, p.x, p.y, unit * 0.6, time);
      if (!actor.player) return;
    }
    if (
      actor.speed01 > 0.2 &&
      !reduced &&
      (actor.boostT > 0 || progress.looks[actor.character.id]?.trail)
    ) {
      for (let i = 1; i <= 4; i++) {
        const x = p.x - Math.cos(actor.facing) * i * 10;
        const y = p.y - Math.sin(actor.facing) * i * 7;
        const trail = progress.looks[actor.character.id]?.trail;
        if (trail === "heart") heart(this.ctx, x, y, 5);
        else if (trail === "bubble") ellipse(this.ctx, x, y, 4, 4, "#f6ffff90");
        else star(this.ctx, x, y, 5, ["#f1b4cf", "#ffe6ac", "#bedba4", "#a9d9eb"][i - 1], 4);
      }
    }
    const size = unit * 1.13 * (game.event?.scale ?? 1);
    const floating = actor.state === "floating" && !reduced ? 13 + Math.sin(time * 3) * 4 : 0;
    p = { ...p, y: p.y - floating };
    const spring = this.springs.get(actor.id);
    if (!reduced && spring?.ring) {
      this.ctx.save();
      this.ctx.globalAlpha = spring.ring;
      this.ctx.lineWidth = 3;
      const radius = unit * (1.1 - spring.ring * 0.65);
      ellipse(this.ctx, p.x, p.y, radius, radius * 0.35, null, "#fff6bf");
      this.ctx.restore();
    }
    if (!reduced && actor.speed01 > 0.45 && !actor.jumpZ) {
      const phase = (time * 3 + String(actor.id).length * 0.14) % 1;
      this.ctx.save();
      this.ctx.globalAlpha = 0.65 * (1 - phase);
      cloud(
        this.ctx,
        p.x - Math.cos(actor.facing) * unit * (0.35 + phase * 0.5),
        p.y - Math.sin(actor.facing) * unit * 0.42,
        unit * (0.12 + 0.15 * phase),
      );
      this.ctx.restore();
    }
    if (actor.state === "floating") {
      cloud(this.ctx, p.x, p.y - size * 0.2, size * 0.7, "#fff6ffe8");
      star(this.ctx, p.x - size * 0.8, p.y - size * 0.8, 13, "#ffde62");
      star(this.ctx, p.x + size * 0.7, p.y - size * 0.95, 10, "#ff9cd1");
    }
    drawCharacter(this.ctx, actor, p.x, p.y, size, time, {
      reduced,
      look: progress.looks[actor.character.id],
      sway: spring?.value,
      squash: spring?.squash,
    });
    if (actor.emote && actor.emoteT > 0) {
      const ctx = this.ctx;
      const text = actor.emote === "ハート" ? "♥" : actor.emote;
      ctx.font = "bold 14px system-ui, sans-serif";
      const w = ctx.measureText(text).width + 18;
      ctx.fillStyle = "#fffcf0ee";
      const bubbleY = p.y - size * (actor.state === "caged" ? 2.65 : 1.55);
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, bubbleY, w, 25, 12);
      ctx.fill();
      ctx.fillStyle = "#59336d";
      ctx.textAlign = "center";
      ctx.fillText(text, p.x, bubbleY + 17);
    }
  }

  thumbnail(game, time, progress) {
    this.resize();
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.width / 640, this.height / 360);
    if (!this.cover) this.cover = landscape(640, 360, 2, false, true, true);
    ctx.drawImage(this.cover, 0, 0, 640, 360);
    const actors = game.actors;
    const piko = actors.find((a) => a.character.id === "piko") ?? actors[0];
    const hunter = actors.find((a) => a.role === "hunter");
    const friend = actors.find((a) => a.character.id === "ribbon") ?? actors[1];
    const helper = actors.find((a) => a.character.id === "poron") ?? actors[2];
    drawCharacter(
      ctx,
      { ...hunter, player: false, speed01: 0.9, facing: Math.PI, reachT: 0.1 },
      352,
      275,
      130,
      0.5,
      { look: progress.looks[hunter.character.id] },
    );
    drawCharacter(
      ctx,
      { ...piko, player: false, speed01: 1, facing: Math.PI, jumpZ: 0.2 },
      207,
      292,
      135,
      0.7,
    );
    drawCageBack(ctx, 507, 286, 69);
    drawCharacter(ctx, { ...friend, player: false, state: "caged" }, 507, 286, 70, 0.4);
    drawCage(ctx, { progress: 0 }, 507, 286, 69, 0);
    drawCharacter(ctx, { ...helper, player: false, facing: 0, speed01: 0.4 }, 431, 316, 83, 0.5);
    heart(ctx, 450, 229, 15);
    drawItem(ctx, "ball", 111, 300, 25);
    drawItem(ctx, "wand", 316, 324, 26);
    for (let i = 0; i < 25; i++)
      flower(ctx, (i * 79 + 9) % 640, 333 + (i % 3) * 11, 5 + (i % 3), i % 2 ? "#ff75b3" : "#fff7d5");
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.font = "1000 41px system-ui, sans-serif";
    ctx.strokeStyle = "#fff9ef";
    ctx.lineWidth = 9;
    ctx.strokeText("とうそうちゅう", 385, 61);
    const logo = ctx.createLinearGradient(0, 18, 0, 65);
    logo.addColorStop(0, "#ff95cf");
    logo.addColorStop(0.5, "#fa4d9d");
    logo.addColorStop(1, "#9d39c8");
    ctx.fillStyle = logo;
    ctx.fillText("とうそうちゅう", 385, 61);
    ctx.font = "1000 59px system-ui, sans-serif";
    ctx.strokeText("2", 515, 66);
    const two = ctx.createLinearGradient(0, 10, 0, 70);
    rainbowColors.forEach((color, i) => two.addColorStop(i / 5, color));
    ctx.fillStyle = two;
    ctx.fillText("2", 515, 66);
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.fillStyle = "#633477";
    ctx.fillText("ふわふわワールドのおにごっこ", 415, 96);
    star(ctx, 600, 48, 13);
    ctx.restore();
  }
}
