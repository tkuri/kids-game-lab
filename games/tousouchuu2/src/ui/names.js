import { cleanName, displayName } from "../sim/progress.js";
import { characters } from "../data/characters.js";

const entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHTML(value) {
  return value.replace(/[&<>"']/g, (key) => entities[key]);
}

export function nameHTML(character, progress) {
  return escapeHTML(displayName(character, progress));
}

export function nameField(character, progress) {
  if (!progress.unlocked.includes(character.id)) return "";
  return `<div class="name-field">
    <label for="nickname">なまえ</label>
    <input id="nickname" data-id="${character.id}" autocomplete="off" enterkeyhint="done"
      placeholder="${escapeHTML(character.name)}" value="${escapeHTML(progress.names[character.id] ?? "")}">
    <button type="button" data-reset-name>もとに もどす</button>
  </div>`;
}

export function bindNames(root, state, save) {
  function update(input, finish = false) {
    const { id } = input.dataset;
    const character = characters.find((entry) => entry.id === id);
    if (!character || !state.progress.unlocked.includes(id)) return;
    const name = cleanName(input.value);
    if (name) state.progress.names[id] = name;
    else delete state.progress.names[id];
    const visible = finish ? name : cleanName(input.value, true);
    if (input.value !== visible) input.value = visible;
    const label = displayName(character, state.progress);
    const option = root.querySelector(".character-option.selected");
    option.setAttribute("aria-label", label);
    for (const node of root.querySelectorAll("[data-current-name], .character-option.selected small")) {
      node.textContent = label;
    }
    for (const image of root.querySelectorAll("#selected-preview img, .wardrobe-preview > img, .character-option.selected img")) {
      image.alt = label;
    }
    save();
  }

  let composing = false;
  root.addEventListener("compositionstart", ({ target }) => {
    if (target.id === "nickname") composing = true;
  });
  root.addEventListener("input", (event) => {
    if (event.target.id === "nickname" && !composing && !event.isComposing) update(event.target);
  });
  root.addEventListener("compositionend", ({ target }) => {
    composing = false;
    if (target.id === "nickname") update(target);
  });
  root.addEventListener("focusout", ({ target }) => {
    if (target.id !== "nickname") return;
    composing = false;
    update(target, true);
  });
  root.addEventListener("keydown", (event) => {
    if (event.target.id !== "nickname" || event.key !== "Enter" || composing || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    event.target.blur();
  });
  root.addEventListener("click", ({ target }) => {
    if (!target.closest("[data-reset-name]")) return;
    const input = root.querySelector("#nickname");
    input.value = "";
    update(input);
  });
  root.addEventListener("submit", ({ target }) => {
    const input = target.querySelector("#nickname");
    if (input) update(input, true);
  });
}
