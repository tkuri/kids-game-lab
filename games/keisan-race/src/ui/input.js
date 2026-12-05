export function createInput({ pause, active, unlock }) {
  const keys = new Set();
  const touches = new Map();
  let padPause = false;
  let answerSide = 0;
  for (const [id, side] of [["answer-left", -1], ["answer-right", 1]]) {
    document.getElementById(id).addEventListener("click", () => {
      answerSide = side;
      unlock();
    });
  }
  const bindings = {
    left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"],
    accel: ["ArrowUp", "KeyW"], brake: ["ArrowDown", "KeyS"],
    drift: ["ShiftLeft", "ShiftRight", "KeyK"],
    balloon: ["KeyZ", "KeyL"], item: ["Space", "KeyJ"],
  };
  const controls = new Set(Object.values(bindings).flat());
  window.addEventListener("keydown", (event) => {
    if (event.target.matches("input, select")) return;
    if (active() && (controls.has(event.code) || ["Escape", "KeyP"].includes(event.code))) event.preventDefault();
    if (["Escape", "KeyP"].includes(event.code) && !event.repeat) pause();
    keys.add(event.code);
    unlock();
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  document.querySelectorAll("[data-control]").forEach((button) => {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      touches.set(event.pointerId, button.dataset.control);
      button.classList.add("held");
      unlock();
    });
    const release = (event) => {
      touches.delete(event.pointerId);
      if (![...touches.values()].includes(button.dataset.control)) button.classList.remove("held");
    };
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });
  function clear() {
    keys.clear();
    touches.clear();
    answerSide = 0;
    document.querySelectorAll(".held").forEach((button) => button.classList.remove("held"));
  }
  window.addEventListener("blur", clear);
  return {
    clear,
    consumeAnswer() {
      answerSide = 0;
    },
    read() {
      const held = (name) => bindings[name].some((code) => keys.has(code)) || [...touches.values()].includes(name);
      const state = {
        steer: Number(held("left")) - Number(held("right")),
        accel: held("accel"), brake: held("brake"), drift: held("drift"),
        balloon: held("balloon"), item: held("item"),
        answerSide,
      };
      const pad = [...(navigator.getGamepads?.() || [])].find(Boolean);
      if (pad) {
        const button = (index) => pad.buttons[index]?.pressed;
        if (Math.abs(pad.axes[0]) > 0.15) state.steer = -pad.axes[0];
        if (button(14)) state.steer = 1;
        if (button(15)) state.steer = -1;
        state.accel ||= button(0) || button(7);
        state.brake ||= button(1) || button(6);
        state.drift ||= button(2) || button(5);
        state.balloon ||= button(4);
        state.item ||= button(3);
        if (button(9) && !padPause) pause();
        padPause = button(9);
      }
      return state;
    },
  };
}
