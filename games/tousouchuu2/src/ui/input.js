export class Input {
  constructor(canvas, actionButton, onPause, active, camera) {
    this.keys = new Set();
    this.vector = { x: 0, y: 0 };
    this.pulse = false;
    this.target = null;
    this.active = active;
    this.camera = camera;
    this.canvas = canvas;
    this.joystick = document.createElement("div");
    this.joystick.className = "joystick";
    this.joystick.innerHTML = "<i></i>";
    this.joystick.hidden = true;
    document.body.append(this.joystick);
    window.addEventListener("keydown", (e) => {
      if (!active() || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " ", "Escape"].includes(e.key))
        e.preventDefault();
      if (e.key === "Escape" && !e.repeat) onPause();
      if (e.code === "Space" && !e.repeat) this.pulse = true;
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener("blur", () => this.clear());
    canvas.addEventListener("pointerdown", (e) => this.pointerDown(e));
    canvas.addEventListener("pointermove", (e) => this.pointerMove(e));
    canvas.addEventListener("pointerup", (e) => this.pointerEnd(e));
    canvas.addEventListener("pointercancel", (e) => this.pointerEnd(e));
    canvas.addEventListener("lostpointercapture", () => this.clearPointer());
  }

  pointerDown(e) {
    if (!this.active() || this.pointerId !== undefined) return;
    this.pointerId = e.pointerId;
    this.touch = e.pointerType !== "mouse";
    this.start = { x: e.clientX, y: e.clientY };
    this.dragged = false;
    this.target = null;
    this.canvas.setPointerCapture(e.pointerId);
    if (this.touch && e.clientX < innerWidth * 0.65) {
      this.joystick.hidden = false;
      this.joystick.style.left = `${e.clientX}px`;
      this.joystick.style.top = `${e.clientY}px`;
    }
  }

  pointerMove(e) {
    if (e.pointerId !== this.pointerId) return;
    const dx = e.clientX - this.start.x;
    const dy = e.clientY - this.start.y;
    if (Math.hypot(dx, dy) > 6) this.dragged = true;
    const distance = Math.max(42, Math.hypot(dx, dy));
    this.vector = { x: dx / distance, y: dy / distance };
    this.joystick.firstChild.style.transform = `translate(${(dx / distance) * 32}px, ${(dy / distance) * 32}px)`;
  }

  pointerEnd(e) {
    if (e.pointerId !== this.pointerId) return;
    if (!this.touch && !this.dragged) this.target = this.camera.unproject(e.clientX, e.clientY);
    this.clearPointer();
  }

  clearPointer() {
    this.pointerId = undefined;
    this.vector = { x: 0, y: 0 };
    this.joystick.hidden = true;
  }

  clear() {
    this.keys.clear();
    this.clearPointer();
    this.target = null;
    this.pulse = false;
  }

  read(player) {
    let x =
      Number(this.keys.has("d") || this.keys.has("arrowright")) -
      Number(this.keys.has("a") || this.keys.has("arrowleft"));
    let y =
      Number(this.keys.has("s") || this.keys.has("arrowdown")) -
      Number(this.keys.has("w") || this.keys.has("arrowup"));
    if (x || y) this.target = null;
    else if (this.vector.x || this.vector.y) {
      x = this.vector.x;
      y = this.vector.y;
    } else if (this.target) {
      const dx = this.target.x - player.x;
      const dy = this.target.y - player.y;
      const length = Math.hypot(dx, dy);
      if (length < 0.2) this.target = null;
      else {
        x = dx / length;
        y = dy / length;
      }
    }
    const action = this.pulse;
    this.pulse = false;
    return { moveX: x, moveY: y, action };
  }
}
