import { distance, emit, actor, player } from "./common.js";

export function activeMissionNodes(mission) {
  const pending = mission.nodes.filter((node) => !node.done);
  return pending.slice(0, mission.type === 2 ? 2 : 1);
}

// Keep required objectives, timed side missions and hunter rewards independent.
export function updateMissions(s, dt, input, runners, hunters) {
  updateRequiredMission(s, dt, input, runners);
  updateSpecialMission(s, dt, runners, hunters);
  updateHunterMission(s);
}

function updateRequiredMission(s, dt, input, runners) {
  const m = s.mission;
  const required = m.required;
  const missionPace = s.mode === "hunter" ? s.config.missionPace : 1;
  if (!m.open) {
    if (m.type === 2) {
      const activeNodes = activeMissionNodes(m);
      const occupied = activeNodes.map((n) =>
        runners.filter((r) => r.status === "active" && distance(r, n) < 1.1),
      );
      const together =
        occupied.every((a) => a.length) &&
        new Set(occupied.flat().map((r) => r.id)).size >= 2;
      for (const n of activeNodes) {
        n.progress = Math.max(
          0,
          Math.min(
            required,
            n.progress + (together ? dt * missionPace : -dt * 0.06),
          ),
        );
        n.done = n.progress >= required;
      }
    } else
      for (const n of activeMissionNodes(m))
        if (!n.done) {
          const helpers = runners.filter(
            (r) => r.status === "active" && distance(r, n) < 1.05,
          );
          n.progress = Math.min(
            required,
            n.progress +
              dt *
                missionPace *
                Math.min(
                  1.3,
                  helpers.reduce(
                    (v, r) =>
                      v + (r.id === s.playerId && input.action ? 1.6 : 1),
                    0,
                  ),
                ),
          );
          if (n.progress >= required) {
            n.done = true;
            emit(s, "switch", n);
          }
        }
    if (m.nodes.every((n) => n.done)) m.open = true;
    if (m.open) {
      emit(s, "gate", s.goal);
      for (const a of runners) a.think = 0;
    }
  }
}

function updateSpecialMission(s, dt, runners, hunters) {
  if (s.special && !s.special.done && !s.special.failed) {
    if (
      runners.some((r) => r.status === "active" && distance(r, s.special) < 1.2)
    ) {
      s.special.progress += dt;
      if (s.special.progress >= 4) {
        s.special.done = true;
        s.bonus += s.special.type === "treasure" ? 100 : 40;
        emit(s, "special-success", s.special);
      }
    }
    if (s.time > s.special.deadline && !s.special.done) {
      s.special.failed = true;
      if (s.special.type === "release") {
        const id = 100 + hunters.length,
          h = actor(id, "hunter", s.stage.box, true, "normal");
        h.lastSample.time = s.time;
        s.actors.push(h);
        emit(s, "release", h);
      }
    }
  }
}

function updateHunterMission(s) {
  if (s.mode === "hunter") {
    const hm = s.hunterMission;
    if (s.time >= hm.start && !hm.announced) {
      hm.announced = true;
      hm.baseline = s.firstCaptures.length;
      emit(s, "hunter-mission", player(s));
    }
    if (hm.announced && !hm.done && !hm.failed) {
      if (s.firstCaptures.length - hm.baseline >= 2) {
        hm.done = true;
        s.bonus += 80;
        emit(s, "hunter-success", player(s));
      } else if (s.time >= hm.deadline) hm.failed = true;
    }
  }
}
