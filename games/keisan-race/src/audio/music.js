// One cheerful generated loop per course (index = course theme.music).
const SONGS = [
  // にじいろタウン: bright major march
  { tempo: 0.185, lead: "triangle", melody: [72, 76, 79, 76, 74, 77, 81, 79, 76, 79, 84, 83, 81, 77, 74, 71], bass: [48, 48, 53, 53, 52, 52, 55, 55] },
  // おかしのくに: bouncy, playful skips
  { tempo: 0.17, lead: "square", melody: [76, 79, 76, 72, 74, 77, 74, 71, 72, 76, 79, 84, 83, 79, 76, 74], bass: [48, 55, 50, 55, 53, 57, 55, 50] },
  // スノーマウンテン: sparkly bell melody, a little slower
  { tempo: 0.2, lead: "sine", melody: [79, 83, 86, 83, 81, 84, 88, 84, 79, 81, 83, 86, 84, 81, 79, 76], bass: [43, 43, 48, 48, 45, 45, 50, 50] },
  // そらのおうこく: soaring, fast arpeggios
  { tempo: 0.16, lead: "triangle", melody: [72, 79, 84, 79, 74, 81, 86, 81, 76, 83, 88, 83, 77, 84, 89, 86], bass: [48, 48, 50, 50, 52, 52, 53, 55] },
];

export function createMusic(context, destination) {
  let next = 0;
  let beat = 0;
  let song = SONGS[0];
  function note(midi, start, duration, volume, type) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + 0.015);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(envelope).connect(destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }
  return {
    setSong(index) {
      const chosen = SONGS[index] || SONGS[0];
      if (chosen === song) return;
      song = chosen;
      beat = 0;
    },
    update(active) {
      if (!active) {
        next = context.currentTime + 0.1;
        return;
      }
      if (next < context.currentTime) next = context.currentTime + 0.02;
      while (next < context.currentTime + 0.15) {
        // Square waves are louder, so they play a little softer.
        const volume = song.lead === "square" ? 0.04 : 0.075;
        note(song.melody[beat % song.melody.length], next, song.tempo * 0.92, volume, song.lead);
        if (beat % 2 === 0) note(song.bass[(beat / 2) % song.bass.length], next, song.tempo * 1.3, 0.09, "sine");
        next += song.tempo;
        beat++;
      }
    },
  };
}
