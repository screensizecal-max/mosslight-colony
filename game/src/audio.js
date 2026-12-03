// audio.js — tiny WebAudio sound effects, synthesized, no audio files.
// Everything is quiet until the player interacts (browsers require that),
// and M or the ♪ button mutes it all.
let ctx = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  } catch {
    ctx = null;
  }
  return ctx;
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = !!value;
}

function tone(freq, dur, type = 'sine', gain = 0.08, when = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g);
  g.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  click() { tone(660, 0.06, 'triangle', 0.05); },
  build() { tone(180, 0.12, 'square', 0.06); tone(120, 0.14, 'square', 0.05, 0.07); },
  done() { tone(523, 0.1, 'sine', 0.07); tone(659, 0.1, 'sine', 0.07, 0.09); tone(784, 0.16, 'sine', 0.07, 0.18); },
  harvest() { tone(880, 0.08, 'sine', 0.05); tone(1174, 0.1, 'sine', 0.05, 0.07); },
  bad() { tone(220, 0.25, 'sawtooth', 0.05); tone(165, 0.3, 'sawtooth', 0.05, 0.12); },
  good() { tone(523, 0.12, 'sine', 0.06); tone(784, 0.2, 'sine', 0.06, 0.1); },
  over() { tone(330, 0.3, 'triangle', 0.07); tone(262, 0.3, 'triangle', 0.07, 0.25); tone(196, 0.5, 'triangle', 0.07, 0.5); },
};
