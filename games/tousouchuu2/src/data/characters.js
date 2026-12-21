// Looks never change movement or AI abilities.
export const characters = [
  {
    id: "piko",
    role: "runner",
    name: "ぴこ",
    ears: "antenna",
    color: "#fff6dc",
    accent: "#ffe17a",
    wings: true,
    shoes: "rainbow",
  },
  {
    id: "fuwari",
    role: "runner",
    name: "ふわり",
    ears: "droop",
    color: "#fff0cf",
    accent: "#ffd16b",
    hat: "knit",
  },
  {
    id: "ribbon",
    role: "runner",
    name: "りぼん",
    ears: "bunny",
    color: "#ffe1eb",
    accent: "#f993be",
    ribbon: "pink",
  },
  {
    id: "poron",
    role: "runner",
    name: "ぽろん",
    ears: "puff",
    color: "#e0f4ff",
    accent: "#80b5f2",
    hat: "beret",
    ribbon: "blue",
  },
  {
    id: "muuchan",
    role: "runner",
    name: "むーちゃん",
    ears: "stitched",
    color: "#fafafa",
    accent: "#aecbd7",
  },
  {
    id: "mint",
    role: "runner",
    name: "みんと",
    ears: "droop",
    color: "#d9f8e7",
    accent: "#91d9b5",
    hat: "flowers",
    price: 80,
  },
  {
    id: "hoshi",
    role: "runner",
    name: "ほし",
    ears: "spiky",
    color: "#fff0ab",
    accent: "#d2b0f6",
    hat: "wizard",
    price: 120,
  },
  {
    id: "gurasan",
    role: "hunter",
    name: "ぐらさん",
    ears: "droop",
    color: "#f2eaff",
    accent: "#c3addf",
    glasses: "round",
  },
  {
    id: "pyonhan",
    role: "hunter",
    name: "ぴょんはん",
    ears: "bunny",
    color: "#f8eaff",
    accent: "#e5b7e0",
    glasses: "heart",
  },
  {
    id: "pikahan",
    role: "hunter",
    name: "ぴかはん",
    ears: "antenna",
    color: "#eef2ff",
    accent: "#ffe17a",
    glasses: "star",
    wings: true,
    ribbon: "blue",
  },
  {
    id: "mokohan",
    role: "hunter",
    name: "もこはん",
    ears: "spiky",
    color: "#eee1ff",
    accent: "#b99cde",
    glasses: "square",
    hat: "crown",
    scarf: "purple",
  },
  {
    id: "kumohan",
    role: "hunter",
    name: "くもはん",
    ears: "puff",
    color: "#def5ff",
    accent: "#a6cfea",
    glasses: "zigzag",
    price: 100,
  },
];

export const runners = characters.filter((character) => character.role === "runner");
export const hunters = characters.filter((character) => character.role === "hunter");
export const personalities = ["brave", "careful", "curious", "caring"];

export function characterFor(id, role) {
  return (
    characters.find((character) => character.id === id && character.role === role) ??
    characters.find((character) => character.role === role)
  );
}
