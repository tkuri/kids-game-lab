// Sound effects and a cheerful looping tune, all synthesized with Web Audio.
// The context starts only after the first user input; every call is safe without sound.

const SONGS = {
  meadow: { tempo: 132, root: 60, scale: [0, 2, 4, 7, 9], wave: "square" },
  jungle: { tempo: 120, root: 57, scale: [0, 3, 5, 7, 10], wave: "triangle" },
  savanna: { tempo: 140, root: 62, scale: [0, 2, 4, 7, 9], wave: "sawtooth" },
  sweets: { tempo: 126, root: 65, scale: [0, 2, 4, 5, 7, 9, 11], wave: "square" },
  grand: { tempo: 138, root: 60, scale: [0, 2, 4, 5, 7, 9, 11], wave: "triangle" },
  sky: { tempo: 144, root: 62, scale: [0, 2, 4, 7, 9, 11], wave: "triangle" },
  arena: { tempo: 150, root: 55, scale: [0, 3, 5, 7, 10], wave: "square" },
  plaza: { tempo: 108, root: 60, scale: [0, 2, 4, 7, 9], wave: "triangle" },
  menu: { tempo: 116, root: 64, scale: [0, 2, 4, 7, 9], wave: "triangle" },
};

export function createAudio(settings) {
  let ctx = null;
  let master = null;
  let musicGain = null;
  let song = SONGS.menu;
  let nextBeat = 0;
  let beat = 0;
  let timer = null;

  function unlock() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = settings.sound ? 0.5 : 0;
      master.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.gain.value = settings.music * 0.35;
      musicGain.connect(master);
      nextBeat = ctx.currentTime + 0.1;
      timer = setInterval(schedule, 60);
    } catch {
      ctx = null;
    }
  }

  function tone(freq, start, dur, { type = "square", vol = 0.2, slide = 0, out = master } = {}) {
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(out);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  function noise(start, dur, vol = 0.2, freq = 1200) {
    if (!ctx) return;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(start);
  }

  const midi = (n) => 440 * 2 ** ((n - 69) / 12);

  // Simple generative tune: bass on the beat, a bouncy melody from the course scale.
  function schedule() {
    if (!ctx || !musicGain) return;
    const spb = 60 / song.tempo / 2;
    while (nextBeat < ctx.currentTime + 0.25) {
      const bar = Math.floor(beat / 8) % 4;
      const chord = [0, 5, 3, 4][bar];
      const deg = (i) => song.scale[(chord + i) % song.scale.length] + 12 * Math.floor((chord + i) / song.scale.length);
      if (beat % 2 === 0) tone(midi(song.root - 24 + deg(0)), nextBeat, spb * 1.6, { type: "triangle", vol: 0.16, out: musicGain });
      if (beat % 4 === 2) noise(nextBeat, 0.05, 0.05, 6000);
      const pattern = [0, 2, 1, 3, 2, 4, 3, 1];
      if ((beat * 7) % 5 !== 3) tone(midi(song.root + deg(pattern[beat % 8])), nextBeat, spb * 0.9, { type: song.wave, vol: 0.06, out: musicGain });
      nextBeat += spb;
      beat++;
    }
  }

  const sfx = {
    jump: (t) => tone(420, t, 0.14, { type: "square", vol: 0.12, slide: 1.8 }),
    airJump: (t) => tone(620, t, 0.14, { type: "square", vol: 0.12, slide: 1.7 }),
    superJump: (t) => {
      tone(300, t, 0.35, { type: "square", vol: 0.16, slide: 3.2 });
      tone(600, t + 0.05, 0.3, { type: "triangle", vol: 0.1, slide: 2.5 });
    },
    land: (t) => noise(t, 0.08, 0.12, 500),
    bounce: (t) => tone(260, t, 0.3, { type: "sine", vol: 0.2, slide: 3 }),
    dash: (t) => noise(t, 0.4, 0.2, 2400),
    pounce: (t) => tone(700, t, 0.12, { type: "triangle", vol: 0.14, slide: 1.5 }),
    chomp: (t) => {
      tone(180, t, 0.12, { type: "square", vol: 0.2, slide: 0.5 });
      tone(140, t + 0.12, 0.12, { type: "square", vol: 0.2, slide: 0.5 });
    },
    chompMiss: (t) => tone(160, t, 0.1, { type: "square", vol: 0.15, slide: 0.6 }),
    chompBall: (t) => tone(200, t, 0.2, { type: "square", vol: 0.18, slide: 0.6 }),
    spit: (t) => tone(300, t, 0.18, { type: "sine", vol: 0.22, slide: 3 }),
    wave: (t) => {
      for (let i = 0; i < 4; i++) tone(midi(72 + i * 4), t + i * 0.07, 0.4, { type: "sine", vol: 0.08 });
    },
    bigWave: (t) => {
      for (let i = 0; i < 8; i++) tone(midi(67 + i * 3), t + i * 0.06, 0.6, { type: "sine", vol: 0.08 });
    },
    sleep: (t) => tone(500, t, 0.5, { type: "sine", vol: 0.05, slide: 0.6 }),
    hit: (t) => {
      noise(t, 0.2, 0.25, 300);
      tone(220, t, 0.2, { type: "square", vol: 0.12, slide: 0.4 });
    },
    fall: (t) => tone(800, t, 0.6, { type: "sine", vol: 0.12, slide: 0.25 }),
    respawn: (t) => tone(880, t, 0.25, { type: "triangle", vol: 0.1, slide: 1.5 }),
    itemBox: (t) => {
      for (let i = 0; i < 3; i++) tone(midi(76 + i * 4), t + i * 0.05, 0.1, { type: "square", vol: 0.08 });
    },
    useItem: (t) => tone(520, t, 0.2, { type: "triangle", vol: 0.14, slide: 2 }),
    boost: (t) => tone(330, t, 0.25, { type: "sawtooth", vol: 0.08, slide: 2.2 }),
    checkpoint: (t) => {
      tone(midi(79), t, 0.12, { type: "square", vol: 0.08 });
      tone(midi(84), t + 0.1, 0.18, { type: "square", vol: 0.08 });
    },
    shortcut: (t) => {
      for (let i = 0; i < 5; i++) tone(midi(72 + [0, 4, 7, 12, 16][i]), t + i * 0.06, 0.18, { type: "triangle", vol: 0.1 });
    },
    countdown: (t) => tone(midi(72), t, 0.2, { type: "square", vol: 0.12 }),
    go: (t) => tone(midi(84), t, 0.45, { type: "square", vol: 0.14 }),
    finish: (t) => {
      [72, 76, 79, 84, 79, 84].forEach((n, i) => tone(midi(n), t + i * 0.11, 0.2, { type: "square", vol: 0.12 }));
    },
    cannon: (t) => {
      noise(t, 0.4, 0.3, 200);
      tone(120, t, 0.3, { type: "sine", vol: 0.25, slide: 0.5 });
    },
    change: (t) => {
      for (let i = 0; i < 6; i++) tone(midi(72 + i * 2), t + i * 0.04, 0.12, { type: "triangle", vol: 0.1 });
    },
    board: (t) => {
      tone(392, t, 0.12, { type: "square", vol: 0.1 });
      tone(392, t + 0.16, 0.2, { type: "square", vol: 0.1 });
    },
    swing: (t) => noise(t, 0.12, 0.1, 1800),
    clang: (t) => {
      noise(t, 0.08, 0.16, 900);
      tone(520, t, 0.1, { type: "triangle", vol: 0.14, slide: 0.7 });
    },
    knightDown: (t) => tone(700, t, 0.5, { type: "triangle", vol: 0.16, slide: 0.3 }),
    stroke: (t) => noise(t, 0.18, 0.12, 700),
    bite: (t) => noise(t, 0.05, 0.14, 2600),
    flap: (t) => {
      noise(t, 0.1, 0.09, 900);
      tone(360, t, 0.12, { type: "sine", vol: 0.1, slide: 1.5 });
    },
    ring: (t) => {
      tone(midi(84), t, 0.1, { type: "triangle", vol: 0.1 });
      tone(midi(91), t + 0.07, 0.2, { type: "triangle", vol: 0.1 });
    },
    pin: (t) => {
      noise(t, 0.06, 0.15, 1500);
      tone(880, t, 0.09, { type: "triangle", vol: 0.12, slide: 0.7 });
    },
    pedal: (t) => tone(240, t, 0.05, { type: "square", vol: 0.05, slide: 1.4 }),
    click: (t) => tone(midi(84), t, 0.05, { type: "square", vol: 0.06 }),
    coin: (t) => {
      tone(midi(88), t, 0.08, { type: "square", vol: 0.08 });
      tone(midi(93), t + 0.07, 0.15, { type: "square", vol: 0.08 });
    },
    bomb: (t) => noise(t, 0.35, 0.3, 400),
    slip: (t) => tone(900, t, 0.3, { type: "sine", vol: 0.1, slide: 0.4 }),
    barrier: (t) => tone(1200, t, 0.15, { type: "triangle", vol: 0.1, slide: 0.8 }),
  };

  return {
    unlock,
    play(name) {
      if (!ctx || !settings.sound) return;
      const fn = sfx[name];
      if (fn) fn(ctx.currentTime + 0.01);
    },
    setSong(name) {
      song = SONGS[name] || SONGS.menu;
    },
    apply() {
      if (!ctx) return;
      master.gain.value = settings.sound ? 0.5 : 0;
      musicGain.gain.value = settings.music * 0.35;
    },
    stop() {
      if (timer) clearInterval(timer);
    },
  };
}
