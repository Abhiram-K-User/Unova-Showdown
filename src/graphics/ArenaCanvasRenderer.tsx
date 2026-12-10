import { memo, useEffect, useRef } from 'react';
import type { BattleArenaId, WeatherId } from '../types/battle';
import { ARENA_CONFIGS } from './ArenaConfig';

const BASE_W = 480;
const BASE_H = 270;
const HORIZON_Y = 122;

interface ArenaCanvasRendererProps {
  arena: BattleArenaId;
  weather?: WeatherId | null;
  reducedMotion: boolean;
  cameraParallax?: { x: number; y: number };
}

interface StaticLayersCache {
  arena: BattleArenaId;
  sky: HTMLCanvasElement;
  far: HTMLCanvasElement;
  groundAndMid: HTMLCanvasElement;
}

function makeLayer(): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = BASE_W + 24;
  c.height = BASE_H;
  const ctx = c.getContext('2d');
  if (ctx) ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function drawHorizonMistBand(
  ctx: CanvasRenderingContext2D,
  w: number,
  topY: number,
  bandHeight: number,
  color: string
) {
  ctx.fillStyle = color;
  for (let dy = 0; dy < bandHeight; dy++) {
    const ratio = dy / bandHeight;
    for (let x = 0; x < w; x++) {
      const thresh = BAYER_4X4[dy & 3][x & 3] / 16;
      if (ratio > thresh) {
        ctx.fillRect(x, topY + dy, 1, 1);
      }
    }
  }
}

function drawNaturalCrystalCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  accentA: string,
  accentB: string,
  accentGlow: string,
  midShade: string
) {
  const shards = [
    { ox: -Math.round(7 * scale), w: Math.round(6 * scale), h: Math.round(18 * scale), tilt: -2 },
    { ox: 0, w: Math.round(8 * scale), h: Math.round(28 * scale), tilt: 0 },
    { ox: Math.round(6 * scale), w: Math.round(5 * scale), h: Math.round(14 * scale), tilt: 2 },
  ];

  ctx.fillStyle = midShade;
  ctx.fillRect(cx - Math.round(11 * scale), baseY - 3, Math.round(22 * scale), 5);

  for (const s of shards) {
    for (let y = 0; y < s.h; y++) {
      const py = baseY - y;
      const taper = y > s.h * 0.7 ? (y - s.h * 0.7) / (s.h * 0.3) : 0;
      const curW = Math.max(1, Math.round(s.w * (1 - taper)));
      const shiftX = Math.round((y / s.h) * s.tilt);
      const sx = cx + s.ox + shiftX - Math.floor(curW / 2);

      ctx.fillStyle = accentA;
      ctx.fillRect(sx, py, curW, 1);
      if (curW >= 3) {
        ctx.fillStyle = accentB;
        ctx.fillRect(sx, py, Math.max(1, Math.floor(curW / 2)), 1);
      }
      if (y === s.h - 2) {
        ctx.fillStyle = accentGlow;
        ctx.fillRect(sx, py, Math.max(1, curW - 1), 1);
      }
    }
  }
}

function buildStaticLayers(arena: BattleArenaId): StaticLayersCache {
  const cfg = ARENA_CONFIGS[arena];
  const { palette, ambientKind } = cfg;
  const w = BASE_W + 24;
  const h = BASE_H;

  const [sky, skyCtx] = makeLayer();
  const [far, farCtx] = makeLayer();
  const [groundAndMid, gmCtx] = makeLayer();

  // LAYER 1: Smooth Sky Gradient (no hard dot-stripe bands) with subtle horizon mist edge
  if (skyCtx) {
    const skyGrad = skyCtx.createLinearGradient(0, 0, 0, HORIZON_Y + 20);
    skyGrad.addColorStop(0, palette.skyStops[0]);
    skyGrad.addColorStop(0.45, palette.skyStops[1]);
    skyGrad.addColorStop(0.82, palette.skyStops[2]);
    skyGrad.addColorStop(1, palette.skyStops[3]);
    skyCtx.fillStyle = skyGrad;
    skyCtx.fillRect(0, 0, w, HORIZON_Y + 24);

    if (ambientKind === 'cavern') {
      skyCtx.fillStyle = '#070811';
      for (let x = 0; x < w; x += 14) {
        const drop = 7 + ((x * 13) % 16);
        skyCtx.beginPath();
        skyCtx.moveTo(x, 0);
        skyCtx.lineTo(x + 14, 0);
        skyCtx.lineTo(x + 7, drop);
        skyCtx.closePath();
        skyCtx.fill();
      }
    } else if (ambientKind === 'meadow' || ambientKind === 'desert') {
      const sunX = w - 88;
      const sunY = 40;
      const glow = skyCtx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 54);
      glow.addColorStop(0, 'rgba(255, 251, 235, 0.45)');
      glow.addColorStop(0.4, 'rgba(254, 243, 199, 0.14)');
      glow.addColorStop(1, 'rgba(254, 243, 199, 0)');
      skyCtx.fillStyle = glow;
      skyCtx.fillRect(sunX - 54, sunY - 54, 108, 108);
    }

    // Gentle 8px ordered Bayer transition right at the horizon mist line
    drawHorizonMistBand(skyCtx, w, HORIZON_Y - 4, 8, palette.skyStops[3]);
  }

  // LAYER 2: Far Atmospheric Silhouettes (blue-shifted, soft low-contrast ridges)
  if (farCtx) {
    if (ambientKind === 'meadow' || ambientKind === 'snow' || ambientKind === 'desert') {
      farCtx.fillStyle = palette.farHorizon;
      farCtx.beginPath();
      farCtx.moveTo(0, HORIZON_Y + 12);
      for (let x = 0; x <= w; x += 4) {
        const ridge =
          Math.sin(x * 0.015) * 16 +
          Math.cos(x * 0.036 + 0.9) * 8 +
          Math.sin(x * 0.075) * 3;
        farCtx.lineTo(x, Math.round(HORIZON_Y - 18 + ridge));
      }
      farCtx.lineTo(w, HORIZON_Y + 12);
      farCtx.closePath();
      farCtx.fill();

      farCtx.fillStyle = palette.farDetail;
      farCtx.beginPath();
      farCtx.moveTo(0, HORIZON_Y + 12);
      for (let x = 0; x <= w; x += 4) {
        const ridge = Math.sin(x * 0.02 + 2.2) * 10 + Math.cos(x * 0.05) * 4;
        farCtx.lineTo(x, Math.round(HORIZON_Y - 6 + ridge));
      }
      farCtx.lineTo(w, HORIZON_Y + 12);
      farCtx.closePath();
      farCtx.fill();
    } else if (ambientKind === 'cavern') {
      farCtx.fillStyle = palette.farHorizon;
      for (const px of [34, 108, 214, 340, 430]) {
        farCtx.fillRect(px, 14, 24, HORIZON_Y + 6);
        farCtx.fillStyle = palette.farDetail;
        farCtx.fillRect(px + 12, 16, 12, HORIZON_Y + 4);
        farCtx.fillStyle = palette.farHorizon;
      }
    } else if (ambientKind === 'city') {
      farCtx.fillStyle = palette.farHorizon;
      for (let x = 12; x < w; x += 32) {
        const bw = 22 + ((x * 7) % 14);
        const bh = 36 + ((x * 19) % 44);
        farCtx.fillRect(x, HORIZON_Y - bh + 8, bw, bh + 10);
      }
    }
  }

  // LAYER 3 & 4: Fixed World Coordinates — Midground + Structured Calm Perspective Ground
  if (gmCtx) {
    // Midground soft framing features (kept subtle behind sprites)
    if (ambientKind === 'meadow') {
      gmCtx.fillStyle = palette.midBase;
      gmCtx.beginPath();
      gmCtx.moveTo(0, HORIZON_Y + 4);
      for (let x = 0; x <= w; x += 6) {
        const edgeMask = Math.abs(x - w / 2) > 95 ? 1 : 0.35;
        const bushH = Math.round((12 + Math.sin(x * 0.065) * 5) * edgeMask);
        gmCtx.lineTo(x, HORIZON_Y + 2 - bushH);
      }
      gmCtx.lineTo(w, HORIZON_Y + 4);
      gmCtx.closePath();
      gmCtx.fill();
    } else if (ambientKind === 'cavern') {
      gmCtx.fillStyle = palette.midBase;
      gmCtx.fillRect(0, HORIZON_Y - 14, 118, 20);
      gmCtx.fillRect(w - 134, HORIZON_Y - 16, 134, 22);
      drawNaturalCrystalCluster(gmCtx, 52, HORIZON_Y + 4, 1.3, palette.accentA, palette.accentB, palette.accentGlow, palette.midShade);
      drawNaturalCrystalCluster(gmCtx, w - 58, HORIZON_Y + 3, 1.15, palette.accentA, palette.accentB, palette.accentGlow, palette.midShade);
    } else if (ambientKind === 'league') {
      gmCtx.fillStyle = palette.midBase;
      for (const px of [40, 112, w - 132, w - 60]) {
        gmCtx.fillRect(px, 12, 20, HORIZON_Y - 4);
        gmCtx.fillStyle = palette.accentA;
        gmCtx.fillRect(px + 2, 20, 16, 3);
        gmCtx.fillStyle = palette.midBase;
      }
    }

    // Calm atmospheric perspective base ground gradient (cooler/lighter near horizon, richer near bottom)
    const groundGrad = gmCtx.createLinearGradient(0, HORIZON_Y, 0, h);
    groundGrad.addColorStop(0, palette.farHorizon);
    groundGrad.addColorStop(0.18, palette.groundLight);
    groundGrad.addColorStop(0.58, palette.groundMain);
    groundGrad.addColorStop(1, palette.groundAlt);
    gmCtx.fillStyle = groundGrad;
    gmCtx.fillRect(0, HORIZON_Y, w, h - HORIZON_Y);

    // Subtle 6px Bayer blend softening horizon transition into terrain
    drawHorizonMistBand(gmCtx, w, HORIZON_Y, 6, palette.groundLight);

    // 3 broad, low-contrast organic contour bands (snowdrifts / grass swells / dunes / rock shelves)
    gmCtx.save();
    gmCtx.globalAlpha = 0.24;
    gmCtx.fillStyle = palette.groundDark;
    gmCtx.beginPath();
    gmCtx.ellipse(w * 0.24, HORIZON_Y + 34, 135, 18, -0.05, 0, Math.PI * 2);
    gmCtx.fill();

    gmCtx.fillStyle = palette.groundLight;
    gmCtx.beginPath();
    gmCtx.ellipse(w * 0.68, HORIZON_Y + 74, 170, 26, 0.04, 0, Math.PI * 2);
    gmCtx.fill();

    gmCtx.fillStyle = palette.groundDark;
    gmCtx.beginPath();
    gmCtx.ellipse(w * 0.45, h - 14, 210, 28, -0.02, 0, Math.PI * 2);
    gmCtx.fill();
    gmCtx.restore();

    // Directional perspective terrain strokes (smaller/denser near horizon, wider in foreground)
    gmCtx.save();
    const strokes = 26;
    for (let i = 0; i < strokes; i++) {
      const depth = ((i * 7 + 3) % strokes) / strokes; // 0 = far .. 1 = near
      const sy = Math.round(HORIZON_Y + 8 + Math.pow(depth, 1.35) * (h - HORIZON_Y - 18));
      const sx = Math.round(((i * 97 + 41) % (w - 60)) + 16);
      const sw = Math.round(8 + depth * 28);
      const sh = depth > 0.55 ? 2 : 1;
      gmCtx.globalAlpha = 0.14 + depth * 0.1;
      gmCtx.fillStyle = i % 2 === 0 ? palette.groundDark : palette.groundLight;
      gmCtx.fillRect(sx, sy, sw, sh);
    }
    gmCtx.restore();

    // Cavern soft cyan ambient light pools near crystals
    if (ambientKind === 'cavern') {
      for (const poolX of [52, w - 58]) {
        const pool = gmCtx.createRadialGradient(poolX, HORIZON_Y + 14, 4, poolX, HORIZON_Y + 14, 52);
        pool.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
        pool.addColorStop(1, 'rgba(56, 189, 248, 0)');
        gmCtx.fillStyle = pool;
        gmCtx.fillRect(poolX - 52, HORIZON_Y, 104, 56);
      }
    }
  }

  return { arena, sky, far, groundAndMid };
}

export const ArenaCanvasRenderer = memo(function ArenaCanvasRenderer({
  arena,
  weather,
  reducedMotion,
  cameraParallax,
}: ArenaCanvasRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cacheRef = useRef<StaticLayersCache | null>(null);
  const propsRef = useRef({ arena, weather, reducedMotion, cameraParallax });
  const kickRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    propsRef.current = { arena, weather, reducedMotion, cameraParallax };
    kickRef.current?.();
  }, [arena, weather, reducedMotion, cameraParallax]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const drawFrame = (nowMs: number) => {
      const state = propsRef.current;
      if (!cacheRef.current || cacheRef.current.arena !== state.arena) {
        cacheRef.current = buildStaticLayers(state.arena);
      }
      const layers = cacheRef.current;
      const cfg = ARENA_CONFIGS[state.arena];
      const sec = nowMs * 0.001;

      // Sky & far mountain layers counter-offset at 0.15x of camera translation ONLY.
      // Ground & midground stay 100% locked at fixed world coordinates (0, 0) so sprites never slide!
      const px = state.reducedMotion ? 0 : (state.cameraParallax?.x ?? 0);
      const py = state.reducedMotion ? 0 : (state.cameraParallax?.y ?? 0);
      const farCounterX = Math.round(-12 + px * 0.15);
      const skyCounterX = Math.round(-12 + px * 0.08);
      const farCounterY = Math.round(py * 0.1);

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, BASE_W, BASE_H);

      ctx.drawImage(layers.sky, skyCounterX, 0);
      ctx.drawImage(layers.far, farCounterX, farCounterY);
      ctx.drawImage(layers.groundAndMid, -12, 0);

      // Subtle low-cost ambient details
      if (cfg.ambientKind === 'meadow') {
        const drift = state.reducedMotion ? 0 : (sec * 5) % (BASE_W + 100);
        ctx.fillStyle = 'rgba(245, 240, 224, 0.72)';
        for (const c of [
          { x: 65, y: 28, w: 48 },
          { x: 265, y: 20, w: 62 },
        ]) {
          const cx = Math.round(((c.x + drift) % (BASE_W + 90)) - 50);
          ctx.fillRect(cx, c.y, c.w, 8);
          ctx.fillRect(cx + 8, c.y - 5, c.w - 16, 5);
        }

        const sway = state.reducedMotion ? 0 : Math.round(Math.sin(sec * 2.0));
        ctx.fillStyle = cfg.palette.fgDetail;
        for (let i = 0; i < 12; i++) {
          const gx = i < 6 ? 6 + i * 10 : BASE_W - 64 + (i - 6) * 10;
          const gh = 9 + (i % 3) * 4;
          ctx.fillRect(gx, BASE_H - gh, 2, gh);
          ctx.fillRect(gx + sway, BASE_H - gh - 3, 2, 3);
        }
      } else if (cfg.ambientKind === 'cavern') {
        for (let i = 0; i < 3; i++) {
          const sx = [46, 410, 242][i];
          const sy = [70, 52, 34][i] + (state.reducedMotion ? 0 : Math.round(Math.sin(sec * 1.4 + i * 2) * 2));
          ctx.fillStyle = cfg.palette.midBase;
          ctx.fillRect(sx, sy, 9, 11);
          ctx.fillStyle = cfg.palette.accentA;
          ctx.fillRect(sx + 2, sy + 3, 5, 2);
        }
      }

      // Integrated weather arena tinting
      if (state.weather === 'RainDance') {
        ctx.fillStyle = 'rgba(15, 36, 72, 0.25)';
        ctx.fillRect(0, 0, BASE_W, BASE_H);
      } else if (state.weather === 'SunnyDay') {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
        ctx.fillRect(0, 0, BASE_W, BASE_H);
      } else if (state.weather === 'Sandstorm') {
        ctx.fillStyle = 'rgba(180, 118, 56, 0.22)';
        ctx.fillRect(0, 0, BASE_W, BASE_H);
      } else if (state.weather === 'Hail') {
        ctx.fillStyle = 'rgba(147, 197, 253, 0.18)';
        ctx.fillRect(0, 0, BASE_W, BASE_H);
      }

      // Soft edge vignette so center battleground stays focal
      const vig = ctx.createRadialGradient(BASE_W * 0.5, BASE_H * 0.5, BASE_W * 0.28, BASE_W * 0.5, BASE_H * 0.5, BASE_W * 0.68);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, cfg.vignetteColor);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, BASE_W, BASE_H);
    };

    const tick = (nowMs: number) => {
      rafId = 0;
      if (document.hidden) return;
      drawFrame(nowMs);
      if (!propsRef.current.reducedMotion) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onVisibility = () => {
      if (document.hidden && rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !propsRef.current.reducedMotion && rafId === 0) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const kick = () => {
      if (document.hidden) return;
      if (propsRef.current.reducedMotion) {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        drawFrame(performance.now());
      } else if (rafId === 0) {
        rafId = requestAnimationFrame(tick);
      }
    };

    kickRef.current = kick;
    document.addEventListener('visibilitychange', onVisibility);
    drawFrame(performance.now());
    if (!propsRef.current.reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      kickRef.current = null;
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId !== 0) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={BASE_W}
      height={BASE_H}
      className="pixelated pointer-events-none absolute inset-0 h-full w-full object-cover"
    />
  );
});
