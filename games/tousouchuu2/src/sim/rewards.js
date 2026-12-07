export function gameSummary(game) {
  const player = game.actors.find((actor) => actor.id === game.playerId);
  return {
    mode: game.config.mode,
    role: player.role,
    outcome: game.outcome,
    completed: Boolean(game.outcome) && game.config.mode !== "free",
    escaped: game.outcome === "runner" && player.role === "runner" && player.state !== "caged",
    captures: player.stats.captures,
    rescues: player.stats.rescues,
    missions: player.stats.missions,
    hunterMissions: game.stats.hunterMissionsSucceeded,
    durationSec: game.time,
    stageId: game.world.stage.id,
  };
}

export function calculateRewards(summary) {
  const count = (value) => (Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);
  const eligible = summary.completed && summary.mode !== "free";
  const breakdown = {
    participation: eligible ? 10 : 0,
    victory: eligible && summary.outcome === summary.role ? 25 : 0,
    escape: eligible && summary.escaped ? 10 : 0,
    rescue: eligible ? count(summary.rescues) * 5 : 0,
    mission: eligible && summary.role === "runner" ? count(summary.missions) * 6 : 0,
    capture: eligible && summary.role === "hunter" ? count(summary.captures) * 4 : 0,
    hunterMission: eligible && summary.role === "hunter" ? count(summary.hunterMissions) * 6 : 0,
  };
  return { ...breakdown, total: Object.values(breakdown).reduce((sum, stars) => sum + stars, 0) };
}
