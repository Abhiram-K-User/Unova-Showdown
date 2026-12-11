import { memo, useEffect, useRef } from 'react';
import type { ArenaTimeOfDay, BattleArenaId, WeatherId } from '../types/battle';
import { ARENA_CONFIGS, type ArenaConfig, type ArenaPalette } from './ArenaConfig';

const BASE_W = 480;
const BASE_H = 270;
const HORIZON_Y = 122;

interface ArenaCanvasRendererProps {
  arena: BattleArenaId;
  timeOfDay?: ArenaTimeOfDay;
  weather?: WeatherId | null;
  reducedMotion: boolean;
  cameraParallax?: { x: number; y: number };
}

interface StaticLayersCache {
  arena: BattleArenaId;
  timeOfDay: ArenaTimeOfDay;
  sky: HTMLCanvasElement;
  far: HTMLCanvasElement;
  groundAndMid: HTMLCanvasElement;
  palette: ArenaPalette;
}

function makeLayer(): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = BASE_W + 24;
  c.height = BASE_H;
  const ctx = c.getContext('2d');
  if (ctx) ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function mixHex(hexA: string, hexB: string, t: number): string {
  const cleanA = hexA.replace('#', '');
  const cleanB = hexB.replace('#', '');
  if (cleanA.length !== 6 || cleanB.length !== 6) return hexA;
  const a = parseInt(cleanA, 16);
  const b = parseInt(cleanB, 16);
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(bl)}`;
}

function applyTimeOfDayPalette(cfg: ArenaConfig, timeOfDay: ArenaTimeOfDay): ArenaPalette {
  const p = cfg.palette;
  if (!cfg.outdoor || timeOfDay === 'day') return p;

  if (timeOfDay === 'dusk') {
    return {
      ...p,
      skyStops: [
        mixHex(p.skyStops[0], '#26174A', 0.55),
        mixHex(p.skyStops[1], '#6B2F5B', 0.55),
        mixHex(p.skyStops[2], '#C8634B', 0.55),
        mixHex(p.skyStops[3], '#F2A96B', 0.52),
      ],
      farHorizon: mixHex(p.farHorizon, '#6E4C6B', 0.38),
      farDetail: mixHex(p.farDetail, '#4F3552', 0.38),
      midBase: mixHex(p.midBase, '#4A3248', 0.25),
      midShade: mixHex(p.midShade, '#2E1F33', 0.28),
      groundMain: mixHex(p.groundMain, '#7A4F44', 0.22),
      groundAlt: mixHex(p.groundAlt, '#5E3D3A', 0.24),
      groundDark: mixHex(p.groundDark, '#3F282C', 0.26),
      groundLight: mixHex(p.groundLight, '#9E6850', 0.22),
      fgDetail: mixHex(p.fgDetail, '#32202A', 0.3),
    };
  }

  // Night variant
  return {
    ...p,
    skyStops: [
      mixHex(p.skyStops[0], '#060916', 0.78),
      mixHex(p.skyStops[1], '#0C142B', 0.76),
      mixHex(p.skyStops[2], '#152242', 0.74),
      mixHex(p.skyStops[3], '#22335C', 0.72),
    ],
    farHorizon: mixHex(p.farHorizon, '#1B2747', 0.62),
    farDetail: mixHex(p.farDetail, '#121B33', 0.64),
    midBase: mixHex(p.midBase, '#162038', 0.55),
    midShade: mixHex(p.midShade, '#0E1526', 0.6),
    groundMain: mixHex(p.groundMain, '#1C2842', 0.48),
    groundAlt: mixHex(p.groundAlt, '#141D33', 0.52),
    groundDark: mixHex(p.groundDark, '#0D1424', 0.55),
    groundLight: mixHex(p.groundLight, '#273759', 0.45),
    fgDetail: mixHex(p.fgDetail, '#0C1221', 0.58),
  };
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

function buildStaticLayers(arena: BattleArenaId, timeOfDay: ArenaTimeOfDay): StaticLayersCache {
  const cfg = ARENA_CONFIGS[arena];
  const palette = applyTimeOfDayPalette(cfg, timeOfDay);
  const { ambientKind, outdoor } = cfg;
  const w = BASE_W + 24;
  const h = BASE_H;

  const [sky, skyCtx] = makeLayer();
  const [far, farCtx] = makeLayer();
  const [groundAndMid, gmCtx] = makeLayer();

  // LAYER 1: Smooth Sky / Vault Gradient (no hard dot-stripe bands)
  if (skyCtx) {
    const skyGrad = skyCtx.createLinearGradient(0, 0, 0, HORIZON_Y + 20);
    skyGrad.addColorStop(0, palette.skyStops[0]);
    skyGrad.addColorStop(0.45, palette.skyStops[1]);
    skyGrad.addColorStop(0.82, palette.skyStops[2]);
    skyGrad.addColorStop(1, palette.skyStops[3]);
    skyCtx.fillStyle = skyGrad;
    skyCtx.fillRect(0, 0, w, HORIZON_Y + 24);

    if (outdoor && timeOfDay === 'night') {
      // Crisp distant pixel starfield in upper sky
      skyCtx.fillStyle = 'rgba(226, 232, 240, 0.75)';
      for (let i = 0; i < 28; i++) {
        const sx = (i * 73 + 19) % w;
        const sy = 6 + ((i * 29 + 7) % (HORIZON_Y - 42));
        skyCtx.fillRect(sx, sy, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
      }
    }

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
    } else if (ambientKind === 'subway') {
      // Vaulted underground station ceiling ribs + recessed lamps
      skyCtx.fillStyle = '#090D16';
      skyCtx.fillRect(0, 0, w, 24);
      for (let x = 36; x < w; x += 108) {
        skyCtx.fillStyle = palette.midShade;
        skyCtx.fillRect(x - 16, 16, 32, 6);
        skyCtx.fillStyle = palette.accentGlow;
        skyCtx.fillRect(x - 12, 18, 24, 3);
      }
    } else if (ambientKind === 'league') {
      // Soft vaulted crown skylight
      const crown = skyCtx.createRadialGradient(w * 0.5, 18, 6, w * 0.5, 24, 140);
      crown.addColorStop(0, 'rgba(245, 181, 63, 0.24)');
      crown.addColorStop(0.55, 'rgba(196, 181, 253, 0.08)');
      crown.addColorStop(1, 'rgba(0, 0, 0, 0)');
      skyCtx.fillStyle = crown;
      skyCtx.fillRect(w * 0.5 - 140, 0, 280, HORIZON_Y);
    } else if ((ambientKind === 'meadow' || ambientKind === 'desert' || ambientKind === 'forest') && timeOfDay !== 'night') {
      const sunX = ambientKind === 'forest' ? 92 : w - 88;
      const sunY = timeOfDay === 'dusk' ? 68 : 40;
      const glow = skyCtx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 58);
      glow.addColorStop(0, timeOfDay === 'dusk' ? 'rgba(253, 186, 116, 0.5)' : 'rgba(255, 251, 235, 0.45)');
      glow.addColorStop(0.45, 'rgba(254, 243, 199, 0.14)');
      glow.addColorStop(1, 'rgba(254, 243, 199, 0)');
      skyCtx.fillStyle = glow;
      skyCtx.fillRect(sunX - 58, sunY - 58, 116, 116);
    }

    // Gentle 8px ordered Bayer transition right at the horizon mist line
    drawHorizonMistBand(skyCtx, w, HORIZON_Y - 4, 8, palette.skyStops[3]);
  }

  // LAYER 2: Far Atmospheric Silhouettes (low contrast, depth-shifted)
  if (farCtx) {
    if (ambientKind === 'meadow' || ambientKind === 'snow') {
      farCtx.fillStyle = palette.farHorizon;
      farCtx.beginPath();
      farCtx.moveTo(0, HORIZON_Y + 12);
      for (let x = 0; x <= w; x += 4) {
        const ridge =
          Math.sin(x * 0.015) * 16 + Math.cos(x * 0.036 + 0.9) * 8 + Math.sin(x * 0.075) * 3;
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
    } else if (ambientKind === 'desert') {
      // Sweeping layered sand dunes
      farCtx.fillStyle = palette.farHorizon;
      farCtx.beginPath();
      farCtx.moveTo(0, HORIZON_Y + 12);
      for (let x = 0; x <= w; x += 4) {
        const dune = Math.sin(x * 0.012) * 15 + Math.sin(x * 0.028 + 1.1) * 6;
        farCtx.lineTo(x, Math.round(HORIZON_Y - 14 + dune));
      }
      farCtx.lineTo(w, HORIZON_Y + 12);
      farCtx.closePath();
      farCtx.fill();

      farCtx.fillStyle = palette.farDetail;
      farCtx.beginPath();
      farCtx.moveTo(0, HORIZON_Y + 12);
      for (let x = 0; x <= w; x += 4) {
        const dune = Math.cos(x * 0.017 + 0.5) * 11;
        farCtx.lineTo(x, Math.round(HORIZON_Y - 5 + dune));
      }
      farCtx.lineTo(w, HORIZON_Y + 12);
      farCtx.closePath();
      farCtx.fill();
    } else if (ambientKind === 'forest') {
      // Distant layered conifer & broadleaf treeline silhouette
      farCtx.fillStyle = palette.farHorizon;
      farCtx.fillRect(0, HORIZON_Y - 22, w, 30);
      for (let x = 0; x < w; x += 12) {
        const crownH = 28 + ((x * 17) % 24);
        farCtx.fillStyle = palette.farHorizon;
        farCtx.fillRect(x, HORIZON_Y - crownH, 14, crownH + 6);
        farCtx.fillStyle = palette.farDetail;
        farCtx.fillRect(x + 2, HORIZON_Y - crownH + 6, 10, crownH);
      }
    } else if (ambientKind === 'subway') {
      // Far station wall + parked Battle Subway car silhouette with softly lit windows
      farCtx.fillStyle = palette.farDetail;
      farCtx.fillRect(0, 26, w, HORIZON_Y - 18);
      // Tiled wall horizontal band
      farCtx.fillStyle = palette.farHorizon;
      farCtx.fillRect(0, HORIZON_Y - 22, w, 24);
      // Distant subway train body
      farCtx.fillStyle = '#252E42';
      farCtx.fillRect(42, HORIZON_Y - 54, w - 84, 46);
      farCtx.fillStyle = '#182030';
      farCtx.fillRect(42, HORIZON_Y - 54, w - 84, 5);
      // Lit train windows
      for (let wx = 60; wx < w - 76; wx += 42) {
        farCtx.fillStyle = '#384663';
        farCtx.fillRect(wx, HORIZON_Y - 42, 26, 18);
        farCtx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        farCtx.fillRect(wx + 2, HORIZON_Y - 40, 22, 14);
      }
      // Subtle stripe on train
      farCtx.fillStyle = palette.accentA;
      farCtx.fillRect(42, HORIZON_Y - 17, w - 84, 2);
    } else if (ambientKind === 'cavern') {
      farCtx.fillStyle = palette.farHorizon;
      for (const px of [34, 108, 214, 340, 430]) {
        farCtx.fillRect(px, 14, 24, HORIZON_Y + 6);
        farCtx.fillStyle = palette.farDetail;
        farCtx.fillRect(px + 12, 16, 12, HORIZON_Y + 4);
        farCtx.fillStyle = palette.farHorizon;
      }
    } else if (ambientKind === 'city') {
      // Castelia skyline + subtle Skyarrow bridge cable hints
      farCtx.strokeStyle = palette.farDetail;
      farCtx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        farCtx.beginPath();
        farCtx.moveTo(w - 110, 32);
        farCtx.lineTo(w - 30 - i * 24, HORIZON_Y - 6);
        farCtx.stroke();
      }
      for (let x = 8; x < w; x += 28) {
        const bw = 20 + ((x * 7) % 14);
        const bh = 36 + ((x * 19) % 48);
        const topY = HORIZON_Y - bh + 8;
        farCtx.fillStyle = x % 56 === 8 ? palette.farHorizon : palette.farDetail;
        farCtx.fillRect(x, topY, bw, bh + 10);
        // Subtle glowing city windows (brighter at dusk/night)
        const winAlpha = timeOfDay === 'night' ? 0.72 : timeOfDay === 'dusk' ? 0.48 : 0.16;
        farCtx.fillStyle = `rgba(252, 211, 77, ${winAlpha})`;
        for (let wy = topY + 6; wy < HORIZON_Y - 10; wy += 8) {
          for (let wx = x + 4; wx < x + bw - 5; wx += 6) {
            if (((wx * 11 + wy * 5) & 3) === 0) {
              farCtx.fillRect(wx, wy, 2, 3);
            }
          }
        }
      }
    } else if (ambientKind === 'league') {
      // Distant Unova League wall paneling & draped royal banners
      farCtx.fillStyle = palette.farDetail;
      farCtx.fillRect(0, 18, w, HORIZON_Y);
      for (const bx of [165, w - 190]) {
        farCtx.fillStyle = palette.farHorizon;
        farCtx.fillRect(bx, 22, 26, HORIZON_Y - 24);
        farCtx.fillStyle = 'rgba(245, 181, 63, 0.3)';
        farCtx.fillRect(bx + 4, 26, 18, 3);
        farCtx.fillRect(bx + 11, 34, 4, 18);
      }
    }
  }

  // LAYER 3 & 4: Fixed World Coordinates — Midground + Structured Calm Perspective Ground
  if (gmCtx) {
    // Midground soft framing features (kept subtle along edges so center stays open behind sprites)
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
    } else if (ambientKind === 'forest') {
      // Framing tree trunks & leafy overhanging boughs strictly near far left & right margins
      for (const tx of [12, 56, w - 74, w - 30]) {
        gmCtx.fillStyle = palette.midShade;
        gmCtx.fillRect(tx, 10, 18, HORIZON_Y);
        gmCtx.fillStyle = palette.midBase;
        gmCtx.fillRect(tx + 3, 10, 7, HORIZON_Y);
      }
      // Overhanging leafy canopy edges
      gmCtx.fillStyle = palette.midBase;
      gmCtx.fillRect(0, 0, 128, 22);
      gmCtx.fillRect(w - 134, 0, 134, 24);
      gmCtx.fillStyle = palette.midShade;
      gmCtx.fillRect(0, 18, 92, 12);
      gmCtx.fillRect(w - 98, 20, 98, 12);
    } else if (ambientKind === 'subway') {
      // Yellow safety boundary strip along far edge of subway platform + support posts
      gmCtx.fillStyle = palette.midBase;
      gmCtx.fillRect(0, HORIZON_Y - 10, w, 12);
      gmCtx.fillStyle = 'rgba(250, 204, 21, 0.42)';
      gmCtx.fillRect(0, HORIZON_Y, w, 3);
      for (const px of [24, w - 42]) {
        gmCtx.fillStyle = palette.midShade;
        gmCtx.fillRect(px, 16, 16, HORIZON_Y - 6);
        gmCtx.fillStyle = palette.midBase;
        gmCtx.fillRect(px + 2, 16, 5, HORIZON_Y - 6);
      }
    } else if (ambientKind === 'cavern') {
      gmCtx.fillStyle = palette.midBase;
      gmCtx.fillRect(0, HORIZON_Y - 14, 118, 20);
      gmCtx.fillRect(w - 134, HORIZON_Y - 16, 134, 22);
      drawNaturalCrystalCluster(gmCtx, 52, HORIZON_Y + 4, 1.3, palette.accentA, palette.accentB, palette.accentGlow, palette.midShade);
      drawNaturalCrystalCluster(gmCtx, w - 58, HORIZON_Y + 3, 1.15, palette.accentA, palette.accentB, palette.accentGlow, palette.midShade);
    } else if (ambientKind === 'desert') {
      // Weathered stone ruin pillars framing desert edges
      for (const px of [28, w - 54]) {
        gmCtx.fillStyle = palette.midShade;
        gmCtx.fillRect(px, HORIZON_Y - 38, 18, 42);
        gmCtx.fillStyle = palette.midBase;
        gmCtx.fillRect(px + 2, HORIZON_Y - 38, 9, 40);
      }
    } else if (ambientKind === 'city') {
      // Waterfront plaza stone balustrade
      gmCtx.fillStyle = palette.midBase;
      gmCtx.fillRect(0, HORIZON_Y - 8, w, 10);
      gmCtx.fillStyle = palette.midShade;
      for (let rx = 10; rx < w; rx += 22) {
        gmCtx.fillRect(rx, HORIZON_Y - 5, 10, 6);
      }
    } else if (ambientKind === 'league') {
      gmCtx.fillStyle = palette.midBase;
      for (const px of [40, 112, w - 132, w - 60]) {
        gmCtx.fillRect(px, 12, 20, HORIZON_Y - 4);
        gmCtx.fillStyle = palette.midShade;
        gmCtx.fillRect(px + 12, 12, 8, HORIZON_Y - 4);
        gmCtx.fillStyle = palette.accentA;
        gmCtx.fillRect(px + 2, 20, 16, 3);
        gmCtx.fillRect(px + 2, HORIZON_Y - 8, 16, 3);
        gmCtx.fillStyle = palette.midBase;
      }
    } else if (ambientKind === 'snow') {
      // Distant stone Dragonspiral spire hints on far edges
      for (const sx of [38, w - 62]) {
        gmCtx.fillStyle = palette.midShade;
        gmCtx.fillRect(sx, HORIZON_Y - 30, 16, 34);
        gmCtx.fillStyle = palette.groundLight;
        gmCtx.fillRect(sx + 2, HORIZON_Y - 32, 12, 4);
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

    // Subtle perspective tile / spotlight floor polish for indoor paved arenas
    if (ambientKind === 'subway' || ambientKind === 'city' || ambientKind === 'league') {
      gmCtx.save();
      gmCtx.strokeStyle = palette.groundDark;
      gmCtx.globalAlpha = 0.24;
      gmCtx.lineWidth = 1;
      for (const yOffset of [26, 62, 108]) {
        const y = HORIZON_Y + yOffset;
        gmCtx.beginPath();
        gmCtx.moveTo(0, y);
        gmCtx.lineTo(w, y);
        gmCtx.stroke();
      }
      if (ambientKind === 'league') {
        const sheen = gmCtx.createRadialGradient(w * 0.5, HORIZON_Y + 65, 16, w * 0.5, HORIZON_Y + 65, 190);
        sheen.addColorStop(0, 'rgba(245, 181, 63, 0.14)');
        sheen.addColorStop(1, 'rgba(245, 181, 63, 0)');
        gmCtx.fillStyle = sheen;
        gmCtx.fillRect(0, HORIZON_Y, w, h - HORIZON_Y);
      }
      gmCtx.restore();
    }

    // 3 broad, low-contrast organic contour bands (dunes / grass swells / rock shelves)
    gmCtx.save();
    gmCtx.globalAlpha = 0.22;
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
      const depth = ((i * 7 + 3) % strokes) / strokes;
      const sy = Math.round(HORIZON_Y + 8 + Math.pow(depth, 1.35) * (h - HORIZON_Y - 18));
      const sx = Math.round(((i * 97 + 41) % (w - 60)) + 16);
      const sw = Math.round(8 + depth * 28);
      const sh = depth > 0.55 ? 2 : 1;
      gmCtx.globalAlpha = 0.12 + depth * 0.1;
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

  return { arena, timeOfDay, sky, far, groundAndMid, palette };
}

export const ArenaCanvasRenderer = memo(function ArenaCanvasRenderer({
  arena,
  timeOfDay = 'day',
  weather,
  reducedMotion,
  cameraParallax,
}: ArenaCanvasRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cacheRef = useRef<StaticLayersCache | null>(null);
  const propsRef = useRef({ arena, timeOfDay, weather, reducedMotion, cameraParallax });
  const kickRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    propsRef.current = { arena, timeOfDay, weather, reducedMotion, cameraParallax };
    kickRef.current?.();
  }, [arena, timeOfDay, weather, reducedMotion, cameraParallax]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const drawFrame = (nowMs: number) => {
      const state = propsRef.current;
      if (
        !cacheRef.current ||
        cacheRef.current.arena !== state.arena ||
        cacheRef.current.timeOfDay !== state.timeOfDay
      ) {
        cacheRef.current = buildStaticLayers(state.arena, state.timeOfDay);
      }
      const layers = cacheRef.current;
      const cfg = ARENA_CONFIGS[state.arena];
      const pal = layers.palette;
      const sec = nowMs * 0.001;

      // Sky & far mountain layers counter-offset at 0.08x / 0.15x of camera translation ONLY.
      // Ground & midground stay 100% locked at fixed world coordinates (-12, 0) so sprites never slide!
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

      // Subtle low-cost arena-specific ambient life
      if (cfg.ambientKind === 'meadow') {
        const drift = state.reducedMotion ? 0 : (sec * 5) % (BASE_W + 100);
        ctx.fillStyle = state.timeOfDay === 'night' ? 'rgba(148, 163, 184, 0.35)' : 'rgba(245, 240, 224, 0.7)';
        for (const c of [
          { x: 65, y: 28, w: 48 },
          { x: 265, y: 20, w: 62 },
        ]) {
          const cx = Math.round(((c.x + drift) % (BASE_W + 90)) - 50);
          ctx.fillRect(cx, c.y, c.w, 8);
          ctx.fillRect(cx + 8, c.y - 5, c.w - 16, 5);
        }

        const sway = state.reducedMotion ? 0 : Math.round(Math.sin(sec * 2.0));
        ctx.fillStyle = pal.fgDetail;
        for (let i = 0; i < 12; i++) {
          const gx = i < 6 ? 6 + i * 10 : BASE_W - 64 + (i - 6) * 10;
          const gh = 9 + (i % 3) * 4;
          ctx.fillRect(gx, BASE_H - gh, 2, gh);
          ctx.fillRect(gx + sway, BASE_H - gh - 3, 2, 3);
        }
      } else if (cfg.ambientKind === 'forest') {
        // Soft diagonal dappled light shafts + drifting pixel leaves
        ctx.save();
        ctx.fillStyle = state.timeOfDay === 'night' ? 'rgba(134, 239, 172, 0.04)' : 'rgba(254, 240, 138, 0.08)';
        for (const sx of [95, 210, 320]) {
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + 34, 0);
          ctx.lineTo(sx + 82, BASE_H);
          ctx.lineTo(sx + 40, BASE_H);
          ctx.closePath();
          ctx.fill();
        }
        if (!state.reducedMotion) {
          ctx.fillStyle = pal.accentA;
          for (let i = 0; i < 8; i++) {
            const lx = Math.round(((i * 67 + sec * (10 + (i % 3) * 3) + Math.sin(sec * 1.8 + i) * 8) % BASE_W));
            const ly = Math.round(((i * 41 + sec * (14 + (i % 2) * 5)) % (BASE_H - 30)) + 16);
            ctx.fillRect(lx, ly, 3, 2);
          }
        }
        ctx.restore();
      } else if (cfg.ambientKind === 'subway') {
        // Soft pulsing overhead station lamp pools
        const pulse = state.reducedMotion ? 0.14 : 0.12 + Math.sin(sec * 1.8) * 0.03;
        ctx.fillStyle = `rgba(253, 224, 71, ${pulse})`;
        for (const lx of [36, 144, 252, 360]) {
          ctx.fillRect(lx - 18, 22, 36, 8);
        }
      } else if (cfg.ambientKind === 'cavern') {
        for (let i = 0; i < 3; i++) {
          const sx = [46, 410, 242][i];
          const sy = [70, 52, 34][i] + (state.reducedMotion ? 0 : Math.round(Math.sin(sec * 1.4 + i * 2) * 2));
          ctx.fillStyle = pal.midBase;
          ctx.fillRect(sx, sy, 9, 11);
          ctx.fillStyle = pal.accentA;
          ctx.fillRect(sx + 2, sy + 3, 5, 2);
        }
      } else if (cfg.ambientKind === 'desert') {
        // Subtle horizon heat haze shimmer + blowing sand motes
        if (!state.reducedMotion) {
          ctx.fillStyle = 'rgba(254, 243, 199, 0.08)';
          for (let i = 0; i < 4; i++) {
            const hx = Math.round(((i * 120 + sec * 22) % (BASE_W + 60)) - 30);
            ctx.fillRect(hx, HORIZON_Y - 2 + (i % 2) * 3, 46, 1);
          }
          ctx.fillStyle = 'rgba(253, 230, 138, 0.42)';
          for (let i = 0; i < 10; i++) {
            const mx = Math.round((BASE_W - ((i * 53 + sec * 38) % BASE_W)));
            const my = Math.round(HORIZON_Y + 12 + ((i * 23 + sec * 6) % (BASE_H - HORIZON_Y - 20)));
            ctx.fillRect(mx, my, 4, 1);
          }
        }
      } else if (cfg.ambientKind === 'city') {
        // Subtle window shimmer
        if (!state.reducedMotion) {
          const idx = Math.floor(sec * 2) % 4;
          ctx.fillStyle = 'rgba(253, 230, 138, 0.55)';
          ctx.fillRect(52 + idx * 88, HORIZON_Y - 28, 3, 4);
        }
      } else if (cfg.ambientKind === 'league') {
        if (!state.reducedMotion) {
          ctx.fillStyle = 'rgba(245, 181, 63, 0.45)';
          for (let i = 0; i < 8; i++) {
            const gx = Math.round((70 + i * 48 + Math.sin(sec + i) * 6) % BASE_W);
            const gy = Math.round(BASE_H - 20 - ((sec * 10 + i * 31) % 140));
            ctx.fillRect(gx, gy, 2, 2);
          }
        }
      } else if (cfg.ambientKind === 'snow') {
        if (!state.reducedMotion) {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
          for (let i = 0; i < 12; i++) {
            const sx = Math.round(((i * 43 + sec * 11 + Math.sin(sec * 1.6 + i) * 5) % BASE_W));
            const sy = Math.round(((i * 29 + sec * 16) % (BASE_H - 10)));
            ctx.fillRect(sx, sy, 2, 2);
          }
        }
      }

      // Rain puddle reflections on ground plane during RainDance weather
      if (state.weather === 'RainDance') {
        const puddles = [
          { x: 185, y: 174, rx: 18, ry: 4 },
          { x: 278, y: 158, rx: 14, ry: 3 },
          { x: 235, y: 218, rx: 24, ry: 5 },
          { x: 375, y: 236, rx: 20, ry: 4 },
        ];
        for (let i = 0; i < puddles.length; i++) {
          const pd = puddles[i];
          ctx.fillStyle = 'rgba(96, 165, 250, 0.24)';
          ctx.beginPath();
          ctx.ellipse(pd.x, pd.y, pd.rx, pd.ry, 0, 0, Math.PI * 2);
          ctx.fill();
          if (!state.reducedMotion) {
            const ripple = ((sec * 1.4 + i * 0.35) % 1);
            ctx.strokeStyle = `rgba(224, 242, 254, ${0.42 * (1 - ripple)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(pd.x, pd.y, Math.max(2, Math.round(pd.rx * ripple)), Math.max(1, Math.round(pd.ry * ripple)), 0, 0, Math.PI * 2);
            ctx.stroke();
          }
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
