import { memo, useEffect, useRef } from 'react';
import type { BattleArenaId, WeatherId } from '../types/battle';
import { ARENA_CONFIGS, type ArenaConfig } from './ArenaConfig';

const BASE_W = 320;
const BASE_H = 180;
const HORIZON_Y = 82;

interface ArenaCanvasRendererProps {
  arena: BattleArenaId;
  weather?: WeatherId | null;
  movingCamera: boolean;
  cameraFocus: 'neutral' | 'p1' | 'p2';
  shakeActive: boolean;
  reducedMotion: boolean;
}

interface StaticLayersCache {
  arena: BattleArenaId;
  sky: HTMLCanvasElement;
  far: HTMLCanvasElement;
  mid: HTMLCanvasElement;
  ground: HTMLCanvasElement;
}

function makeLayer(): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = BASE_W + 24;
  c.height = BASE_H + 16;
  const ctx = c.getContext('2d');
  if (ctx) ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// Deterministic hash for natural pixel texture without per-frame randomness
function hash2d(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

const BAYER_2X2 = [
  [0.0, 0.5],
  [0.75, 0.25],
];

function drawDitheredBands(
  ctx: CanvasRenderingContext2D,
  w: number,
  topY: number,
  botY: number,
  stops: [string, string, string, string]
) {
  const totalH = Math.max(1, botY - topY);
  for (let y = topY; y < botY; y += 2) {
    const t = (y - topY) / totalH;
    const band = Math.min(2, Math.floor(t * 3));
    const localT = t * 3 - band;
    const baseColor = stops[band];
    const nextColor = stops[band + 1];

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, y, w, 2);

    if (localT > 0.15) {
      ctx.fillStyle = nextColor;
      for (let x = 0; x < w; x += 2) {
        const threshold = BAYER_2X2[(y >> 1) & 1][(x >> 1) & 1];
        if (localT > threshold) {
          ctx.fillRect(x, y, 2, 2);
        }
      }
    }
  }
}

function drawGroundedPlatform(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  cfg: ArenaConfig
) {
  const { palette, platformStyle } = cfg;

  // Soft contact rim merged into ground
  ctx.fillStyle = palette.platformShadow;
  for (let dy = -ry; dy <= ry + 3; dy++) {
    const norm = dy / (ry + 2);
    if (Math.abs(norm) > 1) continue;
    const hw = Math.round((rx + 3) * Math.sqrt(1 - norm * norm));
    ctx.fillRect(Math.round(cx - hw), Math.round(cy + dy + 2), hw * 2, 1);
  }

  // Grounded stone/turf edge lip (subtle 2px thickness, sits on floor)
  ctx.fillStyle = palette.platformEdge;
  for (let dy = -ry + 2; dy <= ry + 1; dy++) {
    const norm = dy / (ry + 1);
    if (Math.abs(norm) > 1) continue;
    const hw = Math.round(rx * Math.sqrt(1 - norm * norm));
    ctx.fillRect(Math.round(cx - hw), Math.round(cy + dy + 1), hw * 2, 1);
  }

  // Main patch top surface with subtle speckled pixel texture
  for (let dy = -ry; dy <= ry; dy++) {
    const norm = dy / ry;
    const hw = Math.round(rx * Math.sqrt(1 - norm * norm));
    for (let dx = -hw; dx < hw; dx += 2) {
      const px = Math.round(cx + dx);
      const py = Math.round(cy + dy);
      const n = hash2d(px, py);
      if (dy < -ry * 0.35 && n > 0.52) {
        ctx.fillStyle = palette.groundLight;
      } else if (n < 0.2) {
        ctx.fillStyle = palette.platformEdge;
      } else {
        ctx.fillStyle = palette.platformTop;
      }
      ctx.fillRect(px, py, 2, 1);
    }
  }

  // Arena-specific edge rim details (crystal shards on rock / tufts on grass)
  if (platformStyle === 'crystal_rock') {
    ctx.fillStyle = palette.accentA;
    ctx.fillRect(Math.round(cx - rx + 4), Math.round(cy - 1), 3, 2);
    ctx.fillRect(Math.round(cx + rx - 7), Math.round(cy - 2), 3, 3);
    ctx.fillStyle = palette.accentGlow;
    ctx.fillRect(Math.round(cx + rx - 6), Math.round(cy - 2), 1, 1);
  } else if (platformStyle === 'grass') {
    ctx.fillStyle = palette.fgDetail;
    ctx.fillRect(Math.round(cx - rx + 3), Math.round(cy - 2), 2, 2);
    ctx.fillRect(Math.round(cx + rx - 6), Math.round(cy - 2), 2, 2);
  }
}

function drawNaturalCrystalCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  cfg: ArenaConfig
) {
  const { accentA, accentB, accentGlow, midShade } = cfg.palette;
  const shards = [
    { ox: -Math.round(6 * scale), w: Math.round(5 * scale), h: Math.round(14 * scale), tilt: -2 },
    { ox: -Math.round(1 * scale), w: Math.round(6 * scale), h: Math.round(22 * scale), tilt: 0 },
    { ox: Math.round(5 * scale), w: Math.round(4 * scale), h: Math.round(11 * scale), tilt: 2 },
  ];

  // Dark rock base anchor
  ctx.fillStyle = midShade;
  ctx.fillRect(cx - Math.round(9 * scale), baseY - 2, Math.round(18 * scale), 4);

  for (const s of shards) {
    for (let y = 0; y < s.h; y++) {
      const py = baseY - y;
      const taper = y > s.h * 0.72 ? (y - s.h * 0.72) / (s.h * 0.28) : 0;
      const curW = Math.max(1, Math.round(s.w * (1 - taper)));
      const shiftX = Math.round((y / s.h) * s.tilt);
      const sx = cx + s.ox + shiftX - Math.floor(curW / 2);

      // Left facet highlight, middle body, right facet shadow
      ctx.fillStyle = accentA;
      ctx.fillRect(sx, py, curW, 1);
      if (curW >= 3) {
        ctx.fillStyle = accentB;
        ctx.fillRect(sx, py, Math.max(1, Math.floor(curW / 2)), 1);
      }
      if (y === s.h - 2 || (y > s.h * 0.5 && hash2d(sx, py) > 0.88)) {
        ctx.fillStyle = accentGlow;
        ctx.fillRect(sx, py, 1, 1);
      }
    }
  }
}

function buildStaticLayers(arena: BattleArenaId): StaticLayersCache {
  const cfg = ARENA_CONFIGS[arena];
  const { palette } = cfg;
  const w = BASE_W + 24;
  const h = BASE_H + 16;

  const [sky, skyCtx] = makeLayer();
  const [far, farCtx] = makeLayer();
  const [mid, midCtx] = makeLayer();
  const [ground, groundCtx] = makeLayer();

  // LAYER 1: Dithered Sky / Cavern Ceiling
  if (skyCtx) {
    drawDitheredBands(skyCtx, w, 0, HORIZON_Y + 26, palette.skyStops);
    if (cfg.ambientKind === 'cavern') {
      // Soft ambient stalactite silhouettes hanging from top ceiling
      skyCtx.fillStyle = '#070811';
      for (let x = 0; x < w; x += 6) {
        const drop = 5 + Math.round(hash2d(x, 11) * 14);
        skyCtx.fillRect(x, 0, 6, drop);
        skyCtx.fillRect(x + 1, drop, 3, Math.round(drop * 0.35));
      }
    } else if (cfg.ambientKind === 'meadow') {
      // Soft atmospheric sun glow top-right (light direction consistent)
      skyCtx.fillStyle = 'rgba(254, 243, 199, 0.16)';
      skyCtx.beginPath();
      skyCtx.arc(w - 54, 28, 28, 0, Math.PI * 2);
      skyCtx.fill();
      skyCtx.fillStyle = 'rgba(255, 251, 235, 0.35)';
      skyCtx.beginPath();
      skyCtx.arc(w - 54, 28, 13, 0, Math.PI * 2);
      skyCtx.fill();
    }
  }

  // LAYER 2: Far Atmospheric Silhouettes (low contrast, slightly blue-shifted)
  if (farCtx) {
    if (cfg.ambientKind === 'meadow' || cfg.ambientKind === 'snow') {
      farCtx.fillStyle = palette.farHorizon;
      for (let x = 0; x < w; x += 2) {
        const hill =
          Math.sin(x * 0.022) * 11 +
          Math.cos(x * 0.055 + 1.1) * 5 +
          Math.sin(x * 0.11) * 2;
        const y = Math.round(HORIZON_Y - 12 + hill);
        farCtx.fillRect(x, y, 2, HORIZON_Y + 14 - y);
      }
      farCtx.fillStyle = palette.farDetail;
      for (let x = 0; x < w; x += 4) {
        const hill = Math.sin(x * 0.03 + 2.0) * 7 + Math.cos(x * 0.08) * 3;
        const y = Math.round(HORIZON_Y - 4 + hill);
        farCtx.fillRect(x, y, 4, HORIZON_Y + 14 - y);
      }
    } else if (cfg.ambientKind === 'cavern') {
      // Distant cavern rock pillars leaving middle airy & uncluttered
      farCtx.fillStyle = palette.farHorizon;
      const pillars = [24, 72, 134, 206, 266, 314];
      for (const px of pillars) {
        const pw = 16 + Math.round(hash2d(px, 3) * 10);
        farCtx.fillRect(px, 16, pw, HORIZON_Y + 6);
        farCtx.fillStyle = palette.farDetail;
        farCtx.fillRect(px + Math.floor(pw / 2), 20, Math.floor(pw / 2), HORIZON_Y + 2);
        farCtx.fillStyle = palette.farHorizon;
      }
    } else if (cfg.ambientKind === 'city') {
      farCtx.fillStyle = palette.farHorizon;
      for (let x = 4; x < w; x += 22) {
        const bw = 16 + Math.round(hash2d(x, 7) * 10);
        const bh = 24 + Math.round(hash2d(x, 9) * 36);
        farCtx.fillRect(x, HORIZON_Y - bh + 8, bw, bh + 8);
      }
    } else {
      farCtx.fillStyle = palette.farHorizon;
      farCtx.fillRect(0, HORIZON_Y - 16, w, 28);
    }
  }

  // LAYER 3: Midground Terrain Features (kept calmer behind center sprites)
  if (midCtx) {
    if (cfg.ambientKind === 'meadow') {
      // Organic rolling bush/treeline framing left & right edges, low & soft in center
      for (let x = 0; x < w; x += 3) {
        const edgeWeight = Math.abs(x - w / 2) > 58 ? 1 : 0.45;
        const canopyH = Math.round((8 + Math.sin(x * 0.09) * 4 + hash2d(x, 21) * 5) * edgeWeight);
        const topY = HORIZON_Y + 4 - canopyH;
        midCtx.fillStyle = palette.midBase;
        midCtx.fillRect(x, topY, 3, canopyH + 4);
        midCtx.fillStyle = palette.midShade;
        midCtx.fillRect(x, topY + Math.floor(canopyH * 0.55), 3, Math.ceil(canopyH * 0.5));
      }
    } else if (cfg.ambientKind === 'cavern') {
      // Irregular midground rock shelves + glowing cyan crystal formations on outer thirds
      midCtx.fillStyle = palette.midBase;
      midCtx.fillRect(0, HORIZON_Y - 12, 82, 22);
      midCtx.fillRect(w - 94, HORIZON_Y - 14, 94, 24);
      drawNaturalCrystalCluster(midCtx, 38, HORIZON_Y + 4, 1.35, cfg);
      drawNaturalCrystalCluster(midCtx, 68, HORIZON_Y + 5, 0.9, cfg);
      drawNaturalCrystalCluster(midCtx, w - 42, HORIZON_Y + 3, 1.2, cfg);
    } else if (cfg.ambientKind === 'league') {
      midCtx.fillStyle = palette.midBase;
      for (const px of [28, 86, w - 98, w - 40]) {
        midCtx.fillRect(px, 12, 16, HORIZON_Y - 4);
        midCtx.fillStyle = palette.accentA;
        midCtx.fillRect(px + 2, 18, 12, 2);
        midCtx.fillStyle = palette.midBase;
      }
    }
  }

  // LAYER 4: Textured Perspective Ground Plane + Grounded Terrain Platforms
  if (groundCtx) {
    for (let y = HORIZON_Y; y < h; y++) {
      const depth = (y - HORIZON_Y) / Math.max(1, h - HORIZON_Y); // 0 far .. 1 near
      for (let x = 0; x < w; x += 2) {
        // Subtle organic horizon softening at first 4px
        if (y - HORIZON_Y < 4 && hash2d(x, y) > (y - HORIZON_Y + 1) * 0.25) {
          continue;
        }
        const n = hash2d(Math.floor(x / (1 + depth * 1.4)), Math.floor(y / (1 + depth * 0.6)));
        if (cfg.ambientKind === 'meadow') {
          // Winding subtle earth/meadow patches blended with dithered grass
          const trailCenter = w * 0.52 + Math.sin(depth * 2.4) * 28;
          const distTrail = Math.abs(x - trailCenter);
          if (distTrail < 26 + depth * 32 && n > 0.62) {
            groundCtx.fillStyle = palette.groundAlt;
          } else if (n < 0.22) {
            groundCtx.fillStyle = palette.groundDark;
          } else if (n > 0.78) {
            groundCtx.fillStyle = palette.groundLight;
          } else {
            groundCtx.fillStyle = palette.groundMain;
          }
        } else if (cfg.ambientKind === 'cavern') {
          // Soft cyan light pools under crystal clusters & rocky cave floor
          const nearLeftCrystal = Math.hypot((x - 42) * 0.7, y - (HORIZON_Y + 14)) < 34;
          const nearRightSpot = Math.hypot((x - (w - 48)) * 0.7, y - (HORIZON_Y + 12)) < 28;
          if ((nearLeftCrystal || nearRightSpot) && n > 0.48) {
            groundCtx.fillStyle = '#2B4C66';
          } else if (n < 0.24) {
            groundCtx.fillStyle = palette.groundDark;
          } else if (n > 0.76) {
            groundCtx.fillStyle = palette.groundLight;
          } else {
            groundCtx.fillStyle = n > 0.5 ? palette.groundMain : palette.groundAlt;
          }
        } else {
          if (n < 0.22) groundCtx.fillStyle = palette.groundDark;
          else if (n > 0.78) groundCtx.fillStyle = palette.groundLight;
          else groundCtx.fillStyle = n > 0.5 ? palette.groundMain : palette.groundAlt;
        }
        groundCtx.fillRect(x, y, 2, 1);
      }
    }

    // Grounded platforms matching sprite perspective:
    // Opponent platform (farther/smaller top-right) & Player platform (closer/larger bottom-left)
    const offset = 12; // matches layer padding
    drawGroundedPlatform(groundCtx, Math.round(BASE_W * 0.74) + offset, Math.round(BASE_H * 0.45) + 4, 34, 9, cfg);
    drawGroundedPlatform(groundCtx, Math.round(BASE_W * 0.25) + offset, Math.round(BASE_H * 0.84) + 2, 46, 12, cfg);
  }

  return { arena, sky, far, mid, ground };
}

interface AmbientMote {
  x: number;
  y: number;
  speed: number;
  phase: number;
  size: number;
}

const DEFAULT_MOTES: AmbientMote[] = Array.from({ length: 18 }, (_, i) => ({
  x: ((i * 53) % BASE_W),
  y: 18 + ((i * 29) % (BASE_H - 36)),
  speed: 0.12 + (i % 4) * 0.05,
  phase: i * 0.8,
  size: i % 3 === 0 ? 2 : 1,
}));

export const ArenaCanvasRenderer = memo(function ArenaCanvasRenderer({
  arena,
  weather,
  movingCamera,
  cameraFocus,
  shakeActive,
  reducedMotion,
}: ArenaCanvasRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cacheRef = useRef<StaticLayersCache | null>(null);
  const propsRef = useRef({
    arena,
    weather,
    movingCamera,
    cameraFocus,
    shakeActive,
    reducedMotion,
  });

  const kickRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    propsRef.current = { arena, weather, movingCamera, cameraFocus, shakeActive, reducedMotion };
    kickRef.current?.();
  }, [arena, weather, movingCamera, cameraFocus, shakeActive, reducedMotion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let camX = 0;
    let camY = 0;

    const drawFrame = (nowMs: number) => {
      const state = propsRef.current;
      if (!cacheRef.current || cacheRef.current.arena !== state.arena) {
        cacheRef.current = buildStaticLayers(state.arena);
      }
      const layers = cacheRef.current;
      const cfg = ARENA_CONFIGS[state.arena];
      const sec = nowMs * 0.001;

      // Subtle depth camera sway / focus target
      let targetX = 0;
      let targetY = 0;
      if (state.movingCamera && !state.reducedMotion) {
        if (state.cameraFocus === 'p1') {
          targetX = 6;
          targetY = -3;
        } else if (state.cameraFocus === 'p2') {
          targetX = -6;
          targetY = 3;
        } else {
          targetX = Math.sin(sec * 0.42) * 4.5;
          targetY = Math.cos(sec * 0.31) * 1.8;
        }
      }
      camX += (targetX - camX) * 0.06;
      camY += (targetY - camY) * 0.06;

      // Depth-stratified Earthquake / hit shake
      const shakeBaseX = state.shakeActive && !state.reducedMotion ? Math.sin(nowMs * 0.085) * 4 : 0;
      const shakeBaseY = state.shakeActive && !state.reducedMotion ? Math.cos(nowMs * 0.11) * 2.5 : 0;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, BASE_W, BASE_H);

      const ox = -12;
      const oy = -6;
      ctx.drawImage(layers.sky, Math.round(ox + camX * 0.25 + shakeBaseX * 0.3), Math.round(oy + camY * 0.25 + shakeBaseY * 0.3));
      ctx.drawImage(layers.far, Math.round(ox + camX * 0.55 + shakeBaseX * 0.55), Math.round(oy + camY * 0.55 + shakeBaseY * 0.55));
      ctx.drawImage(layers.mid, Math.round(ox + camX * 0.8 + shakeBaseX * 0.8), Math.round(oy + camY * 0.8 + shakeBaseY * 0.8));
      ctx.drawImage(layers.ground, Math.round(ox + camX + shakeBaseX), Math.round(oy + camY + shakeBaseY));

      // LAYER 5: Ambient Life & Foreground Framing (lightweight, pixel-snapped)
      const px = Math.round(camX + shakeBaseX);
      const py = Math.round(camY + shakeBaseY);

      if (cfg.ambientKind === 'meadow') {
        // Drifting pixel clouds across upper sky
        const cloudDrift = state.reducedMotion ? 0 : (sec * 4) % (BASE_W + 80);
        ctx.fillStyle = cfg.palette.accentA;
        for (const c of [
          { x: 45, y: 20, w: 34 },
          { x: 180, y: 14, w: 42 },
        ]) {
          const cx = Math.round(((c.x + cloudDrift) % (BASE_W + 70)) - 40);
          ctx.fillRect(cx, c.y, c.w, 6);
          ctx.fillRect(cx + 6, c.y - 4, c.w - 12, 4);
          ctx.fillStyle = cfg.palette.accentB;
          ctx.fillRect(cx + 2, c.y + 5, c.w - 4, 2);
          ctx.fillStyle = cfg.palette.accentA;
        }

        // Foreground swaying grass blades framing bottom-left & bottom-right corners
        const sway = state.reducedMotion ? 0 : Math.round(Math.sin(sec * 2.1));
        ctx.fillStyle = cfg.palette.fgDetail;
        for (let i = 0; i < 14; i++) {
          const gx = i < 7 ? 4 + i * 7 + px : BASE_W - 48 + (i - 7) * 7 + px;
          const gy = BASE_H - 1 + py;
          const gh = 7 + (i % 3) * 3;
          ctx.fillRect(gx, gy - gh, 2, gh);
          ctx.fillRect(gx + sway, gy - gh - 2, 1, 3);
        }
      } else if (cfg.ambientKind === 'cavern') {
        // Slowly hovering charged stones + subtle cyan sparks
        const stones = [
          { x: 34, y: 50, w: 7, h: 9 },
          { x: 274, y: 36, w: 9, h: 11 },
          { x: 162, y: 26, w: 5, h: 6 },
        ];
        for (let i = 0; i < stones.length; i++) {
          const st = stones[i];
          const bob = state.reducedMotion ? 0 : Math.round(Math.sin(sec * 1.4 + i * 2.1) * 2);
          const sx = st.x + Math.round(px * 0.75);
          const sy = st.y + bob + Math.round(py * 0.75);
          ctx.fillStyle = cfg.palette.midBase;
          ctx.fillRect(sx, sy, st.w, st.h);
          ctx.fillStyle = cfg.palette.accentA;
          ctx.fillRect(sx + 1, sy + 2, st.w - 2, 2);
        }

        for (const m of DEFAULT_MOTES) {
          const mx = Math.round((m.x + (state.reducedMotion ? 0 : sec * 3 * m.speed)) % BASE_W);
          const my = Math.round(m.y + (state.reducedMotion ? 0 : Math.sin(sec * 1.8 + m.phase) * 3));
          const pulse = state.reducedMotion ? 0.5 : 0.35 + 0.45 * Math.sin(sec * 3 + m.phase);
          if (pulse > 0.45) {
            ctx.fillStyle = m.size > 1 ? cfg.palette.accentB : cfg.palette.accentA;
            ctx.fillRect(mx, my, m.size, m.size);
          }
        }
      } else if (cfg.ambientKind === 'city') {
        // Warm lit skyline windows
        ctx.fillStyle = cfg.palette.accentA;
        for (let x = 10; x < BASE_W - 10; x += 24) {
          ctx.fillRect(x + px, 42 + (x % 15), 2, 2);
          ctx.fillRect(x + 6 + px, 50 + (x % 9), 2, 2);
        }
      }

      // Integrated weather arena tinting
      if (state.weather === 'RainDance') {
        ctx.fillStyle = 'rgba(15, 36, 72, 0.28)';
        ctx.fillRect(0, 0, BASE_W, BASE_H);
      } else if (state.weather === 'SunnyDay') {
        ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
        ctx.fillRect(0, 0, BASE_W, BASE_H);
      } else if (state.weather === 'Sandstorm') {
        ctx.fillStyle = 'rgba(180, 118, 56, 0.24)';
        ctx.fillRect(0, 0, BASE_W, BASE_H);
      } else if (state.weather === 'Hail') {
        ctx.fillStyle = 'rgba(147, 197, 253, 0.2)';
        ctx.fillRect(0, 0, BASE_W, BASE_H);
      }

      // Gentle arena edge vignette so sprites in center read cleanly
      const grad = ctx.createRadialGradient(BASE_W * 0.5, BASE_H * 0.5, BASE_W * 0.25, BASE_W * 0.5, BASE_H * 0.5, BASE_W * 0.65);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, cfg.vignetteColor);
      ctx.fillStyle = grad;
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
