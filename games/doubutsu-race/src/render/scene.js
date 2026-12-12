// The 3D view: scene, camera work, racers, effects. Reads race state, never changes it.
import * as THREE from "three";
import { buildCourseView, updateCourseView, disposeCourseView } from "./course-mesh.js";
import { createAnimalModel, animateAnimal, setHat } from "./animal-model.js";
import { createEffects, TILE } from "./effects.js";
import { shadowTexture, ringTexture, textSprite, playerTagTexture, zzzTexture, dizzyTexture } from "./textures.js";
import { themeOf } from "./palette.js";
import { groundAt } from "../sim/world.js";
import { updateEventView } from "./event-view.js";
import { createGear, updateGear } from "./vehicle-model.js";

const WORDS = {
  chomp: ["パクッ！", "#ff5a5a"],
  chompMiss: ["ガブッ", "#ffb02e"],
  chompBall: ["もぐもぐ！", "#ff7a59"],
  spit: ["ポンッ！", "#ffd23f"],
  wave: ["ねむねむ〜", "#c9a6ff"],
  bigWave: ["みんな すやすや", "#c9a6ff"],
  hit: ["ドーン！", "#ffd23f"],
  superJump: ["ぴょーん！", "#ffffff"],
  dash: ["ビューン！", "#7fd3ff"],
  pounce: ["にゃっ！", "#b8f5a0"],
  updraft: ["ふわっ！", "#ffe9a0"],
  change: ["へんしん！", "#ff9be0"],
  barrier: ["ガード！", "#7fd3ff"],
  slip: ["つるっ！", "#ffe14a"],
  bomb: ["ポーン！", "#ff7a59"],
  warp: ["ワープ！", "#ff9be0"],
  cannon: ["ドッカーン！", "#ff7a59"],
  turbo: ["ブーン！", "#ffb02e"],
  clang: ["ポカッ！", "#ffe14a"],
  swordHit: ["ポカッ！", "#ffe14a"],
  knightDown: ["だつらく！", "#ff9be0"],
  dropout: ["だつらく〜！", "#ff9be0"],
  topple: ["わわっ！", "#ffffff"],
  taskDone: ["できた！", "#ffe14a"],
  board: ["のった！", "#7fd3ff"],
};

export function createRenderer(canvas, settings) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality !== "low", powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 600);
  const hemi = new THREE.HemisphereLight("#ffffff", "#7a8a6a", 1.6);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight("#fff4e0", 1.7);
  sun.position.set(-30, 60, 20);
  scene.add(sun);
  const sky = createSky();
  scene.add(sky.mesh);
  const effects = createEffects(scene);
  const view = {
    course: null,
    racers: [],
    race: null,
    camPos: new THREE.Vector3(0, 6, 10),
    camLook: new THREE.Vector3(0, 1, 0),
    camMode: "follow",
    camTime: 0,
    fov: 62,
    time: 0,
    focus: 0,
    words: [],
    rings: [],
    width: 1,
    height: 1,
  };
  for (let i = 0; i < 10; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    sprite.visible = false;
    sprite.renderOrder = 10;
    scene.add(sprite);
    view.words.push({ sprite, life: 0 });
  }
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color: "#b98cff", transparent: true, opacity: 0.8 }));
    ring.rotation.x = Math.PI / 2;
    ring.visible = false;
    scene.add(ring);
    view.rings.push({ mesh: ring, life: 0, radius: 1 });
  }
  const wordTextures = new Map();
  function wordTexture(key) {
    if (!wordTextures.has(key)) {
      const [text, color] = WORDS[key];
      wordTextures.set(key, textSprite(text, color, text.length > 6 ? 34 : 46));
    }
    return wordTextures.get(key);
  }

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const cap = settings.quality === "low" ? 1 : settings.quality === "high" ? 2 : 1.5;
    const ratio = Math.min(window.devicePixelRatio || 1, cap);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view.width = w;
    view.height = h;
    effects.setScale(h * ratio * 0.9);
  }

  function setRace(race) {
    if (view.course) {
      scene.remove(view.course.group);
      disposeCourseView(view.course);
    }
    for (const rv of view.racers) removeRacerView(rv);
    effects.clear();
    view.race = race;
    view.focus = 0;
    view.course = buildCourseView(race.course, race.world, settings.quality);
    scene.add(view.course.group);
    const theme = themeOf(race.course.theme);
    view.mood = 0;
    view.day = { top: new THREE.Color(theme.skyTop), bottom: new THREE.Color(theme.skyBottom), fog: new THREE.Color(theme.fog) };
    scene.fog = new THREE.Fog(theme.fog, 70, 260);
    applyMood();
    // Mostly neutral bounce light so white fur stays white on green courses.
    hemi.groundColor.set("#bfb2a0").lerp(new THREE.Color(theme.far), 0.3);
    view.racers = race.racers.map((r) => createRacerView(r));
    const p = race.racers[0];
    view.camPos.set(p.x, p.y + 14, -p.z + 22);
    view.camLook.set(p.x, p.y + 1, -p.z - 6);
    view.camTime = 0;
  }

  // Underground the sky and the lamps dim, so the crystals glow. `mood` goes from 0 (day) to 1 (cave).
  const CAVE = { top: new THREE.Color("#171235"), bottom: new THREE.Color("#4a3f86"), fog: new THREE.Color("#3a3170") };

  function applyMood() {
    const t = view.mood;
    const tone = (key) => new THREE.Color().lerpColors(view.day[key], CAVE[key], t);
    sky.setColors(tone("top"), tone("bottom"));
    scene.fog.color.copy(tone("fog"));
    scene.fog.near = 70 - t * 40;
    scene.fog.far = 260 - t * 120;
    hemi.intensity = 1.6 - t * 0.5;
    sun.intensity = 1.7 - t * 1.2;
  }

  function updateMood(dt) {
    const cave = view.race.course.cave;
    if (!cave) return;
    const z = (view.race.racers[view.focus] || view.race.racers[0]).z;
    const target = z > cave.z0 - 4 && z < cave.z1 - 2 ? 1 : 0;
    if (Math.abs(target - view.mood) < 0.002) return;
    view.mood += (target - view.mood) * (1 - Math.exp(-dt * 2.5));
    applyMood();
  }

  function createRacerView(r) {
    const group = new THREE.Group();
    const model = createAnimalModel(r.animal, r.look);
    group.add(model.root);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.renderOrder = 1;
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({ map: ringTexture(), color: "#ffe14a", transparent: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    const label = r.isPlayer ? "▼" : r.name;
    const namedPlayer = r.isPlayer && view.race.playerName;
    const tagTexture = namedPlayer ? playerTagTexture(r.name) : textSprite(label, r.isPlayer ? "#ffe14a" : r.color, r.isPlayer ? 60 : 44);
    // Name tags keep a fixed screen size so nearby rivals never cover the view.
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTexture, transparent: true, depthTest: false, sizeAttenuation: false }));
    tag.scale.set(namedPlayer ? 0.36 : r.isPlayer ? 0.13 : 0.15, namedPlayer ? 0.09 : r.isPlayer ? 0.04 : 0.047, 1);
    tag.renderOrder = 9;
    const zzz = new THREE.Sprite(new THREE.SpriteMaterial({ map: zzzTexture(), transparent: true, depthTest: false }));
    zzz.scale.set(1.2, 1.2, 1);
    zzz.visible = false;
    const dizzy = new THREE.Sprite(new THREE.SpriteMaterial({ map: dizzyTexture(), transparent: true }));
    dizzy.scale.set(1.1, 0.55, 1);
    dizzy.visible = false;
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12), new THREE.MeshBasicMaterial({ color: "#8fdcff", transparent: true, opacity: 0.25, depthWrite: false }));
    bubble.position.y = 0.55;
    bubble.visible = false;
    const starGlow = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshBasicMaterial({ color: "#ffe14a", transparent: true, opacity: 0.25, depthWrite: false }));
    starGlow.position.y = 0.55;
    starGlow.visible = false;
    const balloon = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), new THREE.MeshLambertMaterial({ color: "#ff5a8a" }));
    ball.position.y = 2.4;
    ball.scale.y = 1.2;
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 4), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
    string.position.y = 1.6;
    balloon.add(ball, string);
    balloon.visible = false;
    group.add(bubble, starGlow, balloon);
    scene.add(group, shadow, ring, tag, zzz, dizzy);
    const gear = createGear(group, r.color || "#ff7a59");
    return { r, gear, group, model, shadow, ring, tag, zzz, dizzy, bubble, starGlow, balloon, animal: r.animal, hat: r.look?.hat };
  }

  function removeRacerView(rv) {
    for (const o of [rv.group, rv.shadow, rv.ring, rv.tag, rv.zzz, rv.dizzy]) scene.remove(o);
  }

  // Swap the model when an animal changes (change race, plaza gates, shop colors).
  function refreshModel(rv) {
    rv.group.remove(rv.model.root);
    rv.model = createAnimalModel(rv.r.animal, rv.r.look);
    rv.group.add(rv.model.root);
    rv.animal = rv.r.animal;
    rv.coat = rv.r.look?.color;
  }

  function word(key, x, y, z, id) {
    if (!WORDS[key]) return;
    // Only the watched racer (or someone close to it) shows big onomatopoeia.
    const focus = view.race.racers[view.focus];
    if (id !== view.focus && (!focus || Math.hypot(focus.x - x, focus.z - z) > 9)) return;
    if (view.camMode === "demo" && id !== view.focus) return;
    const w = view.words.find((item) => item.life <= 0) || view.words[0];
    w.sprite.material.map = wordTexture(key);
    w.sprite.material.needsUpdate = true;
    w.sprite.position.set(x, y + 2.2, -z);
    w.sprite.visible = true;
    w.life = 1.1;
  }

  function waveRing(x, y, z, radius, color) {
    const ring = view.rings.find((item) => item.life <= 0) || view.rings[0];
    ring.mesh.position.set(x, y + 0.4, -z);
    ring.mesh.material.color.set(color);
    ring.mesh.visible = true;
    ring.life = 0.7;
    ring.radius = radius;
  }

  // Turns race events into effects.
  function handleEvents(events) {
    const race = view.race;
    const reduced = settings.reducedMotion;
    const focusZ = (race.racers[view.focus] || race.racers[0]).z;
    for (const e of events) {
      const r = race.racers[e.id];
      if (!r) continue;
      const x = r.x;
      const y = r.y;
      const z = -r.z;
      if (Math.abs(r.z - focusZ) > 50) continue;
      switch (e.type) {
        case "jump":
          puffs(x, y, z, 5, "#ffffff", 0.7);
          break;
        case "airJump":
          ringOf(x, y, z, 8, TILE.star, "#ffe14a", 3);
          break;
        case "superJump":
          ringOf(x, y, z, 14, TILE.star, "#ffe14a", 5);
          puffs(x, y, z, 10, "#ffffff", 1.2);
          word("superJump", r.x, r.y, r.z, e.id);
          break;
        case "land":
          if ((e.impact || 0) < -9) puffs(x, y, z, 8, "#f5ead8", 0.9);
          break;
        case "bounce":
          ringOf(x, y, z, 10, TILE.star, "#ff9be0", 4);
          break;
        case "dash":
          puffs(x, y, z, 10, "#bfe9ff", 1);
          word("dash", r.x, r.y, r.z, e.id);
          break;
        case "pounce":
          ringOf(x, y, z, 6, TILE.star, "#b8f5a0", 3);
          word("pounce", r.x, r.y, r.z, e.id);
          break;
        case "updraft":
          puffs(x, y, z, 12, "#fff3c0", 1.4);
          word("updraft", r.x, r.y, r.z, e.id);
          break;
        case "chomp":
          word("chomp", r.x, r.y, r.z, e.id);
          ringOf(x, y + 0.6, z, 8, TILE.heart, "#ff7a9a", 3);
          break;
        case "chompMiss":
        case "chompBall":
          word(e.type, r.x, r.y, r.z, e.id);
          break;
        case "spit":
          word("spit", r.x, r.y, r.z, e.id);
          ringOf(x, y + 0.6, z, 10, TILE.star, "#ffd23f", 4);
          break;
        case "wave":
        case "bigWave":
          waveRing(r.x, r.y, r.z, e.type === "bigWave" ? 30 : e.radius, "#b98cff");
          if (e.type === "bigWave") waveRing(r.x, r.y, r.z, 18, "#ffd9ff");
          puffs(x, y, z, e.type === "bigWave" ? 30 : 16, "#c9a6ff", 2.4);
          word(e.type, r.x, r.y, r.z, e.id);
          break;
        case "hit":
          ringOf(x, y + 0.6, z, reduced ? 4 : 10, TILE.star, "#ffe14a", 4);
          word("hit", r.x, r.y, r.z, e.id);
          break;
        case "fall":
          puffs(e.x, Math.max(e.y, -2.6), -e.z, 14, "#bfe9ff", 2);
          break;
        case "respawn":
          ringOf(x, y, z, 10, TILE.star, "#ffffff", 2);
          break;
        case "itemBox":
          ringOf(x, y + 1, z, 10, TILE.square, null, 3);
          break;
        case "boost":
          puffs(x, y, z, 6, "#ffb02e", 1.4);
          break;
        case "useItem":
          if (e.item === "star") ringOf(x, y + 0.6, z, 12, TILE.star, "#ffe14a", 4);
          if (e.item === "rocket") puffs(x, y, z, 10, "#ff9d1c", 1.4);
          if (e.item === "spring") ringOf(x, y, z, 10, TILE.star, "#7fd3ff", 4);
          if (e.item === "fruit") ringOf(x, y + 0.6, z, 10, TILE.heart, "#ff5a5a", 3);
          if (e.item === "bell") ringOf(x, y + 1, z, 10, TILE.star, "#ffd23f", 3);
          break;
        case "bomb":
          puffs(x, y + 0.5, z, 24, "#ffcf9a", 4);
          word("bomb", r.x, r.y, r.z, e.id);
          break;
        case "barrier":
        case "slip":
        case "warp":
        case "cannon":
        case "change":
          word(e.type, r.x, r.y, r.z, e.id);
          ringOf(x, y + 0.6, z, 10, e.type === "change" ? TILE.heart : TILE.star, e.type === "change" ? "#ff9be0" : "#ffffff", 4);
          break;
        case "turbo":
        case "board":
          puffs(x, y + 0.2, z, 12, e.type === "turbo" ? "#ffb02e" : "#ffffff", 1.4);
          word(e.type, r.x, r.y + 0.4, r.z, e.id);
          break;
        case "clang":
        case "swordHit":
          ringOf(r.x + Math.sin(r.yaw), y + 0.8, z - Math.cos(r.yaw) * 1.2, reduced ? 3 : 6, TILE.star, "#ffe14a", 3);
          word(e.type, r.x, r.y, r.z, e.id);
          break;
        case "knightDown":
        case "dropout":
        case "taskDone":
          ringOf(x, y + 0.8, z, 14, TILE.star, "#ffe14a", 5);
          word(e.type, r.x, r.y + 0.6, r.z, e.id);
          break;
        case "topple":
          word("topple", r.x, r.y, r.z, e.id);
          break;
        case "stroke":
          puffs(x, y + 0.45, z, 6, "#e6f9ff", 1);
          break;
        case "bite":
          puffs(x, y + 0.9, z - 0.8, 2, "#ffe0a8", 0.8);
          break;
        case "snowBody":
          puffs(x, y + 0.3, z - 0.8, 12, "#ffffff", 1.6);
          break;
        case "shortcut":
          if (r.isPlayer) ringOf(x, y + 0.6, z, 16, TILE.star, "#ffe14a", 5);
          break;
        case "finish":
          confetti(x, y + 3, z, r.isPlayer ? 110 : 16);
          break;
        default:
          break;
      }
    }
  }

  function puffs(x, y, z, n, color, speed) {
    effects.burst(n, { x, y: y + 0.2, z }, 0.6, () => ({
      vx: (Math.random() - 0.5) * speed * 3,
      vy: Math.random() * speed * 1.5,
      vz: (Math.random() - 0.5) * speed * 3,
      color,
      size: 0.8 + Math.random() * 0.6,
      grow: 1.2,
      life: 0.5 + Math.random() * 0.3,
      tile: TILE.puff,
    }));
  }

  function ringOf(x, y, z, n, tile, color, speed) {
    const palette = ["#ff6fae", "#ffd23f", "#4ad0ff", "#3cc47a", "#b26bff", "#ff7a59"];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      effects.spawn({ x, y: y + 0.5, z, vx: Math.cos(a) * speed, vy: 2 + Math.random() * 2, vz: Math.sin(a) * speed, g: 6, color: color || palette[i % palette.length], size: 0.55, life: 0.7, tile });
    }
  }

  function confetti(x, y, z, n) {
    const palette = ["#ff6fae", "#ffd23f", "#4ad0ff", "#3cc47a", "#b26bff", "#ff7a59", "#ffffff"];
    for (let i = 0; i < n; i++) {
      effects.spawn({ x: x + (Math.random() - 0.5) * 12, y: y + Math.random() * 4, z: z + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 5, vz: (Math.random() - 0.5) * 4, g: 3, drag: 0.8, color: palette[i % palette.length], size: 0.35, life: 2.5, tile: i % 3 ? TILE.square : TILE.star });
    }
  }

  // --- Per-frame update ---------------------------------------------------------

  function update(dt, events = []) {
    const race = view.race;
    if (!race) return;
    view.time += dt;
    view.camTime += dt;
    handleEvents(events);
    updateCourseView(view.course, race.world, view.time, settings.reducedMotion);
    const landed = new Map();
    const jumped = new Set();
    for (const e of events) {
      if (e.type === "land") landed.set(e.id, e.impact);
      if (e.type === "jump" || e.type === "airJump" || e.type === "superJump") jumped.add(e.id);
    }
    updateEventView(view.course, race, race.racers[view.focus]);
    updateMood(dt);
    for (const rv of view.racers) updateRacer(rv, dt, landed.has(rv.r.index), landed.get(rv.r.index), jumped.has(rv.r.index));
    updateWords(dt);
    effects.update(dt);
    updateCamera(dt);
    sky.mesh.position.copy(camera.position);
    renderer.render(scene, camera);
  }

  function updateRacer(rv, dt, landed, impact, jumped) {
    const r = rv.r;
    if (rv.animal !== r.animal || rv.coat !== r.look?.color) refreshModel(rv);
    if (rv.hat !== r.look?.hat) {
      setHat(rv.model, r.look?.hat);
      rv.hat = r.look?.hat;
    }
    const hidden = r.state === "respawn" || r.out;
    rv.group.visible = !hidden;
    rv.group.position.set(r.x, r.y, -r.z);
    rv.group.rotation.set(0, -r.yaw, 0);
    let scale = 1;
    if (r.state === "eaten") {
      // Tiny and wiggling inside the lion's mouth.
      scale = 0.5;
      rv.group.rotation.z = Math.sin(view.time * 20) * 0.4;
    }
    if (r.state === "cannon") scale = 0.01;
    rv.group.scale.setScalar(scale);
    animateAnimal(rv.model, r, dt, view.time, { landed, impact, jumped, dance: r.look?.dance });
    updateGear(rv.gear, rv.model, r, view.race, view.time, dt);
    // Leaning on the tightrope.
    if (r.onRope) rv.group.rotation.z = -r.balance * 0.75;
    rv.bubble.visible = r.barrier || r.shield > 0.2;
    rv.bubble.material.opacity = r.barrier ? 0.3 : 0.12 + Math.abs(Math.sin(view.time * 6)) * 0.1;
    rv.starGlow.visible = r.star > 0;
    rv.starGlow.material.color.setHSL((view.time * 1.5) % 1, 0.9, 0.6);
    rv.balloon.visible = r.balloon > 0;
    const speed = Math.hypot(r.vx, r.vz);
    if (r.star > 0 && Math.random() < 0.5) {
      effects.spawn({ x: r.x, y: r.y + 0.6, z: -r.z, vx: (Math.random() - 0.5) * 3, vy: 2, vz: (Math.random() - 0.5) * 3, color: ["#ffe14a", "#ff6fae", "#4ad0ff"][Math.floor(Math.random() * 3)], size: 0.5, life: 0.5, tile: TILE.star, g: 3 });
    }
    if ((r.dash > 0 || r.boost > 0) && Math.random() < 0.6) {
      effects.spawn({ x: r.x + (Math.random() - 0.5) * 0.6, y: r.y + 0.4 + Math.random() * 0.4, z: -r.z + 0.5, vx: -r.vx * 0.1, vy: 0, vz: r.vz * 0.1, color: r.dash > 0 ? "#bfe9ff" : "#ffb02e", size: 0.6, grow: -0.5, life: 0.35, tile: TILE.puff });
    }
    if (r.look?.trail && r.look.trail !== "none" && speed > 2 && Math.random() < 0.5) trail(r);
    if (r.grounded && speed > 6 && Math.random() < 0.15 && !settings.reducedMotion) {
      effects.spawn({ x: r.x, y: r.y + 0.1, z: -r.z + 0.3, vx: 0, vy: 0.6, vz: 0, color: "#f5ead8", size: 0.5, grow: 1, life: 0.4, tile: TILE.puff });
    }
    // Shadow on the ground below: the key cue for judging jumps.
    const ground = groundAt(view.race.world, r.x, r.z, r.y + 0.3);
    const onHidden = Boolean(ground.solid?.hidden);
    const gy = ground.y > -50 ? ground.y : -60;
    const height = r.y - gy;
    rv.shadow.visible = !hidden && gy > -50 && height < 30 && r.state !== "eaten" && !onHidden;
    rv.shadow.position.set(r.x, gy + 0.04, -r.z);
    rv.shadow.scale.setScalar(Math.max(0.4, 1 - height * 0.08) * (r.isPlayer ? 1.1 : 1));
    rv.ring.visible = r.isPlayer && !hidden && height > 1.4 && gy > -50 && !onHidden;
    rv.ring.position.set(r.x, gy + 0.06, -r.z);
    const camDist = camera.position.distanceTo(rv.group.position);
    // Rivals right in front of the lens would block the view: hide them for a moment.
    if (!r.isPlayer && view.race.racers[view.focus] !== r && camDist < 2.6) rv.group.visible = false;
    rv.tag.visible = !hidden && r.state !== "eaten" && (view.race.racers.length > 1 || (r.isPlayer && view.race.playerName)) && view.camMode !== "demo" && view.camMode !== "front" && camDist > 3 && camDist < 45;
    rv.tag.position.set(r.x, r.y + (r.vehicle ? 2.6 : 2.05), -r.z);
    rv.zzz.visible = r.state === "sleep";
    rv.zzz.position.set(r.x + 0.4, r.y + 1.6 + Math.sin(view.time * 3) * 0.1, -r.z);
    rv.dizzy.visible = r.state === "stun" && !hidden;
    rv.dizzy.position.set(r.x, r.y + 1.5, -r.z);
    rv.dizzy.material.rotation = view.time * 4;
  }

  function trail(r) {
    const kind = r.look.trail;
    const tile = kind === "hearts" ? TILE.heart : kind === "stars" ? TILE.star : TILE.puff;
    const rainbow = ["#ff5a5a", "#ffb02e", "#ffe14a", "#3cc47a", "#4aa3ff", "#b26bff"];
    const color = kind === "rainbow" ? rainbow[Math.floor(view.time * 12) % 6] : kind === "hearts" ? "#ff7a9a" : kind === "bubbles" ? "#bfe9ff" : "#ffe14a";
    effects.spawn({ x: r.x, y: r.y + 0.3, z: -r.z + 0.4, vx: 0, vy: kind === "bubbles" ? 1.2 : 0.3, vz: 0, color, size: kind === "bubbles" ? 0.5 : 0.45, life: 0.6, tile });
  }

  function updateWords(dt) {
    for (const w of view.words) {
      if (w.life <= 0) continue;
      w.life -= dt;
      w.sprite.position.y += dt * 1.2;
      const pop = Math.min(1, (1.1 - w.life) * 8);
      w.sprite.scale.set(3 * pop, 0.95 * pop, 1);
      w.sprite.material.opacity = Math.min(1, w.life * 3);
      if (w.life <= 0) w.sprite.visible = false;
    }
    for (const ring of view.rings) {
      if (ring.life <= 0) continue;
      ring.life -= dt;
      const t = 1 - ring.life / 0.7;
      ring.mesh.scale.setScalar(Math.max(0.1, ring.radius * t));
      ring.mesh.material.opacity = 0.8 * (1 - t);
      if (ring.life <= 0) ring.mesh.visible = false;
    }
  }

  // --- Camera ---------------------------------------------------------------------

  const desired = new THREE.Vector3();
  const look = new THREE.Vector3();
  function updateCamera(dt) {
    const race = view.race;
    const r = race.racers[view.focus] || race.racers[0];
    const portrait = view.height > view.width;
    const zoom = settings.camera === "near" ? 0.85 : settings.camera === "far" ? 1.25 : 1;
    let dist = (portrait ? 10.5 : 8.2) * zoom;
    let height = (portrait ? 5.6 : 4.4) * zoom;
    let fov = portrait ? 70 : 60;
    let ahead = 5;
    const cp = race.course.checkpoints[r.cp];
    const respawning = r.state === "respawn" && r.stateTime > 0.5 && cp;
    const px = respawning ? cp.spawns[0].x : r.x;
    const py = respawning ? cp.y : r.y;
    const pz = respawning ? -cp.z : -r.z;
    if (r.climbing) {
      height += 1.2;
      ahead = 3;
    }
    if (r.dash > 0 || r.boost > 0) fov += 6;
    if (r.vehicle) {
      // Pull back while driving: there is less time to react.
      dist += 1.6;
      height += 0.7;
      ahead = 8;
    }
    let k = 1 - Math.exp(-dt * 5);
    if (view.camMode === "intro") {
      const t = Math.min(1, view.camTime / 3);
      const e = t * t * (3 - 2 * t);
      dist *= 1 + (1 - e) * 1.6;
      height *= 1 + (1 - e) * 2.6;
      k = 1 - Math.exp(-dt * 8);
    }
    if (view.camMode === "finish" || view.camMode === "orbit") {
      const a = view.camTime * 0.45;
      desired.set(px + Math.sin(a) * 6.5, py + 2.6, pz + Math.cos(a) * 6.5);
      look.set(px, py + 0.9, pz);
      k = 1 - Math.exp(-dt * 3);
    } else if (view.camMode === "demo") {
      const a = Math.sin(view.camTime * 0.15) * 0.6;
      desired.set(px + Math.sin(a) * 9 - 3, py + 4.5, pz + Math.cos(a) * 9);
      look.set(px, py + 1, pz - 4);
      k = 1 - Math.exp(-dt * 2);
    } else if (view.camMode === "front") {
      // Showcase: look at the lineup from the front, the chosen animal near the top of the screen.
      const sway = settings.reducedMotion ? 0 : Math.sin(view.camTime * 0.4) * 0.6;
      // Looking toward +z (three), screen-right is -x: aim right of the animal so it sits on the left.
      const side = portrait ? 0 : 2.2;
      desired.set(px - side + sway, py + 1.7, pz - (portrait ? 7.5 : 6));
      look.set(px - side, py + (portrait ? -2.4 : 0.7), pz);
      k = 1 - Math.exp(-dt * 4);
    } else if (view.camMode === "arena") {
      desired.set(px * 0.5, 16, -race.course.center + 20);
      look.set(px * 0.3, 0, -race.course.center + 1);
      k = 1 - Math.exp(-dt * 3);
    } else {
      // Behind and above, always looking down the course (+z in the simulation).
      desired.set(px * 0.85, py + height, pz + dist);
      look.set(px * 0.92, py + 1.2, pz - ahead);
    }
    view.camPos.lerp(desired, k);
    view.camLook.lerp(look, Math.min(1, k * 1.4));
    camera.position.copy(view.camPos);
    camera.lookAt(view.camLook);
    view.fov += (fov - view.fov) * Math.min(1, dt * 4);
    if (Math.abs(camera.fov - view.fov) > 0.05) {
      camera.fov = view.fov;
      camera.updateProjectionMatrix();
    }
  }

  window.addEventListener("resize", resize);
  resize();

  return {
    renderer,
    scene,
    camera,
    setRace,
    update,
    resize,
    setCamera(mode) {
      view.camMode = mode;
      view.camTime = 0;
    },
    setFocus(index) {
      view.focus = index;
    },
    get focus() {
      return view.focus;
    },
    view,
  };
}

// Gradient sky dome that follows the camera.
function createSky() {
  const uniforms = { top: { value: new THREE.Color("#5ab8ff") }, bottom: { value: new THREE.Color("#d9f3ff") } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: "varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 bottom; varying vec3 vPos; void main(){ float h = clamp(normalize(vPos).y * 1.4 + 0.25, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, h), 1.0); }",
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return {
    mesh,
    setColors(top, bottom) {
      uniforms.top.value.set(top);
      uniforms.bottom.value.set(bottom);
    },
  };
}
