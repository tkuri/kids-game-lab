// Names stay independent of the DOM, storage and race randomness.
export const MAX_NAME = 8;
export const DEFAULT_NAME = "あなた";
export const RIVAL_NAMES = ["ぴょんた", "がおー", "しゅんすけ", "ぽち", "みけ", "うさみ", "レオ", "はやて", "ころ", "たま", "くるみ"];

export function nameCharacters(text) {
  if (typeof Intl.Segmenter === "function") {
    const segmenter = new Intl.Segmenter("ja", { granularity: "grapheme" });
    return Array.from(segmenter.segment(text), (part) => part.segment);
  }
  return Array.from(text);
}

export function cleanName(raw) {
  if (typeof raw !== "string") return "";
  // Keep ZWJ and variation selectors so joined emoji remain intact.
  const text = raw.normalize("NFC")
    .replace(/[\p{Cc}\u00ad\u034f\u061c\u180e\u200b-\u200c\u200e-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
  return nameCharacters(text).slice(0, MAX_NAME).join("").trim();
}

export function displayName(name) {
  return name || DEFAULT_NAME;
}

// Reserve every original rival name before choosing replacements. No RNG is used.
export function racerNames(playerName, rivals) {
  const player = displayName(cleanName(playerName));
  const reserved = new Set([player, ...rivals]);
  const used = new Set([player]);
  const names = [player];
  for (const original of rivals) {
    let name = original;
    if (used.has(name)) {
      name = RIVAL_NAMES.find((candidate) => !reserved.has(candidate) && !used.has(candidate));
      let number = 1;
      while (!name || reserved.has(name) || used.has(name)) {
        name = `らいばる${number++}`;
      }
    }
    used.add(name);
    names.push(name);
  }
  return names;
}
