// tackle.js — GLASSWATER's shop stock: 12 lures that fish different depths and appetites,
// and 8 rod-and-reel rigs that change the cast, the line and the fight.

// depthM: where the lure swims. appetite[tier]: extra bite weight per rarity tier (species.js).
export const LURES = [
  { name: 'Bread Crumb',       price: 0,    depthM: 0.6, appetite: [0.5, 0, 0, 0, 0],       blurb: 'Surface crumbs for small fry.' },
  { name: 'Garden Worm',       price: 25,   depthM: 2.5, appetite: [0.4, 0.3, 0, 0, 0],     blurb: 'The honest classic.' },
  { name: 'Corn Kernel',       price: 45,   depthM: 3.5, appetite: [0.3, 0.4, 0.1, 0, 0],   blurb: 'Carp cannot resist gold.' },
  { name: 'Feather Fly',       price: 80,   depthM: 0.4, appetite: [0.2, 0.5, 0.2, 0, 0],   blurb: 'Skims the dawn film.' },
  { name: 'Copper Spoon',      price: 130,  depthM: 4.5, appetite: [0.1, 0.5, 0.3, 0, 0],   blurb: 'Flashes like a fleeing shiner.' },
  { name: 'Glass Minnow',      price: 200,  depthM: 3,   appetite: [0, 0.5, 0.5, 0.1, 0],   blurb: 'Transparent, therefore invisible.' },
  { name: 'Frog Popper',       price: 280,  depthM: 0.3, appetite: [0, 0.4, 0.6, 0.2, 0],   blurb: 'Pops. Bass and worse answer.' },
  { name: 'Glow Grub',         price: 380,  depthM: 7,   appetite: [0, 0.3, 0.6, 0.3, 0],   blurb: 'A lantern for the deep dark.' },
  { name: 'Ember Jig',         price: 520,  depthM: 6,   appetite: [0, 0.2, 0.7, 0.4, 0.1], blurb: 'Falls like a struck match.' },
  { name: 'Mirror Spinner',    price: 720,  depthM: 5,   appetite: [0, 0.1, 0.8, 0.5, 0.2], blurb: 'Throws the whole lake back.' },
  { name: 'Aurora Ribbon',     price: 1000, depthM: 4,   appetite: [0, 0, 0.8, 0.8, 0.5],   blurb: 'Woven from northern light.' },
  { name: 'Leviathan Swimbait', price: 1500, depthM: 8,  appetite: [0, 0, 0.4, 1.0, 0.9],   blurb: 'Only monsters bite monsters.' },
];

// power: cast distance. lineKg: tension the line survives. reel: metres per second wound in.
export const RIGS = [
  { name: 'Twig & Twine',        price: 0,    power: 0.55, lineKg: 6,  reel: 46, blurb: 'It bends. It holds. Mostly.' },
  { name: 'Bamboo Cane',         price: 90,   power: 0.65, lineKg: 9,  reel: 54, blurb: 'Grandfather swore by it.' },
  { name: 'Pinewood Rod',        price: 220,  power: 0.75, lineKg: 13, reel: 64, blurb: 'Straight-grained and true.' },
  { name: 'Carbon Flick',        price: 450,  power: 0.85, lineKg: 18, reel: 76, blurb: 'Casts like a thrown dart.' },
  { name: 'Heron Feather Rod',   price: 800,  power: 0.92, lineKg: 24, reel: 88, blurb: 'Light enough to feel a thought.' },
  { name: 'Mirrordeep Graphite', price: 1300, power: 1.0,  lineKg: 32, reel: 102, blurb: 'Built for the sixteen-metre dark.' },
  { name: 'Aurora Silk Rig',     price: 2000, power: 1.08, lineKg: 42, reel: 118, blurb: 'Silk line, singing guides.' },
  { name: 'Glasswater Masterwork', price: 3200, power: 1.18, lineKg: 58, reel: 138, blurb: 'The lake made this rod. Probably.' },
];

// Fertility bookkeeping — the signature mechanic in one place so HUD, fight and logbook agree:
// releasing a fish feeds the lake (+, scaled by rarity); keeping one takes from it (−).
export const FERTILITY_MIN = 1.0, FERTILITY_MAX = 3.0;
export const fertilityGainOnRelease = (species) => 0.14 + species.tier * 0.08;
export const fertilityLossOnKeep = (species) => 0.06 + species.tier * 0.03;
export const applyFertility = (current, delta) =>
  Math.max(FERTILITY_MIN, Math.min(FERTILITY_MAX, current + delta));
