/** All sounds are synthesized locally after a user gesture. No media files / network. */
export class GameAudio {
  constructor(settings) {
    this.settings = settings;
    this.nextBeat = 0;
    this.note = 0;
  }
  unlock() {
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
    } catch {}
  }
  tone(freq, duration = 0.12, type = "sine", gain = 0.08, delay = 0) {
    const c = this.ctx;
    if (!c || c.state !== "running" || !this.settings.volume) return;
    const osc = c.createOscillator(),
      env = c.createGain(),
      at = c.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, freq * 0.8),
      at + duration,
    );
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, gain * this.settings.volume),
      at + 0.01,
    );
    env.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(env);
    env.connect(c.destination);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }
  effect(type) {
    if (!this.settings.effects) return;
    const sounds = {
      pickup: [660, 880],
      switch: [440, 660, 880],
      gate: [523, 659, 784, 1047],
      rescue: [523, 784, 1047],
      capture: [220, 164, 330],
      release: [196, 262, 392],
      finish: [523, 659, 784, 1047],
      secret: [784, 1047, 1318],
      item: [440, 880],
      ability: [220, 660],
      call: [523, 523],
      click: [660],
      alarm: [660, 440],
    };
    (sounds[type] || [440]).forEach((f, i) =>
      this.tone(
        f,
        0.15,
        type === "capture" ? "triangle" : "sine",
        0.1,
        i * 0.1,
      ),
    );
  }
  update(time, danger, playing = true) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== "running" || !this.settings.music || !playing)
      return;
    if (ctx.currentTime < this.nextBeat) return;
    this.nextBeat = ctx.currentTime + (danger ? 0.22 : 0.38);
    const notes = [261.63, 329.63, 392, 329.63, 293.66, 349.23, 440, 392];
    this.tone(
      notes[this.note++ % 8] * (danger ? 1.5 : 1),
      0.18,
      "triangle",
      0.032,
    );
    if (this.note % 4 === 0) this.tone(130.81, 0.25, "sine", 0.04);
  }
  pause() {
    if (this.ctx?.state === "running") this.ctx.suspend().catch(() => {});
  }
}
