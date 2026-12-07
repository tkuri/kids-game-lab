import { characters } from "../data/characters.js";

export function plazaActors(progress) {
  const ids = [progress.selected.runner, "fuwari", "ribbon", "poron", progress.selected.hunter, "pikahan"];
  return ids.map((id, i) => {
    const character = characters.find((c) => c.id === id);
    return { id: `plaza${i}`, role: character.role, character, facing: i % 2 ? Math.PI : 0, plazaHop: 0 };
  });
}
