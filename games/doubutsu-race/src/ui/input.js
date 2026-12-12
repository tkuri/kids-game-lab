// Keyboard and touch input merged into one state. Buttons are edge-triggered
// (`jump` is true for one step after a press); `jumpHeld` follows the button.

export function createInput({ onPause, isActive, onFirstInput }) {
  const keys = new Set();
  const pressed = { jump: false, ability: false, item: false, retry: false };
  const touch = { x: 0, z: 0, jump: false, active: false };
  let first = true;

  function firstInput() {
    if (first) {
      first = false;
      onFirstInput?.();
    }
  }

  const KEY = {
    left: ["ArrowLeft", "KeyA"],
    right: ["ArrowRight", "KeyD"],
    up: ["ArrowUp", "KeyW"],
    down: ["ArrowDown", "KeyS"],
    jump: ["Space"],
    ability: ["KeyZ", "KeyJ", "ShiftLeft", "ShiftRight"],
    item: ["KeyX", "KeyK"],
    retry: ["KeyR"],
  };
  const isKey = (code, name) => KEY[name].includes(code);

  window.addEventListener("keydown", (e) => {
    if (e.target instanceof Element && e.target.closest('input, textarea, [contenteditable="true"], [role="dialog"]')) return;
    firstInput();
    if (e.code === "Escape" || e.code === "KeyP") {
      onPause?.();
      return;
    }
    if (!isActive()) return;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (isKey(e.code, "jump")) pressed.jump = true;
    if (isKey(e.code, "ability")) pressed.ability = true;
    if (isKey(e.code, "item")) pressed.item = true;
    if (isKey(e.code, "retry")) pressed.retry = true;
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());

  // --- Touch: floating joystick on the left, buttons on the right ---
  const stick = document.getElementById("stick");
  const knob = document.getElementById("stick-knob");
  let stickId = null;
  let origin = { x: 0, y: 0 };
  const RADIUS = 56;
  const zone = document.getElementById("stick-zone");
  zone?.addEventListener("pointerdown", (e) => {
    firstInput();
    if (!isActive()) return;
    stickId = e.pointerId;
    zone.setPointerCapture(e.pointerId);
    origin = { x: e.clientX, y: e.clientY };
    stick.style.left = `${e.clientX}px`;
    stick.style.top = `${e.clientY}px`;
    stick.classList.add("active");
    moveStick(e);
  });
  zone?.addEventListener("pointermove", (e) => {
    if (e.pointerId === stickId) moveStick(e);
  });
  const endStick = (e) => {
    if (e.pointerId !== stickId) return;
    stickId = null;
    touch.x = 0;
    touch.z = 0;
    knob.style.transform = "translate(-50%, -50%)";
    stick.classList.remove("active");
  };
  zone?.addEventListener("pointerup", endStick);
  zone?.addEventListener("pointercancel", endStick);
  function moveStick(e) {
    let dx = e.clientX - origin.x;
    let dy = e.clientY - origin.y;
    const d = Math.hypot(dx, dy);
    if (d > RADIUS) {
      dx = (dx / d) * RADIUS;
      dy = (dy / d) * RADIUS;
    }
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    // A small dead zone, then full speed quickly: easy for small hands.
    const mag = Math.min(1, Math.max(0, (Math.hypot(dx, dy) - 6) / (RADIUS * 0.7)));
    const ang = Math.atan2(dy, dx);
    touch.x = Math.cos(ang) * mag;
    touch.z = -Math.sin(ang) * mag;
  }

  for (const button of document.querySelectorAll("[data-control]")) {
    const name = button.dataset.control;
    button.addEventListener("pointerdown", (e) => {
      firstInput();
      e.preventDefault();
      if (!isActive()) return;
      button.setPointerCapture?.(e.pointerId);
      button.classList.add("down");
      if (name === "jump") {
        pressed.jump = true;
        touch.jump = true;
      } else if (name in pressed) {
        pressed[name] = true;
      }
    });
    const up = () => {
      button.classList.remove("down");
      if (name === "jump") touch.jump = false;
    };
    button.addEventListener("pointerup", up);
    button.addEventListener("pointercancel", up);
    button.addEventListener("lostpointercapture", up);
  }

  return {
    // Reads the current controls for one simulation step, then clears the edge presses.
    read() {
      const k = (name) => KEY[name].some((code) => keys.has(code));
      let x = (k("right") ? 1 : 0) - (k("left") ? 1 : 0) + touch.x;
      let z = (k("up") ? 1 : 0) - (k("down") ? 1 : 0) + touch.z;
      const len = Math.hypot(x, z);
      if (len > 1) {
        x /= len;
        z /= len;
      }
      const out = {
        x,
        z,
        jump: pressed.jump,
        jumpHeld: k("jump") || touch.jump || pressed.jump,
        ability: pressed.ability,
        item: pressed.item,
        retry: pressed.retry,
      };
      pressed.jump = false;
      pressed.ability = false;
      pressed.item = false;
      pressed.retry = false;
      return out;
    },
    clear() {
      keys.clear();
      Object.keys(pressed).forEach((key) => {
        pressed[key] = false;
      });
      touch.x = 0;
      touch.z = 0;
      touch.jump = false;
    },
  };
}
