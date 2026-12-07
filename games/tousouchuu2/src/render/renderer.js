import { Camera } from "./camera.js";
import { drawCharacter, ellipse, flower, heart, path, star } from "./character-art.js";
import { makeGround, drawObject, drawCage, drawItem, rainbow, cloud } from "./stage-art.js";
import { Effects } from "./effects.js";

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.camera = new Camera();
    this.effects = new Effects();
    this.grounds = new Map();
    this.springs = new Map();
    this.plazaHits = [];
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = innerWidth;
    const height = innerHeight;
    if (this.canvas.width !== Math.round(width * dpr) || this.canvas.height !== Math.round(height * dpr)) {
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
    }
    this.width = width;
    this.height = height;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  backdrop(time, candy = false) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, candy ? "#f8e5ef" : "#e0f1ed");
    sky.addColorStop(0.46, "#fff4df");
    sky.addColorStop(1, candy ? "#f7dae4" : "#d7e6bd");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    rainbow(ctx, w * 0.79, h * 0.4, Math.min(520, w * 0.6), h * 0.34);
    cloud(ctx, w * 0.1, h * 0.18, w * 0.12, "#fffdf7b8");
    cloud(ctx, w * 0.83, h * 0.13, w * 0.13, "#fffdf7bf");
    for (let i = 0; i < 4; i++) ellipse(ctx, w * (i * 0.35 - 0.05), h * 0.94, w * 0.4, h * (0.35 + i % 2 * 0.08), i % 2 ? "#d7e6ba" : "#e4edce");
  }

  plaza(actors, time, screen, progress, reduced) {
    this.resize();
    this.backdrop(time);
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const portrait = w < 600;
    const baseline = portrait ? h * 0.68 : h * 0.76;
    if (screen !== "plaza") return;
    const scenicUnit = portrait ? 25 : h < 450 ? 23 : 39;
    drawObject(ctx, { art: "flowerHouse", width: 4, height: 2.8 }, w * 0.07, baseline - 20, scenicUnit, time);
    drawObject(ctx, { art: "tree", radius: 1.3, id: "tree3" }, w * 0.92, baseline + 5, scenicUnit * 1.4, time);
    drawObject(ctx, { art: "mushroom", radius: 0.7 }, w * 0.86, baseline + 32, scenicUnit * 0.8, time);
    // A winding path gives the little park a clear foreground and depth.
    ctx.lineWidth = portrait ? 84 : 125;
    path(ctx, [["moveTo", w * 0.15, h], ["bezierCurveTo", w * 0.13, baseline + 25, w * 0.75, baseline + 60, w * 0.8, baseline - 65]], null, "#f7e9cb");
    this.plazaHits = [];
    const size = portrait ? Math.min(96, w * 0.246) : h < 450 ? 90 : 143;
    for (let i = 0; i < actors.length; i++) {
      const actor = actors[i];
      const column = portrait ? i % 3 : i;
      const row = portrait ? Math.floor(i / 3) : i % 2;
      const x = portrait ? w * (0.19 + column * 0.31) : w * (0.22 + i * 0.115);
      const y = portrait ? baseline - 92 + row * 143 : baseline - (i % 2) * 22;
      const wander = reduced ? 0 : Math.sin(time * 0.5 + i * 2) * 9;
      const hop = actor.plazaHop > time && !reduced ? Math.sin((actor.plazaHop - time) / 0.7 * Math.PI) * 30 : 0;
      drawCharacter(ctx, { ...actor, speed01: actor.plazaHop > time ? 0.8 : Math.sin(time * 0.35 + i) > 0.5 ? 0.3 : 0, animPhase: time * 3 + i }, x + wander, y, size, time, { idle: true, hop, look: progress.looks[actor.character.id], reduced });
      if (actor.plazaHop > time) heart(ctx, x + 20, y - size * 1.1 - hop, 16);
      this.plazaHits.push({ actor, x: x + wander, y: y - size * 0.45, radius: size * 0.6 });
    }
    for (let i = 0; i < 26; i++) flower(ctx, (i * 113 + 17) % w, h * 0.81 + (i * 37 % Math.max(1, h * 0.18)), 5 + i % 4, i % 2 ? "#f5bdd0" : "#fff6dc");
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
      spring.moving = actor.speed01;
      this.springs.set(actor.id, spring);
    }
    this.backdrop(time, stage.id === "candy");
    if (!this.grounds.has(stage.id)) this.grounds.set(stage.id, makeGround(stage));
    const origin = camera.project(0, 0);
    ctx.drawImage(this.grounds.get(stage.id), origin.x, origin.y, stage.width * camera.scale, stage.height * camera.scale * 0.68);
    const objects = stage.decorations.filter((o) => o.art !== "rainbowBridge" && o.art !== "softHill");
    const groundArts = ["pond", "chocolatePool", "chocolateRiver", "flowerPatch"];
    for (const object of stage.decorations.filter((o) => groundArts.includes(o.art) || o.art === "softHill" || o.art === "rainbowBridge")) {
      const p = camera.project(object.x, object.y);
      drawObject(ctx, object, p.x, p.y, camera.scale, reduced ? 0 : time, game.world);
    }
    for (const item of game.items) {
      const p = camera.project(item.x, item.y);
      drawItem(ctx, item.kind, p.x, p.y, camera.scale * 0.5, reduced ? 0 : time);
    }
    const mission = game.runnerMission;
    for (const target of mission?.targets ?? []) {
      if (target.done || target.collected || target.active === false) continue;
      const source = target.carrierId ? game.actors.find((a) => a.id === target.carrierId) ?? target : target;
      const p = camera.project(source.x, source.y);
      ellipse(ctx, p.x, p.y, Math.max(28, target.radius * camera.scale), 15, "#fff2ab70");
      if (mission.id === "stars") {
        star(ctx, p.x, p.y - 23, 19, "#e1b86a");
        star(ctx, p.x, p.y - 24, 15, "#fff0ab");
      } else if (mission.id === "drops") {
        const offset = target.carrierId ? 85 : 25;
        path(ctx, [["moveTo", p.x, p.y - offset - 15], ["bezierCurveTo", p.x - 23, p.y - offset + 13, p.x + 23, p.y - offset + 13, p.x, p.y - offset - 15]], "#a7d9eb", "#8dc0d0");
        ellipse(ctx, p.x - 3, p.y - offset - 1, 2, 4, "#fffbed");
      } else if (mission.id === "gather") heart(ctx, p.x, p.y - 36, 25);
      else if (mission.id === "flower") drawObject(ctx, { art: "hidingFlower", radius: 1 }, p.x, p.y, camera.scale, reduced ? 0 : time);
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
      { y: stage.missionPoints.bell[0].y, object: { ...stage.missionPoints.bell[0], art: "bell", radius: 0.8 } },
      ...stage.missionPoints.switches.map((p) => ({ y: p.y, object: { ...p, art: "switch", radius: 0.6 } })),
    ].sort((a, b) => a.y - b.y);
    for (const entry of billboards) {
      const source = entry.object ?? entry.actor ?? entry.cage;
      const p = camera.project(source.x, source.y);
      if (p.x < -350 || p.x > this.width + 350 || p.y < -100 || p.y > this.height + 350) continue;
      if (entry.object) drawObject(ctx, entry.object, p.x, p.y, camera.scale, reduced ? 0 : time, { ...game.world, actors: game.actors });
      if (entry.actor) this.actor(entry.actor, p, camera.scale, time, progress, reduced, game);
      if (entry.cage) drawCage(ctx, entry.cage, p.x, p.y, camera.scale * 1.1, time);
    }
    // Keep friendly actors identifiable behind tall scenery, without hiding the scenery.
    for (const actor of game.actors.filter((a) => a.role === player.role && a.state !== "caged")) {
      const p = camera.project(actor.x, actor.y);
      const behind = objects.some((o) => {
        const house = ["flowerHouse", "cookieHouse"].includes(o.art);
        const tree = ["tree", "lollipopTree", "treeTunnel", "candyTunnel"].includes(o.art);
        const largeFlower = ["hidingFlower", "cottonCandyFlower"].includes(o.art);
        if (!house && !tree && !largeFlower) return false;
        const height = house ? 9 : tree ? 5.2 : 2.5;
        const halfWidth = house ? o.width * 0.57 : tree ? 1.7 : 0.9;
        return o.y > actor.y && o.y - actor.y < height && Math.abs(o.x - actor.x) < halfWidth;
      });
      if (behind) this.actor(actor, p, camera.scale, time, progress, reduced, game, true);
    }
    const marker = camera.project(player.x, player.y);
    const markerY = marker.y - camera.scale * 1.85;
    ctx.fillStyle = "#fff8d9";
    ctx.beginPath();
    ctx.roundRect(marker.x - 28, markerY - 10, 56, 20, 10);
    ctx.fill();
    ctx.fillStyle = "#ad873f";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("▼ じぶん", marker.x, markerY + 4);
    for (const projectile of game.projectiles) {
      const p = camera.project(projectile.x, projectile.y);
      if (projectile.kind === "decoy") drawCharacter(ctx, { ...player, player: false }, p.x, p.y, camera.scale * 0.65, 0, { reduced: true });
      else drawItem(ctx, "ball", p.x, p.y - 20, camera.scale * 0.35);
    }
    this.effects.draw(ctx, camera, game.paused ? 0 : dt, reduced);
    if (game.event) {
      ctx.fillStyle = "#f8c9ef13";
      ctx.fillRect(0, 0, this.width, this.height);
    }
    // Clouds softly frame the boundary instead of a hard black edge.
    for (let i = 0; i <= stage.width; i += 3) {
      for (const edge of [-0.4, stage.height + 0.5]) {
        const p = camera.project(i, edge);
        cloud(ctx, p.x, p.y, camera.scale * 2, "#fff8eef0");
      }
    }
    for (let i = 0; i < stage.height; i += 3) {
      for (const edge of [-0.7, stage.width + 0.7]) {
        const p = camera.project(edge, i);
        cloud(ctx, p.x, p.y, camera.scale * 1.8, "#fff8eef0");
      }
    }
  }

  actor(actor, p, unit, time, progress, reduced, game, silhouette = false) {
    if (actor.transformT > 0) {
      drawObject(this.ctx, { art: "hidingFlower", radius: 0.7 }, p.x, p.y, unit * 0.6, time);
      if (!actor.player) return;
    }
    if (actor.speed01 > 0.2 && !reduced && (actor.boostT > 0 || progress.looks[actor.character.id]?.trail)) {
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
    drawCharacter(this.ctx, actor, p.x, p.y, size, time, {
      reduced, look: progress.looks[actor.character.id], silhouette,
      sway: spring?.value, squash: spring?.squash,
    });
    if (actor.emote && actor.emoteT > 0 && !silhouette) {
      const ctx = this.ctx;
      const text = actor.emote === "ハート" ? "♥" : actor.emote;
      ctx.font = "bold 12px system-ui, sans-serif";
      const w = ctx.measureText(text).width + 18;
      ctx.fillStyle = "#fffcf0ee";
      const bubbleY = p.y - size * (actor.state === "caged" ? 2.25 : 1.42);
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, bubbleY, w, 25, 12);
      ctx.fill();
      ctx.fillStyle = "#927683";
      ctx.textAlign = "center";
      ctx.fillText(text, p.x, bubbleY + 17);
    }
  }

  thumbnail(game, time, progress) {
    this.resize();
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.width / 640, this.height / 360);
    const sky = ctx.createLinearGradient(0, 0, 0, 360);
    sky.addColorStop(0, "#dfefe9");
    sky.addColorStop(0.55, "#fff0dc");
    sky.addColorStop(1, "#dce8be");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 640, 360);
    rainbow(ctx, 486, 139, 290, 103);
    cloud(ctx, 69, 74, 68, "#fff9ef");
    cloud(ctx, 555, 82, 83, "#fff9ef");
    ellipse(ctx, 320, 369, 460, 197, "#dce8be");
    drawObject(ctx, { art: "flowerHouse", width: 4, height: 2 }, 66, 225, 25, 0);
    drawObject(ctx, { art: "tree", radius: 1, id: "tree3" }, 585, 220, 31, 0);
    ctx.lineWidth = 63;
    path(ctx, [["moveTo", -20, 313], ["bezierCurveTo", 190, 246, 365, 313, 670, 255]], null, "#f9ebd0");
    const actors = game.actors;
    const piko = actors.find((a) => a.character.id === "piko") ?? actors[0];
    const hunter = actors.find((a) => a.role === "hunter");
    const friend = actors.find((a) => a.character.id === "ribbon") ?? actors[1];
    const helper = actors.find((a) => a.character.id === "poron") ?? actors[2];
    drawCharacter(ctx, { ...hunter, player: false, speed01: 0.9, facing: Math.PI, reachT: 0.1 }, 352, 275, 130, 0.5, { look: progress.looks[hunter.character.id] });
    drawCharacter(ctx, { ...piko, player: false, speed01: 1, facing: Math.PI, jumpZ: 0.2 }, 207, 292, 135, 0.7);
    drawCharacter(ctx, { ...friend, player: false, state: "caged" }, 507, 286, 78, 0.4);
    drawCage(ctx, { progress: 0.65 }, 507, 286, 82, 0);
    drawCharacter(ctx, { ...helper, player: false, facing: 0, speed01: 0.4 }, 431, 316, 83, 0.5);
    heart(ctx, 450, 229, 15);
    drawItem(ctx, "ball", 111, 300, 25);
    drawItem(ctx, "wand", 316, 324, 26);
    for (let i = 0; i < 25; i++) flower(ctx, (i * 79 + 9) % 640, 333 + i % 3 * 11, 5 + i % 3, i % 2 ? "#f2b9d0" : "#fff7d5");
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.font = "1000 49px system-ui, sans-serif";
    ctx.strokeStyle = "#fff9ef";
    ctx.lineWidth = 9;
    ctx.strokeText("とうそうちゅう2", 320, 72);
    ctx.fillStyle = "#c8809b";
    ctx.fillText("とうそうちゅう2", 320, 72);
    ctx.font = "bold 15px system-ui, sans-serif";
    ctx.fillStyle = "#a27f8e";
    ctx.fillText("ふわふわワールドのおにごっこ", 320, 103);
    star(ctx, 93, 62, 14);
    star(ctx, 552, 48, 13);
    ctx.restore();
  }
}
