// audio.js — GLASSWATER's procedural WebAudio: lake ambience, cast whoosh, bite plip,
// reel clicks, line strain and catch fanfares. No audio files, no network.

let ctx = null, master = null, ambienceNodes = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startLakeAmbience();
  return ctx;
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

// Filtered noise breathing slowly = water lapping the hull; a soft bird chirp now and then.
function startLakeAmbience() {
  if (!ctx || ambienceNodes) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3); src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = 0.045;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.14;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain); lfoGain.connect(gain.gain);
  src.connect(filter); filter.connect(gain); gain.connect(master);
  src.start(); lfo.start();
  ambienceNodes = { src, lfo };
}

function tone(freq, dur, { type = 'sine', gain = 0.16, slideTo = null, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, { freq = 900, gain = 0.2, delay = 0, type = 'bandpass' } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(dur + 0.1);
  const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t0); src.stop(t0 + dur + 0.1);
}

export const sfxCast = () => noiseBurst(0.35, { freq: 1400, gain: 0.1 });
export const sfxSplash = (big = false) => {
  noiseBurst(big ? 0.5 : 0.28, { freq: big ? 650 : 950, gain: big ? 0.3 : 0.16, type: 'lowpass' });
  tone(big ? 220 : 340, 0.18, { slideTo: 90, gain: 0.1 });
};
export const sfxBite = () => { tone(880, 0.09, { type: 'triangle', gain: 0.2 }); tone(1320, 0.14, { type: 'triangle', gain: 0.18, delay: 0.07 }); };
export const sfxHook = (perfect) => { tone(perfect ? 1046 : 784, 0.16, { type: 'triangle', gain: 0.22 }); if (perfect) tone(1568, 0.24, { type: 'triangle', gain: 0.18, delay: 0.09 }); };
export const sfxReelClick = () => noiseBurst(0.03, { freq: 2600, gain: 0.05 });
export const sfxLineStrain = (tension) => tone(300 + tension * 700, 0.07, { type: 'sawtooth', gain: 0.02 + tension * 0.03 });
export const sfxSnap = () => { noiseBurst(0.12, { freq: 3200, gain: 0.28 }); tone(1200, 0.3, { slideTo: 140, gain: 0.16 }); };
export const sfxCoins = () => { tone(1568, 0.1, { type: 'square', gain: 0.07 }); tone(2093, 0.18, { type: 'square', gain: 0.07, delay: 0.08 }); };
export const sfxRelease = () => { tone(523, 0.3, { type: 'triangle', gain: 0.14, slideTo: 784 }); noiseBurst(0.4, { freq: 700, gain: 0.1, type: 'lowpass', delay: 0.1 }); };
export const sfxFanfare = (tier) => {
  const base = [523, 587, 659, 784, 880][Math.min(4, tier)];
  [0, 4, 7, 12].forEach((semi, i) =>
    tone(base * Math.pow(2, semi / 12), 0.34, { type: 'triangle', gain: 0.18, delay: i * 0.11 }));
};
export const sfxUi = () => tone(660, 0.06, { type: 'triangle', gain: 0.08 });
export const sfxFeat = () => { tone(880, 0.16, { type: 'triangle', gain: 0.16 }); tone(1175, 0.26, { type: 'triangle', gain: 0.16, delay: 0.1 }); };
