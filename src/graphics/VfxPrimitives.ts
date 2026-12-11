import { type VfxColorRamp } from './VfxCelAtlas';

export interface BoltPoint {
  x: number;
  y: number;
}

function seededFloat(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Generates deterministic recursive midpoint-displacement lightning points.
 */
export function generateFractalBoltPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  displacement: number,
  depth = 3,
  seed = 1
): BoltPoint[] {
  let pts: BoltPoint[] = [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ];
  let disp = displacement;
  let stepSeed = seed;

  for (let d = 0; d < depth; d++) {
    const next: BoltPoint[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const offset = (seededFloat(stepSeed++) - 0.5) * 2 * disp;
      next.push({
        x: (a.x + b.x) * 0.5 + nx * offset,
        y: (a.y + b.y) * 0.5 + ny * offset,
      });
      next.push(b);
    }
    pts = next;
    disp *= 0.52;
  }

  return pts;
}

export function drawFractalLightning(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  ramp: VfxColorRamp,
  glowStamp: HTMLCanvasElement | null,
  thickness = 3.5,
  branches = 2
): void {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const trunk = generateFractalBoltPoints(x1, y1, x2, y2, Math.max(12, dist * 0.12), 4, seed);

  const tracePath = (pts: BoltPoint[]) => {
    ctx.beginPath();
    ctx.moveTo(Math.round(pts[0].x), Math.round(pts[0].y));
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(Math.round(pts[i].x), Math.round(pts[i].y));
    }
  };

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';

  // Outer additive aura stroke
  tracePath(trunk);
  ctx.strokeStyle = ramp.secondary;
  ctx.lineWidth = thickness * 3.4;
  ctx.globalAlpha = 0.38;
  ctx.stroke();

  // Primary electric bolt stroke
  ctx.strokeStyle = ramp.primary;
  ctx.lineWidth = thickness * 1.75;
  ctx.globalAlpha = 0.92;
  ctx.stroke();

  // White-hot inner core
  ctx.strokeStyle = ramp.core;
  ctx.lineWidth = Math.max(1.5, thickness * 0.72);
  ctx.globalAlpha = 1;
  ctx.stroke();

  // Forked crackling sub-branches
  for (let b = 0; b < branches; b++) {
    const idx = Math.max(2, Math.min(trunk.length - 3, Math.floor((trunk.length * (b + 1)) / (branches + 1))));
    const origin = trunk[idx];
    const sideSign = b % 2 === 0 ? 1 : -1;
    const forkEndX = origin.x + (seededFloat(seed + b * 17) * 44 + 24) * sideSign;
    const forkEndY = origin.y + (seededFloat(seed + b * 23) - 0.35) * 65;
    const fork = generateFractalBoltPoints(origin.x, origin.y, forkEndX, forkEndY, 10, 3, seed + b * 31);

    tracePath(fork);
    ctx.strokeStyle = ramp.primary;
    ctx.lineWidth = Math.max(2, thickness * 0.9);
    ctx.globalAlpha = 0.65;
    ctx.stroke();

    ctx.strokeStyle = ramp.core;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.9;
    ctx.stroke();
  }

  if (glowStamp) {
    ctx.globalAlpha = 0.75;
    ctx.drawImage(glowStamp, Math.round(x2 - 28), Math.round(y2 - 28), 56, 56);
    ctx.globalAlpha = 0.45;
    ctx.drawImage(glowStamp, Math.round(x1 - 18), Math.round(y1 - 18), 36, 36);
  }
  ctx.restore();
}

export function drawTaperedRibbon(
  ctx: CanvasRenderingContext2D,
  points: BoltPoint[],
  widthStart: number,
  widthEnd: number,
  ramp: VfxColorRamp,
  glowStamp: HTMLCanvasElement | null,
  phase = 0
): void {
  if (points.length < 2) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalCompositeOperation = 'lighter';

  const n = points.length - 1;
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n);
    const w = widthStart + (widthEnd - widthStart) * t;
    const a = points[i];
    const b = points[i + 1];

    // Glow halo
    ctx.strokeStyle = ramp.secondary;
    ctx.lineWidth = w * 2.1;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();

    // Saturated body
    ctx.strokeStyle = ramp.primary;
    ctx.lineWidth = w;
    ctx.globalAlpha = 0.85;
    ctx.stroke();

    // White-hot scrolling core
    const pulse = 0.75 + Math.sin(phase * 10 - t * 14) * 0.25;
    ctx.strokeStyle = ramp.core;
    ctx.lineWidth = Math.max(1.5, w * 0.42 * pulse);
    ctx.globalAlpha = 0.96;
    ctx.stroke();
  }

  const end = points[points.length - 1];
  if (glowStamp) {
    const gs = Math.max(28, Math.round(widthEnd * 3.4));
    ctx.globalAlpha = 0.8;
    ctx.drawImage(glowStamp, Math.round(end.x - gs / 2), Math.round(end.y - gs / 2), gs, gs);
  }
  ctx.restore();
}

export function drawAnimeSlash(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  radius: number,
  progress: number,
  ramp: VfxColorRamp,
  glowStamp: HTMLCanvasElement | null
): void {
  const p = Math.max(0, Math.min(1, progress));
  const sweepStart = -Math.PI * 0.68 + p * 0.25;
  const sweepEnd = sweepStart + Math.PI * (0.45 + Math.sin(p * Math.PI) * 0.75);
  const fade = p < 0.7 ? 1 : (1 - p) / 0.3;

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(cy));
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  // Outer elemental crescent
  ctx.strokeStyle = ramp.primary;
  ctx.lineWidth = Math.max(2, Math.round(12 * (1 - p * 0.55)));
  ctx.globalAlpha = fade * 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, radius, sweepStart, sweepEnd);
  ctx.stroke();

  // Sharp core blade gleam
  ctx.strokeStyle = ramp.core;
  ctx.lineWidth = Math.max(1.5, Math.round(4.5 * (1 - p * 0.45)));
  ctx.globalAlpha = fade;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 1, sweepStart + 0.08, sweepEnd - 0.04);
  ctx.stroke();

  if (glowStamp && p > 0.2 && p < 0.85) {
    const tipX = Math.cos(sweepEnd) * radius;
    const tipY = Math.sin(sweepEnd) * radius;
    ctx.globalAlpha = fade * 0.65;
    ctx.drawImage(glowStamp, Math.round(tipX - 18), Math.round(tipY - 18), 36, 36);
  }
  ctx.restore();
}

export function drawGroundShockwave(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  maxRadius: number,
  progress: number,
  ramp: VfxColorRamp,
  glowStamp: HTMLCanvasElement | null
): void {
  const p = Math.max(0, Math.min(1, progress));
  const eased = 1 - Math.pow(1 - p, 3);
  const rx = Math.max(6, Math.round(maxRadius * eased));
  const ry = Math.max(3, Math.round(rx * 0.34));
  const alpha = Math.max(0, (1 - p) * 0.9);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * 0.55;
  ctx.strokeStyle = ramp.primary;
  ctx.lineWidth = Math.max(2, Math.round(7 * (1 - p * 0.7)));
  ctx.beginPath();
  ctx.ellipse(Math.round(cx), Math.round(cy), rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = alpha;
  ctx.strokeStyle = ramp.core;
  ctx.lineWidth = Math.max(1, Math.round(2.5 * (1 - p * 0.5)));
  ctx.beginPath();
  ctx.ellipse(Math.round(cx), Math.round(cy), rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  if (glowStamp && p < 0.55) {
    ctx.globalAlpha = (1 - p / 0.55) * 0.48;
    ctx.drawImage(glowStamp, Math.round(cx - rx), Math.round(cy - ry), rx * 2, ry * 2);
  }
  ctx.restore();
}

export function drawGroundLightPool(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number,
  glowStamp: HTMLCanvasElement | null
): void {
  if (!glowStamp || alpha <= 0.01) return;
  const rx = Math.round(radius);
  const ry = Math.round(radius * 0.42);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.drawImage(glowStamp, Math.round(x - rx), Math.round(y - ry), rx * 2, ry * 2);
  ctx.restore();
}

export function drawTectonicFissure(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  progress: number,
  ramp: VfxColorRamp
): void {
  const p = Math.max(0, Math.min(1, progress));
  const fade = p < 0.75 ? 1 : (1 - p) / 0.25;
  const reach = Math.min(1, p * 1.4);

  ctx.save();
  ctx.globalAlpha = fade;
  ctx.lineCap = 'square';
  for (let arm = -1; arm <= 1; arm += 2) {
    const pts = generateFractalBoltPoints(
      cx,
      cy,
      cx + arm * width * 0.55 * reach,
      cy + arm * 12,
      10,
      3,
      90 + arm * 7
    );
    ctx.beginPath();
    ctx.moveTo(Math.round(pts[0].x), Math.round(pts[0].y));
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(Math.round(pts[i].x), Math.round(pts[i].y));
    }
    ctx.strokeStyle = ramp.deep;
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.strokeStyle = ramp.core;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSurfWave(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  progress: number,
  ramp: VfxColorRamp,
  glowStamp: HTMLCanvasElement | null,
  backOnly: boolean
): void {
  const p = Math.max(0, Math.min(1, progress));
  const waveX = Math.round(w * (-0.15 + p * 1.35));
  const crestY = Math.round(h * (backOnly ? 0.36 : 0.48));
  const baseH = h - crestY;

  ctx.save();
  const bodyW = backOnly ? 140 : 120;
  ctx.globalAlpha = backOnly ? 0.42 : 0.74;
  ctx.fillStyle = backOnly ? ramp.deep : ramp.secondary;
  ctx.beginPath();
  ctx.moveTo(waveX - bodyW, h);
  ctx.quadraticCurveTo(waveX - bodyW * 0.25, crestY - 18, waveX + 18, crestY + 12);
  ctx.lineTo(waveX + 18, h);
  ctx.closePath();
  ctx.fill();

  if (!backOnly) {
    // Upper brighter swell + curled frothy white pixel crest
    ctx.fillStyle = ramp.primary;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(waveX - 74, h);
    ctx.quadraticCurveTo(waveX - 24, crestY - 12, waveX + 12, crestY + 18);
    ctx.lineTo(waveX + 12, h);
    ctx.closePath();
    ctx.fill();

    // Crisp foamy white crest scallops along wave lip
    ctx.fillStyle = ramp.core;
    ctx.globalAlpha = 0.95;
    for (let k = -4; k <= 2; k++) {
      const fx = waveX + k * 9;
      const fy = crestY + 4 + Math.abs(k) * 3 - Math.round(Math.sin(p * 12 + k) * 3);
      ctx.fillRect(fx - 4, fy - 3, 8, 6);
    }

    if (glowStamp) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35;
      ctx.drawImage(glowStamp, waveX - 48, Math.round(crestY + baseH * 0.2) - 48, 96, 96);
    }
  }
  ctx.restore();
}

export function drawElementalVortex(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  progress: number,
  ramp: VfxColorRamp,
  glowStamp: HTMLCanvasElement | null,
  backHalf: boolean
): void {
  const p = Math.max(0, Math.min(1, progress));
  const fade = Math.sin(p * Math.PI);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  const startAng = backHalf ? Math.PI : 0;
  const endAng = backHalf ? Math.PI * 2 : Math.PI;

  for (let ring = 0; ring < 3; ring++) {
    const rp = (p + ring * 0.3) % 1;
    const ry = Math.round(cy + 26 - rp * 66);
    const rx = Math.round(radius * (0.78 + Math.sin(rp * Math.PI) * 0.3));
    const ellH = Math.max(4, Math.round(rx * 0.32));

    ctx.strokeStyle = ring % 2 === 0 ? ramp.primary : ramp.secondary;
    ctx.lineWidth = backHalf ? 2.5 : 3.5;
    ctx.globalAlpha = fade * (backHalf ? 0.55 : 0.88);
    ctx.beginPath();
    ctx.ellipse(Math.round(cx), ry, rx, ellH, 0, startAng, endAng);
    ctx.stroke();

    if (!backHalf) {
      ctx.strokeStyle = ramp.core;
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = fade * 0.95;
      ctx.beginPath();
      ctx.ellipse(Math.round(cx), ry, rx, ellH, 0, startAng + 0.35, endAng - 0.35);
      ctx.stroke();
    }
  }

  if (backHalf && glowStamp) {
    ctx.globalAlpha = fade * 0.45;
    ctx.drawImage(glowStamp, Math.round(cx - radius), Math.round(cy - radius * 0.8), radius * 2, Math.round(radius * 1.6));
  }
  ctx.restore();
}
