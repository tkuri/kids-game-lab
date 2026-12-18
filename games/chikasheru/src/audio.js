// Generated sounds and a gentle music box loop. Starts only after the first tap; mute is saved.

let ac = null;
let master = null;
let musicGain = null;
let musicTimer = null;
let muted = false;
let musicOn = true;
let tune = 'base';

export function initAudio() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume();
    return;
  }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ac.destination);
    musicGain = ac.createGain();
    musicGain.gain.value = 0.12;
    musicGain.connect(master);
    startMusic();
  } catch {
    ac = null;
  }
}

export function setMuted(v) {
  muted = v;
  if (master) master.gain.value = v ? 0 : 0.5;
}

export function setMusic(on) {
  musicOn = on;
  if (musicGain) musicGain.gain.value = on ? 0.12 : 0;
}

export function setTune(name) {
  tune = name;
}

function tone(freq, dur = 0.12, type = 'sine', vol = 0.3, when = 0, dest = master) {
  if (!ac || muted) return;
  const t0 = ac.currentTime + when;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(dest);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

const SFX = {
  tap: () => tone(660, 0.07, 'triangle', 0.18),
  place: () => { tone(520, 0.08, 'triangle', 0.25); tone(780, 0.1, 'triangle', 0.2, 0.06); },
  pick: () => tone(880, 0.06, 'sine', 0.2),
  bad: () => { tone(300, 0.12, 'square', 0.08); tone(240, 0.14, 'square', 0.08, 0.08); },
  coin: () => { tone(988, 0.08, 'square', 0.12); tone(1319, 0.16, 'square', 0.12, 0.07); },
  good: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.22, i * 0.07)),
  great: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, 'triangle', 0.24, i * 0.06)),
  dig: () => tone(140 + Math.random() * 40, 0.1, 'sawtooth', 0.12),
  crit: () => { tone(220, 0.08, 'sawtooth', 0.14); tone(1200, 0.1, 'triangle', 0.15, 0.03); },
  find: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.2, 'sine', 0.22, i * 0.08)),
  horn: () => {
    tone(523, 0.11, 'triangle', 0.2);
    tone(659, 0.24, 'triangle', 0.2, 0.15);
  },
  door: () => { tone(330, 0.2, 'triangle', 0.15); tone(440, 0.2, 'triangle', 0.15, 0.12); },
  jump: () => tone(500 + Math.random() * 100, 0.1, 'sine', 0.18),
  splash: () => { for (let i = 0; i < 4; i++) tone(800 + Math.random() * 800, 0.05, 'sine', 0.06, i * 0.02); },
  scan: () => tone(1760, 0.07, 'square', 0.1),
  pop: () => tone(900, 0.05, 'sine', 0.2),
  sleep: () => [784, 659, 523, 392].forEach((f, i) => tone(f, 0.4, 'sine', 0.15, i * 0.25)),
  note: (f) => tone(f, 0.5, 'triangle', 0.25),
};

export function sfx(name, arg) {
  if (!ac) return;
  SFX[name]?.(arg);
}

// Music box melodies (pentatonic so they never clash).
const TUNES = {
  base: [523, 659, 784, 659, 880, 784, 659, 587, 523, 587, 659, 523, 392, 440, 523, 0],
  town: [659, 784, 880, 784, 659, 587, 523, 587, 659, 659, 587, 523, 587, 659, 523, 0],
  game: [784, 880, 1047, 880, 784, 659, 784, 880, 1047, 1175, 1047, 880, 784, 659, 587, 0],
};

function startMusic() {
  let step = 0;
  clearInterval(musicTimer);
  musicTimer = setInterval(() => {
    if (!ac || muted || !musicOn || document.hidden) return;
    const notes = TUNES[tune] || TUNES.base;
    const f = notes[step % notes.length];
    if (f) tone(f, 0.5, 'sine', 0.5, 0, musicGain);
    if (step % 4 === 0) tone(notes[(step / 4) % 4 === 0 ? 0 : 2] / 2 || 262, 0.8, 'triangle', 0.35, 0, musicGain);
    step++;
  }, 330);
}
