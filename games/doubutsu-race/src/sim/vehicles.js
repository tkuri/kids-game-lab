// Numbers for the ways of moving that are not plain running: cars, boats, swimming and the tightrope.
// Vehicles are equal for every animal, so those stretches are about driving, not about stats.

export const VEHICLES = {
  car: { id: "car", name: "くるま", icon: "🚗", top: 12.5, turbo: 16.5, accel: 17, hop: 7.5, turn: 5 },
  boat: { id: "boat", name: "ふね", icon: "⛵", top: 10.5, turbo: 14, accel: 11, hop: 6, turn: 4 },
  // `pedal` is the extra speed at full pedaling; without tapping it only rolls slowly.
  bike: { id: "bike", name: "じてんしゃ", icon: "🚲", top: 6, pedal: 9.5, turbo: 16, accel: 16, hop: 0, turn: 5 },
};
export const TURBO_TIME = 1.2;
export const TURBO_COOLDOWN = 5;

// Swimming: slow drifting, with a burst of speed for every crawl stroke (the jump button).
export const SWIM = { drift: 4.4, stroke: 8.6, strokeTime: 0.3, strokeWait: 0.4, boost: 9.5, accel: 26 };
// How deep the hidden floor lies under the water line (animals float with their backs out).
export const SWIM_DEPTH = 0.55;

// Tightrope: an upside-down pendulum. Leaning grows by itself; pressing the other way recovers.
export const ROPE = { speed: 5, topple: 3.6, sway: 2.2, control: 4.4, damping: 4 };
