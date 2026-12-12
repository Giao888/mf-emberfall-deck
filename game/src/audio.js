// Tiny WebAudio synth: no audio files, every blip is generated.
// The context is created lazily on the first user gesture.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  click: () => tone(620, 0.06, 'triangle', 0.05),
  card: () => tone(440, 0.09, 'triangle', 0.06, 660),
  hit: () => tone(160, 0.14, 'sawtooth', 0.07, 70),
  block: () => tone(240, 0.1, 'square', 0.04, 180),
  hurt: () => tone(220, 0.18, 'sawtooth', 0.08, 110),
  burn: () => tone(900, 0.16, 'sawtooth', 0.03, 300),
  coin: () => { tone(988, 0.08, 'square', 0.04); tone(1319, 0.12, 'square', 0.04, null, 0.07); },
  heal: () => { tone(523, 0.14, 'sine', 0.06); tone(784, 0.18, 'sine', 0.06, null, 0.1); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.07, null, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.07, null, i * 0.17)),
  turn: () => tone(392, 0.08, 'triangle', 0.05, 523),
};
