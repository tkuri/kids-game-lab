// The 3D view: scene, camera work, racers, effects. Reads race state, never changes it.
import * as THREE from "three";
import { buildCourseView, updateCourseView, disposeCourseView } from "./course-mesh.js";
import { Batch } from "./animal-parts.js";
import { createAnimalModel, animateAnimal, setHat } from "./animal-model.js";
import { createEffects, TILE } from "./effects.js";
import { shadowTexture, ringTexture, textSprite, playerTagTexture, zzzTexture, dizzyTexture } from "./textures.js";
import { themeOf } from "./palette.js";
import { animalOf } from "../sim/animals.js";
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
  flat: ["ペチャッ！", "#ff9be0"],
  wings: ["はねが はえた！", "#ffffff"],
  ring: ["スイーッ！", "#ffe14a"],
  pin: ["ポコーン！", "#ffd23f"],
  bigBounce: ["びよーん！", "#ff9be0"],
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
  scene.add(sun, sun.target);
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const direction = new THREE.Vector3(-0.58, 1, 0.4).normalize();
  const across = direction.clone().cross(camera.up).normalize();
  const up = across.clone().cross(direction);
  const shadow = sun.shadow;
  Object.assign(shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 85 });
  shadow.camera.updateProjectionMatrix();
  shadow.normalBias = 0.035;
  shadow.bias = -0.00025;
  shadow.intensity = 0.78;

  function followSun(r) {
    if (!sun.castShadow) return;
    const target = sun.target.position.set(r.x, r.y, -r.z - 3);
    const step = 32 / shadow.mapSize.x;
    for (const axis of [across, up]) {
      const distance = target.dot(axis);
      target.addScaledVector(axis, Math.round(distance / step) * step - distance);
    }
    sun.position.copy(target).addScaledVector(direction, 42);
  }

  function cast(root) {
    root.traverse((o) => {
      if (o.isMesh && !o.material.transparent && o.material.opacity === 1) o.castShadow = true;
    });
  }
  const sky = createSky();
  scene.add(sky.mesh);
  const podium = new THREE.Group();
  for (const [radius, height, y, color] of [
    [1.09, .24, .12, "#a96439"], [1.1, .06, .23, "#ffd76a"], [1.13, .13, .315, "#87d83a"],
  ]) {
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 48),
      new THREE.MeshLambertMaterial({ color }));
    tier.position.y = y;
    tier.receiveShadow = true;
    podium.add(tier);
  }
  const meadow = new Batch();
  for (let i = 0; i < 39; i++) {
    const a = i * 2.4;
    const x = Math.cos(a) * (.84 + .2 * Math.sin(i * 4));
    const z = Math.sin(a) * (.84 + .2 * Math.sin(i * 4));
    meadow.oval(i % 2 ? "#a5ef3f" : "#68bd2f", [x, .38, z], [.075, .006, .02], [0, a, 0]);
    if (i % 6) continue;
    for (let j = 0; j < 5; j++) {
      meadow.oval("#fffae0", [x + .042 * Math.cos(j * 1.257), .39, z + .042 * Math.sin(j * 1.257)], [.03, .013, .03]);
    }
    meadow.oval("#ffb812", [x, .403, z], [.029, .016, .029]);
  }
  podium.add(new THREE.Mesh(meadow.finish(), new THREE.MeshLambertMaterial({ vertexColors: true })));
  scene.add(podium);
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
    const material = new THREE.MeshBasicMaterial({
      color: "#d099ff", transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: .8,
    });
    material.onBeforeCompile = shader => {
      shader.vertexShader = "varying float ribbonY;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\n ribbonY = uv.y;"
      );
      shader.fragmentShader = "varying float ribbonY;\n" + shader.fragmentShader.replace(
        "#include <color_fragment>", `
          #include <color_fragment>
          float glint = smoothstep(.24, .48, abs(ribbonY - .5));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .89, 1.), glint);
        `
      );
    };
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .027, 6, 40), material);
    ring.rotation.x = Math.PI / 2;
    ring.visible = false;
    scene.add(ring);
    view.rings.push({ circle: ring.geometry, mesh: ring, life: 0, radius: 1 });
  }
  const ribbonGeometry = new THREE.CylinderGeometry(1, 1, .25, 72, 1, true);
  const edge = ribbonGeometry.attributes.position;
  for (let i = 0; i < edge.count; i++) {
    const a = Math.atan2(edge.getZ(i), edge.getX(i));
    edge.setY(i, edge.getY(i) + .21 * Math.sin(a * 7));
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
    for (const item of view.words) {
      item.life = 0;
      item.sprite.visible = false;
    }
    for (const ring of view.rings) {
      ring.life = 0;
      ring.mesh.visible = false;
    }
    view.snap = true;
    view.race = race;
    view.focus = 0;
    renderer.shadowMap.enabled = sun.castShadow = settings.quality !== "low";
    const size = settings.quality === "high" ? 2048 : 1024;
    if (shadow.map && shadow.mapSize.x !== size) {
      shadow.map.dispose();
      shadow.map = null;
    }
    shadow.mapSize.set(size, size);
    view.course = buildCourseView(race.course, race.world, settings.quality);
    scene.add(view.course.group);
    const theme = themeOf(race.course.theme);
    view.mood = 0;
    view.day = { top: new THREE.Color(theme.skyTop), bottom: new THREE.Color(theme.skyBottom) };
    scene.fog = new THREE.Fog(theme.fog, 70, 260);
    applyMood();
    hemi.groundColor.set("#c9bcf5");
    hemi.color.set("#fffaff");
    sun.color.set(theme.sun);
    view.racers = race.racers.map((r) => createRacerView(r));
    const p = race.racers[0];
    view.camPos.set(p.x, p.y + 14, -p.z + 22);
    view.camLook.set(p.x, p.y + 1, -p.z - 6);
    view.camTime = 0;
  }

  // Underground the sky and the lamps dim, so the crystals glow. `mood` goes from 0 (day) to 1 (cave).
  const CAVE = { top: new THREE.Color("#171235"), bottom: new THREE.Color("#3a3170") };

  function applyMood() {
    const t = view.mood;
    const tone = (key) => new THREE.Color().lerpColors(view.day[key], CAVE[key], t);
    sky.setColors(tone("top"), tone("bottom"), t, view.race.course.theme);
    scene.fog.color.copy(tone("bottom"));
    scene.fog.near = (view.race.course.theme === "jungle" ? 20 : 38) - t * 10;
    scene.fog.far = (view.race.course.theme === "jungle" ? 148 : 168) - t * 60;
    camera.far = scene.fog.far + 6;
    camera.updateProjectionMatrix();
    hemi.intensity = 2.02 - t * 0.92;
    sun.intensity = 1.92 - t * 1.42;
  }

  function updateMood(dt) {
    const cave = view.race.course.cave;
    if (!cave) return;
    const z = (view.race.racers[view.focus] || view.race.racers[0]).z;
    const target = z > cave.z0 - 4 && z < cave.z1 - 2 ? 1 : 0;
    if (Math.abs(target - view.mood) < 0.002) return;
    if (view.camTime === dt) view.mood = target;
    view.mood += (target - view.mood) * (1 - Math.exp(-dt * 2.5));
    applyMood();
  }

  function createRacerView(r) {
    const group = new THREE.Group();
    const model = createAnimalModel(animalOf(r.animal).id, r.look);
    cast(model.root);
    group.add(model.root);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.material.opacity = sun.castShadow ? 0.54 : 1;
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
    tag.renderOrder = r.isPlayer ? 20 : 9;
    tag.material.depthWrite = false;
    const zzz = new THREE.Sprite(new THREE.SpriteMaterial({ map: zzzTexture(), transparent: true, depthTest: false }));
    zzz.scale.set(1.2, 1.2, 1);
    zzz.visible = false;
    const dizzy = new THREE.Sprite(new THREE.SpriteMaterial({ map: dizzyTexture(), transparent: true }));
    dizzy.scale.set(1.1, 0.55, 1);
    dizzy.visible = false;
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(.91, 24, 16), new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec3 normalEye, toEye;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.);
          normalEye = normalMatrix * normal;
          toEye = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 normalEye, toEye;
        void main() {
          vec3 n = normalize(normalEye);
          float rim = pow(1. - max(0., dot(n, normalize(toEye))), 2.);
          float shine = smoothstep(.982, .997, dot(n, normalize(vec3(-.4, .6, .65))));
          vec3 tint = mix(vec3(.25,.89,1.), vec3(1.,.54,.9), .5 + .5*sin(n.y*6.));
          gl_FragColor = vec4(tint + rim + shine, .035 + .95*rim + shine);
          #include <colorspace_fragment>
        }`,
    }));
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
    return { r, gear, group, model, shadow, ring, tag, zzz, dizzy, bubble, starGlow, balloon, animal: r.animal, coat: r.look?.color, hat: r.look?.hat };
  }

  function removeRacerView(rv) {
    scene.remove(rv.group, rv.shadow, rv.ring, rv.tag, rv.zzz, rv.dizzy);
    // The animal meshes and gear geometries are cached independently.
    rv.group.remove(rv.model.root);
    rv.group.traverse((o) => o.material?.dispose());
    for (const o of [rv.bubble, rv.starGlow, ...rv.balloon.children, rv.shadow, rv.ring]) o.geometry.dispose();
    rv.tag.material.map.dispose();
    for (const o of [rv.shadow, rv.ring, rv.tag, rv.zzz, rv.dizzy]) o.material.dispose();
  }

  // Swap the model when an animal changes (change race, plaza gates, shop colors).
  function refreshModel(rv) {
    rv.group.remove(rv.model.root);
    rv.model = createAnimalModel(animalOf(rv.r.animal).id, rv.r.look);
    cast(rv.model.root);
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
    const w = view.words.find(item => item.life > 0 && item.id === id)
      || view.words.find(item => item.life <= 0) || view.words[0];
    w.id = id;
    w.x = x;
    w.z = -z;
    w.y = y + (id === 0 && view.race.playerName ? 3.12 : 2.77);
    w.sprite.material.rotation = id % 2 ? -.115 : .095;
    if (!w.sprite.material.map) w.sprite.material.needsUpdate = true;
    w.sprite.material.map = wordTexture(key);
    w.sprite.material.depthWrite = false;
    w.sprite.position.set(x, w.y, -z);
    w.sprite.visible = true;
    w.life = 1.1;
  }

  function waveRing(x, y, z, radius, color, landing = false) {
    let ring = view.rings.find(item => item.life <= 0);
    if (!ring && landing) return;
    ring ??= view.rings[0];
    ring.mesh.geometry = landing ? ring.circle : ribbonGeometry;
    ring.mesh.rotation.x = landing ? Math.PI / 2 : 0;
    ring.mesh.position.set(x, y + (landing ? .052 : .55), -z);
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
          if (!reduced && e.impact < -5) waveRing(x, y, r.z, 1.56, "#ffeda2", true);
          if ((e.impact || 0) < -9) puffs(x, y, z, 8, "#f5ead8", 0.9);
          break;
        case "bounce":
          ringOf(x, y, z, 10, TILE.star, "#ff9be0", 4);
          break;
        case "bigBounce":
          ringOf(x, y, z, 14, TILE.star, "#ffe14a", 5);
          word("bigBounce", r.x, r.y, r.z, e.id);
          break;
        case "flap":
          puffs(x, y + 0.3, z, 4, "#ffffff", 0.9);
          break;
        case "ring":
        case "pin":
          ringOf(x, y + 0.6, z, reduced ? 3 : 8, TILE.star, "#ffe14a", 4);
          word(e.type, r.x, r.y, r.z, e.id);
          break;
        case "move":
          if (e.move !== "fly") break;
          ringOf(x, y + 0.6, z, reduced ? 4 : 12, TILE.star, "#ffffff", 4);
          word("wings", r.x, r.y, r.z, e.id);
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
          ringOf(x, y, z, reduced ? 3 : 10, TILE.bubble, "#efceff", 6);
          ringOf(x, y, z, reduced ? 2 : 7, TILE.z, "#bf7bff", 4);
          word(e.type, r.x, r.y, r.z, e.id);
          break;
        case "hit":
          ringOf(x, y + 0.6, z, reduced ? 4 : 10, TILE.star, "#ffe14a", 4);
          word(e.hazard === "mallet" ? "flat" : "hit", r.x, r.y, r.z, e.id);
          break;
        case "fall":
          ringOf(e.x, Math.max(e.y, -2.6), -e.z, reduced ? 5 : 18, TILE.drop, "#8ceaff", 3);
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
    effects.burst(settings.reducedMotion ? 3 : n, { x, y: y + .17, z }, 0.6, () => ({
      vx: (Math.random() - 0.5) * speed * 3,
      vy: .37 + Math.random() * speed * 1.2,
      vz: (Math.random() - 0.5) * speed * 3,
      color,
      size: .25 + Math.random() * .21,
      grow: .56,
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
    if (settings.reducedMotion) n = Math.min(12, n);
    const palette = ["#ff6fae", "#ffd23f", "#4ad0ff", "#3cc47a", "#b26bff", "#ff7a59", "#ffffff"];
    for (let i = 0; i < n; i++) {
      effects.spawn({ x: x + (Math.random() - 0.5) * 12, y: y + Math.random() * 4, z: z + (Math.random() - 0.5) * 6, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 5, vz: (Math.random() - 0.5) * 4, g: 3, drag: 0.8, color: palette[i % palette.length], size: 0.35, life: 2.5, tile: i % 3 ? TILE.square : TILE.star });
    }
  }

  // --- Per-frame update ---------------------------------------------------------

  const landed = new Map();
  const jumped = new Set();
  function update(dt, events = []) {
    const race = view.race;
    if (!race) return;
    view.time += dt;
    view.camTime += dt;
    updateCamera(dt);
    camera.updateMatrixWorld();
    handleEvents(events);
    landed.clear();
    jumped.clear();
    for (const e of events) {
      if (e.type === "land") landed.set(e.id, e.impact);
      if (e.type === "jump" || e.type === "airJump" || e.type === "superJump") jumped.add(e.id);
    }
    updateEventView(view.course, race, race.racers[view.focus]);
    updateMood(dt);
    for (const rv of view.racers) updateRacer(rv, dt, landed.has(rv.r.index), landed.get(rv.r.index), jumped.has(rv.r.index));
    layoutTags();
    updateWords(dt);
    effects.update(dt);

    sky.mesh.position.copy(camera.position);
    followSun(race.racers[view.focus] || race.racers[0]);
    updateCourseView(view.course, race.world, view.time, settings.reducedMotion, camera,
      race.racers[view.focus] || race.racers[0], view.camMode === "demo");
    view.course.syncEvents(camera);
    renderer.render(scene, camera);
  }

  function updateRacer(rv, dt, landed, impact, jumped) {
    const r = rv.r;
    if (rv.animal !== r.animal || rv.coat !== r.look?.color) refreshModel(rv);
    if (rv.hat !== r.look?.hat) {
      setHat(rv.model, r.look?.hat);
      rv.hat = r.look?.hat;
    }
    if (view.camMode === "front" && r.index !== view.focus) {
      rv.group.visible = rv.shadow.visible = false;
      return;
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
    // Pressed flat by a mallet for a moment, then springing back.
    if (r.flat > 0) rv.group.scale.set(1.35, r.flat < 0.25 ? 1 - r.flat * 2.6 : 0.35, 1.35);
    const still = settings.reducedMotion && (view.camMode === "demo" || view.camMode === "front");
    animateAnimal(rv.model, r, still ? 0 : dt, still ? 0 : view.time, { landed, impact, jumped, dance: r.look?.dance });
    updateGear(rv.gear, rv.model, r, view.race, view.time, dt, settings.reducedMotion);
    // Leaning on the tightrope.
    if (r.onRope) rv.group.rotation.z = -r.balance * 0.75;
    rv.bubble.visible = r.barrier || r.shield > 0.2;
    rv.starGlow.visible = r.star > 0;
    rv.starGlow.material.color.setHSL(settings.reducedMotion ? .14 : (view.time * 1.5) % 1, 0.9, 0.6);
    rv.balloon.visible = r.balloon > 0;
    const speed = Math.hypot(r.vx, r.vz);
    if (!settings.reducedMotion && r.star > 0 && Math.random() < 0.5) {
      effects.spawn({ x: r.x, y: r.y + 0.6, z: -r.z, vx: (Math.random() - 0.5) * 3, vy: 2, vz: (Math.random() - 0.5) * 3, color: ["#ffe14a", "#ff6fae", "#4ad0ff"][Math.floor(Math.random() * 3)], size: 0.5, life: 0.5, tile: TILE.star, g: 3 });
    }
    if (!settings.reducedMotion && (r.dash > 0 || r.boost > 0)) {
      effects.spawn({
        x: r.x + (Math.random() < .5 ? -.44 : .44), y: r.y + .24 + Math.random() * .48, z: -r.z + .68,
        vx: -r.vx * .1, vz: r.vz * .24, color: r.dash > 0 ? "#bfe9ff" : "#ffed83",
        size: 1.35, grow: -1, life: .27, tile: TILE.ray,
      });
    }
    if (!settings.reducedMotion && r.look?.trail && r.look.trail !== "none" && speed > 2 && Math.random() < 0.5) trail(r);
    if (r.grounded && speed > 6 && Math.random() < 0.15 && !settings.reducedMotion) {
      effects.spawn({ x: r.x, y: r.y + 0.1, z: -r.z + 0.3, vx: 0, vy: 0.6, vz: 0, color: "#f5ead8", size: .29, grow: .61, life: .4, tile: TILE.puff });
    }
    // Shadow on the ground below: the key cue for judging jumps.
    const ground = groundAt(view.race.world, r.x, r.z, r.y + 0.3);
    const onHidden = Boolean(ground.solid?.hidden);
    const gy = view.camMode === "front" ? r.y : ground.y > -50 ? ground.y : -60;
    const height = r.y - gy;
    rv.shadow.visible = !hidden && gy > -50 && height < 30 && r.state !== "eaten" && !onHidden;
    rv.shadow.position.set(r.x, gy + 0.04, -r.z);
    rv.shadow.scale.setScalar(Math.max(0.4, 1 - height * 0.08) * (r.isPlayer ? 1.1 : 1));
    rv.ring.visible = r.isPlayer && !hidden && height > 1.4 && gy > -50 && !onHidden;
    rv.ring.position.set(r.x, gy + 0.06, -r.z);
    const camDist = camera.position.distanceTo(rv.group.position);
    // Tiny facial details are fully occluded from directly behind a running animal.
    const back = view.camMode === "follow" && r.state === "run" && !r.vehicle
      && !r.move && !r.climbing && Math.cos(r.yaw) > .9 && Math.abs(camera.position.x - r.x) < camDist * .28
      && camera.position.z + r.z > camDist * .8;
    rv.model.mouth.visible = !back;
    for (let i = 0; i < 2; i++) {
      rv.model.cheeks[i].visible = !back;
      rv.model.brows[i].visible = !back;
      if (back) rv.model.eyes[i].visible = rv.model.lids[i].visible = false;
    }
    // Rivals right in front of the lens would block the view: hide them for a moment.
    if (!r.isPlayer && view.race.racers[view.focus] !== r && camDist < 2.6) rv.group.visible = false;
    rv.distance = r.isPlayer ? -1 : camDist;
    rv.tag.visible = view.camMode !== "demo" && view.camMode !== "front"
      && (r.isPlayer || (!hidden && r.state !== "eaten" && camDist > 3 && camDist < 45));
    rv.tag.position.set(r.x, r.y + (r.vehicle ? 2.6 : 2.05), -r.z);
    rv.zzz.visible = r.state === "sleep";
    rv.zzz.position.set(r.x + 0.4, r.y + 1.6 + (settings.reducedMotion ? 0 : Math.sin(view.time * 3) * .1), -r.z);
    rv.dizzy.visible = r.state === "stun" && !hidden;
    rv.dizzy.position.set(r.x, r.y + 1.5, -r.z);
    rv.dizzy.material.rotation = settings.reducedMotion ? 0 : view.time * 4;
  }

  function trail(r) {
    const kind = r.look.trail;
    const tile = kind === "hearts" ? TILE.heart : kind === "stars" ? TILE.star : kind === "bubbles" ? TILE.bubble : TILE.puff;
    const rainbow = ["#ff5a5a", "#ffb02e", "#ffe14a", "#3cc47a", "#4aa3ff", "#b26bff"];
    const color = kind === "rainbow" ? rainbow[Math.floor(view.time * 12) % 6] : kind === "hearts" ? "#ff7a9a" : kind === "bubbles" ? "#bfe9ff" : "#ffe14a";
    effects.spawn({ x: r.x, y: r.y + 0.3, z: -r.z + 0.4, vx: 0, vy: kind === "bubbles" ? 1.2 : 0.3, vz: 0, color, size: kind === "bubbles" ? 0.5 : 0.45, life: 0.6, tile });
  }

  const projected = new THREE.Vector3();
  const labels = [];
  const nearest = (a, b) => a.distance - b.distance;
  function layoutTags() {
    labels.length = 0;
    for (const rv of view.racers) {
      if (rv.tag.visible) labels.push(rv);
    }
    labels.sort(nearest);
    const scale = camera.projectionMatrix.elements[5] * view.height / 2;
    for (let i = 0; i < labels.length; i++) {
      const rv = labels[i];
      projected.copy(rv.tag.position).project(camera);
      rv.tx = projected.x * view.width / 2;
      rv.ty = projected.y * view.height / 2;
      rv.tw = rv.tag.scale.x * scale / 2;
      rv.th = rv.tag.scale.y * scale / 2;
      for (let j = 0; j < i; j++) {
        const near = labels[j];
        if (near.tag.visible && Math.abs(rv.tx - near.tx) < rv.tw + near.tw
            && Math.abs(rv.ty - near.ty) < rv.th + near.th) {
          rv.tag.visible = false;
          break;
        }
      }
    }
  }

  function updateWords(dt) {
    for (const w of view.words) {
      if (w.life <= 0) continue;
      w.life -= dt;
      const age = 1.1 - w.life;
      const bounce = settings.reducedMotion ? 0 : Math.sin(age * 15) * Math.exp(-age * 4);
      w.sprite.position.set(w.x, w.y + .55 * age + .38 * bounce, w.z);
      const depth = -projected.copy(w.sprite.position).applyMatrix4(camera.matrixWorldInverse).z;
      const px = Math.min(182, view.width * .35, view.height * .25);
      const limit = 2 * px * Math.max(.01, depth) / (view.height * camera.projectionMatrix.elements[5]);
      const width = Math.min(3 + bounce, limit);
      w.sprite.scale.set(width, width * .3125, 1);
      projected.copy(w.sprite.position).project(camera);
      // Keep close calls above the keyboard hints and below the progress strip.
      if (depth > camera.near && Math.abs(projected.y) < 1.05) {
        projected.y = THREE.MathUtils.clamp(projected.y, -.78, .68);
        w.sprite.position.copy(projected.unproject(camera));
      }
      w.sprite.material.opacity = Math.min(1, w.life * 3);
      if (w.life <= 0) w.sprite.visible = false;
    }
    for (const ring of view.rings) {
      if (ring.life <= 0) continue;
      ring.life -= dt;
      const t = 1 - ring.life / 0.7;
      const size = Math.max(.1, ring.radius * (settings.reducedMotion ? 1 : t));
      if (ring.mesh.geometry === ribbonGeometry) ring.mesh.scale.set(size, 1, size);
      else ring.mesh.scale.setScalar(size);
      ring.mesh.material.opacity = .92 * (1 - t * t);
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
    if (!settings.reducedMotion && (r.dash > 0 || r.boost > 0)) fov += 6;
    if (r.vehicle) {
      // Pull back while driving: there is less time to react.
      dist += 1.6;
      height += 0.7;
      ahead = 8;
    }
    if (r.move === "fly") {
      dist += 1.2;
      ahead = 7;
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
      fov = portrait ? 64 : 42;
      desired.set(px + 1.25, py + 1.32, pz - (portrait ? 5.15 : 4.2));
      look.set(px, py + .81, pz);
      k = 1;
    } else if (view.camMode === "front") {
      fov = portrait ? 64 : 38;
      desired.set(px, py + 1.54, pz - (portrait ? 5.5 : 3.85));
      look.set(px, py + .81, pz);
      podium.position.set(px, py - .38, pz);
      k = 1;
    } else if (view.camMode === "arena") {
      desired.set(px * 0.5, 16, -race.course.center + 20);
      look.set(px * 0.3, 0, -race.course.center + 1);
      k = 1 - Math.exp(-dt * 3);
    } else {
      // Behind and above, always looking down the course (+z in the simulation).
      desired.set(px * 0.85, py + height, pz + dist);
      look.set(px * 0.92, py + 1.2, pz - ahead);
    }
    podium.visible = view.camMode === "front";
    const demo = view.camMode === "demo";
    // Shift the lens instead of turning the animal away from the viewer.
    if (demo || podium.visible) {
      const x = portrait ? 0 : demo ? -.242 : .294;
      const y = portrait ? (demo ? .322 : .31) : 0;
      camera.setViewOffset(view.width, view.height, x * view.width, y * view.height, view.width, view.height);
    } else if (camera.view?.enabled) {
      camera.clearViewOffset();
    }
    if (view.snap) {
      view.fov = fov;
      k = 1;
      view.snap = false;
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
      view.snap = true;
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
  const uniforms = { daylight: { value: 1 }, rainbow: { value: 1 }, top: { value: new THREE.Color("#5ab8ff") }, bottom: { value: new THREE.Color("#d9f3ff") } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: "varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `
      uniform vec3 top, bottom;
      uniform float daylight, rainbow;
      varying vec3 vPos;
      void main() {
        vec3 ray = normalize(vPos);
        float h = clamp(ray.y * 2.7, 0., 1.);
        vec3 sky = mix(bottom, top, sqrt(h));
        vec2 delta = ray.xy - vec2(-.45,.24);
        float angle = atan(delta.y, delta.x);
        float glow = exp(-length(delta)*8.) * (.9 + .26*cos(angle*26.));
        float arc = length(ray.xy - vec2(.39,-.18));
        vec3 spectrum = .6 + .4*cos((arc-.49)*64. + vec3(0.,2.,4.));
        float band = 1.-smoothstep(.033,.042,abs(arc-.46));
        float fade = daylight * smoothstep(0.,.09,ray.y) * max(-ray.z,0.);
        sky = mix(sky,spectrum,band*rainbow*.58*fade);
        gl_FragColor = vec4(sky + glow*fade*vec3(1.5,1.25,.8),1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(64, 32, 16), material);
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return {
    mesh,
    setColors(top, bottom, mood, id) {
      uniforms.daylight.value = 1 - mood;
      uniforms.rainbow.value = ["meadow", "grand", "plaza", "sweets", "sky"].includes(id) ? 1 : 0;
      uniforms.top.value.set(top);
      uniforms.bottom.value.set(bottom);
    },
  };
}
