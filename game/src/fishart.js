// fishart.js — every GLASSWATER fish drawn procedurally from its species body plan
// (species.js shape + colours): body, wagging tail, fins, eye and pattern, so a
// Sunspangle never looks like a Basalt Sturgeon at any size.
import { clamp, withAlpha } from './util.js';

// Body outline path centred on (0,0), nose toward +x, length L, height H.
function bodyPath(ctx, L, H) {
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.bezierCurveTo(L * 0.34, -H * 0.52, L * 0.02, -H * 0.58, -L * 0.3, -H * 0.34);
  ctx.bezierCurveTo(-L * 0.44, -H * 0.2, -L * 0.48, -H * 0.08, -L * 0.48, 0);
  ctx.bezierCurveTo(-L * 0.48, H * 0.08, -L * 0.44, H * 0.2, -L * 0.3, H * 0.34);
  ctx.bezierCurveTo(L * 0.02, H * 0.58, L * 0.34, H * 0.52, L * 0.5, 0);
  ctx.closePath();
}

function tailPath(ctx, L, H, tailKind, wag) {
  const bx = -L * 0.46, spread = H * (tailKind === 'fan' ? 0.85 : 0.68), reach = L * 0.3;
  const tipX = bx - reach, wagY = wag * H * 0.22;
  ctx.beginPath();
  ctx.moveTo(bx, -H * 0.1);
  if (tailKind === 'fork') {
    ctx.quadraticCurveTo(bx - reach * 0.6, -spread * 0.7 + wagY, tipX, -spread + wagY);
    ctx.quadraticCurveTo(bx - reach * 0.45, wagY, tipX, spread + wagY);
    ctx.quadraticCurveTo(bx - reach * 0.6, spread * 0.7 + wagY, bx, H * 0.1);
  } else if (tailKind === 'point') {
    ctx.quadraticCurveTo(bx - reach * 0.7, -spread * 0.35 + wagY, tipX - L * 0.08, wagY);
    ctx.quadraticCurveTo(bx - reach * 0.7, spread * 0.35 + wagY, bx, H * 0.1);
  } else { // fan / round
    ctx.quadraticCurveTo(tipX, -spread + wagY, tipX, wagY);
    ctx.quadraticCurveTo(tipX, spread + wagY, bx, H * 0.1);
  }
  ctx.closePath();
}

function paintPattern(ctx, species, L, H, seed) {
  const accent = species.colors[2];
  ctx.save();
  bodyPath(ctx, L, H);
  ctx.clip();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = accent;
  const kind = species.shape.pattern;
  if (kind === 'bands') {
    for (let i = 0; i < 5; i++) {
      const x = L * (0.28 - i * 0.17);
      ctx.beginPath();
      ctx.ellipse(x, 0, L * 0.045, H * 0.62, 0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'spots' || kind === 'speckle') {
    const n = kind === 'spots' ? 14 : 42, r = kind === 'spots' ? H * 0.09 : H * 0.035;
    let s = seed * 7919 + 13;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.arc(L * (0.38 - rnd() * 0.8), (rnd() - 0.5) * H * 0.8, r * (0.6 + rnd() * 0.8), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'stripes') {
    for (let i = 0; i < 3; i++) ctx.fillRect(-L * 0.5, -H * (0.28 - i * 0.26), L, H * 0.09);
  }
  // Lateral line sheen along the flank.
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-L * 0.02, -H * 0.08, L * 0.4, H * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Draw one fish. dir: +1 nose right, -1 nose left. swim: phase for tail wag (radians).
export function drawFish(ctx, species, x, y, lengthPx, dir, swim, opts = {}) {
  const L = lengthPx, H = L * species.shape.tall;
  const wag = Math.sin(swim) * clamp(opts.wagAmp ?? 1, 0, 2);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((opts.tilt || 0) * dir);
  ctx.scale(dir, 1);
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  const [body, belly, accent] = species.colors;

  if (species.tier >= 3 && !opts.silhouette) { // epic/legendary aura
    const glow = ctx.createRadialGradient(0, 0, L * 0.1, 0, 0, L * 0.85);
    glow.addColorStop(0, withAlpha(accent, 0.34));
    glow.addColorStop(1, withAlpha(accent, 0));
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, L * 0.85, 0, Math.PI * 2); ctx.fill();
  }

  // Tail + dorsal fin behind the body.
  ctx.fillStyle = opts.silhouette ? body : accent;
  ctx.globalAlpha *= 0.92;
  tailPath(ctx, L, H, species.shape.tail, wag);
  ctx.fill();
  ctx.beginPath(); // dorsal fin
  ctx.moveTo(L * 0.16, -H * 0.44);
  ctx.quadraticCurveTo(-L * 0.05, -H * 0.95, -L * 0.28, -H * 0.36);
  ctx.quadraticCurveTo(-L * 0.05, -H * 0.5, L * 0.16, -H * 0.44);
  ctx.fill();
  ctx.globalAlpha /= 0.92;

  // Body with back-to-belly gradient.
  bodyPath(ctx, L, H);
  if (opts.silhouette) {
    ctx.fillStyle = body;
  } else {
    const grad = ctx.createLinearGradient(0, -H * 0.55, 0, H * 0.55);
    grad.addColorStop(0, body);
    grad.addColorStop(0.55, body);
    grad.addColorStop(1, belly);
    ctx.fillStyle = grad;
  }
  ctx.fill();
  if (!opts.silhouette) paintPattern(ctx, species, L, H, opts.seed || 7);

  // Pectoral fin, flapping with the swim cycle.
  ctx.fillStyle = opts.silhouette ? body : accent;
  ctx.globalAlpha *= 0.85;
  ctx.beginPath();
  const finFlap = Math.sin(swim * 1.4) * H * 0.12;
  ctx.moveTo(L * 0.22, H * 0.18);
  ctx.quadraticCurveTo(L * 0.02, H * 0.55 + finFlap, -L * 0.12, H * 0.42 + finFlap);
  ctx.quadraticCurveTo(L * 0.08, H * 0.22, L * 0.22, H * 0.18);
  ctx.fill();
  ctx.globalAlpha /= 0.85;

  if (!opts.silhouette) {
    // Gill curve + eye + mouth (opens when hooked / biting).
    ctx.strokeStyle = withAlpha(accent, 0.7);
    ctx.lineWidth = Math.max(1.2, L * 0.012);
    ctx.beginPath();
    ctx.arc(L * 0.3, 0, H * 0.42, -1.1, 1.1);
    ctx.stroke();
    const eyeR = clamp(L * 0.045, 1.6, 7);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(L * 0.36, -H * 0.14, eyeR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14202b';
    ctx.beginPath(); ctx.arc(L * 0.375, -H * 0.14, eyeR * 0.58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(L * 0.39, -H * 0.19, eyeR * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,32,43,0.75)';
    ctx.lineWidth = Math.max(1.2, L * 0.014);
    ctx.beginPath();
    if (opts.mouthOpen) ctx.arc(L * 0.47, H * 0.05, H * 0.13, 0, Math.PI * 2);
    else { ctx.moveTo(L * 0.5, H * 0.02); ctx.quadraticCurveTo(L * 0.42, H * 0.1, L * 0.36, H * 0.08); }
    ctx.stroke();
    // Whiskers for catfish-shaped species.
    if (species.name.includes('Catfish') || species.name.includes('Leviathan')) {
      ctx.strokeStyle = withAlpha(accent, 0.85);
      ctx.lineWidth = Math.max(1, L * 0.008);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(L * 0.48, H * 0.08);
        ctx.quadraticCurveTo(L * 0.62, H * (0.08 + 0.16 * s), L * 0.7, H * (0.02 + 0.3 * s));
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

// Small upright portrait for logbook/shop rows and the catch card.
export function drawFishPortrait(ctx, species, x, y, lengthPx, seed = 7) {
  drawFish(ctx, species, x, y, lengthPx, 1, 0.6, { seed, wagAmp: 0.4 });
}
