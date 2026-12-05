import * as THREE from "three";
import { racers } from "../data/racers.js";
import { createTrackMesh } from "./track-mesh.js";
import { createDecor } from "./decor.js";
import { createKartModel, updateKartModel } from "./kart-model.js";
import { createCamera } from "./camera.js";
import { createEffects } from "./effects.js";
import { canvasTexture } from "./textures.js";
import { createRaceFeatures } from "./race-features.js";

export function createRenderer(canvas, track, quality = "normal") {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== "low", alpha: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor("#9bd9ed", 0);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#b9eaff", 230, 1000);
  const skyTexture = canvasTexture(8, 256, (ctx) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    gradient.addColorStop(0, "#0879f5");
    gradient.addColorStop(0.6, "#37b5ff");
    gradient.addColorStop(1, "#bcf0ff");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 8, 256);
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 16), new THREE.MeshBasicMaterial({ map: skyTexture, side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
  scene.add(sky);
  scene.add(new THREE.HemisphereLight("#ffffff", "#c2deef", 2.1));
  const sun = new THREE.DirectionalLight("#fff7e6", 2.4);
  sun.position.set(-100, 180, 80);
  scene.add(sun);
  scene.add(sun.target);
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 250 });
  sun.shadow.bias = -0.001;
  const course = createTrackMesh(scene, track);
  createDecor(scene, track);
  const models = racers.map((racer, id) => {
    const model = createKartModel(racer, id);
    scene.add(model.root);
    return model;
  });
  const effects = createEffects(scene, reduced);
  const features = createRaceFeatures(scene, track, reduced);
  const follow = createCamera();
  let width = 0;
  let height = 0;

  function setQuality(value) {
    quality = value;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, value === "low" ? 1 : value === "high" ? 1.5 : 1.25));
    renderer.shadowMap.enabled = value === "high";
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    sun.castShadow = value === "high";
  }
  setQuality(quality);
  return {
    reduced,
    setQuality,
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
      const visible = race.karts.filter((kart) => {
        if (kart.id === 0 || options.demo) return true;
        if (kart.finishTime !== null && race.time - kart.finishTime > 2) return false;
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
        if (kart) {
          const roll = kart.id !== 0 && kart.finishTime !== null ? Math.max(0, race.time - kart.finishTime) * 8 : 0;
          const pose = roll ? { ...kart, x: kart.x + Math.sin(kart.yaw) * roll, z: kart.z + Math.cos(kart.yaw) * roll } : kart;
          updateKartModel(model, pose, race.clock, reduced);
        }
      });
      for (const { group, coin } of course.coins) {
        group.visible = !player.pickups.has(coin);
        group.rotation.y = race.clock * 1.8;
      }
      effects.update({ ...race, karts: visible, events: race.events.filter((event) => event.kart < 0 || visible.some((kart) => kart.id === event.kart)) }, Math.min(dt, 0.05));
      follow.update(player, track, dt, { ...options, reduced, portrait: width < height });
      sky.position.copy(follow.camera.position);
      if (quality === "high") {
        sun.target.position.set(player.x, player.y, player.z);
        sun.position.set(player.x - 70, player.y + 150, player.z + 70);
      }
      renderer.render(scene, follow.camera);
    },
  };
}
