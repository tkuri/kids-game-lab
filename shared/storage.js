/** Fault-tolerant, namespaced storage; blocked storage never blocks play. */
export function storage(gameId) {
  const key = `kids-game-lab:${gameId}:v1`;
  return {
    load(fallback) {
      try {
        const v = JSON.parse(localStorage.getItem(key));
        return v && typeof v === "object" && !Array.isArray(v)
          ? v
          : structuredClone(fallback);
      } catch {
        return structuredClone(fallback);
      }
    },
    save(value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
  };
}
