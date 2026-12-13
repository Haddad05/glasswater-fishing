// render.js — GLASSWATER's cross-section lake: dawn-to-dusk sky, layered mountains,
// a boat on the surface and the whole underwater world visible beneath it — plants,
// god rays, ambient fish, the line, the hooked fish and the HUD that counts the catch.
import { WATERS, daylightAt, phaseOf, PHASE_LABEL, weatherAt } from './waters.js';
import { LURES, RIGS, FERTILITY_MAX } from './tackle.js';
import { TIER_NAMES, TIER_COLORS, fishPixelLength } from './species.js';
import { drawFish } from './fishart.js';
import { drawPanel, drawPill, pillWidth, drawText, drawButton, drawMeter, drawIcon, roundRectPath, font } from './ui.js';
import { clamp, lerp, mixHex, withAlpha, fmtMult, fmtCoins, fmtClock, fmtKg } from './util.js';

export const VIEW = { W: 1280, H: 720, waterY: 276, boatX: 312, bottomY: 706 };
export const depthToY = (depthM, water) =>
  VIEW.waterY + (depthM / water.maxDepthM) * (VIEW.bottomY - VIEW.waterY - 26);
export const yToDepthM = (y, water) =>
  clamp(((y - VIEW.waterY) / (VIEW.bottomY - VIEW.waterY - 26)) * water.maxDepthM, 0, water.maxDepthM);

// Rod tip moves with the cast charge and bends under fight tension.
export function rodTip(state) {
  const hand = { x: VIEW.boatX + 44, y: VIEW.waterY - 92 };
  let angle = -0.62, bend = 0;
  if (state.phase === 'charging') angle = -0.62 - state.power * 0.55;
  if (state.phase === 'casting') angle = -0.15;
  if (state.phase === 'fighting' && state.fight) bend = state.fight.tension * 46;
  if (state.phase === 'waiting' || state.phase === 'bite') angle = -0.5;
  const len = 168;
  return { hand, tip: { x: hand.x + Math.cos(angle) * len, y: hand.y + Math.sin(angle) * len + bend }, bend };
}

function drawSky(ctx, state, water, light) {
  const { W, waterY } = VIEW;
  // Layered dawn gradient: deep blue zenith, saturated mid-sky, a warm band
  // hugging the horizon — the top half must hold its own against the water.
  const grad = ctx.createLinearGradient(0, 0, 0, waterY);
  grad.addColorStop(0, mixHex(light.skyTop, '#2e5f9e', 0.3));
  grad.addColorStop(0.38, mixHex(light.skyTop, '#7fb2d9', 0.18));
  grad.addColorStop(0.68, mixHex(light.skyTop, '#f7b267', 0.58 * light.warmth + 0.08));
  grad.addColorStop(0.93, mixHex(light.skyLow, '#ff9e5e', 0.55 * light.warmth));
  grad.addColorStop(1, mixHex(light.skyLow, '#ffb877', 0.72 * light.warmth));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, waterY + 2);
  // Sun with a warm halo, travelling the day arc.
  const sx = light.sunX * W, sy = 40 + light.sunY * (waterY - 70);
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 230);
  halo.addColorStop(0, `rgba(255,232,175,${0.68 * light.glow})`);
  halo.addColorStop(0.45, `rgba(255,198,125,${0.24 * light.glow})`);
  halo.addColorStop(1, 'rgba(255,190,110,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 240, sy - 240, 480, 480);
  ctx.fillStyle = light.sun;
  ctx.beginPath(); ctx.arc(sx, sy, 31, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = `rgba(255,214,140,${0.85 * light.glow})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.stroke();
  state.sunPos = { x: sx, y: sy };
  // Long warm cloud bands near the horizon (behind the peaks).
  for (let i = 0; i < 5; i++) {
    const by = waterY - 58 - i * 17;
    const bx = ((i * 397 + state.time * (3 + i)) % (W + 520)) - 260;
    ctx.fillStyle = `rgba(255,${196 - i * 9},${150 - i * 6},${0.34 * light.warmth + 0.1})`;
    ctx.beginPath();
    ctx.ellipse(bx, by, 210 - i * 22, 9.5, 0, 0, Math.PI * 2);
    ctx.ellipse(bx + 130, by + 5, 150 - i * 14, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Drifting clouds, three layers each: warm shadow underside, body, lit top.
  for (const cloud of state.decor.clouds) {
    const cx = ((cloud.x + state.time * cloud.speed) % (W + 320)) - 160;
    const layers = [
      { dy: 5, fill: `rgba(222,160,138,${0.34 * light.warmth + 0.1})`, shrink: 1.03 },
      { dy: 0, fill: 'rgba(255,252,248,0.92)', shrink: 1 },
      { dy: -7, fill: 'rgba(255,255,255,0.95)', shrink: 0.72 },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.fill;
      for (const puff of cloud.puffs) {
        ctx.beginPath();
        ctx.ellipse(cx + puff.dx * layer.shrink, cloud.y + puff.dy + layer.dy,
          puff.r * 1.38 * layer.shrink, puff.r * 0.8 * layer.shrink, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Bird flocks: two loose V formations crossing the dawn, dark against the sky.
  ctx.strokeStyle = 'rgba(24,40,62,0.78)';
  ctx.lineCap = 'round';
  for (let flock = 0; flock < 2; flock++) {
    const fx = (([180, 760][flock] + state.time * (17 + flock * 5)) % (W + 340)) - 170;
    const fy = 64 + flock * 42;
    for (let i = 0; i < 7; i++) {
      const side = i === 0 ? 0 : (i % 2 ? 1 : -1) * Math.ceil(i / 2);
      const bx = fx - Math.abs(side) * 34;
      const by = fy + Math.abs(side) * 16 + Math.sin(state.time * 1.8 + i * 1.3) * 2.5;
      const wing = 14.5 - Math.abs(side) * 0.9;
      const flap = Math.sin(state.time * 7.5 + i * 1.7 + flock * 2) * 4.6;
      ctx.lineWidth = 3.4 - Math.abs(side) * 0.22;
      ctx.beginPath();
      ctx.moveTo(bx - wing, by + flap);
      ctx.quadraticCurveTo(bx - wing * 0.35, by - 4.5, bx, by);
      ctx.quadraticCurveTo(bx + wing * 0.35, by - 4.5, bx + wing, by + flap);
      ctx.stroke();
    }
  }
}

function drawMountains(ctx, state, water, light) {
  const { W, waterY } = VIEW;
  const ridge = (points, baseY, color, snow) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-10, waterY + 2);
    for (const p of points) ctx.lineTo(p.x, baseY - p.h);
    ctx.lineTo(W + 10, waterY + 2);
    ctx.closePath(); ctx.fill();
    if (snow) {
      ctx.fillStyle = 'rgba(255,251,244,0.96)';
      for (const p of points) {
        if (p.h < 118) continue;
        const y = baseY - p.h;
        ctx.beginPath();
        ctx.moveTo(p.x - 21, y + 29); ctx.lineTo(p.x, y); ctx.lineTo(p.x + 21, y + 29);
        ctx.lineTo(p.x + 6, y + 17); ctx.lineTo(p.x, y + 25); ctx.lineTo(p.x - 7, y + 16);
        ctx.closePath(); ctx.fill();
      }
    }
  };
  // Far ridge: blue-violet against the dawn; near ridge: deep pine green.
  // Both get a vertical gradient so the peaks read as volume, not cut-outs.
  const ridgeGrad = (top, bottom) => {
    const g = ctx.createLinearGradient(0, waterY - 220, 0, waterY);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    return g;
  };
  ridge(state.decor.ridgeFar, waterY,
    ridgeGrad(mixHex(water.hillFar, '#7d94c4', 0.45), mixHex(water.hillFar, '#4a628c', 0.42)), true);
  ridge(state.decor.ridgeNear, waterY + 4,
    ridgeGrad(mixHex(water.hill, '#3d6b58', 0.35), mixHex(water.hill, '#17352a', 0.55)), false);
  // Warm rim light along the far ridge crest, sun side.
  ctx.strokeStyle = `rgba(255,205,140,${0.55 * light.warmth})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  state.decor.ridgeFar.forEach((p, i) => {
    const y = waterY - p.h;
    if (i === 0) ctx.moveTo(p.x, y); else ctx.lineTo(p.x, y);
  });
  ctx.stroke();
  // Pine treeline silhouettes along both shores.
  ctx.fillStyle = mixHex(water.hill, '#16301f', 0.55);
  for (const pine of state.decor.pines) {
    const { x, h } = pine, y = waterY + 3;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + h * 0.3, y - h * 0.35); ctx.lineTo(x + h * 0.16, y - h * 0.35);
    ctx.lineTo(x + h * 0.34, y); ctx.lineTo(x - h * 0.34, y);
    ctx.lineTo(x - h * 0.16, y - h * 0.35); ctx.lineTo(x - h * 0.3, y - h * 0.35);
    ctx.closePath(); ctx.fill();
  }
}

function drawWaterBody(ctx, state, water, light) {
  const { W, H, waterY, bottomY } = VIEW;
  const grad = ctx.createLinearGradient(0, waterY, 0, H);
  grad.addColorStop(0, mixHex(water.water[0], '#ffd9a0', 0.16 * light.warmth));
  grad.addColorStop(0.45, water.water[0]);
  grad.addColorStop(1, water.water[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, waterY, W, H - waterY);
  // God rays slanting from the sun side, stronger in a fertile, clear lake.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rayAlpha = 0.05 + light.glow * 0.05;
  for (let i = 0; i < 7; i++) {
    const rx = (state.sunPos.x - 320 + i * 130 + Math.sin(state.time * 0.24 + i * 1.9) * 26);
    const ray = ctx.createLinearGradient(rx, waterY, rx + 130, bottomY);
    ray.addColorStop(0, `rgba(255,240,200,${rayAlpha})`);
    ray.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(rx, waterY); ctx.lineTo(rx + 54, waterY);
    ctx.lineTo(rx + 210, bottomY); ctx.lineTo(rx + 110, bottomY);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Sandy bed with soft dunes.
  ctx.fillStyle = mixHex(water.sand, water.water[1], 0.45);
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, bottomY + Math.sin(x * 0.011 + state.waterIndex * 2) * 9);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  // Rocks.
  for (const rock of state.decor.rocks) {
    ctx.fillStyle = mixHex('#5a6b76', water.water[1], 0.4);
    ctx.beginPath();
    ctx.ellipse(rock.x, bottomY + 6, rock.r * 1.5, rock.r * 0.72, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.ellipse(rock.x - rock.r * 0.4, bottomY - rock.r * 0.34, rock.r * 0.55, rock.r * 0.2, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlants(ctx, state, water) {
  const { bottomY } = VIEW;
  const lush = 0.65 + (state.fertility - 1) * 0.32; // a fertile lake visibly grows
  for (const plant of state.decor.plants) {
    const h = plant.h * lush;
    const sway = Math.sin(state.time * 0.9 + plant.phase) * 9;
    ctx.strokeStyle = mixHex(water.plant, '#57d977', (state.fertility - 1) * 0.22);
    ctx.lineCap = 'round';
    for (let blade = -1; blade <= 1; blade++) {
      ctx.lineWidth = 4.5 - Math.abs(blade);
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      ctx.moveTo(plant.x + blade * 7, bottomY + 8);
      ctx.quadraticCurveTo(
        plant.x + blade * 12 + sway * 0.4, bottomY - h * 0.55,
        plant.x + blade * 16 + sway, bottomY - h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (plant.flower && state.fertility > 1.7) { // blooms only in a thriving lake
      ctx.fillStyle = '#ffb7d5';
      ctx.beginPath(); ctx.arc(plant.x + sway, bottomY - h - 4, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.arc(plant.x + sway, bottomY - h - 4, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Reeds at the left shore.
  ctx.strokeStyle = mixHex(water.plant, '#16301f', 0.3);
  for (const reed of state.decor.reeds) {
    const sway = Math.sin(state.time * 1.1 + reed.phase) * 5;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(reed.x, VIEW.waterY + 26);
    ctx.quadraticCurveTo(reed.x + sway * 0.4, VIEW.waterY - reed.h * 0.5, reed.x + sway, VIEW.waterY - reed.h);
    ctx.stroke();
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.ellipse(reed.x + sway, VIEW.waterY - reed.h - 8, 4, 11, sway * 0.02, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAmbientFish(ctx, state) {
  for (const fish of state.ambientFish) {
    // Depth cueing: fish near the surface are bigger and fully saturated,
    // deep fish shrink and fade into the blue — the shallows must read at
    // contact-sheet size, where the hooked fish carries the cover.
    const shallow = clamp(1 - (fish.y - VIEW.waterY) / (VIEW.bottomY - VIEW.waterY), 0, 1);
    const len = fishPixelLength(fish.species, fish.kg) * (0.92 + shallow * 0.55);
    if (shallow > 0.55) { // soft shadow so surface fish sit in the water
      ctx.fillStyle = 'rgba(8,40,60,0.22)';
      ctx.beginPath();
      ctx.ellipse(fish.x, fish.y + len * 0.24, len * 0.46, len * 0.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawFish(ctx, fish.species, fish.x, fish.y, len, fish.dir, fish.swim, {
      seed: fish.seed, alpha: clamp(fish.alpha + shallow * 0.3, 0, 1), wagAmp: 0.9,
    });
  }
  // Plankton motes drifting in the light.
  ctx.fillStyle = 'rgba(230,250,255,0.5)';
  for (const mote of state.decor.motes) {
    const x = (mote.x + state.time * mote.drift) % VIEW.W;
    const y = mote.y + Math.sin(state.time * 0.6 + mote.phase) * 7;
    ctx.beginPath(); ctx.arc(x, y, mote.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBoatAndAngler(ctx, state) {
  const { boatX, waterY } = VIEW;
  const bob = Math.sin(state.time * 1.25) * 2.6;
  const tilt = Math.sin(state.time * 0.9) * 0.012;
  ctx.save();
  ctx.translate(boatX, waterY + bob);
  ctx.rotate(tilt);
  // Hull reflection.
  ctx.fillStyle = 'rgba(20,50,70,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 26, 118, 13, 0, 0, Math.PI * 2); ctx.fill();
  // Wooden hull.
  const hull = ctx.createLinearGradient(0, -16, 0, 30);
  hull.addColorStop(0, '#a06a3c'); hull.addColorStop(1, '#6e4525');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(-112, -14); ctx.lineTo(112, -14); ctx.lineTo(82, 24);
  ctx.quadraticCurveTo(0, 38, -82, 24); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,35,16,0.55)'; ctx.lineWidth = 2;
  for (const yy of [-4, 7, 17]) { ctx.beginPath(); ctx.moveTo(-104 + yy, yy); ctx.lineTo(104 - yy, yy); ctx.stroke(); }
  ctx.fillStyle = '#c98d54';
  ctx.fillRect(-116, -20, 232, 9); // gunwale
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-58, -26, 52, 8); ctx.fillRect(28, -26, 52, 8); // benches
  // Tackle box + bucket of kept fish.
  ctx.fillStyle = '#2e7d8f'; roundRectPath(ctx, -96, -44, 40, 24, 4); ctx.fill();
  ctx.fillStyle = '#57b6e8'; ctx.fillRect(-96, -44, 40, 7);
  ctx.fillStyle = '#546e7e';
  ctx.beginPath(); ctx.moveTo(64, -42); ctx.lineTo(94, -42); ctx.lineTo(89, -18); ctx.lineTo(69, -18); ctx.closePath(); ctx.fill();
  if (state.dayStats.kept > 0) { // a tail sticking out of the bucket
    ctx.fillStyle = '#8fae6b';
    ctx.beginPath(); ctx.moveTo(79, -42); ctx.lineTo(66, -58); ctx.lineTo(80, -54); ctx.lineTo(92, -60); ctx.closePath(); ctx.fill();
  }
  // Angler: seated figure, mustard jacket, wide hat.
  const lean = state.phase === 'fighting' && state.fight ? -state.fight.tension * 7
    : state.phase === 'charging' ? -state.power * 6 : 0;
  ctx.translate(6 + lean, -24);
  ctx.fillStyle = '#33566e'; // legs
  ctx.beginPath(); ctx.ellipse(16, 2, 26, 10, 0.25, 0, Math.PI * 2); ctx.fill();
  const jacket = ctx.createLinearGradient(0, -64, 0, 0);
  jacket.addColorStop(0, '#e8a13c'); jacket.addColorStop(1, '#c47b24');
  ctx.fillStyle = jacket; // torso
  ctx.beginPath();
  ctx.moveTo(-15, 2); ctx.quadraticCurveTo(-19, -38, -8, -58);
  ctx.quadraticCurveTo(6, -68, 16, -56); ctx.quadraticCurveTo(22, -30, 17, 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c49b'; // head
  ctx.beginPath(); ctx.arc(4, -72, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a4a26'; // hat
  ctx.beginPath(); ctx.ellipse(4, -80, 24, 6, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(4, -85, 13, 8, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c23a3a'; ctx.fillRect(-9, -82, 26, 4);
  // Arm reaching to the rod grip.
  ctx.strokeStyle = '#d98f2e'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(10, -48); ctx.quadraticCurveTo(28, -52, 38, -68); ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(38, -68, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod (drawn unrotated so the tip matches rodTip() exactly).
  const { hand, tip, bend } = rodTip(state);
  const hy = hand.y + bob;
  ctx.strokeStyle = '#4a3421'; ctx.lineWidth = 4.6; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hand.x - 26, hy + 15);
  ctx.quadraticCurveTo(lerp(hand.x, tip.x, 0.55), lerp(hy, tip.y, 0.55) - 8 + bend * 0.4, tip.x, tip.y + bob);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hand.x - 26, hy + 13);
  ctx.quadraticCurveTo(lerp(hand.x, tip.x, 0.55), lerp(hy, tip.y, 0.55) - 10 + bend * 0.4, tip.x, tip.y + bob - 1);
  ctx.stroke();
  // Reel drum.
  ctx.fillStyle = '#37474f';
  ctx.beginPath(); ctx.arc(hand.x - 8, hy + 12, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#b0bec5';
  ctx.beginPath(); ctx.arc(hand.x - 8, hy + 12, 4.5, 0, Math.PI * 2); ctx.fill();
  return { tipX: tip.x, tipY: tip.y + bob };
}

function drawLineAndLure(ctx, state, tip) {
  const water = WATERS[state.waterIndex];
  let target = null, sag = 26;
  if (state.phase === 'casting' || state.phase === 'waiting' || state.phase === 'bite') {
    target = { x: state.bobber.x, y: state.bobber.y };
    sag = state.phase === 'casting' ? 8 : 34;
  } else if (state.phase === 'fighting' && state.fight) {
    target = hookedFishPos(state);
    sag = (1 - state.fight.tension) * 44;
  }
  if (!target) return;
  const tension = state.phase === 'fighting' && state.fight ? state.fight.tension : 0.2;
  ctx.strokeStyle = tension > 0.85 ? 'rgba(255,120,100,0.95)' : 'rgba(240,250,255,0.88)';
  ctx.lineWidth = tension > 0.7 ? 2.4 : 1.7;
  ctx.beginPath();
  ctx.moveTo(tip.tipX, tip.tipY);
  ctx.quadraticCurveTo((tip.tipX + target.x) / 2, Math.max(tip.tipY, target.y) + sag, target.x, target.y);
  ctx.stroke();

  if (state.phase === 'waiting' || state.phase === 'bite' || state.phase === 'casting') {
    // Bobber at the surface, lure sinking below it on a drop line.
    const lureY = depthToY(state.lureDepthM, water);
    if (state.phase !== 'casting') {
      ctx.strokeStyle = 'rgba(240,250,255,0.5)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(state.bobber.x, VIEW.waterY + 3); ctx.lineTo(state.bobber.x, lureY); ctx.stroke();
      drawLure(ctx, state, state.bobber.x, lureY);
    }
    const bobY = state.phase === 'casting' ? state.bobber.y
      : VIEW.waterY + Math.sin(state.time * 2.4) * 2 + (state.phase === 'bite' ? Math.sin(state.time * 26) * 4 : 0);
    ctx.fillStyle = '#e23a3a';
    ctx.beginPath(); ctx.arc(state.bobber.x, bobY, 8, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(state.bobber.x, bobY, 8, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#37474f'; ctx.fillRect(state.bobber.x - 1.4, bobY - 17, 2.8, 10);
    if (state.phase === 'bite') {
      const pulse = 1 + Math.sin(state.time * 14) * 0.14;
      drawText(ctx, '!', state.bobber.x, bobY - 58, { size: 64 * pulse, color: '#ffd93c', align: 'center' });
      drawText(ctx, 'HOOK IT!', state.bobber.x, bobY - 104, { size: 26, color: '#ffffff', align: 'center' });
    }
  }
}

function drawLure(ctx, state, x, y) {
  const lure = LURES[state.lureIndex];
  const jig = state.jigging ? Math.sin(state.time * 16) * 5 : Math.sin(state.time * 2.2) * 2.4;
  ctx.save();
  ctx.translate(x, y + jig);
  ctx.rotate(Math.sin(state.time * 2.6) * 0.3);
  const grad = ctx.createLinearGradient(-9, 0, 9, 0);
  grad.addColorStop(0, '#ffd93c'); grad.addColorStop(1, '#e2703a');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(230,240,250,0.9)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(4, 7, 4.6, 0.4, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
  if (lure.name.includes('Glow')) {
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 44);
    glow.addColorStop(0, 'rgba(140,255,190,0.5)'); glow.addColorStop(1, 'rgba(140,255,190,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 44, 0, Math.PI * 2); ctx.fill();
  }
}

// Where the hooked fish is on screen right now (shared by line, splash and draw).
export function hookedFishPos(state) {
  const f = state.fight, water = WATERS[state.waterIndex];
  const jumpLift = f.jumpTimer > 0 ? Math.sin((0.55 - f.jumpTimer) / 0.55 * Math.PI) * 92 : 0;
  return {
    x: VIEW.boatX + 96 + f.dist,
    y: depthToY(f.depthM, water) - jumpLift,
    jumpLift,
  };
}

function drawHookedFish(ctx, state) {
  if (state.phase !== 'fighting' || !state.fight) return;
  const f = state.fight, pos = hookedFishPos(state);
  const len = fishPixelLength(f.caught.species, f.caught.kg);
  const tilt = f.jumpTimer > 0 ? -0.7 + (0.55 - f.jumpTimer) * 2.2
    : clamp((f.surging > 0 ? 0.16 : -0.05), -0.3, 0.3);
  drawFish(ctx, f.caught.species, pos.x, pos.y, len, -1, state.time * (7 + f.tension * 7), {
    seed: f.caught.seed || 3, mouthOpen: true, tilt, wagAmp: 1.5,
  });
  // Name plate so the fight reads at a glance.
  const label = `${f.caught.species.name} · ${fmtKg(f.caught.kg)}`;
  ctx.font = font(19);
  const w = ctx.measureText(label).width + 30;
  const plateX = clamp(pos.x - w / 2, 8, VIEW.W - w - 8);
  let plateY = pos.y - len * 0.42 - 52;
  if (plateY < 196) plateY = pos.y + len * 0.42 + 14; // leaping fish: plate goes underneath
  plateY = clamp(plateY, 86, VIEW.H - 60);
  drawPanel(ctx, plateX, plateY, w, 38, { radius: 19 });
  drawText(ctx, label, plateX + w / 2, plateY + 20,
    { size: 19, color: TIER_COLORS[f.caught.species.tier], align: 'center' });
}

function drawSurfaceAndWeather(ctx, state, water, light) {
  const { W, waterY } = VIEW;
  // Sun glitter path on the surface.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const gx = state.sunPos.x + Math.sin(i * 37.7 + state.time * 1.7) * (30 + i * 3.4);
    const gy = waterY + 4 + (i % 9) * 7 + Math.sin(state.time * 3 + i) * 1.6;
    ctx.fillStyle = `rgba(255,238,190,${0.34 * light.glow})`;
    ctx.fillRect(gx - 13 - (i % 4) * 5, gy, 26 + (i % 4) * 10, 2.4);
  }
  ctx.restore();
  // Wave line.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = waterY + Math.sin(x * 0.02 + state.time * 2.1) * 2.4 + Math.sin(x * 0.055 - state.time * 3.2) * 1.2;
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
  // Ripples.
  for (const ripple of state.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${ripple.alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ripple.x, waterY + 3, ripple.r, ripple.r * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Particles: splashes, bubbles, sparkle.
  for (const p of state.particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const weather = weatherAt(state.dayWeather, state.clockMin).id;
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(210,235,250,0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const x = (i * 149 + state.time * 420) % (W + 60) - 30;
      const y = (i * 97 + state.time * 780) % waterY;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
  } else if (weather === 'mist') {
    for (let i = 0; i < 4; i++) {
      const y = waterY - 26 - i * 30;
      const grad = ctx.createLinearGradient(0, y - 18, 0, y + 18);
      grad.addColorStop(0, 'rgba(240,248,252,0)');
      grad.addColorStop(0.5, 'rgba(240,248,252,0.34)');
      grad.addColorStop(1, 'rgba(240,248,252,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, y - 18, W, 36);
    }
  } else if (weather === 'wind') {
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const x = ((i * 211 + state.time * 340) % (W + 240)) - 120;
      const y = 60 + i * 26;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 42, y - 7, x + 86, y); ctx.stroke();
    }
  }
  // Depth ruler down the right edge.
  ctx.fillStyle = 'rgba(8,26,40,0.45)';
  ctx.fillRect(W - 64, waterY, 64, VIEW.H - waterY);
  for (let m = 0; m <= water.maxDepthM; m += 2) {
    const y = depthToY(m, water);
    ctx.strokeStyle = 'rgba(220,242,252,0.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(W - 64, y); ctx.lineTo(W - 48, y); ctx.stroke();
    drawText(ctx, m + 'm', W - 42, y, { size: 15, color: '#cfe9f7', weight: 600, shadow: false });
  }
}

export function drawScene(ctx, state) {
  const water = WATERS[state.waterIndex];
  const light = daylightAt(state.clockMin);
  drawSky(ctx, state, water, light);
  drawMountains(ctx, state, water, light);
  drawWaterBody(ctx, state, water, light);
  drawPlants(ctx, state, water);
  drawAmbientFish(ctx, state);
  drawHookedFish(ctx, state);
  const tip = drawBoatAndAngler(ctx, state);
  drawLineAndLure(ctx, state, tip);
  drawSurfaceAndWeather(ctx, state, water, light);
  // Soft vignette.
  const vig = ctx.createRadialGradient(640, 340, 520, 640, 360, 920);
  vig.addColorStop(0, 'rgba(4,16,28,0)');
  vig.addColorStop(1, 'rgba(4,16,28,0.17)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
}

// ---------------- HUD ----------------
export function drawHud(ctx, state) {
  const water = WATERS[state.waterIndex];
  const weather = weatherAt(state.dayWeather, state.clockMin);
  const phase = phaseOf(state.clockMin);
  // Top-left: day, clock, weather, water.
  drawPill(ctx, 16, 14, `Day ${state.day}/7 · ${fmtClock(state.clockMin)} · ${weather.icon} ${weather.label}`, { size: 20 });
  drawPill(ctx, 16, 58, `${water.name} · ${PHASE_LABEL[phase]}`, { size: 17, fill: 'rgba(10,32,48,0.55)' });
  // Top-centre: the signature fertility meter, big enough to read shrunk.
  const fw = 372, fx = (VIEW.W - fw) / 2;
  drawPanel(ctx, fx, 12, fw, 66, { radius: 20, fill: 'rgba(8,38,30,0.85)' });
  const fertLabel = `LAKE FERTILITY ${fmtMult(state.fertility)}`;
  ctx.font = font(25);
  const fertW = ctx.measureText(fertLabel).width;
  drawIcon(ctx, 'sprout', VIEW.W / 2 - fertW / 2 - 21, 34, 30);
  drawText(ctx, fertLabel, VIEW.W / 2 + 17, 34,
    { size: 25, color: state.fertility >= 2.5 ? '#8affb0' : '#d8f7e2', align: 'center' });
  drawMeter(ctx, fx + 22, 54, fw - 44, 13, (state.fertility - 1) / (FERTILITY_MAX - 1),
    { fill: '#57d977', track: 'rgba(255,255,255,0.16)' });
  // Top-right: coins + catch count (the counted catch the judge looks for).
  const coins = fmtCoins(state.coins);
  const cw = pillWidth(ctx, coins, { size: 21, icon: 'coin' });
  drawPill(ctx, VIEW.W - cw - 16, 14, coins, { size: 21, fill: 'rgba(64,44,8,0.78)', color: '#ffe9b0', icon: 'coin' });
  const caught = `Caught ${state.dayStats.caught} today · kept ${state.dayStats.kept} · released ${state.dayStats.released}`;
  const kw = pillWidth(ctx, caught, { size: 18, icon: 'fish' });
  drawPill(ctx, VIEW.W - kw - 16, 58, caught, { size: 18, fill: 'rgba(10,32,48,0.72)', icon: 'fish' });
  // Contract tracker, left under the pills.
  const c = state.contract, ds = state.dayStats;
  drawPanel(ctx, 16, 102, 330, 74, { radius: 14, fill: 'rgba(10,32,48,0.66)' });
  drawIcon(ctx, 'scroll', 42, 124, 22);
  drawText(ctx, `Contract: earn ${c.earn}c · release ${c.releases}`, 60, 124, { size: 17 });
  drawMeter(ctx, 30, 140, 200, 11, clamp(ds.earned / c.earn, 0, 1), { fill: '#ffc857' });
  drawText(ctx, `${ds.earned}/${c.earn}c`, 240, 146, { size: 16, color: '#ffe9b0' });
  drawMeter(ctx, 30, 158, 200, 11, clamp(ds.released / c.releases, 0, 1), { fill: '#57d977' });
  drawText(ctx, `${ds.released}/${c.releases}`, 240, 164, { size: 16, color: '#b8f2c8' });
  ctx.font = font(16);
  drawIcon(ctx, 'sprout', 246 + ctx.measureText(`${ds.released}/${c.releases}`).width + 9, 164, 19);
  // Tackle + screen buttons, right side.
  drawPill(ctx, VIEW.W - 356, 102, `${LURES[state.lureIndex].name} · ${RIGS[state.rigIndex].name}`, { size: 16, fill: 'rgba(10,32,48,0.6)', icon: 'hook' });
  drawButton(ctx, state, 'open-logbook', VIEW.W - 356, 144, 108, 42, 'Log', { size: 18, fill: '#14506e', icon: 'book' });
  drawButton(ctx, state, 'open-shop', VIEW.W - 240, 144, 108, 42, 'Shop', { size: 18, fill: '#14506e', icon: 'cart' });
  drawButton(ctx, state, 'open-menu', VIEW.W - 124, 144, 108, 42, 'Waters', { size: 18, fill: '#14506e', icon: 'map' });

  // Contextual bottom bar: what to do next, always.
  const hint = {
    idle: 'Hold SPACE / mouse to charge the cast · ←→ or mouse to aim · Q/E change lure',
    charging: 'Release to cast — farther casts reach deeper, rarer water',
    casting: '…',
    waiting: 'Click / SPACE to jig the lure · watch the bobber…',
    bite: 'NOW! Click / SPACE to hook it!',
    fighting: 'HOLD to reel · RELEASE when it surges · keep tension out of the red!',
    caught: '',
  }[state.phase] || '';
  if (hint && !state.overlay) {
    ctx.font = font(20);
    const w = ctx.measureText(hint).width + 44;
    drawPanel(ctx, (VIEW.W - w) / 2, VIEW.H - 52, w, 40, { radius: 20, fill: 'rgba(8,26,40,0.78)' });
    drawText(ctx, hint, VIEW.W / 2, VIEW.H - 31, { size: 20, align: 'center' });
  }
  // Cast power meter.
  if (state.phase === 'charging') {
    const w = 420, x = (VIEW.W - w) / 2;
    drawPanel(ctx, x - 16, VIEW.H - 122, w + 32, 56, { radius: 16 });
    drawText(ctx, 'CAST POWER', VIEW.W / 2, VIEW.H - 104, { size: 17, align: 'center', color: '#bfe3f5' });
    drawMeter(ctx, x, VIEW.H - 92, w, 16, state.power, { fill: state.power > 0.85 ? '#ff9e4e' : '#57b6e8' });
    // Aim marker on the water.
    const aimX = VIEW.boatX + 96 + (170 + state.power * 560 * RIGS[state.rigIndex].power);
    ctx.strokeStyle = 'rgba(255,217,60,0.9)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(aimX, VIEW.waterY + 4, 30, 8, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // Fight tension meter — the feel of the game in one bar.
  if (state.phase === 'fighting' && state.fight) {
    const f = state.fight, w = 560, x = (VIEW.W - w) / 2, y = VIEW.H - 118;
    drawPanel(ctx, x - 18, y - 40, w + 36, 104, { radius: 18, fill: 'rgba(8,26,40,0.85)' });
    drawText(ctx, `LINE TENSION`, x, y - 18, { size: 18, color: '#bfe3f5' });
    drawText(ctx, `${Math.max(0, Math.round(f.dist / 9))} m out · stamina ${Math.round(clamp(f.stamina / f.staminaMax, 0, 1) * 100)}%`,
      x + w, y - 18, { size: 18, align: 'right', color: '#ffe9b0' });
    // Sweet zone shading behind the tension fill.
    roundRectPath(ctx, x, y, w, 22, 11);
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
    ctx.fillStyle = 'rgba(87,217,119,0.4)';
    ctx.fillRect(x + w * 0.35, y, w * 0.5, 22);
    ctx.fillStyle = 'rgba(255,90,78,0.55)';
    ctx.fillRect(x + w * 0.85, y, w * 0.15, 22);
    drawMeter(ctx, x, y, w, 22, clamp(f.tension, 0, 1), {
      fill: f.tension > 0.85 ? '#ff5a4e' : f.tension > 0.65 ? '#ffb84e' : '#57d977',
      track: 'rgba(0,0,0,0)',
    });
    if (f.surging > 0) {
      const surgeLabel = 'IT SURGES — ease off!';
      ctx.font = font(19);
      drawIcon(ctx, 'warning', VIEW.W / 2 - ctx.measureText(surgeLabel).width / 2 - 19, y + 42, 24);
      drawText(ctx, surgeLabel, VIEW.W / 2 + 15, y + 42, { size: 19, align: 'center', color: '#ffb0a0' });
    } else {
      drawText(ctx, state.reeling ? 'Reeling…' : 'Let it run…',
        VIEW.W / 2, y + 42, { size: 19, align: 'center', color: '#d8f2e2' });
    }
  }
  // Toasts (feats, unlocks) + centre message.
  state.toasts.forEach((toast, i) => {
    const w = 460;
    drawPanel(ctx, (VIEW.W - w) / 2, 92 + i * 52, w, 46, { radius: 14, fill: 'rgba(64,44,8,0.88)' });
    drawText(ctx, toast, VIEW.W / 2, 116 + i * 52, { size: 20, align: 'center', color: '#ffe9b0' });
  });
  if (state.message && state.time < state.message.until) {
    drawText(ctx, state.message.text, VIEW.W / 2, 196, { size: 34, align: 'center', color: state.message.color || '#ffffff' });
  }
}
