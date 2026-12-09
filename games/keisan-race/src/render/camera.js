import * as THREE from "three";
import { sampleTrack } from "../sim/track.js";

const SWING_SECONDS = 1.6;

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(58, 1, 0.15, 1500);
  const position = new THREE.Vector3();
  const look = new THREE.Vector3();
  let reset = true;
  return {
    camera,
    reset() {
      reset = true;
    },
    update(kart, track, dt, { demo, reduced, view, portrait, victory = null }) {
      const forward = new THREE.Vector3(Math.sin(kart.yaw), 0, Math.cos(kart.yaw));
      const right = new THREE.Vector3(Math.cos(kart.yaw), 0, -Math.sin(kart.yaw));
      const origin = new THREE.Vector3(kart.x, kart.y, kart.z);
      const targetPosition = origin.clone();
      const targetLook = origin.clone();
      if (view === "fork-map") {
        const fork = track.forks[0];
        const park = sampleTrack(track, (fork.from + fork.to) / 2);
        targetPosition.set(park.x - park.tx * 38 + park.tz * 20, park.y + 29, park.z - park.tz * 38 - park.tx * 20);
        targetLook.set(park.x, park.y + 1, park.z);
      } else if (demo) {
        targetPosition.addScaledVector(forward, portrait ? 12 : 8).addScaledVector(right, portrait ? 8 : 6);
        targetPosition.y += portrait ? 6 : 4.5;
        targetLook.addScaledVector(right, portrait ? 0 : -4.0);
        targetLook.y += portrait ? 4 : 1.5;
      } else if (victory !== null) {
        // Winning run: swing from behind the kart round to its front, then drift slowly.
        // The angle is measured from the kart's nose (PI = straight behind).
        const swing = reduced ? 1 : smoothstep(Math.min(1, victory / SWING_SECONDS));
        const drift = reduced ? 0 : Math.max(0, victory - SWING_SECONDS) * 0.12;
        const angle = Math.PI - swing * (Math.PI - 0.55) - drift;
        const distance = portrait ? 15 : 8.5;
        targetPosition.addScaledVector(forward, Math.cos(angle) * distance).addScaledVector(right, Math.sin(angle) * distance);
        targetPosition.y += portrait ? 5.4 : 3.2;
        targetLook.y += 1.2;
      } else {
        const distance = portrait ? 12.5 : 10.0;
        targetPosition.addScaledVector(forward, -distance).addScaledVector(right, reduced ? 0 : kart.drift * 0.9);
        const ground = sampleTrack(track, kart.s).y;
        targetPosition.y = Math.max(kart.y + 5.0, ground + 5.3);
        targetLook.addScaledVector(forward, 10 + kart.speed * 0.1);
        targetLook.y += 1.4;
        if (view === "balloon") targetPosition.addScaledVector(right, 4);
      }
      const amount = reset || demo ? 1 : 1 - Math.exp(-dt * 8);
      position.lerp(targetPosition, amount);
      look.lerp(targetLook, amount);
      camera.position.copy(position);
      camera.lookAt(look);
      const fov = demo ? 48 : victory !== null ? 50 : 57 + Math.min(12, kart.speed * 0.16 + (kart.boost > 0 ? 5 : 0));
      camera.fov += (fov - camera.fov) * (reset ? 1 : 0.06);
      camera.updateProjectionMatrix();
      reset = false;
    },
  };
}
