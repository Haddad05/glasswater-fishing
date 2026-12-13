// util.js — seeded randomness, easing and number formatting shared by every GLASSWATER module.

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

// mulberry32: tiny deterministic PRNG so ?seed= screenshots and the autotest replay exactly.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randRange = (rng, lo, hi) => lo + rng() * (hi - lo);
export const randInt = (rng, lo, hi) => Math.floor(randRange(rng, lo, hi + 1));
export const pickWeighted = (rng, items, weightOf) => {
  let total = 0;
  for (const it of items) total += weightOf(it);
  let roll = rng() * total;
  for (const it of items) { roll -= weightOf(it); if (roll <= 0) return it; }
  return items[items.length - 1];
};

// "×2.4" fertility, "1.25 kg", "348c" coins — one formatter so HUD, logbook and shop agree.
export const fmtMult = (v) => '×' + v.toFixed(1);
export const fmtKg = (v) => (v >= 10 ? v.toFixed(1) : v.toFixed(2)) + ' kg';
export const fmtCoins = (v) => Math.round(v).toLocaleString('en-US') + 'c';
export const fmtClock = (minutes) => {
  const h = Math.floor(minutes / 60), m = Math.floor(minutes % 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
};

// Colour helpers for the dawn→day→dusk sky and water palettes.
export function hexToRgb(hex) {
  // Accepts '#rrggbb' and the 'rgb(r,g,b)' strings mixHex itself returns, so
  // mixes can be chained (daylightAt colours feed the sky gradient mixes).
  if (hex.startsWith('rgb')) return hex.match(/\d+/g).slice(0, 3).map(Number);
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mixHex(a, b, t) {
  const ca = hexToRgb(a), cb = hexToRgb(b);
  const c = ca.map((v, i) => Math.round(lerp(v, cb[i], clamp(t, 0, 1))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
export function withAlpha(hex, alpha) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}
