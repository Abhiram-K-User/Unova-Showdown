export type FxSpriteKey =
  | 'flame'
  | 'spark'
  | 'orb'
  | 'ice'
  | 'water'
  | 'rock'
  | 'leaf'
  | 'wisp'
  | 'ring'
  | 'starburst';

interface FxSpriteTemplate {
  body: HTMLCanvasElement;
  core: HTMLCanvasElement | null;
}

const SPRITE_SIZE = 64;
const MAX_TINT_CACHE = 128;

let atlasCache: Record<FxSpriteKey, FxSpriteTemplate> | null = null;
const tintedCache = new Map<string, HTMLCanvasElement>();

function makeCanvas(size = SPRITE_SIZE): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  return [c, ctx];
}

function buildFlameTemplate(): FxSpriteTemplate {
  const [body, bctx] = makeCanvas()!;
  const [core, cctx] = makeCanvas()!;
  const mid = SPRITE_SIZE / 2;

  // Outer teardrop flame plume
  const g = bctx.createRadialGradient(mid, mid + 6, 3, mid, mid + 2, 26);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.78)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  bctx.fillStyle = g;
  bctx.beginPath();
  bctx.moveTo(mid, 6);
  bctx.bezierCurveTo(mid + 18, 22, mid + 20, 48, mid, 56);
  bctx.bezierCurveTo(mid - 20, 48, mid - 18, 22, mid, 6);
  bctx.fill();

  // Crisp hot inner flame tongue
  const cg = cctx.createRadialGradient(mid, mid + 9, 1, mid, mid + 7, 13);
  cg.addColorStop(0, 'rgba(255,255,255,0.98)');
  cg.addColorStop(0.6, 'rgba(255,255,255,0.55)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  cctx.fillStyle = cg;
  cctx.beginPath();
  cctx.moveTo(mid, 20);
  cctx.bezierCurveTo(mid + 9, 32, mid + 10, 46, mid, 51);
  cctx.bezierCurveTo(mid - 10, 46, mid - 9, 32, mid, 20);
  cctx.fill();

  return { body, core };
}

function buildSparkTemplate(): FxSpriteTemplate {
  const [body, bctx] = makeCanvas()!;
  const [core, cctx] = makeCanvas()!;
  const mid = SPRITE_SIZE / 2;

  const g = bctx.createRadialGradient(mid, mid, 2, mid, mid, 28);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  bctx.fillStyle = g;
  bctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

  // Sharp 4-point cross flare + diagonal glints
  bctx.fillStyle = '#ffffff';
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const outer = i % 2 === 0 ? 29 : 14;
    const side = i % 2 === 0 ? 3.5 : 2;
    bctx.save();
    bctx.translate(mid, mid);
    bctx.rotate(ang);
    bctx.beginPath();
    bctx.moveTo(0, -outer);
    bctx.lineTo(side, 0);
    bctx.lineTo(0, outer);
    bctx.lineTo(-side, 0);
    bctx.closePath();
    bctx.fill();
    bctx.restore();
  }

  const cg = cctx.createRadialGradient(mid, mid, 1, mid, mid, 11);
  cg.addColorStop(0, 'rgba(255,255,255,1)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  cctx.fillStyle = cg;
  cctx.beginPath();
  cctx.arc(mid, mid, 11, 0, Math.PI * 2);
  cctx.fill();

  return { body, core };
}

function buildOrbTemplate(): FxSpriteTemplate {
  const [body, bctx] = makeCanvas()!;
  const [core, cctx] = makeCanvas()!;
  const mid = SPRITE_SIZE / 2;

  const g = bctx.createRadialGradient(mid, mid, 2, mid, mid, 28);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.42, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.32)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  bctx.fillStyle = g;
  bctx.beginPath();
  bctx.arc(mid, mid, 28, 0, Math.PI * 2);
  bctx.fill();

  // Subtle plasma corona speckles
  bctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    bctx.fillRect(mid + Math.cos(a) * 18 - 1.5, mid + Math.sin(a) * 18 - 1.5, 3, 3);
  }

  const cg = cctx.createRadialGradient(mid - 3, mid - 3, 1, mid, mid, 13);
  cg.addColorStop(0, 'rgba(255,255,255,1)');
  cg.addColorStop(0.65, 'rgba(255,255,255,0.6)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  cctx.fillStyle = cg;
  cctx.beginPath();
  cctx.arc(mid, mid, 13, 0, Math.PI * 2);
  cctx.fill();

  return { body, core };
}

function buildIceTemplate(): FxSpriteTemplate {
  const [body, bctx] = makeCanvas()!;
  const [core, cctx] = makeCanvas()!;
  const mid = SPRITE_SIZE / 2;

  // Faceted crystal prism
  bctx.fillStyle = 'rgba(255,255,255,0.92)';
  bctx.beginPath();
  bctx.moveTo(mid, 6);
  bctx.lineTo(mid + 16, 22);
  bctx.lineTo(mid + 12, 48);
  bctx.lineTo(mid, 58);
  bctx.lineTo(mid - 12, 48);
  bctx.lineTo(mid - 16, 22);
  bctx.closePath();
  bctx.fill();

  // Bright left specular bevel + inner ridge
  cctx.fillStyle = 'rgba(255,255,255,0.72)';
  cctx.beginPath();
  cctx.moveTo(mid, 8);
  cctx.lineTo(mid - 14, 22);
  cctx.lineTo(mid - 2, 30);
  cctx.lineTo(mid, 54);
  cctx.closePath();
  cctx.fill();

  cctx.strokeStyle = 'rgba(255,255,255,0.9)';
  cctx.lineWidth = 1.5;
  cctx.beginPath();
  cctx.moveTo(mid, 8);
  cctx.lineTo(mid, 54);
  cctx.moveTo(mid - 12, 24);
  cctx.lineTo(mid + 12, 24);
  cctx.stroke();

  return { body, core };
}

function buildWaterTemplate(): FxSpriteTemplate {
  const [body, bctx] = makeCanvas()!;
  const [core, cctx] = makeCanvas()!;
  const mid = SPRITE_SIZE / 2;

  const g = bctx.createRadialGradient(mid, mid + 2, 2, mid, mid, 24);
  g.addColorStop(0, 'rgba(255,255,255,0.6)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  bctx.fillStyle = g;
  bctx.beginPath();
  bctx.moveTo(mid, 10);
  bctx.bezierCurveTo(mid + 16, 26, mid + 18, 44, mid, 54);
  bctx.bezierCurveTo(mid - 18, 44, mid - 16, 26, mid, 10);
  bctx.fill();

  // Crisp specular crescent highlight
  cctx.fillStyle = 'rgba(255,255,255,0.9)';
  cctx.beginPath();
  cctx.ellipse(mid - 6, mid + 4, 4, 8, -0.35, 0, Math.PI * 2);
  cctx.fill();

  return { body, core };
}

function buildRockTemplate(): FxSpriteTemplate {
  const [body, bctx] = makeCanvas()!;
  const [core, cctx] = makeCanvas()!;
  const mid = SPRITE_SIZE / 2;

  bctx.fillStyle = 'rgba(255,255,255,0.96)';
  bctx.beginPath();
  bctx.moveTo(mid - 8, 10);
  bctx.lineTo(mid + 14, 14);
  bctx.lineTo(mid + 22, 34);
  bctx.lineTo(mid + 10, 52);
  bctx.lineTo(mid - 14, 50);
  bctx.lineTo(mid - 22, 28);
  bctx.closePath();
  bctx.fill();

  // Lit ridge + dark fracture shadow in core overlay
  cctx.fillStyle = 'rgba(255,255,255,0.5)';
  cctx.beginPath();
  cctx.moveTo(mid - 8, 10);
  cctx.lineTo(mid + 14, 14);
  cctx.lineTo(mid + 4, 30);
  cctx.lineTo(mid - 14, 26);
  cctx.closePath();
  cctx.fill();

  cctx.strokeStyle = 'rgba(15,23,42,0.45)';
  cctx.lineWidth = 2;
  cctx.beginPath();
  cctx.moveTo(mid - 14, 28);
  cctx.lineTo(mid + 4, 32);
  cctx.lineTo(mid + 10, 50);
  cctx.stroke();

  return { body, core };
}

function buildLeafTemplate(): FxSpriteTemplate {
  const [body, bctx] = makeCanvas()!;
  const [core, cctx] = makeCanvas()!;
  const mid = SPRITE_SIZE / 2;

  bctx.fillStyle = '#ffffff';
  bctx.beginPath();
  bctx.moveTo(8, mid);
  bctx.quadraticCurveTo(mid, 12, 56, mid);
  bctx.quadraticCurveTo(mid, 52, 8, mid);
  bctx.fill();

  cctx.fillStyle = 'rgba(255,255,255,0.48)';
  cctx.beginPath();
  cctx.moveTo(10, mid);
  cctx.quadraticCurveTo(mid, 14, 54, mid);
  cctx.lineTo(10, mid);
  cctx.fill();

  cctx.strokeStyle = 'rgba(255,255,255,0.85)';
  cctx.lineWidth = 1.6;
  cctx.beginPath();
  cctx.moveTo(10, mid);
  cctx.lineTo(52, mid);
  cctx.stroke();

  return { body, core };
}

function buildWispTemplate(): FxSpriteTemplate {
  const [body, bctx] = makeCanvas()!;
  const [core, cctx] = makeCanvas()!;
  const mid = SPRITE_SIZE / 2;

  const g = bctx.createRadialGradient(mid, mid, 2, mid, mid, 26);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.5)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  bctx.fillStyle = g;
  bctx.beginPath();
  bctx.arc(mid, mid, 26, 0, Math.PI * 2);
  bctx.fill();

  // Swirled wisp lobes
  bctx.beginPath();
  bctx.arc(mid - 9, mid + 6, 12, 0, Math.PI * 2);
  bctx.arc(mid + 10, mid - 5, 11, 0, Math.PI * 2);
  bctx.fill();

  cctx.fillStyle = 'rgba(255,255,255,0.55)';
  cctx.beginPath();
  cctx.arc(mid, mid, 7, 0, Math.PI * 2);
  cctx.fill();

  return { body, core };
}

function buildRingTemplate(): FxSpriteTemplate {
  const [body, bctx] = makeCanvas()!;
  const [core, cctx] = makeCanvas()!;
  const mid = SPRITE_SIZE / 2;

  const g = bctx.createRadialGradient(mid, mid, 14, mid, mid, 29);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.78, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  bctx.fillStyle = g;
  bctx.beginPath();
  bctx.arc(mid, mid, 29, 0, Math.PI * 2);
  bctx.fill();

  cctx.strokeStyle = 'rgba(255,255,255,0.92)';
  cctx.lineWidth = 2.4;
  cctx.beginPath();
  cctx.arc(mid, mid, 21, 0, Math.PI * 2);
  cctx.stroke();

  return { body, core };
}

function buildStarburstTemplate(): FxSpriteTemplate {
  const [body, bctx] = makeCanvas()!;
  const [core, cctx] = makeCanvas()!;
  const mid = SPRITE_SIZE / 2;

  const glow = bctx.createRadialGradient(mid, mid, 2, mid, mid, 28);
  glow.addColorStop(0, 'rgba(255,255,255,0.95)');
  glow.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  bctx.fillStyle = glow;
  bctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

  bctx.fillStyle = '#ffffff';
  bctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const ang = (i * Math.PI) / 8;
    const rad = i % 2 === 0 ? 30 : i % 4 === 1 ? 8 : 14;
    const x = mid + Math.cos(ang) * rad;
    const y = mid + Math.sin(ang) * rad;
    if (i === 0) bctx.moveTo(x, y);
    else bctx.lineTo(x, y);
  }
  bctx.closePath();
  bctx.fill();

  const cg = cctx.createRadialGradient(mid, mid, 1, mid, mid, 12);
  cg.addColorStop(0, 'rgba(255,255,255,1)');
  cg.addColorStop(1, 'rgba(255,255,255,0)');
  cctx.fillStyle = cg;
  cctx.beginPath();
  cctx.arc(mid, mid, 12, 0, Math.PI * 2);
  cctx.fill();

  return { body, core };
}

function getAtlas(): Record<FxSpriteKey, FxSpriteTemplate> | null {
  if (typeof document === 'undefined') return null;
  if (!atlasCache) {
    atlasCache = {
      flame: buildFlameTemplate(),
      spark: buildSparkTemplate(),
      orb: buildOrbTemplate(),
      ice: buildIceTemplate(),
      water: buildWaterTemplate(),
      rock: buildRockTemplate(),
      leaf: buildLeafTemplate(),
      wisp: buildWispTemplate(),
      ring: buildRingTemplate(),
      starburst: buildStarburstTemplate(),
    };
  }
  return atlasCache;
}

export function getTintedFxSprite(key: FxSpriteKey, colorHex: string): HTMLCanvasElement | null {
  const atlas = getAtlas();
  if (!atlas) return null;

  const cacheKey = `${key}:${colorHex}`;
  const existing = tintedCache.get(cacheKey);
  if (existing) return existing;

  const tmpl = atlas[key];
  const created = makeCanvas(SPRITE_SIZE);
  if (!created) return null;
  const [out, octx] = created;

  // Colorize body sprite cleanly via source-in
  octx.drawImage(tmpl.body, 0, 0);
  octx.globalCompositeOperation = 'source-in';
  octx.fillStyle = colorHex;
  octx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);

  // Layer preserved specular core on top
  octx.globalCompositeOperation = 'source-over';
  if (tmpl.core) {
    octx.drawImage(tmpl.core, 0, 0);
  }

  if (tintedCache.size >= MAX_TINT_CACHE) {
    const oldest = tintedCache.keys().next().value;
    if (oldest !== undefined) tintedCache.delete(oldest);
  }
  tintedCache.set(cacheKey, out);
  return out;
}

export function drawFxSprite(
  ctx: CanvasRenderingContext2D,
  key: FxSpriteKey,
  x: number,
  y: number,
  size: number,
  colorHex: string,
  rotation = 0,
  alpha = 1,
  additive = false
) {
  const sprite = getTintedFxSprite(key, colorHex);
  if (!sprite || alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha *= Math.max(0, Math.min(1, alpha));
  if (additive) ctx.globalCompositeOperation = 'lighter';
  ctx.translate(x, y);
  if (rotation !== 0) ctx.rotate(rotation);
  ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  ctx.restore();
}
