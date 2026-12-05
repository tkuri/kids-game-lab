import { distance } from "./common.js";
import { visibleEnemies, remember } from "./vision.js";
import { selectHunterTarget } from "./hunter-ai.js";
import { selectRunnerTarget } from "./runner-ai.js";

export function selectTarget(s, a) {
  const seen =
    a.buffs.radar > s.time
      ? s.actors.filter(
          (b) =>
            b.role !== a.role && b.status === "active" && distance(a, b) < 12,
        )
      : visibleEnemies(s, a);
  remember(s, a, seen);
  if (a.recoveryUntil > s.time) return;
  if (a.role === "hunter") selectHunterTarget(s, a, seen);
  else selectRunnerTarget(s, a);
}
