// species.js — the 36 named fish of GLASSWATER: rarity tiers, home waters, depth bands,
// feeding times, fight styles and the procedural body plan fishart.js draws each one from.
import { pickWeighted, randRange, clamp } from './util.js';

export const TIER_NAMES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const TIER_COLORS = ['#b8c9d4', '#7fd08c', '#57b6e8', '#c792ea', '#ffc857'];

// fight styles (fight.js): steady, dasher, diver, jumper, bulldog, spinner.
// time: dawn / day / dusk / any — when the species feeds hardest. depth: metres below the surface.
export const SPECIES = [
  // ---- Common (10): the lake's everyday bread and butter ----
  { name: 'Pebble Perch',    tier: 0, waters: [0, 1, 2],    depth: [1, 4],   time: 'any',  kg: [0.1, 0.7],  rate: 14, fight: 'steady',  colors: ['#8fae6b', '#e8ecc8', '#5d7d43'], shape: { len: 0.9, tall: 0.42, tail: 'fork',  pattern: 'bands' },   blurb: 'Striped, curious, everywhere.' },
  { name: 'Sunspangle',      tier: 0, waters: [0, 2],       depth: [0.5, 3], time: 'day',  kg: [0.08, 0.5], rate: 16, fight: 'dasher',  colors: ['#f2b544', '#fff3cf', '#d97b29'], shape: { len: 0.85, tall: 0.46, tail: 'fan',   pattern: 'speckle' }, blurb: 'A coin of sunlight with fins.' },
  { name: 'Reed Dace',       tier: 0, waters: [0, 1, 2],    depth: [0.5, 2.5], time: 'dawn', kg: [0.06, 0.4], rate: 13, fight: 'dasher', colors: ['#a8c8b8', '#f2f7e8', '#6f9a80'], shape: { len: 1.05, tall: 0.3, tail: 'fork',  pattern: 'plain' },   blurb: 'Darts between the reed stems.' },
  { name: 'Silver Shiner',   tier: 0, waters: [0, 1, 3],    depth: [1, 5],   time: 'any',  kg: [0.05, 0.35], rate: 15, fight: 'steady', colors: ['#c9d6de', '#ffffff', '#7e97a8'], shape: { len: 1.0, tall: 0.32, tail: 'fork',  pattern: 'plain' },   blurb: 'Flashes like a dropped mirror.' },
  { name: 'Mudbutton Catfish', tier: 0, waters: [0, 2],     depth: [3, 7],   time: 'dusk', kg: [0.3, 1.6],  rate: 12, fight: 'bulldog', colors: ['#6b5a4a', '#cbb79e', '#453829'], shape: { len: 1.1, tall: 0.36, tail: 'round', pattern: 'speckle' }, blurb: 'Whiskers first, questions later.' },
  { name: 'Bramble Bass',    tier: 0, waters: [0, 1, 2],    depth: [1.5, 5], time: 'dawn', kg: [0.4, 2.2],  rate: 18, fight: 'jumper',  colors: ['#5e8f5a', '#e6efc8', '#33522f'], shape: { len: 1.05, tall: 0.4, tail: 'fan',   pattern: 'bands' },   blurb: 'Leaps first, thinks second.' },
  { name: 'Copper Roach',    tier: 0, waters: [1, 2, 3],    depth: [1, 4],   time: 'day',  kg: [0.15, 0.9], rate: 15, fight: 'steady',  colors: ['#c47b4a', '#f7ddba', '#8a4f26'], shape: { len: 0.95, tall: 0.4, tail: 'fork',  pattern: 'speckle' }, blurb: 'Scales the colour of old pennies.' },
  { name: 'Willow Chub',     tier: 0, waters: [0, 1],       depth: [0.5, 3], time: 'any',  kg: [0.2, 1.1],  rate: 13, fight: 'steady',  colors: ['#7d9b76', '#eef3d8', '#4c6b47'], shape: { len: 1.15, tall: 0.34, tail: 'round', pattern: 'plain' },   blurb: 'Plump, placid, under every willow.' },
  { name: 'Sandskipper',     tier: 0, waters: [0, 3],       depth: [2, 6],   time: 'day',  kg: [0.05, 0.3], rate: 17, fight: 'dasher',  colors: ['#d9c08a', '#faf0d2', '#a8894f'], shape: { len: 0.8, tall: 0.38, tail: 'fan',   pattern: 'spots' },   blurb: 'Hops along the lake bed.' },
  { name: 'Mist Minnow',     tier: 0, waters: [1, 3, 4],    depth: [0.5, 3], time: 'dawn', kg: [0.03, 0.2], rate: 19, fight: 'dasher',  colors: ['#b9cdd8', '#f4fafc', '#8fb0c2'], shape: { len: 0.9, tall: 0.28, tail: 'fork',  pattern: 'plain' },   blurb: 'Gone before the mist lifts.' },
  // ---- Uncommon (9): worth reading the water for ----
  { name: 'Amber Trout',     tier: 1, waters: [1, 3, 4],    depth: [2, 7],   time: 'dawn', kg: [0.5, 2.8],  rate: 30, fight: 'jumper',  colors: ['#d99a4e', '#fbe8c4', '#9c5a24'], shape: { len: 1.15, tall: 0.36, tail: 'fork',  pattern: 'spots' },   blurb: 'Cold water, warm colours.' },
  { name: 'Marsh Pike',      tier: 1, waters: [2],          depth: [1, 4],   time: 'dusk', kg: [0.8, 4.5],  rate: 28, fight: 'dasher',  colors: ['#4f7a4a', '#d8e6b8', '#2c4a2c'], shape: { len: 1.45, tall: 0.26, tail: 'fork',  pattern: 'spots' },   blurb: 'A green torpedo in the reeds.' },
  { name: 'Cobalt Perch',    tier: 1, waters: [3, 4],       depth: [3, 9],   time: 'day',  kg: [0.3, 1.4],  rate: 34, fight: 'steady',  colors: ['#2e6fb8', '#cfe8fb', '#173f6e'], shape: { len: 0.95, tall: 0.44, tail: 'fan',   pattern: 'bands' },   blurb: 'Blue as deep glass.' },
  { name: 'Emberfin',        tier: 1, waters: [1, 2],       depth: [1, 4],   time: 'dusk', kg: [0.2, 1.0],  rate: 36, fight: 'spinner', colors: ['#e2583a', '#ffd9a8', '#8f2b18'], shape: { len: 0.9, tall: 0.48, tail: 'fan',   pattern: 'bands' },   blurb: 'Glows like a banked coal.' },
  { name: 'Glacier Char',    tier: 1, waters: [3, 4],       depth: [5, 12],  time: 'any',  kg: [0.6, 3.2],  rate: 38, fight: 'diver',   colors: ['#7fb8c9', '#eefafd', '#e2703a'], shape: { len: 1.15, tall: 0.34, tail: 'fork',  pattern: 'spots' },   blurb: 'Born under ice, orange-bellied.' },
  { name: 'Velvet Eel',      tier: 1, waters: [2, 3],       depth: [4, 10],  time: 'dusk', kg: [0.4, 2.4],  rate: 40, fight: 'spinner', colors: ['#3a3f5e', '#9aa3c9', '#23263d'], shape: { len: 1.7, tall: 0.18, tail: 'point', pattern: 'plain' },   blurb: 'A ribbon that ties knots in lines.' },
  { name: 'Thistledown Carp', tier: 1, waters: [0, 2],      depth: [2, 6],   time: 'day',  kg: [1.0, 5.5],  rate: 24, fight: 'bulldog', colors: ['#b08a4f', '#f3e2bc', '#75582c'], shape: { len: 1.2, tall: 0.42, tail: 'round', pattern: 'speckle' }, blurb: 'Slow, heavy, immovable.' },
  { name: 'Storm Shad',      tier: 1, waters: [1, 3],       depth: [1, 5],   time: 'any',  kg: [0.25, 1.2], rate: 32, fight: 'dasher',  colors: ['#5e7d99', '#e8f1f8', '#33495e'], shape: { len: 1.1, tall: 0.36, tail: 'fork',  pattern: 'bands' },   blurb: 'Feeds hardest when rain hits.' },
  { name: 'Honeygill',       tier: 1, waters: [0, 1, 2],    depth: [0.5, 3], time: 'day',  kg: [0.15, 0.8], rate: 33, fight: 'jumper',  colors: ['#e8b13c', '#fff6d8', '#b87a1e'], shape: { len: 0.85, tall: 0.5, tail: 'fan',   pattern: 'bands' },   blurb: 'Sweet-natured, acrobatic.' },
  // ---- Rare (8): the ones the logbook brags about ----
  { name: 'Mirror Koi',      tier: 2, waters: [0, 3],       depth: [1, 4],   time: 'day',  kg: [0.8, 4.0],  rate: 70, fight: 'steady',  colors: ['#f4f1ea', '#ffffff', '#e2583a'], shape: { len: 1.2, tall: 0.4, tail: 'fan',   pattern: 'spots' },   blurb: 'White silk, one red seal.' },
  { name: 'Aurora Trout',    tier: 2, waters: [4],          depth: [2, 8],   time: 'dawn', kg: [0.7, 3.6],  rate: 84, fight: 'jumper',  colors: ['#3fbfae', '#e2fbf2', '#b45fd0'], shape: { len: 1.15, tall: 0.36, tail: 'fork',  pattern: 'speckle' }, blurb: 'Northern lights, scaled.' },
  { name: 'Basalt Sturgeon', tier: 2, waters: [3],          depth: [7, 14],  time: 'any',  kg: [3, 14],     rate: 62, fight: 'bulldog', colors: ['#4a4f57', '#b9c0c9', '#26292f'], shape: { len: 1.5, tall: 0.3, tail: 'point', pattern: 'bands' },   blurb: 'Armoured like the lake bed.' },
  { name: 'Moonveil Skate',  tier: 2, waters: [2, 3],       depth: [5, 11],  time: 'dusk', kg: [1.2, 6],    rate: 76, fight: 'diver',   colors: ['#8d9bb8', '#eef2fb', '#55627f'], shape: { len: 1.05, tall: 0.2, tail: 'point', pattern: 'spots' },   blurb: 'Flies slow circles in the dark.' },
  { name: 'Scarlet Dragonfish', tier: 2, waters: [2, 4],    depth: [1, 5],   time: 'dawn', kg: [0.6, 3.4],  rate: 92, fight: 'dasher',  colors: ['#c22e3a', '#ffd9c9', '#6e1420'], shape: { len: 1.35, tall: 0.32, tail: 'fan',   pattern: 'bands' },   blurb: 'A banner of red silk.' },
  { name: 'Sapphire Serpentfish', tier: 2, waters: [3, 4],  depth: [4, 10],  time: 'dusk', kg: [0.9, 4.8],  rate: 88, fight: 'spinner', colors: ['#2456c8', '#c9dcfb', '#122a66'], shape: { len: 1.6, tall: 0.24, tail: 'point', pattern: 'bands' },   blurb: 'Blue lightning, coiled.' },
  { name: 'Gilt Tench',      tier: 2, waters: [0, 2],       depth: [2, 6],   time: 'day',  kg: [0.7, 3.8],  rate: 74, fight: 'bulldog', colors: ['#c9a227', '#fbf0c4', '#7d6210'], shape: { len: 1.15, tall: 0.42, tail: 'round', pattern: 'plain' },   blurb: 'Solid gold, shy as a rumour.' },
  { name: 'Phantom Gar',     tier: 2, waters: [1, 2],       depth: [1, 5],   time: 'dusk', kg: [1.0, 5.2],  rate: 80, fight: 'dasher',  colors: ['#9fb4a8', '#f0f7f2', '#5d7a6c'], shape: { len: 1.65, tall: 0.22, tail: 'point', pattern: 'spots' },   blurb: 'A ghost with a beak.' },
  // ---- Epic (4): season-defining catches ----
  { name: 'Crown Mahseer',   tier: 3, waters: [1, 4],       depth: [3, 9],   time: 'dawn', kg: [4, 16],     rate: 150, fight: 'jumper', colors: ['#d8a83c', '#fdf3d0', '#8a5f14'], shape: { len: 1.3, tall: 0.4, tail: 'fork',  pattern: 'speckle' }, blurb: 'Royalty of the fast water.' },
  { name: 'Old Leviathan',   tier: 3, waters: [3],          depth: [8, 15],  time: 'dusk', kg: [8, 30],     rate: 140, fight: 'bulldog', colors: ['#37474f', '#a8bcc4', '#1b262c'], shape: { len: 1.55, tall: 0.38, tail: 'round', pattern: 'speckle' }, blurb: 'Older than the boat. Older than the dock.' },
  { name: 'Prism Arapaima',  tier: 3, waters: [2],          depth: [2, 7],   time: 'day',  kg: [6, 24],     rate: 165, fight: 'diver',   colors: ['#7a4fa3', '#e8dcfb', '#c23a6e'], shape: { len: 1.6, tall: 0.34, tail: 'round', pattern: 'speckle' }, blurb: 'Every scale a different dusk.' },
  { name: 'Tempest Pike',    tier: 3, waters: [1, 3],       depth: [2, 8],   time: 'any',  kg: [5, 20],     rate: 155, fight: 'dasher',  colors: ['#2f5d50', '#cfe8d8', '#173a30'], shape: { len: 1.6, tall: 0.28, tail: 'fork',  pattern: 'spots' },   blurb: 'It hunts in thunderstorms.' },
  // ---- Legendary (5): one named boss per water, drawn to a fertile lake ----
  { name: 'Solmere, First Light', tier: 4, waters: [0], depth: [1, 4],   time: 'dawn', kg: [6, 12],    rate: 320, fight: 'jumper',  colors: ['#ffb52e', '#fff8e0', '#e2703a'], shape: { len: 1.35, tall: 0.46, tail: 'fan',   pattern: 'speckle' }, blurb: 'The first fish the dawn ever made.' },
  { name: 'Old Pineheart',   tier: 4, waters: [1],          depth: [3, 9],   time: 'dusk', kg: [10, 20],   rate: 340, fight: 'bulldog', colors: ['#2e5339', '#cfe3c0', '#14291a'], shape: { len: 1.5, tall: 0.4, tail: 'round', pattern: 'bands' },   blurb: 'Bark-backed, root-strong.' },
  { name: 'The Heron King',  tier: 4, waters: [2],          depth: [1, 5],   time: 'dawn', kg: [8, 16],    rate: 360, fight: 'dasher',  colors: ['#e8e4da', '#ffffff', '#c9a227'], shape: { len: 1.55, tall: 0.34, tail: 'fork',  pattern: 'bands' },   blurb: 'White, crowned, utterly unbothered.' },
  { name: 'Vesskar the Mirror', tier: 4, waters: [3],       depth: [9, 16],  time: 'any',  kg: [14, 28],   rate: 400, fight: 'diver',   colors: ['#b9d4e8', '#ffffff', '#3a6ea8'], shape: { len: 1.6, tall: 0.36, tail: 'point', pattern: 'speckle' }, blurb: 'You see yourself in its flank. It sees you.' },
  { name: 'Aurora, Mother of Glass', tier: 4, waters: [4], depth: [3, 10],  time: 'dawn', kg: [12, 26],   rate: 460, fight: 'spinner', colors: ['#2ee6b8', '#eafff8', '#8a5fe8'], shape: { len: 1.6, tall: 0.4, tail: 'fan',   pattern: 'speckle' }, blurb: 'The lake itself, wearing a fish.' },
];

export const speciesInWater = (waterIndex) => SPECIES.filter((s) => s.waters.includes(waterIndex));
export const legendaryOfWater = (waterIndex) => SPECIES.find((s) => s.tier === 4 && s.waters[0] === waterIndex);

// How eagerly a species takes a lure right now: depth overlap, feeding time, weather,
// lure appetite and — the heart of GLASSWATER — lake fertility, which fattens rare fish first.
export function biteWeight(species, ctx) {
  const [dLo, dHi] = species.depth;
  const depthFit = ctx.lureDepthM >= dLo - 1 && ctx.lureDepthM <= dHi + 1 ? 1 : 0.12;
  const timeFit = species.time === 'any' || species.time === ctx.phase ? 1.6 : 0.55;
  const weatherFit = ctx.weather === 'rain' && species.name === 'Storm Shad' ? 3
    : ctx.weather === 'rain' ? 1.25 : ctx.weather === 'mist' ? 0.85 : 1;
  const lureFit = 1 + (ctx.lureAppetite[species.tier] || 0);
  const tierBase = [100, 42, 15, 4.2, 0.55][species.tier];
  const fertilityLift = 1 + (ctx.fertility - 1) * [0.15, 0.5, 1.1, 1.9, 3.2][species.tier];
  const legendaryGate = species.tier === 4 && ctx.fertility < 1.8 ? 0.04 : 1;
  // A longer cast reaches less-fished water: rare tiers answer it, commons barely care.
  const castLift = 1 + (ctx.castFrac || 0) * [0, 0.1, 0.35, 0.6, 0.9][species.tier];
  return tierBase * depthFit * timeFit * weatherFit * lureFit * fertilityLift * legendaryGate * castLift;
}

// Coin value of a landed fish: common fish pay the rent, a legendary pays for the season.
export function fishValue(species, kg, trophy = false) {
  const tierScale = [5, 4, 2.6, 1.7, 1.25][species.tier];
  return Math.round(kg * species.rate * tierScale * (trophy ? 1.5 : 1));
}

// Roll one hooked fish: species, weight (fertility grows them), coin value, fight stamina.
export function rollCatch(rng, waterIndex, ctx) {
  const pool = speciesInWater(waterIndex);
  const species = pickWeighted(rng, pool, (s) => biteWeight(s, ctx));
  const sizeRoll = Math.pow(rng(), 1.6); // most fish modest, a few monsters
  const grown = clamp((ctx.fertility - 1) / 2, 0, 1) * 0.45; // a fertile lake grows bigger fish
  const t = clamp(sizeRoll * (1 - grown) + grown * (0.55 + 0.45 * rng()), 0, 1);
  const kg = species.kg[0] + (species.kg[1] - species.kg[0]) * t;
  const trophy = t > 0.92;
  const value = fishValue(species, kg, trophy);
  return {
    species, kg, value, trophy,
    stamina: 26 + kg * 7 + species.tier * 16,
    strength: 0.55 + Math.min(1.6, kg * 0.16) + species.tier * 0.22,
  };
}

// Drawn length in pixels for a fish of this weight — cube-root so monsters read huge, not absurd.
export function fishPixelLength(species, kg) {
  return clamp(52 * Math.cbrt(Math.max(0.02, kg)) * species.shape.len, 26, 340);
}
