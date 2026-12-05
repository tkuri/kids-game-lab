import { createMusic } from "./music.js";

export function createAudio(settings) {
  let context;
  let effects;
  let musicGain;
  let music;
  let engine;
  let engineGain;
  let drift;
  let driftGain;
  let songIndex = 0;
  function unlock() {
    if (!context) {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      effects = context.createGain();
      effects.connect(context.destination);
      musicGain = context.createGain();
      musicGain.connect(context.destination);
      music = createMusic(context, musicGain);
      music.setSong(songIndex);
      engine = context.createOscillator();
      engine.type = "triangle";
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engine.connect(engineGain).connect(effects);
      engine.start();
      drift = context.createOscillator();
      drift.type = "sawtooth";
      driftGain = context.createGain();
      driftGain.gain.value = 0;
      drift.connect(driftGain).connect(effects);
      drift.start();
    }
    void context.resume().catch(() => {});
  }
  function tone(frequency, duration, delay = 0, type = "sine") {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 1.25, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.12, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(effects);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.01);
  }
  return {
    // Chooses the course loop; remembered until audio starts.
    setSong(index) {
      songIndex = index;
      music?.setSong(index);
    },
    unlock,
    update(kart, active) {
      if (!context) return;
      const now = context.currentTime;
      effects.gain.setTargetAtTime(settings.muted ? 0 : settings.sound * 0.4, now, 0.03);
      musicGain.gain.setTargetAtTime(settings.muted || !active ? 0 : settings.music * 0.5, now, 0.05);
      engine.frequency.setTargetAtTime(50 + kart.speed * 4.5, now, 0.05);
      engineGain.gain.setTargetAtTime(active ? 0.07 + kart.speed * 0.001 : 0, now, 0.06);
      drift.frequency.setTargetAtTime(140 + kart.driftCharge * 60, now, 0.05);
      driftGain.gain.setTargetAtTime(active && kart.drift ? 0.028 : 0, now, 0.03);
      music.update(active && !settings.muted && settings.music > 0);
    },
    effect(type, detail = {}) {
      if (!context || settings.muted) return;
      const pitches = { coin: 980, boost: 240, miniturbo: 360, jump: 480, balloon_open: 570, trick: 740, land: 150, drift_tier: 660, ring: 880, slipstream: 420, item_box: 700, item_use: 520, item_hit: 180, shield_block: 900, incorrect: 390, ninja_dodge: 1040, gold_turbo: 300, secret: 820 };
      if (pitches[type]) tone(pitches[type], type === "coin" ? 0.12 : 0.22);
      if (type === "countdown" && detail.count > 0 && detail.count <= 3) tone(490, 0.13, 0, "square");
      if (type === "start") tone(980, 0.4, 0, "square");
      if (type === "correct") [659, 880, 1047].forEach((frequency, i) => tone(frequency, 0.18, i * 0.09));
      if (type === "finish" || type === "final_lap") {
        [523, 659, 784, 1047].forEach((frequency, i) => tone(frequency, 0.3, i * 0.13));
      }
    },
  };
}
