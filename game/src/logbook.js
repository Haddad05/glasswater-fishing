// logbook.js — GLASSWATER's decision and record screens: the release-or-keep catch card,
// the logbook + tackle shop (what the day was worth), the waters menu, and the
// day / season summaries with contracts, feats and score.
import { WATERS, contractForDay, SEASON_DAYS } from './waters.js';
import { LURES, RIGS, fertilityGainOnRelease, fertilityLossOnKeep } from './tackle.js';
import { SPECIES, TIER_NAMES, TIER_COLORS, legendaryOfWater } from './species.js';
import { FEATS } from './feats.js';
import { drawFishPortrait } from './fishart.js';
import { drawPanel, drawText, drawButton, drawMeter, drawIcon, roundRectPath, font } from './ui.js';
import { clamp, fmtMult, fmtCoins, fmtKg } from './util.js';
import { VIEW } from './render.js';

// The signature decision, centre stage: bank the coins now, or feed the lake and
// let fertility (×1.0→×3.0) grow bigger, rarer, richer fish for the next cast.
export function drawCatchDecision(ctx, state) {
  const c = state.pendingCatch;
  if (!c) return;
  ctx.fillStyle = 'rgba(4,18,30,0.45)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  const w = 760, h = 470, x = (VIEW.W - w) / 2, y = 118;
  drawPanel(ctx, x, y, w, h, { radius: 26, fill: 'rgba(8,34,50,0.94)' });
  const catchTitle = c.trophy ? 'TROPHY CATCH!' : 'YOU CAUGHT IT!';
  ctx.font = font(30);
  drawIcon(ctx, c.trophy ? 'trophy' : 'fish', VIEW.W / 2 - ctx.measureText(catchTitle).width / 2 - 26, y + 44, 36);
  drawText(ctx, catchTitle, VIEW.W / 2 + 20, y + 44, { size: 30, align: 'center', color: '#ffe9b0' });
  // Fish portrait in a glass tank strip.
  const tank = ctx.createLinearGradient(0, y + 70, 0, y + 250);
  tank.addColorStop(0, 'rgba(87,182,232,0.35)');
  tank.addColorStop(1, 'rgba(16,58,94,0.55)');
  roundRectPath(ctx, x + 36, y + 70, w - 72, 178, 18);
  ctx.fillStyle = tank; ctx.fill();
  ctx.strokeStyle = 'rgba(190,230,250,0.4)'; ctx.stroke();
  for (let i = 0; i < 26; i++) { // tank bubbles
    ctx.fillStyle = 'rgba(220,248,255,0.35)';
    ctx.beginPath();
    ctx.arc(x + 60 + (i * 173) % (w - 120), y + 92 + (i * 61) % 140, 1.6 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
  drawFishPortrait(ctx, c.species, VIEW.W / 2, y + 158, clamp(200 + c.kg * 34, 230, 470), c.seed || 5);
  drawText(ctx, c.species.name, VIEW.W / 2, y + 282,
    { size: 40, align: 'center', color: TIER_COLORS[c.species.tier] });
  drawText(ctx, `${TIER_NAMES[c.species.tier]} · ${fmtKg(c.kg)} · worth ${fmtCoins(c.value)} · “${c.species.blurb}”`,
    VIEW.W / 2, y + 320, { size: 20, align: 'center', color: '#cfe9f7', weight: 600 });
  const gain = fertilityGainOnRelease(c.species), loss = fertilityLossOnKeep(c.species);
  drawButton(ctx, state, 'release-fish', x + 40, y + 348, 324, 92, 'RELEASE IT', {
    size: 27, fill: '#1e8a4c', icon: 'sprout',
    sub: `Fertility ${fmtMult(state.fertility)} → ${fmtMult(clamp(state.fertility + gain, 1, 3))} · bigger fish [R]`,
  });
  drawButton(ctx, state, 'keep-fish', x + w - 364, y + 348, 324, 92, `KEEP · +${fmtCoins(c.value)}`, {
    size: 27, fill: '#a86a14', icon: 'coin',
    sub: `Bank it now · fertility falls to ${fmtMult(clamp(state.fertility - loss, 1, 3))} [K]`,
  });
}

// Logbook (left) + shop (right): today's log with the day's worth in big numbers,
// species collection, feats, and every lure/rig with prices and owned state.
export function drawLogbookShop(ctx, state) {
  ctx.fillStyle = 'rgba(4,18,30,0.55)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  const x = 44, y = 44, w = VIEW.W - 88, h = VIEW.H - 88;
  drawPanel(ctx, x, y, w, h, { radius: 24, fill: 'rgba(8,30,46,0.96)' });
  drawIcon(ctx, 'book', x + 50, y + 40, 34);
  drawText(ctx, 'LOGBOOK', x + 74, y + 40, { size: 30, color: '#bfe3f5' });
  drawIcon(ctx, 'cart', x + 576, y + 40, 34);
  drawText(ctx, 'TACKLE SHOP', x + 600, y + 40, { size: 30, color: '#ffe9b0' });
  ctx.font = font(26);
  drawIcon(ctx, 'coin', x + w - 46 - ctx.measureText(fmtCoins(state.coins)).width, y + 40, 30);
  drawText(ctx, fmtCoins(state.coins), x + w - 34, y + 40, { size: 26, align: 'right', color: '#ffe9b0' });

  // --- Logbook column ---
  const ds = state.dayStats;
  drawPanel(ctx, x + 26, y + 66, 486, 104, { radius: 16, fill: 'rgba(64,44,8,0.55)' });
  drawText(ctx, `DAY ${state.day} WORTH`, x + 48, y + 94, { size: 18, color: '#ffd98a' });
  drawText(ctx, fmtCoins(ds.earned), x + 48, y + 132, { size: 46, color: '#ffe9b0' });
  drawText(ctx, `caught ${ds.caught} · kept ${ds.kept} · released ${ds.released}`,
    x + 48, y + 160, { size: 18, color: '#eaf6fd' });
  drawText(ctx, `fertility ${fmtMult(state.fertility)}`, x + 486, y + 132,
    { size: 24, align: 'right', color: '#8affb0' });
  let ly = y + 196;
  drawText(ctx, "Today's log", x + 34, ly, { size: 19, color: '#bfe3f5' });
  ly += 16;
  const rows = ds.log.slice(-6).reverse();
  if (!rows.length) drawText(ctx, 'Nothing yet — the lake is waiting.', x + 34, ly + 20, { size: 17, color: '#9fc4d8', weight: 600 });
  for (const entry of rows) {
    ly += 40;
    drawFishPortrait(ctx, entry.species, x + 78, ly - 6, 74, entry.seed || 4);
    drawText(ctx, entry.species.name, x + 128, ly - 14, { size: 18, color: TIER_COLORS[entry.species.tier] });
    drawText(ctx, `${fmtKg(entry.kg)} · ${entry.kept ? 'kept +' + fmtCoins(entry.value) : 'released'}`,
      x + 128, ly + 9, { size: 16, color: '#cfe9f7', weight: 600 });
  }
  const fy = y + h - 118;
  drawText(ctx, `Species logged ${state.seasonStats.speciesSet.size}/36 · Feats ${state.featsEarned.size}/18`,
    x + 34, fy, { size: 18, color: '#bfe3f5' });
  FEATS.forEach((feat, i) => {
    const fx = x + 44 + (i % 9) * 52, fyy = fy + 36 + Math.floor(i / 9) * 44;
    ctx.globalAlpha = state.featsEarned.has(feat.id) ? 1 : 0.22;
    drawText(ctx, feat.icon, fx, fyy, { size: 27, align: 'center', shadow: false });
    ctx.globalAlpha = 1;
  });

  // --- Shop columns: 12 lures, 8 rigs ---
  const shopCol = (title, items, owned, equipped, colX, colW, idPrefix, statOf) => {
    drawText(ctx, title, colX, y + 92, { size: 19, color: '#bfe3f5' });
    items.forEach((item, i) => {
      const ry = y + 112 + i * 40;
      const isOwned = owned.has(i), isEq = equipped === i;
      roundRectPath(ctx, colX, ry, colW, 36, 10);
      ctx.fillStyle = isEq ? 'rgba(87,217,119,0.28)' : 'rgba(255,255,255,0.07)';
      ctx.fill();
      if (isEq) { ctx.strokeStyle = '#57d977'; ctx.lineWidth = 1.6; ctx.stroke(); }
      drawText(ctx, item.name, colX + 12, ry + 13, { size: item.name.length > 17 ? 14.5 : 16.5, color: '#eaf6fd' });
      drawText(ctx, statOf(item), colX + 12, ry + 29, { size: 13.5, color: '#9fc4d8', weight: 600, shadow: false });
      const label = isEq ? 'EQUIPPED' : isOwned ? 'Equip' : fmtCoins(item.price);
      const affordable = isOwned || state.coins >= item.price;
      drawButton(ctx, state, `${idPrefix}-${i}`, colX + colW - 104, ry + 4, 96, 28, label,
        { size: 14.5, fill: isEq ? '#1e8a4c' : '#14506e', disabled: !affordable || isEq });
    });
  };
  shopCol('12 LURES — depth & appetite', LURES, state.ownedLures, state.lureIndex, x + 540, 302, 'lure',
    (l) => `swims ${l.depthM}m`);
  shopCol('8 RIGS — cast, line, reel', RIGS, state.ownedRigs, state.rigIndex, x + 858, 302, 'rig',
    (r) => `line ${r.lineKg}kg · reel ${r.reel}`);
  drawButton(ctx, state, 'close-overlay', x + w - 190, y + h - 58, 160, 44, 'Close [Tab]', { size: 18, fill: '#14506e' });
}

// Waters menu: brand, the signature mechanic in one line, 5 water cards, how to play.
export function drawWatersMenu(ctx, state) {
  ctx.fillStyle = 'rgba(4,18,30,0.38)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  drawText(ctx, 'GLASSWATER', VIEW.W / 2, 104, { size: 92, align: 'center', color: '#ffffff' });
  drawText(ctx, 'Release it — and the lake pays you back.  Fertility ×1.0 → ×3.0 grows bigger, rarer fish.',
    VIEW.W / 2, 162, { size: 25, align: 'center', color: '#d8f7e2' });
  drawText(ctx, `36 species · 5 waters · 12 lures · 8 rigs · 18 feats · a 7-day season of contracts`,
    VIEW.W / 2, 196, { size: 21, align: 'center', color: '#ffe9b0', weight: 600 });
  const cardW = 228, gap = 16, totalW = cardW * 5 + gap * 4, startX = (VIEW.W - totalW) / 2;
  WATERS.forEach((water, i) => {
    const cx = startX + i * (cardW + gap), cy = 232, ch = 252;
    const unlocked = state.unlockedWaters.has(i);
    const selected = state.waterIndex === i;
    drawPanel(ctx, cx, cy, cardW, ch, {
      radius: 18,
      fill: selected ? 'rgba(14,74,60,0.92)' : unlocked ? 'rgba(8,34,50,0.9)' : 'rgba(20,30,40,0.88)',
    });
    if (selected) { ctx.strokeStyle = '#57d977'; ctx.lineWidth = 3; roundRectPath(ctx, cx, cy, cardW, ch, 18); ctx.stroke(); }
    // Mini cross-section swatch of the water.
    const grad = ctx.createLinearGradient(0, cy + 16, 0, cy + 96);
    grad.addColorStop(0, water.sky[1]); grad.addColorStop(0.42, water.water[0]); grad.addColorStop(1, water.water[1]);
    roundRectPath(ctx, cx + 14, cy + 14, cardW - 28, 84, 12);
    ctx.fillStyle = grad; ctx.fill();
    const legend = legendaryOfWater(i);
    drawFishPortrait(ctx, legend, cx + cardW / 2, cy + 70, 128, i + 2);
    drawText(ctx, water.name, cx + cardW / 2, cy + 124, { size: 20.5, align: 'center', color: unlocked ? '#ffffff' : '#9fc4d8' });
    drawText(ctx, water.tagline, cx + cardW / 2, cy + 150, { size: 15, align: 'center', color: '#cfe9f7', weight: 600 });
    drawText(ctx, `${water.maxDepthM}m deep · boss:`, cx + cardW / 2, cy + 178, { size: 15, align: 'center', color: '#9fc4d8', weight: 600 });
    drawText(ctx, legend.name, cx + cardW / 2, cy + 200, { size: 16.5, align: 'center', color: TIER_COLORS[4] });
    if (unlocked) {
      drawButton(ctx, state, `water-${i}`, cx + 34, cy + ch - 46, cardW - 68, 36,
        selected ? '✓ FISHING HERE' : 'Fish here', { size: 17, fill: selected ? '#1e8a4c' : '#1d7fa8' });
    } else {
      const lockLabel = `${fmtCoins(water.unlockCoins)} · day ${water.unlockDay}`;
      ctx.font = font(16);
      drawIcon(ctx, 'lock', cx + cardW / 2 - ctx.measureText(lockLabel).width / 2 - 15, cy + ch - 28, 20);
      drawText(ctx, lockLabel, cx + cardW / 2 + 12, cy + ch - 28, { size: 16, align: 'center', color: '#ffd98a' });
    }
  });
  const hy = 508;
  drawPanel(ctx, (VIEW.W - 980) / 2, hy, 980, 118, { radius: 18, fill: 'rgba(8,30,46,0.9)' });
  drawText(ctx, 'HOW TO FISH', VIEW.W / 2, hy + 28, { size: 20, align: 'center', color: '#bfe3f5' });
  drawText(ctx, 'Hold & release to cast  ·  click when “!” shows to hook  ·  hold to reel, release on surges',
    VIEW.W / 2, hy + 60, { size: 20.5, align: 'center' });
  drawText(ctx, 'Then choose: RELEASE to grow the lake, or KEEP to bank coins. Meet each day’s contract!',
    VIEW.W / 2, hy + 90, { size: 20.5, align: 'center', color: '#d8f7e2' });
  const c = contractForDay(state.day);
  drawButton(ctx, state, 'start-fishing', (VIEW.W - 380) / 2, 642, 380, 56,
    state.seasonStarted ? `▶ Back to Day ${state.day} — ${WATERS[state.waterIndex].name}` : `▶ Start Day 1 — contract: ${c.earn}c + ${c.releases} releases`,
    { size: 20, fill: '#1e8a4c' });
}

// End-of-day summary: what the day was worth, contract verdict, tomorrow's promise.
export function drawDaySummary(ctx, state) {
  ctx.fillStyle = 'rgba(4,18,30,0.55)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  const ds = state.dayStats, c = state.contract;
  const met = ds.earned >= c.earn && ds.released >= c.releases;
  const w = 720, h = 520, x = (VIEW.W - w) / 2, y = 92;
  drawPanel(ctx, x, y, w, h, { radius: 26, fill: 'rgba(8,34,50,0.95)' });
  drawText(ctx, `DAY ${state.day} COMPLETE`, VIEW.W / 2, y + 52, { size: 40, align: 'center', color: '#ffe9b0' });
  drawText(ctx, `The day was worth ${fmtCoins(ds.earned)}`, VIEW.W / 2, y + 104, { size: 30, align: 'center', color: '#ffffff' });
  const lines = [
    ['fish', `Caught`, `${ds.caught} fish`],
    ['coin', `Kept & sold`, `${ds.kept} for ${fmtCoins(ds.earned)}`],
    ['sprout', `Released`, `${ds.released} — fertility now ${fmtMult(state.fertility)}`],
    ['trophy', `Best fish`, ds.bestName ? `${ds.bestName} · ${fmtKg(ds.bestKg)}` : '—'],
    ['scroll', `Contract “${c.label}”`, met ? '✓ MET — bonus paid!' : `✗ earn ${c.earn}c + release ${c.releases}`],
  ];
  lines.forEach(([icon, label, value], i) => {
    const ly = y + 162 + i * 46;
    drawIcon(ctx, icon, x + 84, ly, 26);
    drawText(ctx, label, x + 106, ly, { size: 22, color: '#bfe3f5' });
    drawText(ctx, value, x + w - 70, ly, { size: 22, align: 'right', color: i === 4 ? (met ? '#8affb0' : '#ffb0a0') : '#ffffff' });
  });
  drawMeter(ctx, x + 70, y + 400, w - 140, 14, clamp(ds.earned / c.earn, 0, 1), { fill: '#ffc857' });
  const next = state.day >= SEASON_DAYS ? null : contractForDay(state.day + 1);
  drawButton(ctx, state, 'next-day', (VIEW.W - 420) / 2, y + h - 76, 420, 56,
    next ? `▶ Day ${state.day + 1}: earn ${next.earn}c · release ${next.releases}` : '▶ Season results',
    { size: 21, fill: '#1e8a4c' });
}

// Season verdict: win = meet at least 5 of 7 contracts; score rewards everything else.
export function drawSeasonEnd(ctx, state) {
  ctx.fillStyle = 'rgba(4,18,30,0.6)';
  ctx.fillRect(0, 0, VIEW.W, VIEW.H);
  const s = state.seasonStats, won = s.contractsMet >= 5;
  const w = 780, h = 560, x = (VIEW.W - w) / 2, y = 74;
  drawPanel(ctx, x, y, w, h, { radius: 26, fill: 'rgba(8,34,50,0.96)' });
  drawText(ctx, won ? 'SEASON WON!' : 'SEASON OVER', VIEW.W / 2, y + 56,
    { size: 46, align: 'center', color: won ? '#ffe9b0' : '#bfe3f5' });
  drawText(ctx, won ? 'The lake is thriving — and so are you.' : 'The lake keeps its secrets… this time.',
    VIEW.W / 2, y + 104, { size: 23, align: 'center', color: '#d8f7e2' });
  const score = seasonScore(state);
  const lines = [
    ['scroll', 'Contracts met', `${s.contractsMet} / 7`],
    ['fish', 'Fish caught', `${s.caught} (${s.kept} kept · ${s.released} released)`],
    ['coin', 'Total earned', fmtCoins(s.earned)],
    ['sprout', 'Best fertility', fmtMult(s.bestFertility)],
    ['book', 'Species logged', `${s.speciesSet.size} / 36`],
    ['trophy', 'Feats earned', `${state.featsEarned.size} / 18`],
    ['trophy', 'SEASON SCORE', score.toLocaleString('en-US')],
  ];
  lines.forEach(([icon, label, value], i) => {
    const ly = y + 158 + i * 48;
    const last = i === lines.length - 1;
    drawIcon(ctx, icon, x + 94, ly, last ? 32 : 26);
    drawText(ctx, label, x + 120, ly, { size: last ? 27 : 22, color: last ? '#ffe9b0' : '#bfe3f5' });
    drawText(ctx, value, x + w - 80, ly, { size: last ? 32 : 22, align: 'right', color: last ? '#ffe9b0' : '#ffffff' });
  });
  drawButton(ctx, state, 'play-again', (VIEW.W - 360) / 2, y + h - 78, 360, 58, '↻ Fish a new season',
    { size: 22, fill: '#1e8a4c' });
}

export function seasonScore(state) {
  const s = state.seasonStats;
  return Math.round(
    s.earned + s.released * 25 + s.contractsMet * 400 + state.featsEarned.size * 150 +
    s.speciesSet.size * 40 + (s.bestFertility - 1) * 300 + s.trophies * 120);
}
