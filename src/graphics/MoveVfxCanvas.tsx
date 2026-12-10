import { memo, useEffect, useRef } from 'react';
import { TYPE_COLORS } from '../engine/Gen5Data';
import type { FieldState, SideConditions } from '../types/battle';
import { drawFxSprite, type FxSpriteKey } from './FxSpriteAtlas';

export interface ActiveVfxTrigger {
  id: number;
  kind: 'move' | 'hit' | 'boost' | 'status' | 'switch' | 'heal';
  side: 'p1' | 'p2';
  moveId?: string;
  moveType?: string;
  category?: 'Physical' | 'Special' | 'Status';
  isCrit?: boolean;
  isUnboost?: boolean;
  status?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  shape: 'sprite' | 'circle' | 'spark' | 'ring' | 'bolt' | 'pokeball';
  sprite?: FxSpriteKey;
  additive?: boolean;
  gravity?: number;
  rotation?: number;
  vRot?: number;
}

type EffectKind =
  | 'beam'
  | 'lightning'
  | 'boltstrike'
  | 'fireblast'
  | 'blueflare'
  | 'slash'
  | 'xslash'
  | 'outrage'
  | 'jaws'
  | 'barrage'
  | 'dash_impact'
  | 'pivot'
  | 'orb'
  | 'quake'
  | 'stones'
  | 'surfwave'
  | 'hurricane'
  | 'psywave'
  | 'meteor'
  | 'swordsdance'
  | 'drain'
  | 'spore'
  | 'shield';

interface TimedEffect {
  kind: EffectKind;
  moveId: string;
  moveType: string;
  srcX: number;
  srcY: number;
  dstX: number;
  dstY: number;
  color: string;
  accent: string;
  age: number;
  duration: number;
  seed: number;
}

interface MoveVfxCanvasProps {
  field: FieldState;
  p1Conditions: SideConditions;
  p2Conditions: SideConditions;
  vfx: ActiveVfxTrigger | null;
}

const P1_POS = { x: 0.25, y: 0.69 };
const P2_POS = { x: 0.74, y: 0.36 };

const SLASH_MOVES = new Set([
  'dragonclaw',
  'nightslash',
  'shadowclaw',
  'slash',
  'leafblade',
  'sacredsword',
  'secretsword',
  'aerialace',
  'psychocut',
  'razorleaf',
  'crushclaw',
  'metalclaw',
  'aquatail',
  'irontail',
  'razorshell',
]);

const X_SLASH_MOVES = new Set(['xscissor', 'crosschop', 'crosspoison']);
const JAW_MOVES = new Set(['crunch', 'bite', 'firefang', 'icefang', 'thunderfang', 'poisonfang', 'hyperfang']);
const BARRAGE_MOVES = new Set([
  'closecombat',
  'superpower',
  'brickbreak',
  'machpunch',
  'bulletpunch',
  'firepunch',
  'icepunch',
  'thunderpunch',
  'hammerarm',
  'bulletseed',
  'rockblast',
  'iciclespear',
  'tailslap',
]);
const BEAM_MOVES = new Set([
  'hyperbeam',
  'icebeam',
  'blizzard',
  'flamethrower',
  'hydropump',
  'flashcannon',
  'solarbeam',
  'signalbeam',
  'dragonpulse',
  'chargebeam',
  'psybeam',
  'aurorabeam',
  'darkpulse',
  'bugbuzz',
  'powergem',
]);
const ORB_MOVES = new Set([
  'shadowball',
  'focusblast',
  'energyball',
  'sludgebomb',
  'aurasphere',
  'electroball',
  'weatherball',
  'hiddenpower',
  'seedbomb',
  'rockwrecker',
  'gyroball',
  'nightdaze',
]);
const DRAIN_MOVES = new Set(['gigadrain', 'megadrain', 'absorb', 'hornleech', 'drainpunch', 'leechlife']);
const SPORE_MOVES = new Set(['spore', 'sleeppowder', 'poisonpowder', 'stunspore', 'toxic', 'willowisp']);
const SHIELD_MOVES = new Set([
  'protect',
  'detect',
  'substitute',
  'reflect',
  'lightscreen',
  'safeguard',
  'mist',
  'irondefense',
  'acidarmor',
  'barrier',
]);

function drawSlashArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  len: number,
  width: number,
  progress: number,
  color: string,
  coreColor = '#ffffff'
) {
  const sweep = Math.min(1, progress * 1.55);
  const fade = progress < 0.7 ? 1 : Math.max(0, 1 - (progress - 0.7) / 0.3);
  if (fade <= 0) return;

  ctx.save();
  ctx.globalAlpha *= fade;
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  const x0 = -len * 0.5;
  const x1 = x0 + len * sweep;
  const curve = -len * 0.24;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  ctx.quadraticCurveTo((x0 + x1) * 0.5, curve - width, x1, 0);
  ctx.quadraticCurveTo((x0 + x1) * 0.5, curve + width * 0.35, x0, 0);
  ctx.fill();

  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.moveTo(x0 + 4, 0);
  ctx.quadraticCurveTo((x0 + x1) * 0.5, curve - width * 0.52, x1, 0);
  ctx.quadraticCurveTo((x0 + x1) * 0.5, curve + width * 0.1, x0 + 4, 0);
  ctx.fill();

  ctx.restore();
}

function drawLightningChain(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  seed: number,
  color: string
) {
  const steps = 10;
  const pts: Array<{ x: number; y: number }> = [{ x: x0, y: y0 }];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const jitter = Math.sin(seed * 13.7 + i * 4.3) * 26;
    pts.push({
      x: x0 + (x1 - x0) * t + jitter,
      y: y0 + (y1 - y0) * t + Math.cos(seed * 7.1 + i * 3.1) * 8,
    });
  }
  pts.push({ x: x1, y: y1 });

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = 9;
  ctx.globalAlpha *= 0.72;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();
  ctx.restore();

  // Textured electric flare nodes at kinks
  for (let i = 2; i < pts.length - 1; i += 2) {
    drawFxSprite(ctx, 'spark', pts[i].x, pts[i].y, 24, color, seed + i, 0.85, true);
  }
}

function getBeamSpriteKey(moveId: string, moveType: string): FxSpriteKey {
  if (moveType === 'Fire' || moveId === 'flamethrower') return 'flame';
  if (moveType === 'Ice' || moveId === 'icebeam' || moveId === 'blizzard') return 'ice';
  if (moveType === 'Electric') return 'spark';
  if (moveType === 'Water') return 'water';
  if (moveType === 'Grass' || moveType === 'Bug') return 'leaf';
  if (moveType === 'Ghost' || moveType === 'Dark') return 'wisp';
  return 'orb';
}

function getParticleSpriteForType(moveType: string): FxSpriteKey {
  switch (moveType) {
    case 'Fire':
      return 'flame';
    case 'Electric':
      return 'spark';
    case 'Ice':
      return 'ice';
    case 'Water':
      return 'water';
    case 'Rock':
    case 'Ground':
      return 'rock';
    case 'Grass':
    case 'Bug':
      return 'leaf';
    case 'Ghost':
    case 'Dark':
    case 'Poison':
      return 'wisp';
    default:
      return 'orb';
  }
}

export const MoveVfxCanvas = memo(function MoveVfxCanvas({
  field,
  p1Conditions,
  p2Conditions,
  vfx,
}: MoveVfxCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const effectsRef = useRef<TimedEffect[]>([]);
  const flashRef = useRef<{ alpha: number; color: string }>({ alpha: 0, color: '#ffffff' });
  const weatherParticlesRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; len: number; alpha: number }>>([]);
  const fieldRef = useRef(field);
  const p1CondRef = useRef(p1Conditions);
  const p2CondRef = useRef(p2Conditions);
  const scheduleRenderRef = useRef<() => void>(() => { });

  useEffect(() => {
    fieldRef.current = field;
    scheduleRenderRef.current();
  }, [field]);

  useEffect(() => {
    p1CondRef.current = p1Conditions;
    scheduleRenderRef.current();
  }, [p1Conditions]);

  useEffect(() => {
    p2CondRef.current = p2Conditions;
    scheduleRenderRef.current();
  }, [p2Conditions]);

  useEffect(() => {
    if (!vfx) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.width;
    const h = canvas.height;
    const moveType = vfx.moveType || 'Normal';
    const typeHex = TYPE_COLORS[moveType]?.hex || '#38bdf8';

    const src = vfx.side === 'p1' ? { x: P1_POS.x * w, y: P1_POS.y * h } : { x: P2_POS.x * w, y: P2_POS.y * h };
    const dst = vfx.side === 'p1' ? { x: P2_POS.x * w, y: P2_POS.y * h } : { x: P1_POS.x * w, y: P1_POS.y * h };

    const pushEffect = (kind: EffectKind, duration: number, color = typeHex, accent = '#ffffff') => {
      effectsRef.current.push({
        kind,
        moveId: vfx.moveId || '',
        moveType,
        srcX: src.x,
        srcY: src.y,
        dstX: dst.x,
        dstY: dst.y,
        color,
        accent,
        age: 0,
        duration,
        seed: vfx.id * 1.37 + Math.random() * 10,
      });
    };

    if (vfx.kind === 'move') {
      const mId = vfx.moveId || '';

      if (mId === 'blueflare' || mId === 'fusionflare' || mId === 'vcreate') {
        flashRef.current = { alpha: 0.28, color: mId === 'blueflare' ? '#38bdf8' : '#fb923c' };
        pushEffect(
          'blueflare',
          30,
          mId === 'blueflare' ? '#38bdf8' : '#f97316',
          mId === 'blueflare' ? '#f0f9ff' : '#fef08a'
        );
        return;
      }

      if (mId === 'boltstrike' || mId === 'fusionbolt') {
        flashRef.current = { alpha: 0.28, color: '#7dd3fc' };
        pushEffect('boltstrike', 28, mId === 'boltstrike' ? '#38bdf8' : '#facc15', '#fef08a');
        return;
      }

      if (mId === 'hurricane' || mId === 'airslash' || mId === 'gust' || mId === 'tailwind') {
        pushEffect('hurricane', 28, '#93c5fd', '#f8fafc');
        return;
      }

      if (mId === 'uturn' || mId === 'voltswitch') {
        pushEffect('pivot', 22, mId === 'voltswitch' ? '#facc15' : '#84cc16', '#ffffff');
        return;
      }

      if (SPORE_MOVES.has(mId)) {
        const spColor =
          mId === 'willowisp'
            ? '#38bdf8'
            : mId === 'toxic' || mId === 'poisonpowder'
              ? '#c084fc'
              : mId === 'stunspore'
                ? '#facc15'
                : '#86efac';
        pushEffect('spore', 26, spColor, '#fef08a');
        return;
      }

      if (SHIELD_MOVES.has(mId)) {
        pushEffect('shield', 24, typeHex, '#ffffff');
        return;
      }

      if (mId === 'outrage' || mId === 'thrash' || mId === 'petaldance') {
        flashRef.current = { alpha: 0.25, color: mId === 'petaldance' ? '#4ade80' : '#a855f7' };
        pushEffect(mId === 'outrage' ? 'outrage' : 'xslash', 28, mId === 'petaldance' ? '#22c55e' : '#c084fc', '#f43f5e');
        for (let i = 0; i < 18; i++) {
          const ang = (Math.PI * 2 * i) / 18;
          particlesRef.current.push({
            x: src.x + Math.cos(ang) * 26,
            y: src.y + Math.sin(ang) * 16,
            vx: Math.cos(ang) * 2.2,
            vy: -2.4 - Math.random() * 2.2,
            size: 16 + Math.random() * 10,
            alpha: 0.95,
            decay: 0.036,
            color: i % 2 === 0 ? '#f43f5e' : '#c084fc',
            shape: 'sprite',
            sprite: mId === 'petaldance' ? 'leaf' : 'flame',
            additive: true,
            vRot: 0.14,
          });
        }
        return;
      }

      if (mId === 'dracometeor' || mId === 'meteormash') {
        flashRef.current = { alpha: 0.24, color: mId === 'dracometeor' ? '#9333ea' : '#cbd5e1' };
        pushEffect('meteor', 32, mId === 'dracometeor' ? '#a855f7' : '#e2e8f0', '#fb923c');
        return;
      }

      if (mId === 'earthquake' || mId === 'earthpower' || mId === 'bulldoze') {
        flashRef.current = { alpha: 0.18, color: '#d97706' };
        pushEffect('quake', 28, mId === 'earthpower' ? '#fb923c' : '#d97706', '#fef08a');
        return;
      }

      if (mId === 'stoneedge' || mId === 'rockslide' || mId === 'stealthrock') {
        pushEffect('stones', 26, '#a8a29e', '#fbbf24');
        return;
      }

      if (mId === 'surf' || mId === 'hydropump' || mId === 'scald' || mId === 'muddywater') {
        pushEffect(mId === 'hydropump' ? 'beam' : 'surfwave', 28, '#38bdf8', '#e0f2fe');
        return;
      }

      if (moveType === 'Electric' && vfx.category !== 'Status') {
        flashRef.current = { alpha: 0.22, color: '#fef08a' };
        pushEffect('lightning', 24, '#facc15', '#fef9c3');
        return;
      }

      if (mId === 'fireblast' || mId === 'overheat' || mId === 'eruption' || mId === 'flareblitz' || mId === 'fierydance') {
        flashRef.current = { alpha: 0.22, color: '#fb923c' };
        pushEffect('fireblast', 28, '#f97316', '#fef08a');
        return;
      }

      if (mId === 'psychic' || mId === 'psyshock' || mId === 'psystrike') {
        flashRef.current = { alpha: 0.16, color: '#e879f9' };
        pushEffect('psywave', 26, '#e879f9', '#fdf4ff');
        return;
      }

      if (DRAIN_MOVES.has(mId)) {
        pushEffect('drain', 26, '#4ade80', '#bbf7d0');
        return;
      }

      if (mId === 'swordsdance' || mId === 'dragondance' || mId === 'quiverdance') {
        pushEffect('swordsdance', 26, typeHex, '#f8fafc');
        return;
      }

      if (JAW_MOVES.has(mId)) {
        pushEffect('jaws', 22, '#f8fafc', typeHex);
        return;
      }

      if (X_SLASH_MOVES.has(mId)) {
        pushEffect('xslash', 22, typeHex, '#ffffff');
        return;
      }

      if (SLASH_MOVES.has(mId)) {
        pushEffect('slash', 20, typeHex, '#ffffff');
        return;
      }

      if (BARRAGE_MOVES.has(mId)) {
        pushEffect('barrage', 26, typeHex, '#fef08a');
        return;
      }

      if (BEAM_MOVES.has(mId)) {
        flashRef.current = { alpha: 0.16, color: typeHex };
        pushEffect('beam', 26, typeHex, '#ffffff');
        return;
      }

      if (ORB_MOVES.has(mId)) {
        pushEffect('orb', 25, typeHex, '#ffffff');
        return;
      }

      // Generic Gen 5 Physical / Special / Status textured choreography
      if (vfx.category === 'Physical') {
        pushEffect('dash_impact', 22, typeHex, '#ffffff');
      } else if (vfx.category === 'Special') {
        pushEffect('beam', 24, typeHex, '#ffffff');
      } else {
        const spKey = getParticleSpriteForType(moveType);
        for (let i = 0; i < 16; i++) {
          const angle = (Math.PI * 2 * i) / 16;
          particlesRef.current.push({
            x: src.x + Math.cos(angle) * 34,
            y: src.y + Math.sin(angle) * 16,
            vx: 0,
            vy: -2.0 - Math.random() * 1.4,
            size: 16 + Math.random() * 8,
            alpha: 0.95,
            decay: 0.036,
            color: i % 2 === 0 ? '#ffffff' : typeHex,
            shape: 'sprite',
            sprite: spKey,
            additive: true,
          });
        }
      }
    } else if (vfx.kind === 'hit') {
      const targetPos = vfx.side === 'p1' ? { x: P1_POS.x * w, y: P1_POS.y * h } : { x: P2_POS.x * w, y: P2_POS.y * h };
      if (vfx.isCrit) {
        flashRef.current = { alpha: 0.28, color: '#fef08a' };
      }
      particlesRef.current.push({
        x: targetPos.x,
        y: targetPos.y,
        vx: 0,
        vy: 0,
        size: vfx.isCrit ? 24 : 16,
        alpha: 1,
        decay: 0.052,
        color: vfx.isCrit ? '#facc15' : '#ffffff',
        shape: 'ring',
      });
      particlesRef.current.push({
        x: targetPos.x,
        y: targetPos.y,
        vx: 0,
        vy: 0,
        size: vfx.isCrit ? 88 : 56,
        alpha: 1,
        decay: 0.075,
        color: vfx.isCrit ? '#fde047' : typeHex,
        shape: 'sprite',
        sprite: 'starburst',
        additive: true,
      });
      const count = vfx.isCrit ? 24 : 14;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.8 + Math.random() * (vfx.isCrit ? 7.2 : 4.8);
        particlesRef.current.push({
          x: targetPos.x,
          y: targetPos.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 15 + Math.random() * 10,
          alpha: 1,
          decay: 0.05,
          color: vfx.isCrit ? '#fde047' : typeHex,
          shape: 'sprite',
          sprite: 'spark',
          additive: true,
          rotation: ang,
        });
      }
    } else if (vfx.kind === 'boost' || vfx.kind === 'heal') {
      const targetPos = vfx.side === 'p1' ? { x: P1_POS.x * w, y: P1_POS.y * h } : { x: P2_POS.x * w, y: P2_POS.y * h };
      const color = vfx.kind === 'heal' ? '#4ade80' : vfx.isUnboost ? '#f43f5e' : '#38bdf8';
      const vyDir = vfx.isUnboost ? 2.8 : -3.0;
      for (let i = 0; i < 20; i++) {
        particlesRef.current.push({
          x: targetPos.x + (Math.random() - 0.5) * 76,
          y: targetPos.y + (Math.random() - 0.5) * 34,
          vx: 0,
          vy: vyDir - Math.random() * 0.9,
          size: 16 + Math.random() * 8,
          alpha: 0.95,
          decay: 0.032,
          color: i % 3 === 0 ? '#ffffff' : color,
          shape: 'sprite',
          sprite: vfx.kind === 'heal' ? 'orb' : 'spark',
          additive: true,
        });
      }
    } else if (vfx.kind === 'switch') {
      const targetPos = vfx.side === 'p1' ? { x: P1_POS.x * w, y: P1_POS.y * h } : { x: P2_POS.x * w, y: P2_POS.y * h };
      const originX = vfx.side === 'p1' ? -20 : w + 20;
      const originY = vfx.side === 'p1' ? h * 0.92 : h * 0.14;
      particlesRef.current.push({
        x: originX,
        y: originY,
        vx: (targetPos.x - originX) / 14,
        vy: (targetPos.y - originY) / 14 - 3.6,
        size: 10,
        alpha: 1,
        decay: 0.045,
        color: '#ef4444',
        shape: 'pokeball',
        gravity: 0.45,
      });
      particlesRef.current.push({
        x: targetPos.x,
        y: targetPos.y,
        vx: 0,
        vy: 0,
        size: 14,
        alpha: 0.95,
        decay: 0.052,
        color: '#f8fafc',
        shape: 'ring',
      });
      for (let i = 0; i < 14; i++) {
        const ang = (Math.PI * 2 * i) / 14;
        particlesRef.current.push({
          x: targetPos.x,
          y: targetPos.y,
          vx: Math.cos(ang) * 3.8,
          vy: Math.sin(ang) * 2.8,
          size: 18,
          alpha: 1,
          decay: 0.048,
          color: '#e0f2fe',
          shape: 'sprite',
          sprite: 'starburst',
          additive: true,
        });
      }
    } else if (vfx.kind === 'status') {
      const targetPos = vfx.side === 'p1' ? { x: P1_POS.x * w, y: P1_POS.y * h } : { x: P2_POS.x * w, y: P2_POS.y * h };
      const statusColor =
        vfx.status === 'brn'
          ? '#fb923c'
          : vfx.status === 'par'
            ? '#facc15'
            : vfx.status === 'psn' || vfx.status === 'tox'
              ? '#c084fc'
              : vfx.status === 'frz'
                ? '#67e8f9'
                : '#cbd5e1';
      const spriteKey: FxSpriteKey =
        vfx.status === 'brn'
          ? 'flame'
          : vfx.status === 'par'
            ? 'spark'
            : vfx.status === 'frz'
              ? 'ice'
              : 'wisp';

      for (let i = 0; i < 16; i++) {
        const ang = Math.random() * Math.PI * 2;
        particlesRef.current.push({
          x: targetPos.x + Math.cos(ang) * 16,
          y: targetPos.y + Math.sin(ang) * 12,
          vx: Math.cos(ang) * 1.7,
          vy: -1.6 + Math.sin(ang) * 1.2,
          size: 16 + Math.random() * 8,
          alpha: 0.95,
          decay: 0.036,
          color: statusColor,
          shape: 'sprite',
          sprite: spriteKey,
          additive: vfx.status === 'brn' || vfx.status === 'par',
        });
      }
    }
  }, [vfx]);

  useEffect(() => {
    if (vfx) {
      scheduleRenderRef.current();
    }
  }, [vfx]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let prevTimeMs = performance.now();

    const drawSideHazards = (cond: SideConditions, cx: number, cy: number, nowSec: number) => {
      if (cond.stealthRock) {
        for (let i = 0; i < 4; i++) {
          const ang = nowSec * 1.5 + (i * Math.PI) / 2;
          const rx = cx + Math.cos(ang) * 68;
          const ry = cy + 8 + Math.sin(ang) * 15;
          drawFxSprite(ctx, 'rock', rx, ry, 18, '#b45309', ang, 0.92, false);
        }
      }
      if (cond.spikes > 0) {
        const count = cond.spikes * 2 + 1;
        for (let i = 0; i < count; i++) {
          const sx = cx - 44 + (i * 88) / Math.max(1, count - 1);
          const sy = cy + 28 + (i % 2) * 5;
          ctx.fillStyle = '#9ca3af';
          ctx.strokeStyle = '#1e293b';
          ctx.beginPath();
          ctx.moveTo(sx, sy - 7);
          ctx.lineTo(sx + 5, sy + 2);
          ctx.lineTo(sx - 5, sy + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      if (cond.toxicSpikes > 0) {
        const count = cond.toxicSpikes * 2 + 1;
        for (let i = 0; i < count; i++) {
          const sx = cx - 36 + (i * 72) / Math.max(1, count - 1);
          const sy = cy + 32 - (i % 2) * 4;
          ctx.fillStyle = '#a855f7';
          ctx.strokeStyle = '#3b0764';
          ctx.beginPath();
          ctx.moveTo(sx, sy - 6);
          ctx.lineTo(sx + 4, sy + 2);
          ctx.lineTo(sx - 4, sy + 2);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    };

    const drawTimedEffect = (eff: TimedEffect, w: number, h: number) => {
      const p = eff.age / eff.duration;
      const alpha = p < 0.78 ? 1 : Math.max(0, 1 - (p - 0.78) / 0.22);
      ctx.save();
      ctx.globalAlpha = alpha;

      switch (eff.kind) {
        case 'beam': {
          const reach = Math.min(1, p * 2.3);
          const ex = eff.srcX + (eff.dstX - eff.srcX) * reach;
          const ey = eff.srcY + (eff.dstY - eff.srcY) * reach;
          const pulse = 1 + Math.sin(eff.age * 0.9) * 0.22;
          const spr = getBeamSpriteKey(eff.moveId, eff.moveType);
          const beamAng = Math.atan2(eff.dstY - eff.srcY, eff.dstX - eff.srcX);

          // Additive core beam line
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.strokeStyle = eff.color;
          ctx.lineWidth = 18 * pulse;
          ctx.globalAlpha = alpha * 0.45;
          ctx.beginPath();
          ctx.moveTo(eff.srcX, eff.srcY);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          ctx.strokeStyle = eff.accent;
          ctx.lineWidth = 6 * pulse;
          ctx.globalAlpha = alpha * 0.9;
          ctx.beginPath();
          ctx.moveTo(eff.srcX, eff.srcY);
          ctx.lineTo(ex, ey);
          ctx.stroke();
          ctx.restore();

          // Textured FX sprites streaming down the beam
          const steps = 10;
          for (let i = 0; i <= steps; i++) {
            const t = ((i / steps + eff.age * 0.08) % 1) * reach;
            const px = eff.srcX + (eff.dstX - eff.srcX) * t;
            const py = eff.srcY + (eff.dstY - eff.srcY) * t + Math.sin(t * 14 + eff.age * 0.5) * 4;
            drawFxSprite(ctx, spr, px, py, 30 * pulse, eff.color, beamAng + eff.age * 0.2, 0.92, true);
          }

          if (reach >= 0.94) {
            const impactSize = 44 + ((p - 0.4) / 0.6) * 68;
            drawFxSprite(ctx, 'starburst', eff.dstX, eff.dstY, impactSize, eff.color, p * 2, 1, true);
            drawFxSprite(ctx, 'ring', eff.dstX, eff.dstY, impactSize * 1.25, eff.color, 0, 0.85, true);
          }
          break;
        }

        case 'lightning': {
          drawLightningChain(ctx, eff.dstX - 24, 0, eff.dstX, eff.dstY, eff.seed + Math.floor(eff.age / 3), eff.color);
          drawLightningChain(ctx, eff.dstX + 26, 0, eff.dstX, eff.dstY, eff.seed + 5 + Math.floor(eff.age / 2), '#fde047');
          drawFxSprite(ctx, 'starburst', eff.dstX, eff.dstY, 64 + (eff.age % 4) * 10, '#facc15', eff.age * 0.2, 1, true);
          drawFxSprite(ctx, 'ring', eff.dstX, eff.dstY + 18, 36 + p * 84, eff.color, 0, 0.8, true);
          break;
        }

        case 'boltstrike': {
          // Zekrom-style crimson/sky-blue charged vortex dive -> mega impact
          const vortex = Math.min(1, p * 1.7);
          const bx = eff.srcX + (eff.dstX - eff.srcX) * vortex;
          const by = eff.srcY + (eff.dstY - eff.srcY) * vortex;
          drawLightningChain(ctx, eff.srcX, eff.srcY, bx, by, eff.seed + eff.age * 0.5, eff.color);
          drawFxSprite(ctx, 'spark', bx, by, 68, eff.color, eff.age * 0.3, 1, true);
          if (vortex > 0.85) {
            const blast = (p - 0.5) * 2;
            drawLightningChain(ctx, eff.dstX, 0, eff.dstX, eff.dstY, eff.seed + 11, '#38bdf8');
            drawFxSprite(ctx, 'starburst', eff.dstX, eff.dstY, 72 + blast * 64, '#38bdf8', eff.age * 0.15, 1, true);
            drawFxSprite(ctx, 'ring', eff.dstX, eff.dstY, 44 + blast * 110, eff.accent, 0, 0.9, true);
          }
          break;
        }

        case 'fireblast': {
          const cx = eff.srcX + (eff.dstX - eff.srcX) * Math.min(1, p * 1.9);
          const cy = eff.srcY + (eff.dstY - eff.srcY) * Math.min(1, p * 1.9);
          const r = 20 + p * 50;
          for (let i = 0; i < 5; i++) {
            const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
            const px = cx + Math.cos(ang) * r;
            const py = cy + Math.sin(ang) * r;
            drawFxSprite(ctx, 'flame', (cx + px) * 0.5, (cy + py) * 0.5, 34, eff.color, ang + Math.PI / 2, 0.9, true);
            drawFxSprite(ctx, 'flame', px, py, 30, eff.accent, ang + Math.PI / 2, 0.95, true);
          }
          drawFxSprite(ctx, 'starburst', cx, cy, r * 1.4, eff.color, eff.age * 0.08, 0.95, true);
          break;
        }

        case 'blueflare': {
          // Reshiram / V-Create intense swirling plasma vortex into target detonation
          const travel = Math.min(1, p * 1.75);
          const vx = eff.srcX + (eff.dstX - eff.srcX) * travel;
          const vy = eff.srcY + (eff.dstY - eff.srcY) * travel;
          for (let i = 0; i < 6; i++) {
            const ang = eff.age * 0.35 + (i * Math.PI) / 3;
            const rad = travel < 0.9 ? 22 : 20 + (p - 0.5) * 90;
            drawFxSprite(
              ctx,
              'flame',
              vx + Math.cos(ang) * rad,
              vy + Math.sin(ang) * rad,
              42,
              i % 2 === 0 ? eff.color : eff.accent,
              ang + Math.PI / 2,
              0.95,
              true
            );
          }
          drawFxSprite(ctx, 'starburst', vx, vy, 58 + p * 44, eff.accent, -eff.age * 0.12, 1, true);
          if (p > 0.55) {
            drawFxSprite(ctx, 'ring', eff.dstX, eff.dstY, (p - 0.55) * 260, eff.color, 0, 0.85, true);
          }
          break;
        }

        case 'slash': {
          drawSlashArc(ctx, eff.dstX, eff.dstY, -0.65, 122, 16, p, eff.color);
          drawFxSprite(ctx, 'spark', eff.dstX + (p - 0.5) * 60, eff.dstY - (p - 0.5) * 40, 28, eff.color, -0.65, 0.9, true);
          break;
        }

        case 'xslash': {
          drawSlashArc(ctx, eff.dstX, eff.dstY, -0.7, 120, 15, Math.min(1, p * 1.2), eff.color);
          if (p > 0.18) {
            drawSlashArc(ctx, eff.dstX, eff.dstY, 0.72, 120, 15, (p - 0.18) / 0.82, eff.accent === '#ffffff' ? eff.color : eff.accent);
          }
          drawFxSprite(ctx, 'starburst', eff.dstX, eff.dstY, 44 * Math.sin(p * Math.PI), eff.color, p * 2, 0.95, true);
          break;
        }

        case 'outrage': {
          drawFxSprite(ctx, 'ring', eff.srcX, eff.srcY, 64 + Math.sin(p * Math.PI) * 56, eff.accent, 0, 0.85, true);
          drawFxSprite(ctx, 'flame', eff.srcX - 24, eff.srcY - 12, 36, '#c084fc', -0.2, 0.8, true);
          drawFxSprite(ctx, 'flame', eff.srcX + 24, eff.srcY - 12, 36, '#f43f5e', 0.2, 0.8, true);

          drawSlashArc(ctx, eff.dstX - 10, eff.dstY - 12, -0.6, 130, 16, Math.min(1, p * 1.4), eff.color);
          if (p > 0.16) {
            drawSlashArc(ctx, eff.dstX + 10, eff.dstY + 10, 0.62, 130, 16, Math.min(1, (p - 0.16) * 1.4), eff.accent);
          }
          if (p > 0.34) {
            drawSlashArc(ctx, eff.dstX, eff.dstY, -0.15, 140, 18, (p - 0.34) / 0.66, eff.color);
            drawFxSprite(ctx, 'starburst', eff.dstX, eff.dstY, 72, '#f43f5e', eff.age * 0.25, 1, true);
            drawFxSprite(ctx, 'ring', eff.dstX, eff.dstY, 32 + (p - 0.34) * 130, '#c084fc', 0, 0.85, true);
          }
          break;
        }

        case 'jaws': {
          const gap = Math.max(2, (1 - Math.min(1, p * 2.1)) * 40);
          const drawTeethRow = (yBase: number, dir: 1 | -1) => {
            ctx.fillStyle = eff.color;
            ctx.strokeStyle = eff.accent;
            ctx.lineWidth = 2;
            for (let i = -1.5; i <= 1.5; i++) {
              const tx = eff.dstX + i * 22;
              ctx.beginPath();
              ctx.moveTo(tx - 9, yBase);
              ctx.lineTo(tx, yBase + dir * 24);
              ctx.lineTo(tx + 9, yBase);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            }
          };
          drawTeethRow(eff.dstY - 22 - gap, 1);
          drawTeethRow(eff.dstY + 22 + gap, -1);
          if (p > 0.42 && p < 0.78) {
            drawFxSprite(ctx, 'starburst', eff.dstX, eff.dstY, 64, eff.accent, 0, 1, true);
          }
          break;
        }

        case 'barrage': {
          for (let i = 0; i < 7; i++) {
            const start = i * 0.1;
            const lp = (p - start) / 0.36;
            if (lp < 0 || lp > 1) continue;
            const ox = Math.cos(eff.seed + i * 2.1) * 38;
            const oy = Math.sin(eff.seed + i * 1.7) * 28;
            drawFxSprite(
              ctx,
              'starburst',
              eff.dstX + ox,
              eff.dstY + oy,
              (1 - lp) * 52 + 22,
              i % 2 === 0 ? eff.accent : eff.color,
              i,
              1,
              true
            );
            drawFxSprite(ctx, 'ring', eff.dstX + ox, eff.dstY + oy, 20 + lp * 54, eff.color, 0, 1 - lp, true);
          }
          break;
        }

        case 'dash_impact': {
          if (p < 0.45) {
            const dp = p / 0.45;
            const hx = eff.srcX + (eff.dstX - eff.srcX) * dp;
            const hy = eff.srcY + (eff.dstY - eff.srcY) * dp;
            drawFxSprite(ctx, 'orb', hx, hy, 42, eff.color, 0, 0.9, true);
            drawFxSprite(ctx, 'spark', hx - (eff.dstX - eff.srcX) * 0.08, hy - (eff.dstY - eff.srcY) * 0.08, 30, eff.accent, 0, 0.7, true);
          } else {
            const ip = (p - 0.45) / 0.55;
            drawFxSprite(ctx, 'starburst', eff.dstX, eff.dstY, 74 * (1 - ip * 0.4), eff.color, ip * 2, 1, true);
            drawFxSprite(ctx, 'ring', eff.dstX, eff.dstY, 28 + ip * 96, eff.color, 0, 1 - ip * 0.8, true);
          }
          break;
        }

        case 'pivot': {
          // U-turn / Volt Switch fast hit-and-bounce dash arc
          const seg = p < 0.5 ? p * 2 : 1 - (p - 0.5) * 2;
          const px = eff.srcX + (eff.dstX - eff.srcX) * seg;
          const py = eff.srcY + (eff.dstY - eff.srcY) * seg - Math.sin(p * Math.PI) * 34;
          const spr: FxSpriteKey = eff.moveId === 'voltswitch' ? 'spark' : 'orb';
          drawFxSprite(ctx, spr, px, py, 44, eff.color, p * 8, 1, true);
          if (p > 0.4 && p < 0.65) {
            drawFxSprite(ctx, 'starburst', eff.dstX, eff.dstY, 64, eff.color, 0, 1, true);
          }
          break;
        }

        case 'orb': {
          const spr = getParticleSpriteForType(eff.moveType);
          if (p < 0.62) {
            const op = p / 0.62;
            const ox = eff.srcX + (eff.dstX - eff.srcX) * op;
            const oy = eff.srcY + (eff.dstY - eff.srcY) * op - Math.sin(op * Math.PI) * 20;
            const sz = 44 + Math.sin(eff.age * 0.8) * 6;
            drawFxSprite(ctx, spr, ox, oy, sz, eff.color, eff.age * 0.2, 1, true);
            drawFxSprite(ctx, 'ring', ox, oy, sz * 1.1, eff.color, 0, 0.55, true);
          } else {
            const ep = (p - 0.62) / 0.38;
            drawFxSprite(ctx, 'starburst', eff.dstX, eff.dstY, 72 * (1 - ep * 0.5), eff.color, ep * 3, 1, true);
            drawFxSprite(ctx, 'ring', eff.dstX, eff.dstY, 32 + ep * 96, eff.color, 0, 1 - ep * 0.8, true);
          }
          break;
        }

        case 'quake': {
          const spread = Math.min(1, p * 2) * 115;
          ctx.strokeStyle = '#1c1917';
          ctx.lineWidth = 4;
          for (let i = -2; i <= 2; i++) {
            ctx.beginPath();
            ctx.moveTo(eff.dstX, eff.dstY + 28);
            ctx.lineTo(eff.dstX + i * 24, eff.dstY + 28 + Math.abs(i) * 4);
            ctx.lineTo(eff.dstX + i * spread * 0.45, eff.dstY + 38 + (i % 2) * 8);
            ctx.stroke();
          }
          for (let i = -1; i <= 1; i++) {
            const pillarH = Math.sin(p * Math.PI) * 78;
            const px = eff.dstX + i * 32;
            ctx.fillStyle = eff.color;
            ctx.fillRect(px - 8, eff.dstY + 26 - pillarH, 16, pillarH);
            ctx.fillStyle = eff.accent;
            ctx.fillRect(px - 3, eff.dstY + 26 - pillarH, 6, pillarH);
            drawFxSprite(ctx, 'rock', px, eff.dstY + 22 - pillarH * 0.85, 28, eff.color, eff.seed + i, 0.9, false);
          }
          break;
        }

        case 'stones': {
          for (let i = -1; i <= 1; i++) {
            const drop = Math.min(1, p * 1.8);
            const sx = eff.dstX + i * 30;
            const sy = eff.dstY + 12 - (1 - drop) * 95;
            drawFxSprite(ctx, 'rock', sx, sy, 38, '#a8a29e', eff.seed + i * 0.6 + p * 2, 1, false);
            if (drop > 0.85) {
              drawFxSprite(ctx, 'starburst', sx, sy + 10, 34, eff.accent, 0, 0.9, true);
            }
          }
          break;
        }

        case 'surfwave': {
          const isScald = eff.moveId === 'scald';
          for (let i = 0; i < 4; i++) {
            const wp = (p - i * 0.11) / 0.74;
            if (wp < 0 || wp > 1) continue;
            const wx = eff.dstX - 84 + wp * 148;
            const wy = eff.dstY + 20 - Math.sin(wp * Math.PI) * 34;
            ctx.fillStyle = i % 2 === 0 ? eff.color : '#0284c7';
            ctx.beginPath();
            ctx.arc(wx, wy, 36, Math.PI, 0);
            ctx.fill();
            drawFxSprite(ctx, 'water', wx, wy - 20, 32, '#e0f2fe', wp * 2, 0.95, true);
            if (isScald) {
              drawFxSprite(ctx, 'wisp', wx + 8, wy - 36 - wp * 18, 30, '#f8fafc', wp, 0.72, false);
            }
          }
          break;
        }

        case 'hurricane': {
          // Swirling tornado funnel of wind wisps + sparkling streaks
          for (let i = 0; i < 10; i++) {
            const heightFrac = i / 10;
            const ang = eff.age * 0.45 + heightFrac * Math.PI * 3;
            const radius = 14 + heightFrac * 36;
            const wx = eff.dstX + Math.cos(ang) * radius;
            const wy = eff.dstY + 24 - heightFrac * 96;
            drawFxSprite(ctx, 'wisp', wx, wy, 34 + heightFrac * 18, eff.color, ang, 0.85, true);
          }
          drawFxSprite(ctx, 'starburst', eff.dstX, eff.dstY - 12, 48 * Math.sin(p * Math.PI), eff.accent, p * 4, 0.9, true);
          break;
        }

        case 'psywave': {
          for (let i = 0; i < 4; i++) {
            const r = ((p * 86 + i * 22) % 80) + 12;
            drawFxSprite(ctx, 'ring', eff.dstX, eff.dstY, r * 2, i % 2 === 0 ? eff.color : eff.accent, 0, 0.88, true);
          }
          for (let i = 0; i < 3; i++) {
            const ang = eff.age * 0.25 + (i * Math.PI * 2) / 3;
            drawFxSprite(
              ctx,
              'orb',
              eff.dstX + Math.cos(ang) * 32,
              eff.dstY + Math.sin(ang) * 18,
              24,
              eff.color,
              0,
              0.9,
              true
            );
          }
          break;
        }

        case 'meteor': {
          for (let i = 0; i < 6; i++) {
            const mp = (p - i * 0.08) / 0.55;
            if (mp < 0 || mp > 1) continue;
            const ox = Math.sin(eff.seed + i * 2.4) * 44;
            const sx = eff.dstX + ox + 90 - mp * 90;
            const sy = -20 + mp * (eff.dstY + 28);
            drawFxSprite(ctx, 'flame', sx + 14, sy - 18, 38, eff.accent, -0.7, 0.85, true);
            drawFxSprite(ctx, 'orb', sx, sy, 36, eff.color, 0, 1, true);
            if (mp > 0.84) {
              drawFxSprite(ctx, 'ring', sx, eff.dstY + 12, (mp - 0.84) * 420, eff.color, 0, 0.9, true);
            }
          }
          break;
        }

        case 'swordsdance': {
          for (let i = 0; i < 6; i++) {
            const ang = p * Math.PI * 3 + (i * Math.PI) / 3;
            const sx = eff.srcX + Math.cos(ang) * 46;
            const sy = eff.srcY - 12 + Math.sin(ang) * 16 - p * 18;
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(sx, sy + 14);
            ctx.lineTo(sx, sy - 16);
            ctx.stroke();
            ctx.strokeStyle = eff.color;
            ctx.beginPath();
            ctx.moveTo(sx - 6, sy + 5);
            ctx.lineTo(sx + 6, sy + 5);
            ctx.stroke();
            drawFxSprite(ctx, 'spark', sx, sy - 14, 18, eff.color, ang, 0.85, true);
          }
          break;
        }

        case 'drain': {
          for (let i = 0; i < 8; i++) {
            const dp = (p - i * 0.07) / 0.52;
            if (dp < 0 || dp > 1) continue;
            const dx = eff.dstX + (eff.srcX - eff.dstX) * dp + Math.sin(dp * 6 + i) * 12;
            const dy = eff.dstY + (eff.srcY - eff.dstY) * dp - Math.sin(dp * Math.PI) * 24;
            drawFxSprite(ctx, 'orb', dx, dy, 22, i % 2 === 0 ? eff.color : eff.accent, 0, 0.95, true);
          }
          break;
        }

        case 'spore': {
          for (let i = 0; i < 9; i++) {
            const ox = Math.sin(eff.seed + i * 1.9) * 34;
            const oy = -26 + p * 54 + Math.cos(i * 2.7) * 14;
            drawFxSprite(
              ctx,
              'orb',
              eff.dstX + ox + Math.sin(p * 6 + i) * 6,
              eff.dstY + oy,
              20 + (i % 3) * 4,
              i % 2 === 0 ? eff.color : eff.accent,
              0,
              0.9,
              true
            );
          }
          break;
        }

        case 'shield': {
          const domeR = 46 + Math.sin(p * Math.PI) * 10;
          drawFxSprite(ctx, 'ring', eff.srcX, eff.srcY - 4, domeR * 2, eff.color, 0, 0.9, true);
          ctx.strokeStyle = eff.accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI) / 3 + p * 0.4;
            const hx = eff.srcX + Math.cos(ang) * domeR * 0.8;
            const hy = eff.srcY - 4 + Math.sin(ang) * domeR * 0.65;
            if (i === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();
          break;
        }
      }

      ctx.restore();
      void w;
      void h;
    };

    const render = (timeMs: number) => {
      rafId = 0;
      const rawDt = Math.min(48, Math.max(4, timeMs - prevTimeMs));
      prevTimeMs = timeMs;
      const dt60 = rawDt / (1000 / 60);
      const vfxPace = 0.52;

      const w = canvas.width;
      const h = canvas.height;
      const nowSec = timeMs / 1000;
      ctx.clearRect(0, 0, w, h);

      drawSideHazards(p1CondRef.current, P1_POS.x * w, P1_POS.y * h, nowSec);
      drawSideHazards(p2CondRef.current, P2_POS.x * w, P2_POS.y * h, nowSec);

      const curField = fieldRef.current;

      if (curField.weather) {
        if (weatherParticlesRef.current.length < 52) {
          for (let i = weatherParticlesRef.current.length; i < 52; i++) {
            weatherParticlesRef.current.push({
              x: Math.random() * w,
              y: Math.random() * h,
              vx:
                curField.weather === 'RainDance'
                  ? -2.8
                  : curField.weather === 'Sandstorm'
                    ? -8.2
                    : curField.weather === 'Hail'
                      ? -1.2
                      : 0.3,
              vy:
                curField.weather === 'RainDance'
                  ? 11.5
                  : curField.weather === 'Sandstorm'
                    ? 1.5
                    : curField.weather === 'Hail'
                      ? 4.4
                      : -0.4,
              len: 8 + Math.random() * 14,
              alpha: 0.28 + Math.random() * 0.45,
            });
          }
        }

        if (curField.weather === 'SunnyDay') {
          const grad = ctx.createRadialGradient(w * 0.85, h * 0.08, 10, w * 0.85, h * 0.08, w * 0.65);
          grad.addColorStop(0, 'rgba(253, 224, 71, 0.28)');
          grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, w, h);
        } else {
          for (const wp of weatherParticlesRef.current) {
            wp.x += wp.vx * dt60 * 0.72;
            wp.y += wp.vy * dt60 * 0.72;
            if (wp.y > h + 20) wp.y = -15;
            if (wp.y < -20) wp.y = h + 15;
            if (wp.x < -20) wp.x = w + 15;
            if (wp.x > w + 20) wp.x = -15;

            ctx.save();
            ctx.globalAlpha = wp.alpha;
            if (curField.weather === 'RainDance') {
              ctx.strokeStyle = '#7dd3fc';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(wp.x, wp.y);
              ctx.lineTo(wp.x + wp.vx * 1.4, wp.y + wp.len);
              ctx.stroke();
            } else if (curField.weather === 'Sandstorm') {
              ctx.fillStyle = '#d6b478';
              ctx.fillRect(wp.x, wp.y, 4, 2);
            } else if (curField.weather === 'Hail') {
              ctx.fillStyle = '#e0f2fe';
              ctx.beginPath();
              ctx.arc(wp.x, wp.y, 2.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
      } else {
        weatherParticlesRef.current = [];
      }

      if (curField.trickRoom) {
        ctx.save();
        ctx.strokeStyle = 'rgba(217, 70, 239, 0.22)';
        ctx.lineWidth = 1;
        const step = 36;
        const shift = (nowSec * 12) % step;
        for (let x = shift; x < w; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        for (let y = shift; y < h; y += step) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (flashRef.current.alpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = flashRef.current.alpha;
        ctx.fillStyle = flashRef.current.color;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        flashRef.current.alpha *= Math.pow(0.86, dt60 * 0.72);
      }

      const nextEffects: TimedEffect[] = [];
      for (const eff of effectsRef.current) {
        eff.age += dt60 * vfxPace;
        if (eff.age <= eff.duration) {
          drawTimedEffect(eff, w, h);
          nextEffects.push(eff);
        }
      }
      effectsRef.current = nextEffects;

      const alive: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx * dt60 * 0.68;
        p.y += p.vy * dt60 * 0.68;
        if (p.gravity) p.vy += p.gravity * dt60 * 0.68;
        if (p.vRot) p.rotation = (p.rotation || 0) + p.vRot * dt60 * 0.68;
        p.alpha -= p.decay * dt60 * 0.62;
        if (p.shape === 'ring') p.size += 5.0 * dt60 * 0.65;
        if (p.alpha <= 0) continue;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        if (p.shape === 'sprite' && p.sprite) {
          drawFxSprite(ctx, p.sprite, p.x, p.y, p.size, p.color, p.rotation || 0, 1, Boolean(p.additive));
        } else if (p.shape === 'ring') {
          drawFxSprite(ctx, 'ring', p.x, p.y, p.size * 2, p.color, 0, 0.9, true);
        } else if (p.shape === 'spark') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 2.4, p.y - p.vy * 2.4);
          ctx.stroke();
        } else if (p.shape === 'bolt') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(p.x - 6, p.y - 9);
          ctx.lineTo(p.x + 3, p.y);
          ctx.lineTo(p.x - 3, p.y + 3);
          ctx.lineTo(p.x + 6, p.y + 10);
          ctx.stroke();
        } else if (p.shape === 'pokeball') {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, Math.PI, 0);
          ctx.fillStyle = '#ef4444';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI);
          ctx.fillStyle = '#f8fafc';
          ctx.fill();
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.moveTo(p.x - p.size, p.y);
          ctx.lineTo(p.x + p.size, p.y);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        alive.push(p);
      }
      particlesRef.current = alive;

      const needsNextFrame =
        !document.hidden &&
        (effectsRef.current.length > 0 ||
          particlesRef.current.length > 0 ||
          flashRef.current.alpha > 0.01 ||
          Boolean(curField.weather) ||
          curField.trickRoom ||
          p1CondRef.current.stealthRock ||
          p2CondRef.current.stealthRock);

      if (needsNextFrame) {
        rafId = requestAnimationFrame(render);
      }
    };

    const scheduleRender = () => {
      if (rafId !== 0 || document.hidden) return;
      prevTimeMs = performance.now();
      rafId = requestAnimationFrame(render);
    };
    scheduleRenderRef.current = scheduleRender;

    const resize = () => {
      const parent = canvas.parentElement;
      if (parent) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
        scheduleRender();
      }
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' && canvas.parentElement
      ? new ResizeObserver(resize)
      : null;
    if (ro && canvas.parentElement) {
      ro.observe(canvas.parentElement);
    } else {
      window.addEventListener('resize', resize);
    }

    const onVisibilityChange = () => {
      if (!document.hidden) scheduleRender();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    scheduleRender();
    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      scheduleRenderRef.current = () => { };
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full z-20" />;
});
