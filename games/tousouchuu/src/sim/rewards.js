import { player } from "./common.js";

export function calculateReward(s) {
  const p = player(s),
    mult = s.config.multiplier;
  if (s.mode === "runner")
    return p.status === "escaped"
      ? Math.floor(
          (200 +
            Math.max(0, s.duration + s.prep - s.time) * 2 +
            p.rescues * 75 +
            s.bonus) *
            mult,
        )
      : 0;
  return (
    (s.firstCaptures.length * 50 +
      (s.winner === "hunter" ? (s.reason === "complete" ? 300 : 100) : 0) +
      (s.hunterMission.done ? 80 : 0)) *
    mult
  );
}
