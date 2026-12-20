import * as THREE from "three";
import { racers } from "../data/racers.js";
import { createTrackMesh } from "./track-mesh.js";
import { createDecor } from "./decor.js";
import { createKartModel, updateKartModel } from "./kart-model.js";
import { createCamera } from "./camera.js";
import { createEffects } from "./effects.js";
import { canvasTexture } from "./textures.js";
import { disposeTree } from "./primitives.js";
import { createRaceFeatures } from "./race-features.js";

// Studio sky for the toy paint only. The track retains its own lighting.
function kartEnvironment(renderer) {
  const studio = new THREE.Scene();
  const map = canvasTexture(128, 64, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#598dde");
    sky.addColorStop(0.48, "#efffff");
    sky.addColorStop(0.56, "#645773");
    sky.addColorStop(1, "#d6aa99");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 12),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide }));
  studio.add(dome);
  for (const x of [-6, 6]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.4),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 16, 16) }));
    panel.position.set(x, 6, x * 0.7);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(studio, 0, 0.1, 50, { size: 64 });
  generator.dispose();
  disposeTree(studio);
  return target.texture;
}

export function createRenderer(canvas, track, quality = "normal") {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== "low", alpha: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor("#9bd9ed", 0);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#b9eaff", 230, 1000);
  const skyMaterial = new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 16), skyMaterial);
  scene.add(sky);
  // Sky gradient and fog follow the course theme.
  function applyTheme(theme = {}) {
    const [top, middle, bottom] = theme.sky || ["#0879f5", "#37b5ff", "#bcf0ff"];
    skyMaterial.map?.dispose();
    skyMaterial.map = canvasTexture(8, 256, (ctx) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, 256);
      gradient.addColorStop(0, top);
      gradient.addColorStop(0.6, middle);
      gradient.addColorStop(1, bottom);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 8, 256);
    });
    skyMaterial.needsUpdate = true;
    scene.fog.color.set(theme.fog || "#b9eaff");
  }
  scene.add(new THREE.HemisphereLight("#ffffff", "#c2deef", 2.1));
  const sun = new THREE.DirectionalLight("#fff7e6", 2.4);
  sun.position.set(-100, 180, 80);
  scene.add(sun);
  scene.add(sun.target);
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 250 });
  sun.shadow.bias = -0.001;
  // Everything that belongs to one course lives in `world` and is rebuilt on course change.
  let world = null;
  let course = null;
  let features = null;
  function buildWorld(next) {
    if (world) {
      scene.remove(world);
      disposeTree(world);
    }
    track = next;
    world = new THREE.Group();
    scene.add(world);
    applyTheme(next.theme);
    course = createTrackMesh(world, next);
    createDecor(world, next);
    features = createRaceFeatures(world, next, reduced);
  }
  buildWorld(track);
  let reflections;
  function lightKart(model) {
    const low = quality === "low";
    if (!low) reflections ??= kartEnvironment(renderer);
    model.root.traverse(obj => {
      if (obj.name === "outline") obj.visible = !low;
      if (!obj.material?.isMeshPhysicalMaterial) return;
      obj.material.envMap = low ? null : reflections;
      obj.material.clearcoat = low ? 0 : 0.72;
      obj.material.needsUpdate = true;
    });
  }
  const models = racers.map((racer, id) => {
    const model = createKartModel(racer, id, racer.look || {});
    scene.add(model.root);
    return model;
  });
  // The player's kart follows the shop choice; the ghost is a see-through copy.
  let lookKey = "";
  let ghost = null;
  function setPlayerLook(look = {}) {
    const key = JSON.stringify(look);
    if (key === lookKey) return;
    lookKey = key;
    for (const old of [models[0], ghost]) {
      if (!old) continue;
      scene.remove(old.root);
      disposeTree(old.root);
    }
    models[0] = createKartModel(racers[0], 0, look);
    lightKart(models[0]);
    scene.add(models[0].root);
    ghost = createKartModel(racers[0], 0, look);
    ghost.root.traverse((child) => {
      if (!child.material) return;
      child.material = child.material.clone();
      Object.assign(child.material, { transparent: true, opacity: 0.38, depthWrite: false });
      child.castShadow = false;
    });
    ghost.shadow.visible = false;
    ghost.root.visible = false;
    lightKart(ghost);
    scene.add(ghost.root);
  }
  setPlayerLook({});
  const effects = createEffects(scene, reduced);
  const follow = createCamera();
  let width = 0;
  let height = 0;

  function setQuality(value) {
    quality = value;
    models.forEach(lightKart);
    lightKart(ghost);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, value === "low" ? 1 : value === "high" ? 1.5 : 1.25));
    renderer.shadowMap.enabled = value === "high";
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = value === "high";
  }
  setQuality(quality);
  return {
    reduced,
    setQuality,
    setPlayerLook,
    setTrack(next) {
      if (next !== track) buildWorld(next);
    },
    reset(race) {
      follow.reset();
      effects.reset(race?.eventSeq || 0);
    },
    render(race, dt, options = {}) {
      const rect = canvas.getBoundingClientRect();
      if (width !== rect.width || height !== rect.height) {
        width = rect.width;
        height = rect.height;
        renderer.setSize(width, height, false);
        follow.camera.aspect = width / height;
        follow.camera.updateProjectionMatrix();
      }
      const player = race.karts[0];
      features.update(race);
      // Seconds into the player's winning run (null while still racing).
      const victory = player.finishTime !== null && !options.demo && !options.garage
        ? Math.max(0, race.time - player.finishTime)
        : null;
      const visible = race.karts.filter((kart) => {
        if (kart.id === 0 || options.demo || victory !== null) return true;
        const dx = kart.x - player.x;
        const dz = kart.z - player.z;
        const forward = dx * Math.sin(player.yaw) + dz * Math.cos(player.yaw);
        const side = dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw);
        // Hide close trailing models that would fill the follow camera.
        return !(forward < -2 && forward > -18 && Math.abs(side) < 7);
      });
      models.forEach((model, id) => {
        const kart = race.karts[id];
        model.root.visible = Boolean(kart) && visible.includes(kart);
        if (kart) updateKartModel(model, kart, race.clock, reduced);
      });
      for (const { group, coin } of course.coins) {
        group.visible = !player.pickups.has(coin);
        group.rotation.y = race.clock * 1.8;
      }
      effects.update({ ...race, karts: visible, events: race.events.filter((event) => event.kart < 0 || visible.some((kart) => kart.id === event.kart)) }, Math.min(dt, 0.05));
      if (ghost) {
        ghost.root.visible = Boolean(options.ghost);
        if (options.ghost) {
          const pose = options.ghost;
          updateKartModel(ghost, { ...pose, id: 0, speed: 24, steer: 0, drift: 0, hop: 0, airborne: pose.balloon, balloon: pose.balloon, vy: 0, stun: 0 }, race.clock, reduced);
        }
      }
      follow.update(player, track, dt, { ...options, reduced, victory, portrait: width < height });
      if (options.garage) {
        // Shop view: slowly orbit the player's kart, shifted right of the shop panel.
        const angle = race.clock * 0.45;
        const camera = follow.camera;
        const portrait = width < height;
        const distance = portrait ? 13 : 9.5;
        const fx = -Math.sin(angle);
        const fz = -Math.cos(angle);
        const shift = portrait ? 0 : 2.6;
        camera.position.set(player.x - fx * distance, player.y + 3.4, player.z - fz * distance);
        // Looking left of the kart puts it in the right half of the screen.
        camera.lookAt(player.x + fz * shift, player.y + (portrait ? -1.2 : 1.6), player.z - fx * shift);
      }
      sky.position.copy(follow.camera.position);
      if (quality === "high") {
        sun.target.position.set(player.x, player.y, player.z);
        sun.position.set(player.x - 70, player.y + 150, player.z + 70);
      }
      renderer.render(scene, follow.camera);
    },
  };
}
