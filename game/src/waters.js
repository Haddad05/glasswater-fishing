// waters.js — GLASSWATER's five fishing waters, the day's clock and weather,
// and the 7-day season contracts the angler fishes against.
import { clamp, lerp, mixHex } from './util.js';

// Each water: its own palette, depth, unlock rule and one legendary boss (species.js tier 4).
export const WATERS = [
  { name: 'Dawnmere Shallows', tagline: 'Where every angler starts', maxDepthM: 8,  unlockCoins: 0,    unlockDay: 1,
    sky: ['#f7c98b', '#a8d4e8'], water: ['#3f9db8', '#14506e'], hill: '#5d84a0', hillFar: '#93b4c9', plant: '#2e7d5b', sand: '#d9c08a' },
  { name: 'Pinefall Reach',    tagline: 'Cold current under the pines', maxDepthM: 12, unlockCoins: 180,  unlockDay: 1,
    sky: ['#f2b183', '#8fc3dd'], water: ['#2e8fae', '#0e4266'], hill: '#3f6b52', hillFar: '#7ba58c', plant: '#1f6b4a', sand: '#c2ab7d' },
  { name: 'Heronmarsh Flats',  tagline: 'Reeds, mist and ambushes', maxDepthM: 10, unlockCoins: 420,  unlockDay: 2,
    sky: ['#f6cf9a', '#b5d8d2'], water: ['#4aa88e', '#17594e'], hill: '#6b8f6a', hillFar: '#a3bfa0', plant: '#35795a', sand: '#d3bd8f' },
  { name: 'Mirrordeep Basin',  tagline: 'Sixteen metres of still glass', maxDepthM: 16, unlockCoins: 900,  unlockDay: 3,
    sky: ['#eeb98f', '#93bcd9'], water: ['#2a7fb8', '#0a2f5e'], hill: '#4a6d8f', hillFar: '#87a7c2', plant: '#1d6b66', sand: '#b7a67f' },
  { name: 'Aurora Tarn',       tagline: 'The lake that glows back', maxDepthM: 13, unlockCoins: 1600, unlockDay: 5,
    sky: ['#c9a8e8', '#7fb8d8'], water: ['#2a9db0', '#103a6e'], hill: '#4a5d8f', hillFar: '#8a97c2', plant: '#1f8a6b', sand: '#c9b489' },
];

export const WEATHERS = [
  { id: 'clear',    label: 'Clear',    biteRate: 1.0,  icon: '☀' },
  { id: 'overcast', label: 'Overcast', biteRate: 1.15, icon: '☁' },
  { id: 'rain',     label: 'Rain',     biteRate: 1.35, icon: '☂' },
  { id: 'mist',     label: 'Mist',     biteRate: 0.9,  icon: '≋' },
  { id: 'wind',     label: 'Wind',     biteRate: 0.95, icon: '➤' },
];
export const weatherById = (id) => WEATHERS.find((w) => w.id === id) || WEATHERS[0];

// The fishing day runs 06:00–20:00. phaseOf names the feeding window species.js keys on.
export const DAY_START_MIN = 360, DAY_END_MIN = 1200;
export function phaseOf(clockMin) {
  if (clockMin < 540) return 'dawn';
  if (clockMin < 1020) return 'day';
  return 'dusk';
}
export const PHASE_LABEL = { dawn: 'Dawn feed', day: 'Midday', dusk: 'Dusk feed' };

// Sky/water light across the day: dawn gold → noon blue → dusk ember, lerped by the clock.
export function daylightAt(clockMin) {
  const t = clamp((clockMin - DAY_START_MIN) / (DAY_END_MIN - DAY_START_MIN), 0, 1);
  const dawn = { skyTop: '#5587c4', skyLow: '#ffc98a', sun: '#fff3cf', glow: 1 };
  const noon = { skyTop: '#4a9fd8', skyLow: '#cfeefb', sun: '#ffffff', glow: 0.55 };
  const dusk = { skyTop: '#454b96', skyLow: '#ff9e6b', sun: '#ffd9a0', glow: 1 };
  const [a, b, k] = t < 0.5 ? [dawn, noon, t * 2] : [noon, dusk, (t - 0.5) * 2];
  return {
    t, sunX: lerp(0.16, 0.86, t), sunY: 0.62 - Math.sin(t * Math.PI) * 0.5,
    skyTop: mixHex(a.skyTop, b.skyTop, k), skyLow: mixHex(a.skyLow, b.skyLow, k),
    sun: mixHex(a.sun, b.sun, k), glow: lerp(a.glow, b.glow, k),
    warmth: t < 0.25 || t > 0.78 ? 1 : 0.35,
  };
}

// Season contracts: one per day for 7 days. Earn coins by keeping fish AND release fish
// to grow the lake — the contract itself teaches the release-or-reel decision.
// Calibrated against the ?autotest=smart bot (release the first 3 catches, then keep):
// it meets 6-7/7 on most seeds, while the blind alternating bot meets 0/7. The old
// curve (up to 2,100c + 6 releases) was unreachable in a ~2.5-minute day.
export const SEASON_DAYS = 7;
export function contractForDay(day) {
  const table = [
    { earn: 110, releases: 2, label: 'Learn the lake' },
    { earn: 160, releases: 2, label: 'Feed the shallows' },
    { earn: 240, releases: 3, label: 'Deeper water' },
    { earn: 340, releases: 3, label: 'The marsh provides' },
    { earn: 460, releases: 3, label: 'Mirrordeep money' },
    { earn: 580, releases: 3, label: 'Aurora calling' },
    { earn: 700, releases: 3, label: 'Mother of Glass' },
  ];
  return { day, ...table[clamp(day, 1, SEASON_DAYS) - 1] };
}
export const contractMet = (contract, dayStats) =>
  dayStats.earned >= contract.earn && dayStats.released >= contract.releases;

// Weather for a day is seeded so screenshots and replays agree; it shifts at midday.
export function weatherForDay(rng) {
  const roll = () => {
    const r = rng();
    return r < 0.38 ? 'clear' : r < 0.58 ? 'overcast' : r < 0.74 ? 'rain' : r < 0.88 ? 'mist' : 'wind';
  };
  return { morning: roll(), afternoon: roll() };
}
export const weatherAt = (dayWeather, clockMin) =>
  weatherById(clockMin < 780 ? dayWeather.morning : dayWeather.afternoon);
