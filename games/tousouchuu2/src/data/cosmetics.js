const groups = {
  glasses: ["round", "heart", "star", "square", "zigzag"],
  hat: ["knit", "beret", "crown", "flowers", "wizard"],
  ribbon: ["pink", "blue", "yellow"],
  tail: ["puff", "star", "heart"],
  color: ["cream", "pink", "blue", "mint", "lavender", "yellow", "peach", "white"],
  trail: ["sparkle", "heart", "rainbow", "bubble"],
  dance: ["spin", "hop", "sway"],
};

export const pastelColors = {
  cream: "#fff0cf",
  pink: "#ffe1eb",
  blue: "#e0f4ff",
  mint: "#d9f8e7",
  lavender: "#eee1ff",
  yellow: "#fff0ab",
  peach: "#ffddc6",
  white: "#fffaf1",
};

export const cosmetics = Object.entries(groups).flatMap(([slot, names]) =>
  names.map((name, i) => ({
    id: `${slot}:${name}`,
    slot,
    value: name,
    price: 25 + i * 10,
  })),
);
