// Turns a racer's chosen machine / skin / balloon into physics modifiers and
// an official cheat skill. Fair races keep the looks but drop every skill.
import { activeSkill, findItem } from "../data/shop.js";

const NEUTRAL = { topSpeed: 1, accel: 1, steer: 1, drift: 1, flight: 1, weight: 1 };

export function defaultLook() {
  return { machine: "balloon", skin: "normal", balloon: "round" };
}

// `neutral` keeps AI handling exactly as tuned; they still use skin skills.
export function applyLoadout(kart, look = defaultLook(), { fairRace = false, neutral = false } = {}) {
  const machine = findItem("machine", look.machine) || findItem("machine", "balloon");
  kart.look = { ...defaultLook(), ...look };
  kart.mods = neutral ? { ...NEUTRAL, weight: machine.mods.weight } : { ...machine.mods };
  kart.skill = activeSkill(kart.look.skin, fairRace);
  kart.skillState = { dodges: 0, goldTurbos: 0, flightTime: 0, rocketGiven: false };
  resetLapSkills(kart);
  return kart;
}

// Per-lap skills (ninja dodge, legendary gold turbo) refill at every lap.
export function resetLapSkills(kart) {
  const skill = kart.skill;
  if (!skill || !kart.skillState) return;
  kart.skillState.dodges = skill.dodgePerLap || 0;
  kart.skillState.goldTurbos = skill.goldTurboPerLap || 0;
}

export const skillValue = (kart, key, fallback = 1) => kart.skill?.[key] ?? fallback;
export const modValue = (kart, key) => kart.mods?.[key] ?? 1;
