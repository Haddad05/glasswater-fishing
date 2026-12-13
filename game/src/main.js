// main.js — GLASSWATER game state and loop: cast → bite → tension fight →
// release-or-keep decision → logbook/shop → day summary → 7-day season.
// Keyboard + mouse, procedural audio, zero network. ?shot= stages screenshots,
// ?autotest=1 / ?autotest=smart play the whole loop with bots (see runAutotest).
import { SPECIES, speciesInWater, rollCatch, fishValue } from './species.js';
import { WATERS, contractForDay, weatherForDay, weatherAt, phaseOf, DAY_START_MIN, DAY_END_MIN, SEASON_DAYS } from './waters.js';
import { LURES, RIGS, fertilityGainOnRelease, fertilityLossOnKeep, applyFertility } from './tackle.js';
import { biteDelaySeconds, hookQuality, createFight, stepFight, castDistancePx, FIGHT_STYLE_BLURB } from './fight.js';
import { checkFeats } from './feats.js';
import { drawScene, drawHud, VIEW, depthToY, hookedFishPos } from './render.js';
import { drawCatchDecision, drawLogbookShop, drawWatersMenu, drawDaySummary, drawSeasonEnd } from './logbook.js';
import * as sfx from './audio.js';
import { makeRng, clamp, randRange, fmtMult, fmtCoins } from './util.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let viewScale = 1, viewOffX = 0, viewOffY = 0;
function resize() {
  canvas.width = innerWidth * devicePixelRatio;
  canvas.height = innerHeight * devicePixelRatio;
  viewScale = Math.min(canvas.width / VIEW.W, canvas.height / VIEW.H);
  viewOffX = (canvas.width - VIEW.W * viewScale) / 2;
  viewOffY = (canvas.height - VIEW.H * viewScale) / 2;
}
addEventListener('resize', resize);
resize();

// ---------- state ----------
const seed = Number(params.get('seed')) || (params.has('shot') || params.has('autotest') ? 7 : Date.now() % 100000);
const rng = makeRng(seed);
const state = {};
function freshDayStats() {
  return { caught: 0, kept: 0, released: 0, earned: 0, log: [], bestName: null, bestKg: 0 };
}
function newSeason() {
  Object.assign(state, {
    screen: 'menu', overlay: null, seasonStarted: false,
    day: 1, clockMin: DAY_START_MIN + 50, clockRate: 5.6, // game-minutes per real second (~2.5 min/day)
    dayWeather: weatherForDay(rng), waterIndex: 0,
    fertility: 1.0, coins: 40,
    lureIndex: 0, rigIndex: 0, ownedLures: new Set([0]), ownedRigs: new Set([0]),
    unlockedWaters: new Set([0]),
    phase: 'idle', power: 0, powerDir: 1, aimTrim: 0,
    bobber: { x: 0, y: 0, t: 0, fromX: 0, fromY: 0, toX: 0 },
    lureDepthM: 1, biteTimer: 0, biteElapsed: 0, jigging: false, jigTimer: 0,
    hooked: null, fight: null, pendingCatch: null, reeling: false,
    dayStats: freshDayStats(), contract: contractForDay(1), contractBonusPaid: false,
    seasonStats: {
      casts: 0, caught: 0, kept: 0, released: 0, earned: 0, perfectHooks: 0, snaps: 0,
      bestTier: -1, heaviestKg: 0, trophies: 0, bestFertility: 1, bestDayEarned: 0,
      contractsMet: 0, watersFished: 1, speciesSet: new Set(), seasonWon: false,
    },
    featsEarned: new Set(), ambientFish: [], particles: [], ripples: [],
    toasts: [], toastUntil: [], message: null, buttons: [],
    mouse: { x: 640, y: 360, down: false }, time: 0, shotMode: params.has('shot'),
    watersVisited: new Set([0]), reelClickTimer: 0, bubbleTimer: 0,
  });
  state.decor = makeDecor(state.waterIndex);
  stockAmbientFish();
}

// Deterministic scenery per water: ridges, pines, plants, rocks, clouds, motes.
function makeDecor(waterIndex) {
  const r = makeRng(1000 + waterIndex * 131);
  const ridge = (n, hMax) => Array.from({ length: n }, (_, i) => ({
    x: (i / (n - 1)) * (VIEW.W + 80) - 40 + randRange(r, -30, 30),
    h: randRange(r, hMax * 0.35, hMax),
  }));
  return {
    ridgeFar: ridge(9, 215), ridgeNear: ridge(11, 128),
    pines: Array.from({ length: 26 }, () => {
      const side = r() < 0.5;
      return { x: side ? randRange(r, 2, 190) : randRange(r, 1060, 1278), h: randRange(r, 34, 86) };
    }),
    plants: Array.from({ length: 34 }, () => ({
      x: randRange(r, 30, 1210), h: randRange(r, 46, 150), phase: randRange(r, 0, 6.28), flower: r() < 0.3,
    })),
    rocks: Array.from({ length: 9 }, () => ({ x: randRange(r, 60, 1220), r: randRange(r, 14, 42) })),
    reeds: Array.from({ length: 16 }, (_, i) => ({ x: 8 + i * 9 + randRange(r, -3, 3), h: randRange(r, 52, 104), phase: randRange(r, 0, 6.28) })),
    clouds: Array.from({ length: 6 }, () => ({
      x: randRange(r, 0, 1280), y: randRange(r, 34, 150), speed: randRange(r, 4, 11),
      puffs: Array.from({ length: 5 }, () => ({ dx: randRange(r, -46, 46), dy: randRange(r, -15, 11), r: randRange(r, 15, 29) })),
    })),
    motes: Array.from({ length: 70 }, () => ({
      x: randRange(r, 0, 1280), y: randRange(r, VIEW.waterY + 24, VIEW.bottomY - 30),
      r: randRange(r, 0.8, 2.4), drift: randRange(r, 2, 7), phase: randRange(r, 0, 6.28),
    })),
  };
}

function stockAmbientFish() {
  const water = WATERS[state.waterIndex];
  const pool = speciesInWater(state.waterIndex).filter((s) => s.tier <= 2);
  state.ambientFish = Array.from({ length: 15 }, (_, i) => {
    const species = pool[Math.floor(rng() * pool.length)];
    const depthM = randRange(rng, species.depth[0], Math.min(species.depth[1], water.maxDepthM - 0.6));
    return {
      species, kg: randRange(rng, species.kg[0], species.kg[0] + (species.kg[1] - species.kg[0]) * 0.4),
      x: randRange(rng, 60, 1220), y: depthToY(depthM, water), depthM,
      dir: rng() < 0.5 ? 1 : -1, speed: randRange(rng, 14, 38) * (species.tier === 0 ? 1.25 : 0.9),
      swim: randRange(rng, 0, 6.28), seed: i * 3 + 1, alpha: randRange(rng, 0.55, 0.95),
    };
  });
}

function setWater(index) {
  state.waterIndex = index;
  state.decor = makeDecor(index);
  stockAmbientFish();
  state.watersVisited.add(index);
  state.seasonStats.watersFished = state.watersVisited.size;
  state.phase = 'idle';
  state.fight = null;
}

function say(text, color = '#ffffff', seconds = 2.2) {
  state.message = { text, color, until: state.time + seconds };
  statusEl.textContent = text;
}
function toast(text) {
  state.toasts.push(text);
  state.toastUntil.push(state.time + 3.4);
}
function awardFeats() {
  for (const feat of checkFeats(state.seasonStats, state.featsEarned)) {
    toast(`${feat.icon} FEAT EARNED: ${feat.name} — ${feat.blurb}`);
    sfx.sfxFeat();
  }
}
function checkUnlocks() {
  WATERS.forEach((water, i) => {
    if (!state.unlockedWaters.has(i) && state.coins >= water.unlockCoins && state.day >= water.unlockDay) {
      state.unlockedWaters.add(i);
      toast(`NEW WATER UNLOCKED: ${water.name}!`);
      sfx.sfxFanfare(2);
    }
  });
}

// ---------- particles ----------
function splash(x, count = 16, power = 1) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + randRange(rng, -8, 8), y: VIEW.waterY,
      vx: randRange(rng, -70, 70) * power, vy: randRange(rng, -190, -60) * power,
      life: randRange(rng, 0.4, 0.9), size: randRange(rng, 1.6, 3.8), color: '#eaf8ff', gravity: 520,
    });
  }
  state.ripples.push({ x, r: 12, alpha: 0.75 });
}
function bubbles(x, y, count = 8) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + randRange(rng, -16, 16), y: y + randRange(rng, -8, 8),
      vx: randRange(rng, -8, 8), vy: randRange(rng, -46, -22),
      life: randRange(rng, 0.7, 1.6), size: randRange(rng, 1.4, 3.4), color: 'rgba(220,248,255,0.85)', gravity: -30,
    });
  }
}

// ---------- core actions (mouse, keys and the autotest bot all call these) ----------
function pressAction() {
  sfx.ensureAudio();
  if (state.screen !== 'fishing' || state.overlay) return;
  if (state.phase === 'idle') { state.phase = 'charging'; state.power = 0; state.powerDir = 1; }
  else if (state.phase === 'waiting') {
    state.jigging = true; state.jigTimer = 0.85;
    state.biteTimer -= 0.55; // a jigged lure gets noticed sooner
    bubbles(state.bobber.x, depthToY(state.lureDepthM, WATERS[state.waterIndex]), 5);
  } else if (state.phase === 'bite') hookNow();
  else if (state.phase === 'fighting') state.reeling = true;
}
function releaseAction() {
  if (state.phase === 'charging' && state.screen === 'fishing' && !state.overlay) castNow();
  state.reeling = false;
}
function castNow() {
  const rig = RIGS[state.rigIndex];
  const power = clamp(state.power + state.aimTrim, 0.08, 1);
  const dist = castDistancePx(power, rig);
  state.bobber = {
    x: VIEW.boatX + 120, y: VIEW.waterY - 150, t: 0,
    fromX: VIEW.boatX + 120, fromY: VIEW.waterY - 150, toX: VIEW.boatX + 96 + dist,
  };
  state.phase = 'casting';
  state.seasonStats.casts++;
  sfx.sfxCast();
  awardFeats();
}
function splashDown() {
  const water = WATERS[state.waterIndex];
  const lure = LURES[state.lureIndex];
  state.lureDepthM = clamp(lure.depthM, 0.3, water.maxDepthM - 0.5);
  state.phase = 'waiting';
  const weather = weatherAt(state.dayWeather, state.clockMin);
  state.biteTimer = biteDelaySeconds(rng, {
    weatherRate: weather.biteRate, fertility: state.fertility, jigging: false,
  });
  splash(state.bobber.x, 18, 0.9);
  sfx.sfxSplash(false);
}
function triggerBite() {
  const water = WATERS[state.waterIndex];
  state.hooked = rollCatch(rng, state.waterIndex, {
    lureDepthM: state.lureDepthM, phase: phaseOf(state.clockMin),
    weather: weatherAt(state.dayWeather, state.clockMin).id,
    lureAppetite: LURES[state.lureIndex].appetite, fertility: state.fertility,
    castFrac: clamp((state.bobber.x - (VIEW.boatX + 96)) / 700, 0, 1), // farther = rarer water
  });
  state.hooked.seed = 1 + Math.floor(rng() * 90);
  state.phase = 'bite';
  state.biteElapsed = 0;
  splash(state.bobber.x, 22, 1.15);
  sfx.sfxBite();
}
function hookNow() {
  const quality = hookQuality(state.biteElapsed);
  if (quality === 'perfect') state.seasonStats.perfectHooks++;
  const dist = state.bobber.x - (VIEW.boatX + 96);
  state.fight = createFight(state.hooked, RIGS[state.rigIndex], quality, dist, state.lureDepthM, rng);
  state.phase = 'fighting';
  state.reeling = true;
  say(quality === 'perfect' ? '⚡ PERFECT HOOK!' : quality === 'good' ? 'Hooked!' : 'Late hook — hold on!',
    quality === 'perfect' ? '#ffd93c' : '#ffffff', 1.4);
  sfx.sfxHook(quality === 'perfect');
  splash(state.bobber.x, 26, 1.3);
  awardFeats();
}
function landFish() {
  state.pendingCatch = state.fight.caught;
  state.phase = 'caught';
  state.overlay = 'catch';
  state.reeling = false;
  splash(VIEW.boatX + 110, 34, 1.5);
  sfx.sfxSplash(true);
  sfx.sfxFanfare(state.pendingCatch.species.tier);
}
function loseFish(reason) {
  if (reason === 'snapped') { state.seasonStats.snaps++; sfx.sfxSnap(); say('💥 LINE SNAPPED! Ease off in the red.', '#ffb0a0', 2.6); }
  else say('🌊 It threw the hook…', '#cfe9f7', 2.2);
  state.phase = 'idle';
  state.fight = null;
  state.reeling = false;
}
function resolveCatch(release) {
  const c = state.pendingCatch;
  if (!c) return;
  const ds = state.dayStats, ss = state.seasonStats;
  ds.caught++; ss.caught++;
  ss.bestTier = Math.max(ss.bestTier, c.species.tier);
  ss.heaviestKg = Math.max(ss.heaviestKg, c.kg);
  if (c.trophy) ss.trophies++;
  ss.speciesSet.add(c.species.name);
  if (c.kg > ds.bestKg) { ds.bestKg = c.kg; ds.bestName = c.species.name; }
  if (release) {
    const before = state.fertility;
    state.fertility = applyFertility(state.fertility, fertilityGainOnRelease(c.species));
    ds.released++; ss.released++;
    say(`Released! Fertility ${fmtMult(before)} → ${fmtMult(state.fertility)}`, '#8affb0', 2.4);
    sfx.sfxRelease();
    bubbles(VIEW.boatX + 130, VIEW.waterY + 60, 18);
  } else {
    state.fertility = applyFertility(state.fertility, -fertilityLossOnKeep(c.species));
    state.coins += c.value;
    ds.kept++; ss.kept++; ds.earned += c.value; ss.earned += c.value;
    say(`Kept ${c.species.name} for ${fmtCoins(c.value)}`, '#ffe9b0', 2.4);
    sfx.sfxCoins();
  }
  ss.bestFertility = Math.max(ss.bestFertility, state.fertility);
  ds.log.push({ species: c.species, kg: c.kg, value: c.value, kept: !release, seed: c.seed });
  state.pendingCatch = null;
  state.fight = null;
  state.overlay = null;
  state.phase = 'idle';
  awardFeats();
  checkUnlocks();
  maybeEndDay();
}
function maybeEndDay() {
  if (state.clockMin >= DAY_END_MIN && state.screen === 'fishing' && !state.overlay) endDay();
}
function endDay() {
  const ds = state.dayStats, c = state.contract;
  state.seasonStats.bestDayEarned = Math.max(state.seasonStats.bestDayEarned, ds.earned);
  if (!state.contractBonusPaid && ds.earned >= c.earn && ds.released >= c.releases) {
    state.contractBonusPaid = true;
    state.seasonStats.contractsMet++;
    const bonus = Math.round(c.earn * 0.3);
    state.coins += bonus;
    toast(`Contract met! Bonus +${fmtCoins(bonus)}`);
  }
  state.screen = 'dayend';
  state.phase = 'idle';
  awardFeats();
  checkUnlocks();
}
function nextDay() {
  if (state.day >= SEASON_DAYS) {
    state.seasonStats.seasonWon = state.seasonStats.contractsMet >= 5;
    state.screen = 'seasonend';
    awardFeats();
    return;
  }
  state.day++;
  state.clockMin = DAY_START_MIN + 30;
  state.dayWeather = weatherForDay(rng);
  state.dayStats = freshDayStats();
  state.contract = contractForDay(state.day);
  state.contractBonusPaid = false;
  state.fertility = applyFertility(1 + (state.fertility - 1) * 0.82, 0); // the lake rests overnight
  state.screen = 'fishing';
  checkUnlocks();
  say(`Day ${state.day} — contract: earn ${state.contract.earn}c, release ${state.contract.releases}`, '#ffe9b0', 3);
}
function buyOrEquip(kind, index) {
  const items = kind === 'lure' ? LURES : RIGS;
  const owned = kind === 'lure' ? state.ownedLures : state.ownedRigs;
  const item = items[index];
  if (!owned.has(index)) {
    if (state.coins < item.price) return;
    state.coins -= item.price;
    owned.add(index);
    toast(`Bought ${item.name}!`);
    sfx.sfxCoins();
  } else sfx.sfxUi();
  if (kind === 'lure') state.lureIndex = index; else state.rigIndex = index;
  checkUnlocks();
}
function handleButton(id) {
  sfx.ensureAudio();
  if (id === 'release-fish') resolveCatch(true);
  else if (id === 'keep-fish') resolveCatch(false);
  else if (id === 'open-logbook' || id === 'open-shop') { state.overlay = 'logbook'; sfx.sfxUi(); }
  else if (id === 'close-overlay') state.overlay = null;
  else if (id === 'open-menu') { state.screen = 'menu'; state.overlay = null; }
  else if (id.startsWith('water-')) { setWater(Number(id.slice(6))); sfx.sfxUi(); }
  else if (id === 'start-fishing') {
    state.screen = 'fishing'; state.seasonStarted = true;
    say(`${WATERS[state.waterIndex].name} — hold to cast!`, '#ffffff', 2.4);
  } else if (id === 'next-day') nextDay();
  else if (id === 'play-again') { newSeason(); state.screen = 'menu'; }
  else if (id.startsWith('lure-')) buyOrEquip('lure', Number(id.slice(5)));
  else if (id.startsWith('rig-')) buyOrEquip('rig', Number(id.slice(4)));
}

// ---------- simulation ----------
function updateAmbient(dt) {
  const water = WATERS[state.waterIndex];
  const lureX = state.bobber.x, lureY = depthToY(state.lureDepthM, water);
  const attracting = state.phase === 'waiting' || state.phase === 'bite';
  for (const fish of state.ambientFish) {
    fish.swim += dt * (4 + fish.speed * 0.12);
    if (attracting && Math.abs(fish.x - lureX) < 300 && fish.species.tier <= 1) {
      // Curious fish circle the lure — the bite is telegraphed in the water.
      const tx = lureX + Math.sin(state.time * 1.6 + fish.seed) * 46;
      const ty = lureY + Math.cos(state.time * 2.1 + fish.seed) * 16;
      fish.dir = tx >= fish.x ? 1 : -1;
      fish.x += clamp(tx - fish.x, -dt * 66, dt * 66);
      fish.y += clamp(ty - fish.y, -dt * 44, dt * 44);
    } else {
      fish.x += fish.dir * fish.speed * dt;
      fish.y += Math.sin(state.time * 0.8 + fish.seed * 2) * 6 * dt;
      if (fish.x < 30) fish.dir = 1;
      if (fish.x > 1240) fish.dir = -1;
      fish.y = clamp(fish.y, VIEW.waterY + 26, VIEW.bottomY - 24);
    }
  }
  // Fertility bubbles: a thriving lake visibly breathes.
  state.bubbleTimer -= dt;
  if (state.bubbleTimer <= 0) {
    state.bubbleTimer = clamp(1.4 - (state.fertility - 1) * 0.5, 0.25, 1.4);
    const plant = state.decor.plants[Math.floor(rng() * state.decor.plants.length)];
    bubbles(plant.x, VIEW.bottomY - plant.h * 0.7, 2);
  }
}
function updateParticles(dt) {
  for (const p of state.particles) {
    p.life -= dt * 0.9;
    p.vy += (p.gravity || 0) * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.gravity < 0 && p.y < VIEW.waterY + 4) p.life = Math.min(p.life, 0.05);
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const ripple of state.ripples) { ripple.r += dt * 74; ripple.alpha -= dt * 0.85; }
  state.ripples = state.ripples.filter((r) => r.alpha > 0);
  while (state.toastUntil.length && state.time > state.toastUntil[0]) {
    state.toasts.shift(); state.toastUntil.shift();
  }
}

function update(dt) {
  state.time += dt;
  updateAmbient(dt);
  updateParticles(dt);
  if (state.shotMode) return; // staged screenshot: scenery breathes, gameplay frozen
  if (state.screen !== 'fishing' || state.overlay) return;
  state.clockMin += state.clockRate * dt;
  if (state.jigTimer > 0) { state.jigTimer -= dt; if (state.jigTimer <= 0) state.jigging = false; }

  if (state.phase === 'charging') {
    state.power += state.powerDir * dt / 1.05;
    if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
    if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
  } else if (state.phase === 'casting') {
    const b = state.bobber;
    b.t += dt / 0.78;
    b.x = b.fromX + (b.toX - b.fromX) * b.t;
    b.y = b.fromY + (VIEW.waterY - b.fromY) * b.t - Math.sin(Math.min(1, b.t) * Math.PI) * 120;
    if (b.t >= 1) { b.y = VIEW.waterY; splashDown(); }
  } else if (state.phase === 'waiting') {
    state.biteTimer -= dt;
    if (rng() < dt * 0.5) state.ripples.push({ x: state.bobber.x + randRange(rng, -14, 14), r: 8, alpha: 0.5 });
    if (state.biteTimer <= 0) triggerBite();
  } else if (state.phase === 'bite') {
    state.biteElapsed += dt;
    if (state.biteElapsed > 0.95) {
      say('Too slow — it spat the lure!', '#ffb0a0', 2);
      state.phase = 'idle';
    }
  } else if (state.phase === 'fighting' && state.fight) {
    const events = stepFight(state.fight, dt, state.reeling, rng);
    const pos = hookedFishPos(state);
    if (events.jumped) { splash(pos.x, 30, 1.4); sfx.sfxSplash(true); }
    if (events.surgeStarted && state.fight.depthM < 2.4) splash(pos.x, 14, 1);
    if (state.reeling) {
      state.reelClickTimer -= dt;
      if (state.reelClickTimer <= 0) { state.reelClickTimer = 0.09; sfx.sfxReelClick(); }
      if (state.fight.tension > 0.82 && rng() < dt * 6) sfx.sfxLineStrain(state.fight.tension);
    }
    if (rng() < dt * 3) bubbles(pos.x, pos.y, 2);
    if (state.fight.landed) landFish();
    else if (state.fight.snapped) loseFish('snapped');
    else if (state.fight.escaped) loseFish('escaped');
  }
  if (state.phase === 'idle') maybeEndDay();
}

// ---------- input ----------
function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * devicePixelRatio;
  const py = (event.clientY - rect.top) * devicePixelRatio;
  return { x: (px - viewOffX) / viewScale, y: (py - viewOffY) / viewScale };
}
function buttonAt(x, y) {
  return [...state.buttons].reverse().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
}
canvas.addEventListener('pointermove', (e) => { state.mouse = { ...state.mouse, ...toGameCoords(e) }; });
canvas.addEventListener('pointerdown', (e) => {
  const pos = toGameCoords(e);
  state.mouse = { ...pos, down: true };
  const btn = buttonAt(pos.x, pos.y);
  if (btn) { handleButton(btn.id); return; }
  pressAction();
});
addEventListener('pointerup', () => { state.mouse.down = false; releaseAction(); });
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if (key === ' ') { e.preventDefault(); pressAction(); }
  else if (key === 'arrowleft') state.aimTrim = clamp(state.aimTrim - 0.06, -0.25, 0.25);
  else if (key === 'arrowright') state.aimTrim = clamp(state.aimTrim + 0.06, -0.25, 0.25);
  else if (key === 'q' || key === 'e') {
    const owned = [...state.ownedLures].sort((a, b) => a - b);
    const at = owned.indexOf(state.lureIndex);
    state.lureIndex = owned[(at + (key === 'e' ? 1 : owned.length - 1)) % owned.length];
    say(`${LURES[state.lureIndex].name} (swims ${LURES[state.lureIndex].depthM}m)`, '#cfe9f7', 1.4);
  }
  else if (key === 'tab') { e.preventDefault(); state.overlay = state.overlay === 'logbook' ? null : 'logbook'; }
  else if (key === 'r' && state.overlay === 'catch') resolveCatch(true);
  else if (key === 'k' && state.overlay === 'catch') resolveCatch(false);
  else if (key === 'm' && state.screen === 'fishing') state.screen = 'menu';
  else if (key === 'escape') { if (state.overlay && state.overlay !== 'catch') state.overlay = null; else if (state.screen === 'fishing') state.screen = 'menu'; }
  else if (key === 'enter') {
    if (state.screen === 'menu') handleButton('start-fishing');
    else if (state.screen === 'dayend') nextDay();
    else if (state.screen === 'seasonend') handleButton('play-again');
  }
});
addEventListener('keyup', (e) => { if (e.key === ' ') releaseAction(); });

// ---------- draw ----------
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a1626';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(viewScale, 0, 0, viewScale, viewOffX, viewOffY);
  state.buttons = [];
  drawScene(ctx, state);
  if (state.screen === 'menu') drawWatersMenu(ctx, state);
  else {
    drawHud(ctx, state);
    if (state.overlay === 'catch') drawCatchDecision(ctx, state);
    else if (state.overlay === 'logbook') drawLogbookShop(ctx, state);
    if (state.screen === 'dayend') drawDaySummary(ctx, state);
    if (state.screen === 'seasonend') drawSeasonEnd(ctx, state);
  }
}
let lastTs = performance.now();
function frame(ts) {
  const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
  lastTs = ts;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---------- screenshot staging (?shot=cover|catch|logbook|menu) ----------
// Real game state, arranged at its most complete moment: a legendary on the line at
// dawn, the release-or-keep decision, the logbook/shop, and the waters menu.
function stageShot(kind) {
  newSeason();
  state.seasonStarted = true;
  state.day = 3;
  state.contract = contractForDay(3);
  state.clockMin = 432; // 07:12 dawn feed
  state.fertility = 2.4;
  state.seasonStats.bestFertility = 2.4;
  state.coins = 486;
  state.ownedLures = new Set([0, 1, 2, 3, 4, 5]);
  state.ownedRigs = new Set([0, 1, 2]);
  state.lureIndex = 5; state.rigIndex = 2;
  state.unlockedWaters = new Set([0, 1, 2]);
  state.watersVisited = new Set([0, 1, 2]);
  state.featsEarned = new Set(['first-cast', 'first-catch', 'kind-hand', 'half-bloom', 'perfect-hook', 'rare-find']);
  const logSpecies = ['Sunspangle', 'Bramble Bass', 'Amber Trout', 'Mirror Koi', 'Honeygill', 'Thistledown Carp', 'Emberfin'];
  const logKg = [0.3, 0.65, 2.3, 3.1, 0.45, 1.0, 0.9]; // kept fish sum to 238c of the 240c day-3 contract
  const logKept = [true, true, false, false, true, true, false];
  state.dayStats = freshDayStats();
  logSpecies.forEach((name, i) => {
    const species = SPECIES.find((s) => s.name === name);
    const value = fishValue(species, logKg[i]);
    state.dayStats.log.push({ species, kg: logKg[i], value, kept: logKept[i], seed: i * 7 + 3 });
    state.dayStats.caught++;
    if (logKept[i]) { state.dayStats.kept++; state.dayStats.earned += value; } else state.dayStats.released++;
    state.seasonStats.speciesSet.add(name);
    if (logKg[i] > state.dayStats.bestKg) { state.dayStats.bestKg = logKg[i]; state.dayStats.bestName = name; }
  });
  Object.assign(state.seasonStats, {
    casts: 31, caught: 24, kept: 13, released: 11, earned: 812, perfectHooks: 6,
    bestTier: 2, heaviestKg: 3.1, speciesLogged: 7,
  });
  state.seasonStats.speciesSet = new Set([...logSpecies, 'Pebble Perch', 'Reed Dace', 'Copper Roach', 'Silver Shiner', 'Willow Chub', 'Storm Shad', 'Marsh Pike', 'Cobalt Perch', 'Glacier Char', 'Velvet Eel', 'Gilt Tench', 'Phantom Gar']);
  state.screen = 'fishing';

  if (kind === 'cover') {
    // Dawnmere's legendary, mid-leap on a singing line, HUD counting the day.
    const legend = SPECIES.find((s) => s.name === 'Solmere, First Light');
    const caught = { species: legend, kg: 9.4, value: 3008, trophy: true, stamina: 120, strength: 2.1, seed: 11 };
    state.phase = 'fighting';
    state.reeling = true;
    state.fight = createFight(caught, RIGS[2], 'perfect', 452, 1.1);
    Object.assign(state.fight, {
      tension: 0.74, surging: 0.6, jumpTimer: 0.34, stamina: 74, depthM: 0.9,
    });
    state.bobber.x = VIEW.boatX + 96 + 452;
    splash(state.bobber.x, 26, 1.4);
    say('⚡ PERFECT HOOK!', '#ffd93c', 99);
  } else if (kind === 'catch') {
    setWater(2);
    state.clockMin = 1092; // 18:12 dusk
    state.fertility = 2.1;
    const species = SPECIES.find((s) => s.name === 'Scarlet Dragonfish');
    state.pendingCatch = { species, kg: 3.14, value: fishValue(species, 3.14, true), trophy: true, stamina: 60, strength: 1.2, seed: 9 };
    state.phase = 'caught';
    state.overlay = 'catch';
  } else if (kind === 'logbook') {
    state.overlay = 'logbook';
  } else if (kind === 'menu') {
    state.screen = 'menu';
    state.unlockedWaters = new Set([0, 1, 2, 3]);
    state.day = 5;
  }
  state.time = 12.5;
}

// ---------- autotest bots: play the real loop end to end ----------
// ?autotest=1 (blind): alternates release/keep on a compressed clock — a smoke
// test of the loop, expected to miss most contracts.
// ?autotest=smart: same compressed clock as the blind bot, but plays the
// mechanic deliberately — releases the day's first 3 catches to raise
// fertility while the lake is fresh, then keeps everything after, buys up
// the tackle ladder and moves to the best unlocked water. The contract curve
// in waters.js is calibrated so this bot meets >=5/7 and wins the season,
// while the blind alternating bot still misses most contracts.
function runAutotest(mode) {
  const smart = mode === 'smart';
  newSeason();
  state.shotMode = false;
  state.clockRate = 9; // both bots: a day in ~93 simulated seconds
  handleButton('start-fishing');
  const log = [], dayEarned = [];
  let guard = 0, decisions = 0;
  const lureLadder = [1, 2, 4, 5, 7, 9, 10, 11];
  const rigLadder = [1, 2, 3, 4, 5, 6];
  while (guard++ < 60 * 60 * 60) {
    const dt = 1 / 30;
    if (state.screen === 'dayend') { log.push(`day ${state.day} done: earned ${state.dayStats.earned}c released ${state.dayStats.released}, contracts ${state.seasonStats.contractsMet}`); dayEarned.push(state.dayStats.earned); nextDay(); continue; }
    if (state.screen === 'seasonend') break;
    if (state.overlay === 'catch') {
      if (smart) {
        // Release the first 3 catches to grow fertility, then keep to bank.
        resolveCatch(state.dayStats.caught < 3);
      } else {
        // Alternate blindly: release to grow fertility, keep to bank coins.
        resolveCatch(decisions++ % 2 === 0);
      }
      continue;
    }
    if (state.phase === 'idle') {
      if (smart) {
        // Shop and travel like a player between casts: best unlocked water,
        // next rung of each tackle ladder whenever it is affordable.
        checkUnlocks();
        const bestWater = Math.max(...state.unlockedWaters);
        if (bestWater !== state.waterIndex) setWater(bestWater);
        for (const i of lureLadder) {
          if (!state.ownedLures.has(i) && state.coins >= LURES[i].price) { buyOrEquip('lure', i); break; }
        }
        for (const i of rigLadder) {
          if (!state.ownedRigs.has(i) && state.coins >= RIGS[i].price) { buyOrEquip('rig', i); break; }
        }
      } else {
        if (state.coins >= 130 && !state.ownedLures.has(4)) buyOrEquip('lure', 4);
        if (state.coins >= 220 && !state.ownedRigs.has(2)) buyOrEquip('rig', 2);
      }
      pressAction();
    }
    // Smart casts a touch shorter: quicker fights, more casts per day.
    else if (state.phase === 'charging' && state.power > (smart ? 0.62 : 0.72)) releaseAction();
    else if (state.phase === 'waiting' && guard % 45 === 0) pressAction(); // jig
    else if (state.phase === 'bite') pressAction();
    else if (state.phase === 'fighting') {
      // Read the tension like a player: reel in the green, ease off in the red.
      state.reeling = state.fight.tension < (smart ? 0.74 : 0.8);
    }
    update(dt);
  }
  const s = state.seasonStats;
  const checks = {
    seasonFinished: state.screen === 'seasonend',
    caughtFish: s.caught >= 10,
    releasedAndKept: s.released >= 3 && s.kept >= 3,
    fertilityGrew: s.bestFertility > 1.3,
    earnedCoins: s.earned > 300,
    speciesLogged: s.speciesSet.size >= 5,
    featsEarned: state.featsEarned.size >= 3,
    // Smart play must actually win: the contract curve is calibrated to it.
    ...(smart ? { contractsMet: s.contractsMet >= 5, seasonWon: s.seasonWon === true } : {}),
  };
  const pass = Object.values(checks).every(Boolean);
  const summary = `AUTOTEST ${smart ? 'SMART ' : ''}${pass ? 'PASS' : 'FAIL'} caught=${s.caught} kept=${s.kept} released=${s.released} ` +
    `earned=${s.earned} bestFertility=${s.bestFertility.toFixed(2)} species=${s.speciesSet.size} ` +
    `feats=${state.featsEarned.size} contracts=${s.contractsMet} snaps=${s.snaps} dayEarned=${dayEarned.join('/')} checks=${JSON.stringify(checks)}`;
  document.title = summary;
  statusEl.textContent = summary + ' | ' + log.join(' | ');
  console.log(summary, log);
  // Leave a pretty frame behind for the screenshotter.
  stageShot('cover');
  state.shotMode = true;
}

if (params.has('autotest')) runAutotest(params.get('autotest'));
else if (params.has('shot')) stageShot(params.get('shot'));
else newSeason();
requestAnimationFrame(frame);
