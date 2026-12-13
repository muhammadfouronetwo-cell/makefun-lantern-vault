// Tiny synthesized sound: WebAudio blips, no audio files. The lantern
// hums, gems chime, traps clank, and the exit portal sings when reached.

let context = null;

export function unlockAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (AudioCtor) context = new AudioCtor();
}

function tone(freq, seconds, type = 'sine', gain = 0.12, delay = 0, slideTo = null) {
  if (!context) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(context.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export function playEvent(kind) {
  if (!context) return;
  if (kind === 'gem') {
    tone(1320, 0.14, 'sine', 0.1);
    tone(1980, 0.18, 'sine', 0.07, 0.05);
  } else if (kind === 'key') {
    tone(880, 0.12, 'triangle', 0.12);
    tone(1174, 0.2, 'triangle', 0.12, 0.09);
  } else if (kind === 'scroll') {
    tone(523, 0.3, 'sine', 0.08, 0, 1046);
  } else if (kind === 'trap') {
    tone(180, 0.22, 'sawtooth', 0.14, 0, 70);
    tone(2400, 0.08, 'square', 0.05);
  } else if (kind === 'door') {
    tone(196, 0.35, 'triangle', 0.14, 0, 392);
  } else if (kind === 'locked') {
    tone(140, 0.15, 'square', 0.08);
    tone(140, 0.15, 'square', 0.08, 0.16);
  } else if (kind === 'bump') {
    tone(90, 0.07, 'sine', 0.06);
  } else if (kind === 'vault-done') {
    [523, 659, 784, 1046].forEach((freq, i) => tone(freq, 0.32, 'triangle', 0.12, i * 0.11));
  } else if (kind === 'time-up') {
    tone(392, 0.7, 'sine', 0.12, 0, 98);
  }
}
