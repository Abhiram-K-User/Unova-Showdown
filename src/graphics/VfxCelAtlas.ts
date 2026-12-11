export type VfxCelKind =
  | 'flame'
  | 'droplet'
  | 'foam'
  | 'iceCrystal'
  | 'icicle'
  | 'leaf'
  | 'rock'
  | 'starburst'
  | 'crossGlint'
  | 'wisp'
  | 'bubble'
  | 'smokePuff'
  | 'pokeball'
  | 'arrowUp'
  | 'arrowDown'
  | 'zzz';

export interface VfxColorRamp {
  core: string;
  primary: string;
  secondary: string;
  deep: string;
}

const celCache = new Map<string, HTMLCanvasElement>();
const glowCache = new Map<string, HTMLCanvasElement>();

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 0,
      parseInt(clean[1] + clean[1], 16) || 0,
      parseInt(clean[2] + clean[2], 16) || 0,
    ];
  }
  if (clean.length !== 6) return [255, 255, 255];
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const b = Math.round(b1 + (b2 - b1) * k);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

/**
 * Interpolates smoothly across core (0.0) -> primary (0.3) -> secondary (0.7) -> deep (1.0).
 */
export function sampleColorRamp(ramp: VfxColorRamp, t: number): string {
  const c = Math.max(0, Math.min(1, t));
  if (c <= 0.3) return lerpHex(ramp.core, ramp.primary, c / 0.3);
  if (c <= 0.7) return lerpHex(ramp.primary, ramp.secondary, (c - 0.3) / 0.4);
  return lerpHex(ramp.secondary, ramp.deep, (c - 0.7) / 0.3);
}

// Compact 16x16 pixel-art silhouettes:
// '.' = transparent, 'c' = core, 'p' = primary, 's' = secondary, 'd' = deep
const FLAME_FRAMES: string[][] = [
  [
    '.......p........',
    '......pp........',
    '.....pps........',
    '....ppcp........',
    '...pcccpp.......',
    '...pcccppp......',
    '..ppccccppp.....',
    '..ppccccpps.....',
    '..pccccccps.....',
    '..psccccpss.....',
    '...psccpss......',
    '...dssssd.......',
    '....dddd........',
  ],
  [
    '........p.......',
    '.......pp.......',
    '......pps.......',
    '.....ppcp.......',
    '....ppccpp......',
    '...ppcccpp......',
    '...ppcccpps.....',
    '..ppccccpps.....',
    '..spccccps......',
    '...sccccss......',
    '...dsccssd......',
    '....dssd........',
    '.....dd.........',
  ],
  [
    '.....p..........',
    '....pp..........',
    '....pps..p......',
    '...ppcpppp......',
    '...ppcccpp......',
    '..ppccccpps.....',
    '..spccccpps.....',
    '..spcccpps......',
    '...scccpss......',
    '...dscssd.......',
    '....dddd........',
  ],
];

const CEL_MATRICES: Record<Exclude<VfxCelKind, 'flame' | 'wisp'>, string[]> = {
  droplet: [
    '.......p........',
    '......pp........',
    '.....pcp........',
    '.....pcp........',
    '....ppcpp.......',
    '...pcccppp......',
    '...pcccppps.....',
    '..ppcccppps.....',
    '..ppcppppps.....',
    '..spppppsss.....',
    '...ssssssd......',
    '....ddddd.......',
  ],
  foam: [
    '....pp....ppp...',
    '...pccp..pcccp..',
    '..pcccppppcccp..',
    '.ppcccppccccpps.',
    '.ppcpppppppppss.',
    '..ssssppppsssd..',
    '...dddssssddd...',
  ],
  iceCrystal: [
    '.......c........',
    '...p...c...p....',
    '....p..c..p.....',
    '....pp.p.pp.....',
    '..p..ppcpp..p...',
    '...pppcccppp....',
    'ccccccccccsccccc',
    '...pppcccppp....',
    '..p..ppcpp..p...',
    '....pp.p.pp.....',
    '....s..p..s.....',
    '...s...s...s....',
    '.......d........',
  ],
  icicle: [
    '.....ddsspp.....',
    '....dsspcccp....',
    '....dsppcccp....',
    '.....dsppccp....',
    '.....dsppcp.....',
    '......dspcp.....',
    '......dspp......',
    '.......dsp......',
    '.......dp.......',
    '........d.......',
  ],
  leaf: [
    '..........pppp..',
    '........ppcccp..',
    '......ppcccpp...',
    '....ppcccppp....',
    '...pcccpppp.....',
    '..pccppppds.....',
    '..pcpppdds......',
    '...ppdds........',
    '..d..d..........',
    '.d..............',
  ],
  rock: [
    '....dddddd......',
    '...dpppppddd....',
    '..dpccppppppd...',
    '.dppccpppppssd..',
    '.dppppppppsssd..',
    '.dppppsssssssd..',
    '..dssssssssdd...',
    '...dddddddd.....',
  ],
  starburst: [
    '.......c........',
    '.......c........',
    '..p....c....p...',
    '...p..pcp..p....',
    '....ppcccpp.....',
    '.....pcccp......',
    'cccccccccscscssc',
    '.....pcccp......',
    '....ppcccpp.....',
    '...s..pcp..s....',
    '..s....p....s...',
    '.......s........',
    '.......d........',
  ],
  crossGlint: [
    '......c.........',
    '......c.........',
    '......p.........',
    '.....pcp........',
    'ccccpcccpcccc...',
    '.....pcp........',
    '......p.........',
    '......s.........',
    '......s.........',
  ],
  bubble: [
    '....pppppp......',
    '..ppcccppppp....',
    '.ppccppppppps...',
    '.pccppppppppss..',
    '.pppppppppppss..',
    '.ppppssssssssd..',
    '..dssssssssdd...',
    '....ddddddd.....',
  ],
  smokePuff: [
    '....pppppp......',
    '..pppppppppp....',
    '.pppppppsssss...',
    '.pppsssssssssd..',
    '.psssssssssddd..',
    '..ddsssssdddd...',
    '....ddddddd.....',
  ],
  pokeball: [
    '....dddddd......',
    '..ddppppppdd....',
    '.dpccpppppppd...',
    '.dppppppppppd...',
    'dppppppppppppd..',
    'ddddddccdddddd..',
    'ddddddddddddd...',
    'dccccccddccccd..',
    '.dccccccccccd...',
    '.dccccccccssd...',
    '..ddccccccdd....',
    '....dddddd......',
  ],
  arrowUp: [
    '.....c.....',
    '....ccc....',
    '...ppcpp...',
    '..pppcppp..',
    '....pcp....',
    '....pcp....',
    '....psp....',
    '....dsd....',
  ],
  arrowDown: [
    '....dsd....',
    '....psp....',
    '....pcp....',
    '....pcp....',
    '..pppcppp..',
    '...ppcpp...',
    '....ccc....',
    '.....c.....',
  ],
  zzz: [
    'cccccccp',
    '....cccp',
    '...cccp.',
    '..cccp..',
    '.cccp...',
    'ccccsssd',
  ],
};

const WISP_FRAMES: string[][] = [
  [
    '.....p..........',
    '....pp..........',
    '....pps.........',
    '...ppcpp........',
    '..ppcccpps......',
    '..pccccpps......',
    '...pccpss.......',
    '...dsssd........',
    '....ddd.........',
  ],
  [
    '........p.......',
    '.......pp.......',
    '......pps.......',
    '.....ppcp.......',
    '...ppcccpps.....',
    '..spccccpp......',
    '...scccps.......',
    '....dsssd.......',
    '.....ddd........',
  ],
];

function rasterizeMatrix(matrix: string[], ramp: VfxColorRamp): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const h = matrix.length;
  const w = matrix.reduce((acc, row) => Math.max(acc, row.length), 0);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = matrix[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      ctx.fillStyle =
        ch === 'c'
          ? ramp.core
          : ch === 'p'
            ? ramp.primary
            : ch === 's'
              ? ramp.secondary
              : ramp.deep;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

/**
 * Returns a cached procedural pixel-art VFX cel sprite canvas (headless-safe: returns null in Node).
 */
export function getVfxCel(
  kind: VfxCelKind,
  frame: number,
  ramp: VfxColorRamp
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const f =
    kind === 'flame'
      ? Math.abs(frame) % FLAME_FRAMES.length
      : kind === 'wisp'
        ? Math.abs(frame) % WISP_FRAMES.length
        : 0;
  const key = `${kind}:${f}:${ramp.core}:${ramp.primary}:${ramp.secondary}:${ramp.deep}`;
  const cached = celCache.get(key);
  if (cached) return cached;

  const matrix =
    kind === 'flame'
      ? FLAME_FRAMES[f]
      : kind === 'wisp'
        ? WISP_FRAMES[f]
        : CEL_MATRICES[kind];
  const created = rasterizeMatrix(matrix, ramp);
  if (created) {
    if (celCache.size > 400) celCache.clear();
    celCache.set(key, created);
  }
  return created;
}

/**
 * Pre-baked 32x32 soft radial additive bloom stamp (avoids slow shadowBlur per particle).
 */
export function getGlowStamp(colorHex: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = glowCache.get(colorHex);
  if (cached) return cached;

  const size = 32;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const [r, g, b] = parseHexRgb(colorHex);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(255, 255, 255, 0.92)`);
  grad.addColorStop(0.25, `rgba(${r}, ${g}, ${b}, 0.72)`);
  grad.addColorStop(0.65, `rgba(${r}, ${g}, ${b}, 0.22)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  if (glowCache.size > 80) glowCache.clear();
  glowCache.set(colorHex, c);
  return c;
}
