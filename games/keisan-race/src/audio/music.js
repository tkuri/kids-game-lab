const melody = [72, 76, 79, 76, 74, 77, 81, 79, 76, 79, 84, 83, 81, 77, 74, 71];
const bass = [48, 48, 53, 53, 52, 52, 55, 55];

export function createMusic(context, destination) {
  let next = 0;
  let beat = 0;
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
    update(active) {
      if (!active) {
        next = context.currentTime + 0.1;
        return;
      }
      if (next < context.currentTime) next = context.currentTime + 0.02;
      while (next < context.currentTime + 0.15) {
        note(melody[beat % melody.length], next, 0.17, 0.075, "triangle");
        if (beat % 2 === 0) note(bass[(beat / 2) % bass.length], next, 0.24, 0.09, "sine");
        next += 0.185;
        beat++;
      }
    },
  };
}
