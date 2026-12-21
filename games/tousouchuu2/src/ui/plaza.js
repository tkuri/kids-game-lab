import { characters } from "../data/characters.js";

export function plazaActors(progress) {
  const { runner, hunter } = progress.selected;
  const friends = ["fuwari", "ribbon", "muuchan", "poron"].filter((id) => id !== runner);
  const ids = [runner, ...friends.slice(0, 3), hunter, hunter === "pikahan" ? "gurasan" : "pikahan"];
  return ids.map((id, i) => {
    const character = characters.find((c) => c.id === id);
    return { id: `plaza${i}`, role: character.role, character, facing: i % 2 ? Math.PI : 0, plazaHop: 0 };
  });
}
