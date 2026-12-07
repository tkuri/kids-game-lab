const notes = [0, 4, 7, 9, 7, 4, 2, 4, 7, 12, 9, 7, 4, 2, 0, 2];
const sounds = {
  jump: [660, 880],
  bounce: [330, 660, 990],
  pickup: [784, 1047],
  itemUse: [523, 784],
  itemHit: [440, 330, 554],
  capture: [392, 523, 330],
  rescue: [523, 659, 784, 1047],
  fairy: [659, 784, 1047],
  missionStart: [523, 659, 784],
  missionSuccess: [659, 784, 1047],
  missionFail: [440, 392, 349],
  eventStart: [523, 784, 1047, 1319],
  result: [523, 659, 784, 1047],
  countdown: [660],
  dash: [330, 523],
  help: [659, 784],
  resultWin: [523, 659, 784, 1047, 1319],
  resultLose: [659, 587, 523, 659],
  tunnel: [523, 392, 784],
  slide: [880, 784, 659, 523],
};

export class Audio {
  constructor() {
    this.enabled = true;
    this.volume = 0.4;
    this.nextBeat = 0;
    this.beat = 0;
  }

  async unlock() {
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (this.ctx.state === "suspended") await this.ctx.resume();
    } catch {
      // Audio is optional; UI feedback is always present.
    }
  }

  note(frequency, start, duration, volume = 0.07, type = "sine") {
    if (!this.ctx || !this.enabled) return;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }

  play(type) {
    if (!this.ctx || !this.enabled) return;
    const sequence = sounds[type] ?? [660, 880];
    const now = this.ctx.currentTime;
    sequence.forEach((frequency, i) => this.note(frequency, now + i * 0.09, 0.18, 0.065));
  }

  update(stage, event, paused) {
    if (!this.ctx || !this.enabled || paused) {
      if (this.ctx) this.nextBeat = this.ctx.currentTime;
      return;
    }
    const now = this.ctx.currentTime;
    if (this.nextBeat < now) this.nextBeat = now;
    if (this.nextBeat > now + 0.12) return;
    const root = stage === "candy" ? 349.23 : 261.63;
    const step = event ? 0.21 : 0.29;
    const frequency = root * 2 ** (notes[this.beat % notes.length] / 12);
    this.note(frequency, this.nextBeat, step * 0.85, this.volume * 0.065, "triangle");
    if (this.beat % 2 === 0)
      this.note(root / (this.beat % 4 ? 1.5 : 2), this.nextBeat, step * 1.5, this.volume * 0.04);
    this.nextBeat += step;
    this.beat++;
  }
}
