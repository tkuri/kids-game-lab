import { roadAt } from "../sim/track.js";
import * as THREE from "three";
import { seededRandom } from "../sim/rng.js";
import { canvasTexture } from "./textures.js";
import { mesh } from "./primitives.js";

export function createEffects(scene, reduced) {
  const random = seededRandom(73);
  const capacity = reduced ? 100 : 420;
  const positions = new Float32Array(capacity * 3);
  const smokePositions = new Float32Array(capacity * 3);
  const colors = new Float32Array(capacity * 3);
  const particles = Array.from({ length: capacity }, () => ({ life: 0 }));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const glow = canvasTexture(32, 32, (ctx) => {
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, "#ffffffff");
    gradient.addColorStop(0.3, "#ffffffbd");
    gradient.addColorStop(1, "#ffffff00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
  });
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.25, map: glow, transparent: true, depthWrite: false, vertexColors: true,
    blending: THREE.AdditiveBlending,
  }));
  points.frustumCulled = false;
  scene.add(points);
  const puffs = canvasTexture(64, 64, ctx => {
    for (const [x, y, radius] of [[22, 33, 22], [41, 39, 22], [35, 23, 21], [25, 47, 15]]) {
      const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, "#ffffff");
      light.addColorStop(0.65, "#ffffffbb");
      light.addColorStop(1, "#ffffff00");
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, 64, 64);
    }
  });
  const smokeColors = new Float32Array(capacity * 4);
  const smokeGeometry = new THREE.BufferGeometry();
  smokeGeometry.setAttribute("position", new THREE.BufferAttribute(smokePositions, 3));
  smokeGeometry.setAttribute("color", new THREE.BufferAttribute(smokeColors, 4));
  const smoke = new THREE.Points(smokeGeometry, new THREE.PointsMaterial({
    size: 1.85, vertexColors: true, map: puffs, transparent: true, opacity: 0.52, depthWrite: false,
  }));
  smoke.frustumCulled = false;
  scene.add(smoke);
  const flames = Array.from({ length: 8 }, () => {
    const flame = new THREE.Group();
    scene.add(flame);
    for (const core of [false, true]) {
      const surface = new THREE.MeshBasicMaterial({
        color: core ? "#a6faff" : "#ff8b1a", transparent: true, opacity: core ? 0.94 : 0.51, depthWrite: false,
      });
      const profile = [[0, -1], [0.78, -0.83], [1, -0.55], [0.8, -0.14], [0.35, 0.54], [0, 1]];
      const shape = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 10);
      const jet = mesh(flame, shape, surface, 0, core ? -0.33 : 0);
      const radius = core ? 0.25 : 0.42;
      jet.scale.set(radius, core ? 0.9 : 1.31, radius);
      jet.renderOrder = core ? 2 : 1;
    }
    flame.visible = false;
    return flame;
  });
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.18, 0.36), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), reduced ? 25 : 160);
  scene.add(confetti);
  confetti.visible = false;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let cursor = 0;
  let lastEvent = 0;

  function spawn(kart, tint, burst = false, dust = false) {
    const particle = particles[cursor++ % capacity];
    const side = random() > 0.5 ? 1 : -1;
    Object.assign(particle, {
      x: kart.x - Math.sin(kart.yaw) + Math.cos(kart.yaw) * side,
      y: kart.y + (burst ? 1.4 : 0.35),
      z: kart.z - Math.cos(kart.yaw) - Math.sin(kart.yaw) * side,
      vx: (random() - 0.5) * (burst ? 12 : 5),
      vy: 1 + random() * (burst ? 9 : 2),
      vz: (random() - 0.5) * (burst ? 12 : 5),
      life: 0.35 + random() * 0.35,
      smoke: dust || (!burst && kart.drift && random() < 0.42),
      dust,
      tint: new THREE.Color(tint),
    });
  }

  return {
    update(race, dt) {
      if (dt <= 0) return;
      for (const event of race.events) {
        if (event.seq <= lastEvent) continue;
        const kart = race.karts.find((actor) => actor.id === event.kart);
        if (kart && ["coin", "ring", "miniturbo", "trick", "correct", "item_hit", "item_box", "shield_block", "item_use"].includes(event.type)) {
          for (let i = 0; i < (reduced ? 4 : 16); i++) spawn(kart, event.type === "coin" ? "#ffdc54" : "#c2faff", true);
        }
      }
      lastEvent = race.eventSeq;
      flames.forEach((flame) => {
        flame.visible = false;
      });
      race.karts.forEach((kart) => {
        const flame = flames[kart.id];
        flame.visible = kart.boost > 0 && kart.finishTime === null;
        flame.position.set(kart.x - Math.sin(kart.yaw) * 2, kart.y + 0.7, kart.z - Math.cos(kart.yaw) * 2);
        flame.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-Math.sin(kart.yaw), 0, -Math.cos(kart.yaw)));
        flame.scale.y = reduced ? 1 : 0.8 + Math.sin(race.clock * 40) * 0.15;
        if (!reduced && !kart.airborne && kart.speed > 14 && !kart.drift && random() < 0.22) {
          const road = roadAt(race.track, kart.s, kart.d, kart.x, kart.z);
          if (road.surface === "grass") spawn(kart, "#f9dfb4", false, true);
        }
        if (kart.drift) {
          const tint = ["#b6c7d0", "#48caff", "#ffb04b", "#ff77dc"][kart.driftTier];
          for (let j = 0; j < (reduced ? 1 : 3); j++) spawn(kart, tint);
        }
        if (kart.boost > 0 || kart.balloon) spawn(kart, "#d1faff");
      });
      particles.forEach((particle, i) => {
        particle.life = Math.max(0, particle.life - dt);
        if (particle.life > 0) {
          particle.x += particle.vx * dt;
          particle.y += particle.vy * dt;
          particle.z += particle.vz * dt;
          particle.vy -= dt * 7;
          positions.set([particle.x, particle.y, particle.z], i * 3);
          if (particle.smoke) {
            if (particle.dust) color.copy(particle.tint);
            else color.set("#fffaff");
            smokeColors.set([color.r, color.g, color.b, Math.min(1, particle.life * 2.4)], i * 4);
            smokePositions.set([particle.x, particle.y, particle.z], i * 3);
            positions[i * 3 + 1] = -1000;
          } else smokePositions[i * 3 + 1] = -1000;
          color.copy(particle.tint).multiplyScalar(Math.min(1, particle.life * 3));
          colors.set([color.r, color.g, color.b], i * 3);
        } else {
          positions[i * 3 + 1] = -1000;
          smokePositions[i * 3 + 1] = -1000;
        }
      });
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
      smokeGeometry.attributes.color.needsUpdate = true;
      smokeGeometry.attributes.position.needsUpdate = true;
      const player = race.karts[0];
      confetti.visible = player.finishTime !== null;
      if (confetti.visible) {
        for (let i = 0; i < confetti.count; i++) {
          const t = (race.clock * 0.7 + i * 0.173) % 1;
          dummy.position.set(player.x + Math.sin(i * 9.3) * 10, player.y + 1 + (1 - t) * 13, player.z + Math.cos(i * 3.7) * 10);
          dummy.rotation.set(i + race.clock, i * 2, race.clock * 2);
          dummy.updateMatrix();
          confetti.setMatrixAt(i, dummy.matrix);
          confetti.setColorAt(i, color.set(["#ff807f", "#ffd85d", "#7cdfea", "#c8a3ee"][i % 4]));
        }
        confetti.instanceMatrix.needsUpdate = true;
        confetti.instanceColor.needsUpdate = true;
      }
    },
    reset(eventSeq = 0) {
      lastEvent = eventSeq;
      particles.forEach((particle) => {
        particle.life = 0;
      });
    },
  };
}
