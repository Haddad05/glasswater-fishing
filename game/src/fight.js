// fight.js — the cast-to-catch contest: bite timing, then a tension fight where each
// species' fight style (dasher, diver, jumper, bulldog, spinner, steady) must be read,
// not mashed. Hold to reel, release to let it run; red-line the tension and the line snaps.
import { clamp, randRange } from './util.js';

export const FIGHT_STYLE_BLURB = {
  steady: 'Steady pull — keep the tension in the green.',
  dasher: 'Dasher — bursts away; let it run, then wind.',
  diver: 'Diver — sounds deep; ease off or snap.',
  jumper: 'Jumper — leaps and shakes; slack kills the hook.',
  bulldog: 'Bulldog — heavy head-shakes spike the tension.',
  spinner: 'Spinner — rolls and twists; tension pulses.',
};

// Seconds until a bite, from lure depth, weather, fertility and whether the angler jigs.
export function biteDelaySeconds(rng, { weatherRate, fertility, jigging }) {
  const base = randRange(rng, 2.2, 6.5);
  return base / (weatherRate * (0.8 + fertility * 0.25) * (jigging ? 1.5 : 1));
}

// Reaction quality when the "!" shows: perfect hooks start the fight in your favour.
export function hookQuality(reactionSeconds) {
  if (reactionSeconds <= 0.28) return 'perfect';
  if (reactionSeconds <= 0.65) return 'good';
  return 'late';
}

export function createFight(caught, rig, quality, startDistPx, startDepthM, rng = Math.random) {
  return {
    caught, rig, quality,
    style: caught.species.fight,
    dist: startDistPx, maxDist: startDistPx + 190,
    depthM: startDepthM, homeDepthM: startDepthM,
    stamina: caught.stamina, staminaMax: caught.stamina,
    tension: quality === 'perfect' ? 0.3 : quality === 'good' ? 0.45 : 0.62,
    overTensionTime: 0, surgeTimer: randRange(rng, 1.2, 2.4), // seeded rng: autotest/screenshots reproduce
    surging: 0, jumpTimer: 0, shakePhase: 0, time: 0,
    landed: false, snapped: false, escaped: false,
  };
}

// One simulation step. reeling: angler holds the reel. Returns event flags for sfx/splashes.
export function stepFight(f, dt, reeling, rng) {
  const events = { surgeStarted: false, jumped: false, headShake: false };
  if (f.landed || f.snapped || f.escaped) return events;
  f.time += dt;
  const tired = 1 - f.stamina / f.staminaMax; // 0 fresh → 1 spent
  const pull = f.caught.strength * (1 - tired * 0.72);

  // Surge scheduling per style: dashers burst often, bulldogs lean constantly.
  f.surgeTimer -= dt;
  if (f.surgeTimer <= 0 && f.surging <= 0) {
    f.surging = { dasher: 0.9, diver: 1.4, jumper: 0.7, bulldog: 1.8, spinner: 1.1, steady: 0.8 }[f.style];
    f.surgeTimer = randRange(rng, 1.4, 3.0) * (0.7 + tired * 0.9);
    events.surgeStarted = true;
    if (f.style === 'jumper' && f.depthM < 2.2) { events.jumped = true; f.jumpTimer = 0.55; }
    if (f.style === 'bulldog') events.headShake = true;
  }
  const surgeForce = f.surging > 0 ? pull * 1.9 : pull * 0.55;
  if (f.surging > 0) f.surging -= dt;
  if (f.jumpTimer > 0) f.jumpTimer -= dt;
  f.shakePhase += dt * (f.style === 'spinner' ? 9 : 5);

  // Depth behaviour: divers sound, jumpers rise, tired fish float up toward the boat.
  const depthTarget = f.style === 'diver' && f.surging > 0 ? f.homeDepthM + 4.5
    : f.style === 'jumper' ? Math.max(0.4, f.homeDepthM - 1.6)
    : f.homeDepthM * (1 - tired * 0.55);
  f.depthM += clamp(depthTarget - f.depthM, -dt * 2.2, dt * 2.2);

  // Distance: reeling winds line in against the fish; letting go gives line back on a surge.
  const reelSpeed = f.rig.reel * (f.tension > 0.92 ? 0.25 : 1);
  if (reeling) f.dist -= (reelSpeed - surgeForce * 26) * dt;
  else f.dist += (f.surging > 0 ? surgeForce * 34 : pull * 5) * dt;
  f.dist = clamp(f.dist, 0, f.maxDist + 60);

  // Tension: reeling against force loads the line; spinner/head-shake add pulses.
  const lineRating = clamp(f.rig.lineKg / (4 + f.caught.kg * 1.6), 0.45, 2.2);
  let load = reeling ? 0.34 + surgeForce * 0.5 : 0.1 + surgeForce * 0.16;
  if (f.style === 'spinner') load += Math.sin(f.shakePhase) * 0.13;
  if (f.style === 'bulldog' && f.surging > 0) load += Math.abs(Math.sin(f.shakePhase * 1.7)) * 0.16;
  if (f.jumpTimer > 0 && !reeling) load = 0.04; // slack line on a jump risks the hook (below)
  const target = clamp(load / lineRating, 0.03, 1.25);
  f.tension += clamp(target - f.tension, -dt * 1.9, dt * 1.5);

  // Stamina drains fastest when the angler keeps tension in the sweet zone.
  const sweet = f.tension > 0.35 && f.tension < 0.85;
  f.stamina -= dt * (reeling ? (sweet ? 7.5 : 3.2) : 1.1) * (0.7 + f.caught.strength * 0.3);
  f.stamina = Math.max(0, f.stamina);

  // Endings: landed at the boat, snapped in the red, escaped at full stretch,
  // or thrown hook if a jumper gets slack line.
  if (f.dist <= 26) f.landed = true;
  if (f.tension >= 1) { f.overTensionTime += dt; if (f.overTensionTime > 0.38) f.snapped = true; }
  else f.overTensionTime = Math.max(0, f.overTensionTime - dt * 2);
  if (f.dist >= f.maxDist + 55 && f.surging > 0) f.escaped = true;
  if (f.jumpTimer > 0.3 && !reeling && f.tension < 0.08 && rng() < dt * 0.55) f.escaped = true;
  return events;
}

// Cast power 0..1 → splash distance from the boat, scaled by the rig.
export const castDistancePx = (power, rig) => 170 + power * 560 * rig.power;
