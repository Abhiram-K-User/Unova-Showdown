import { forwardRef, memo, useEffect, useImperativeHandle, useRef } from 'react';
import type { FieldState, PlaybackSpeed, SideConditions } from '../types/battle';
import { resolveMoveVfx, TYPE_VFX_PALETTE, type MoveVfxSpec, type VfxParticleShape } from './VfxRegistry';

export interface ActiveVfxTrigger {
  id: number;
  kind: 'move' | 'hit' | 'boost' | 'status' | 'switch' | 'heal';
  side: 'p1' | 'p2';
  moveId?: string;
  moveType?: string;
  category?: 'Physical' | 'Special' | 'Status';
  isCrit?: boolean;
  isUnboost?: boolean;
  effectiveness?: 'super' | 'resisted' | 'immune';
  status?: string;
}

export interface MoveVfxHandle {
  play: (trigger: ActiveVfxTrigger, onImpact?: () => void) => Promise<void>;
}

interface MoveVfxCanvasProps {
  field: FieldState;
  p1Conditions: SideConditions;
  p2Conditions: SideConditions;
  vfx: ActiveVfxTrigger | null;
  speed?: PlaybackSpeed;
  reducedMotion?: boolean;
}

interface PooledParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  highlight: string;
  additive: boolean;
  shape: VfxParticleShape | 'pokeball' | 'arrow_up' | 'arrow_down' | 'zzz';
  gravity: number;
}

interface ActiveTimedEffect {
  kind: 'move' | 'hit' | 'switch' | 'heal' | 'boost' | 'status';
  spec: MoveVfxSpec | null;
  side: 'p1' | 'p2';
  srcX: number;
  srcY: number;
  dstX: number;
  dstY: number;
  age: number;
  delayRemaining: number;
  duration: number;
  hitStopRemaining: number;
  isCrit: boolean;
  isUnboost: boolean;
  effectiveness?: 'super' | 'resisted' | 'immune';
  status?: string;
  anticipationSpawned: boolean;
  impactSpawned: boolean;
  trailTick: number;
  onImpact?: () => void;
  resolve?: () => void;
}

const MAX_PARTICLES = 160;
const P1_POS = { x: 0.25, y: 0.71 };
const P2_POS = { x: 0.74, y: 0.35 };
const ENERGY_TYPES = new Set(['Fire', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Ghost']);

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function createParticlePool(): PooledParticle[] {
  return Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    drag: 0.98,
    size: 4,
    alpha: 0,
    decay: 0.03,
    color: '#FFFFFF',
    highlight: '#FFFFFF',
    additive: false,
    shape: 'spark',
    gravity: 0,
  }));
}

export const MoveVfxCanvas = memo(
  forwardRef<MoveVfxHandle, MoveVfxCanvasProps>(function MoveVfxCanvas(
    { field, p1Conditions, p2Conditions, vfx, speed = 'normal', reducedMotion = false },
    ref
  ) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const poolRef = useRef<PooledParticle[]>(createParticlePool());
    const effectsRef = useRef<ActiveTimedEffect[]>([]);
    const weatherRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; len: number }>>([]);
    const flashRef = useRef<{ alpha: number; color: string }>({ alpha: 0, color: '#FFFFFF' });
    const lastHitTimeRef = useRef<number>(0);

    const stateRef = useRef({ field, p1Conditions, p2Conditions, speed, reducedMotion });
    const kickRenderRef = useRef<(() => void) | null>(null);
    const enqueueTriggerRef = useRef<(t: ActiveVfxTrigger, onImpact?: () => void) => Promise<void>>(
      () => Promise.resolve()
    );

    useEffect(() => {
      stateRef.current = { field, p1Conditions, p2Conditions, speed, reducedMotion };
      kickRenderRef.current?.();
    }, [field, p1Conditions, p2Conditions, speed, reducedMotion]);

    useEffect(() => {
      if (vfx) {
        void enqueueTriggerRef.current(vfx);
      }
    }, [vfx]);

    useImperativeHandle(
      ref,
      () => ({
        play: (trigger: ActiveVfxTrigger, onImpact?: () => void) =>
          enqueueTriggerRef.current(trigger, onImpact),
      }),
      []
    );

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      let rafId = 0;
      let prevTimeMs = performance.now();

      const spawnParticle = (opts: Partial<PooledParticle> & { x: number; y: number }) => {
        const pool = poolRef.current;
        const decayScale = stateRef.current.speed === 'fast' ? 1.15 : 0.7;
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = pool[i];
          if (!p.active) {
            p.active = true;
            p.x = opts.x;
            p.y = opts.y;
            p.vx = opts.vx ?? 0;
            p.vy = opts.vy ?? 0;
            p.drag = opts.drag ?? 0.97;
            p.size = opts.size ?? 4;
            p.alpha = opts.alpha ?? 1;
            p.decay = (opts.decay ?? 0.032) * decayScale;
            p.color = opts.color ?? '#FFFFFF';
            p.highlight = opts.highlight ?? '#FFFFFF';
            p.additive = Boolean(opts.additive);
            p.shape = opts.shape ?? 'spark';
            p.gravity = opts.gravity ?? 0;
            return;
          }
        }
      };

      const clearPool = () => {
        for (const p of poolRef.current) p.active = false;
      };

      const spawnSecondaryParticles = (eff: ActiveTimedEffect) => {
        if (eff.kind === 'boost') {
          const unboost = eff.isUnboost;
          for (let i = 0; i < 12; i++) {
            spawnParticle({
              x: eff.srcX + Math.round((Math.random() - 0.5) * 48),
              y: eff.srcY + (unboost ? -18 : 16),
              vx: 0,
              vy: unboost ? 1.6 + Math.random() * 0.8 : -1.6 - Math.random() * 0.8,
              drag: 0.99,
              size: 5,
              alpha: 1,
              decay: 0.028,
              color: unboost ? '#F97316' : '#38BDF8',
              highlight: '#FFFFFF',
              additive: !unboost,
              shape: unboost ? 'arrow_down' : 'arrow_up',
            });
          }
        } else if (eff.kind === 'status') {
          const st = eff.status;
          const color =
            st === 'brn'
              ? '#EF4444'
              : st === 'par'
                ? '#FACC15'
                : st === 'psn' || st === 'tox'
                  ? '#A855F7'
                  : st === 'frz'
                    ? '#38BDF8'
                    : '#94A3B8';
          const shape: PooledParticle['shape'] =
            st === 'brn'
              ? 'ember'
              : st === 'par'
                ? 'bolt'
                : st === 'psn' || st === 'tox'
                  ? 'bubble'
                  : st === 'frz'
                    ? 'shard'
                    : 'zzz';

          for (let i = 0; i < 12; i++) {
            const ang = (Math.PI * 2 * i) / 12;
            spawnParticle({
              x: eff.srcX + Math.round(Math.cos(ang) * 16),
              y: eff.srcY + Math.round(Math.sin(ang) * 10),
              vx: Math.cos(ang) * 1.1,
              vy: st === 'slp' ? -1.4 : Math.sin(ang) * 1.1 - 0.7,
              drag: 0.96,
              size: 5,
              alpha: 0.95,
              decay: 0.03,
              color,
              highlight: '#FFFFFF',
              additive: st === 'par' || st === 'brn',
              shape,
            });
          }
        }
      };

      const triggerEffect = (trigger: ActiveVfxTrigger, onImpact?: () => void): Promise<void> => {
        const { speed: curSpeed, reducedMotion: isReduced } = stateRef.current;
        if (curSpeed === 'instant') {
          clearPool();
          effectsRef.current.forEach((e) => {
            e.onImpact?.();
            e.resolve?.();
          });
          effectsRef.current = [];
          flashRef.current.alpha = 0;
          onImpact?.();
          return Promise.resolve();
        }

        const w = canvas.width || 640;
        const h = canvas.height || 360;
        const p1 = { x: Math.round(P1_POS.x * w), y: Math.round(P1_POS.y * h) };
        const p2 = { x: Math.round(P2_POS.x * w), y: Math.round(P2_POS.y * h) };
        const src = trigger.side === 'p1' ? p1 : p2;
        const dst = trigger.side === 'p1' ? p2 : p1;
        const speedScale = curSpeed === 'fast' ? 0.62 : 1.65;

        if (isReduced) {
          if (trigger.kind === 'hit' || trigger.kind === 'move') {
            const pal = TYPE_VFX_PALETTE[trigger.moveType || 'Normal'] || TYPE_VFX_PALETTE.Normal;
            flashRef.current = { alpha: trigger.isCrit ? 0.4 : 0.22, color: pal.highlight };
          }
          onImpact?.();
          return new Promise<void>((resolve) => {
            effectsRef.current.push({
              kind: trigger.kind,
              spec: null,
              side: trigger.side,
              srcX: src.x,
              srcY: src.y,
              dstX: dst.x,
              dstY: dst.y,
              age: 0,
              delayRemaining: 0,
              duration: 160 * speedScale,
              hitStopRemaining: 0,
              isCrit: Boolean(trigger.isCrit),
              isUnboost: Boolean(trigger.isUnboost),
              effectiveness: trigger.effectiveness,
              status: trigger.status,
              anticipationSpawned: true,
              impactSpawned: true,
              trailTick: 0,
              resolve,
            });
            kickRenderRef.current?.();
          });
        }

        return new Promise<void>((resolve) => {
          const now = performance.now();
          const staggerDelay =
            (trigger.kind === 'status' || trigger.kind === 'boost') && now - lastHitTimeRef.current < 320
              ? Math.round(180 * speedScale)
              : 0;

          if (trigger.kind === 'move') {
            const spec = resolveMoveVfx(trigger.moveId, trigger.moveType, trigger.category);
            effectsRef.current.push({
              kind: 'move',
              spec,
              side: trigger.side,
              srcX: src.x,
              srcY: src.y,
              dstX: dst.x,
              dstY: dst.y,
              age: 0,
              delayRemaining: 0,
              duration: Math.round(spec.durationMs * speedScale),
              hitStopRemaining: 0,
              isCrit: false,
              isUnboost: false,
              anticipationSpawned: false,
              impactSpawned: false,
              trailTick: 0,
              onImpact,
              resolve,
            });

            if (spec.archetype === 'area' && spec.variant === 'quake') {
              flashRef.current = { alpha: 0.22, color: spec.palette.highlight };
            }
          } else if (trigger.kind === 'hit') {
            lastHitTimeRef.current = now;
            onImpact?.();
            const target = trigger.side === 'p1' ? p1 : p2;
            const eff = trigger.effectiveness;
            const burstCount = trigger.isCrit ? 24 : eff === 'super' ? 22 : eff === 'resisted' ? 8 : 14;
            const baseColor = trigger.isCrit
              ? '#FDE047'
              : eff === 'super'
                ? '#F97316'
                : eff === 'resisted'
                  ? '#94A3B8'
                  : '#FFFFFF';

            if (eff === 'super' || trigger.isCrit) {
              flashRef.current = { alpha: trigger.isCrit ? 0.48 : 0.34, color: baseColor };
            }

            for (let i = 0; i < burstCount; i++) {
              const ang = (Math.PI * 2 * i) / burstCount + (Math.random() - 0.5) * 0.35;
              const spd = (eff === 'resisted' ? 1.8 : 3.2) + Math.random() * 3.0;
              spawnParticle({
                x: target.x,
                y: target.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                drag: 0.93,
                size: eff === 'resisted' ? 3 : 4 + Math.random() * 3,
                alpha: eff === 'resisted' ? 0.65 : 1,
                decay: 0.036 + Math.random() * 0.014,
                color: baseColor,
                highlight: '#FFFFFF',
                additive: trigger.isCrit || eff === 'super',
                shape: trigger.isCrit || eff === 'super' ? 'star' : 'spark',
              });
            }

            effectsRef.current.push({
              kind: 'hit',
              spec: null,
              side: trigger.side,
              srcX: target.x,
              srcY: target.y,
              dstX: target.x,
              dstY: target.y,
              age: 0,
              delayRemaining: 0,
              duration: Math.round((trigger.isCrit || eff === 'super' ? 380 : 290) * speedScale),
              hitStopRemaining: trigger.isCrit || eff === 'super' ? Math.round(80 * speedScale) : 0,
              isCrit: Boolean(trigger.isCrit),
              isUnboost: false,
              effectiveness: eff,
              anticipationSpawned: true,
              impactSpawned: true,
              trailTick: 0,
              resolve,
            });
          } else if (trigger.kind === 'switch') {
            const target = trigger.side === 'p1' ? p1 : p2;
            const originX = trigger.side === 'p1' ? Math.round(w * 0.08) : Math.round(w * 0.92);
            const originY = trigger.side === 'p1' ? Math.round(h * 0.85) : Math.round(h * 0.22);
            const steps = 16;
            spawnParticle({
              x: originX,
              y: originY,
              vx: (target.x - originX) / steps,
              vy: (target.y - originY) / steps - 3.6,
              drag: 0.99,
              size: 7,
              alpha: 1,
              decay: 0.035,
              color: '#EF4444',
              highlight: '#FFFFFF',
              shape: 'pokeball',
              gravity: 0.44,
            });
            for (let i = 0; i < 14; i++) {
              const ang = (Math.PI * 2 * i) / 14;
              spawnParticle({
                x: target.x,
                y: target.y,
                vx: Math.cos(ang) * 3.0,
                vy: Math.sin(ang) * 2.2,
                drag: 0.94,
                size: 4,
                alpha: 0.95,
                decay: 0.04,
                color: '#FFFFFF',
                highlight: '#BAE6FD',
                additive: true,
                shape: 'spark',
              });
            }
            effectsRef.current.push({
              kind: 'switch',
              spec: null,
              side: trigger.side,
              srcX: originX,
              srcY: originY,
              dstX: target.x,
              dstY: target.y,
              age: 0,
              delayRemaining: 0,
              duration: Math.round(390 * speedScale),
              hitStopRemaining: 0,
              isCrit: false,
              isUnboost: false,
              anticipationSpawned: true,
              impactSpawned: true,
              trailTick: 0,
              resolve,
            });
          } else if (trigger.kind === 'boost' || trigger.kind === 'status') {
            const target = trigger.side === 'p1' ? p1 : p2;
            const eff: ActiveTimedEffect = {
              kind: trigger.kind,
              spec: null,
              side: trigger.side,
              srcX: target.x,
              srcY: target.y,
              dstX: target.x,
              dstY: target.y,
              age: 0,
              delayRemaining: staggerDelay,
              duration: Math.round(380 * speedScale),
              hitStopRemaining: 0,
              isCrit: false,
              isUnboost: Boolean(trigger.isUnboost),
              status: trigger.status,
              anticipationSpawned: staggerDelay > 0,
              impactSpawned: staggerDelay === 0,
              trailTick: 0,
              resolve,
            };
            if (staggerDelay === 0) {
              spawnSecondaryParticles(eff);
            }
            effectsRef.current.push(eff);
          } else if (trigger.kind === 'heal') {
            const target = trigger.side === 'p1' ? p1 : p2;
            for (let i = 0; i < 16; i++) {
              spawnParticle({
                x: target.x + Math.round((Math.random() - 0.5) * 48),
                y: target.y + 18,
                vx: (Math.random() - 0.5) * 0.6,
                vy: -1.4 - Math.random() * 1.4,
                drag: 0.99,
                size: 4 + Math.random() * 2,
                alpha: 1,
                decay: 0.028,
                color: '#4ADE80',
                highlight: '#DCFCE7',
                additive: true,
                shape: 'star',
              });
            }
            effectsRef.current.push({
              kind: 'heal',
              spec: null,
              side: trigger.side,
              srcX: target.x,
              srcY: target.y,
              dstX: target.x,
              dstY: target.y,
              age: 0,
              delayRemaining: 0,
              duration: Math.round(380 * speedScale),
              hitStopRemaining: 0,
              isCrit: false,
              isUnboost: false,
              anticipationSpawned: true,
              impactSpawned: true,
              trailTick: 0,
              resolve,
            });
          } else {
            resolve();
          }

          kickRenderRef.current?.();
        });
      };

      enqueueTriggerRef.current = triggerEffect;

      const drawParticleShape = (p: PooledParticle) => {
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        const sz = Math.max(2, Math.round(p.size));
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha));
        ctx.globalCompositeOperation = p.additive ? 'lighter' : 'source-over';

        switch (p.shape) {
          case 'ember':
          case 'wisp':
          case 'ribbon':
          case 'gust':
          case 'spark':
            ctx.fillStyle = p.color;
            ctx.fillRect(px - (sz >> 1), py - (sz >> 1), sz, sz);
            ctx.fillStyle = p.highlight;
            ctx.fillRect(px, py, Math.max(1, sz >> 1), Math.max(1, sz >> 1));
            break;

          case 'droplet':
          case 'bubble':
            ctx.fillStyle = p.color;
            ctx.fillRect(px - (sz >> 1), py - (sz >> 1), sz, sz);
            ctx.fillStyle = p.highlight;
            ctx.fillRect(px - (sz >> 1), py - (sz >> 1), 2, 2);
            break;

          case 'debris':
          case 'rock':
            ctx.fillStyle = p.color;
            ctx.fillRect(px - sz, py - (sz >> 1), sz * 2, sz + 2);
            ctx.fillStyle = p.highlight;
            ctx.fillRect(px - sz, py - (sz >> 1), sz, 2);
            break;

          case 'shard':
          case 'leaf':
            ctx.fillStyle = p.color;
            ctx.fillRect(px - 2, py - sz, 4, sz * 2);
            ctx.fillStyle = p.highlight;
            ctx.fillRect(px - 1, py - sz + 1, 2, sz);
            break;

          case 'bolt':
            ctx.fillStyle = p.color;
            ctx.fillRect(px - 2, py - 5, 4, 4);
            ctx.fillRect(px, py - 1, 4, 4);
            ctx.fillStyle = p.highlight;
            ctx.fillRect(px - 1, py - 4, 2, 2);
            break;

          case 'star':
          case 'glint':
            ctx.fillStyle = p.color;
            ctx.fillRect(px - sz, py - 1, sz * 2 + 1, 3);
            ctx.fillRect(px - 1, py - sz, 3, sz * 2 + 1);
            ctx.fillStyle = p.highlight;
            ctx.fillRect(px - 1, py - 1, 3, 3);
            break;

          case 'slash':
            ctx.fillStyle = p.color;
            for (let k = -sz; k <= sz; k += 2) {
              ctx.fillRect(px + k, py + k, 3, 2);
            }
            ctx.fillStyle = p.highlight;
            ctx.fillRect(px - 1, py - 1, 3, 3);
            break;

          case 'ring':
          case 'pulse':
            ctx.strokeStyle = p.color;
            ctx.lineWidth = 2;
            ctx.strokeRect(px - sz, py - sz, sz * 2, sz * 2);
            break;

          case 'arrow_up':
            ctx.fillStyle = p.color;
            ctx.fillRect(px - 1, py - 4, 3, 8);
            ctx.fillRect(px - 3, py - 2, 7, 2);
            ctx.fillStyle = p.highlight;
            ctx.fillRect(px, py - 5, 1, 2);
            break;

          case 'arrow_down':
            ctx.fillStyle = p.color;
            ctx.fillRect(px - 1, py - 4, 3, 8);
            ctx.fillRect(px - 3, py, 7, 2);
            ctx.fillStyle = p.highlight;
            ctx.fillRect(px, py + 3, 1, 2);
            break;

          case 'zzz':
            ctx.fillStyle = p.color;
            ctx.fillRect(px - 3, py - 3, 6, 2);
            ctx.fillRect(px - 1, py - 1, 2, 2);
            ctx.fillRect(px - 3, py + 1, 6, 2);
            break;

          case 'pokeball':
            ctx.fillStyle = '#EF4444';
            ctx.fillRect(px - 5, py - 5, 10, 5);
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(px - 5, py, 10, 5);
            ctx.fillStyle = '#0F172A';
            ctx.fillRect(px - 5, py - 1, 10, 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(px - 1, py - 1, 2, 2);
            break;
        }
      };

      const renderMoveEffect = (eff: ActiveTimedEffect, w: number, h: number) => {
        const spec = eff.spec;
        if (!spec) return;

        const p = Math.min(1, eff.age / Math.max(1, eff.duration));
        const pal = spec.palette;
        const isEnergy = ENERGY_TYPES.has(
          pal.shape === 'bolt'
            ? 'Electric'
            : pal.shape === 'ember'
              ? 'Fire'
              : pal.shape === 'ribbon'
                ? 'Dragon'
                : pal.shape === 'ring'
                  ? 'Psychic'
                  : pal.shape === 'wisp'
                    ? 'Ghost'
                    : pal.shape === 'shard'
                      ? 'Ice'
                      : ''
        );

        ctx.save();
        ctx.globalAlpha = p < 0.84 ? 1 : Math.max(0, (1 - p) / 0.16);
        if (isEnergy || spec.archetype === 'beam' || spec.variant === 'bolt') {
          ctx.globalCompositeOperation = 'lighter';
        }

        // BEAT 1: Anticipation (p < 0.25) — inward charge sparks + shrinking gather ring
        if (p < 0.25) {
          const ant = easeOutCubic(p / 0.25);
          if (!eff.anticipationSpawned) {
            eff.anticipationSpawned = true;
            for (let i = 0; i < 8; i++) {
              const ang = (Math.PI * 2 * i) / 8;
              spawnParticle({
                x: eff.srcX + Math.round(Math.cos(ang) * 28),
                y: eff.srcY + Math.round(Math.sin(ang) * 20),
                vx: -Math.cos(ang) * 1.9,
                vy: -Math.sin(ang) * 1.4,
                drag: 0.96,
                size: 4,
                alpha: 0.9,
                decay: 0.06,
                color: pal.primary,
                highlight: pal.highlight,
                additive: true,
                shape: pal.shape,
              });
            }
          }
          const r = Math.round(24 * (1 - ant) + 6);
          ctx.strokeStyle = pal.highlight;
          ctx.lineWidth = 2;
          ctx.strokeRect(eff.srcX - r, eff.srcY - Math.round(r * 0.7), r * 2, Math.round(r * 1.4));
          ctx.restore();
          return;
        }

        // BEAT 2 & 3: Action -> Impact (normalized actionP 0..1 from 0.25..1.0)
        const actionP = easeOutCubic((p - 0.25) / 0.75);

        if (spec.archetype === 'projectile') {
          if (spec.variant === 'bolt') {
            const segs = 9;
            ctx.strokeStyle = pal.secondary;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(eff.srcX, eff.srcY);
            for (let i = 1; i <= segs; i++) {
              const t = (i / segs) * Math.min(1, actionP * 1.3);
              const bx = Math.round(eff.srcX + (eff.dstX - eff.srcX) * t);
              const by = Math.round(eff.srcY + (eff.dstY - eff.srcY) * t + Math.sin(i * 4 + eff.age * 0.04) * 14);
              ctx.lineTo(bx, by);
            }
            ctx.stroke();

            ctx.strokeStyle = pal.highlight;
            ctx.lineWidth = 2;
            ctx.stroke();

            const boltReach = Math.round(eff.dstY * Math.min(1, actionP * 1.6));
            ctx.fillStyle = pal.primary;
            ctx.fillRect(eff.dstX - 4, 0, 8, boltReach);
            ctx.fillStyle = pal.highlight;
            ctx.fillRect(eff.dstX - 1, 0, 2, boltReach);
          } else if (spec.variant === 'ribbon') {
            // Twin intertwining dragon flame ribbons from attacker -> target
            const segs = 12;
            for (const phase of [1, -1]) {
              ctx.strokeStyle = phase > 0 ? pal.primary : pal.secondary;
              ctx.lineWidth = 5;
              ctx.beginPath();
              ctx.moveTo(eff.srcX, eff.srcY);
              for (let i = 1; i <= segs; i++) {
                const t = (i / segs) * Math.min(1, actionP * 1.25);
                const wave = Math.sin(t * Math.PI * 3 + eff.age * 0.025) * 18 * phase * (1 - t * 0.4);
                const rx = Math.round(eff.srcX + (eff.dstX - eff.srcX) * t);
                const ry = Math.round(eff.srcY + (eff.dstY - eff.srcY) * t + wave);
                ctx.lineTo(rx, ry);
              }
              ctx.stroke();
              ctx.strokeStyle = pal.highlight;
              ctx.lineWidth = 2;
              ctx.stroke();
            }
          } else if (spec.variant === 'rings' || spec.variant === 'sonic') {
            // Expanding concentric distortion / sonic rings traveling attacker -> target
            for (let ring = 0; ring < 4; ring++) {
              const rt = Math.max(0, Math.min(1, actionP * 1.2 - ring * 0.14));
              if (rt <= 0) continue;
              const rx = Math.round(eff.srcX + (eff.dstX - eff.srcX) * rt);
              const ry = Math.round(eff.srcY + (eff.dstY - eff.srcY) * rt);
              const radius = Math.round(8 + ring * 5 + Math.sin(rt * Math.PI) * 8);
              ctx.strokeStyle = ring % 2 === 0 ? pal.primary : pal.highlight;
              ctx.lineWidth = spec.variant === 'sonic' ? 3 : 2;
              ctx.beginPath();
              ctx.ellipse(rx, ry, radius, Math.round(radius * 0.72), 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          } else if (spec.variant === 'wisps' || spec.variant === 'bubbles') {
            // Orbiting spectral wisps or rising toxic bubbles converging on target
            const count = 6;
            for (let i = 0; i < count; i++) {
              const subT = Math.max(0, Math.min(1, actionP * 1.25 - i * 0.05));
              const ang = (Math.PI * 2 * i) / count + eff.age * 0.015;
              const spread = (1 - subT) * 26;
              const wx = Math.round(eff.srcX + (eff.dstX - eff.srcX) * subT + Math.cos(ang) * spread);
              const wy = Math.round(eff.srcY + (eff.dstY - eff.srcY) * subT + Math.sin(ang) * spread * 0.65);
              ctx.fillStyle = i % 2 === 0 ? pal.primary : pal.secondary;
              ctx.fillRect(wx - 5, wy - 5, 10, 10);
              ctx.fillStyle = pal.highlight;
              ctx.fillRect(wx - 2, wy - 2, 4, 4);
            }
          } else if (spec.variant === 'boulders') {
            // Tumbling angular stone shards dropping onto target
            for (let i = 0; i < 4; i++) {
              const dropP = Math.max(0, Math.min(1, actionP * 1.4 - i * 0.12));
              const bx = Math.round(eff.dstX + (i - 1.5) * 14);
              const by = Math.round((eff.dstY - 76) * (1 - dropP) + eff.dstY * dropP);
              ctx.fillStyle = pal.secondary;
              ctx.fillRect(bx - 7, by - 6, 14, 12);
              ctx.fillStyle = pal.primary;
              ctx.fillRect(bx - 5, by - 5, 10, 8);
              ctx.fillStyle = pal.highlight;
              ctx.fillRect(bx - 4, by - 4, 4, 3);
            }
          } else {
            const t = Math.min(1, actionP * 1.15);
            const arcLift = Math.sin(t * Math.PI) * 36;
            const curX = Math.round(eff.srcX + (eff.dstX - eff.srcX) * t);
            const curY = Math.round(eff.srcY + (eff.dstY - eff.srcY) * t - arcLift);

            // Motion trail particles along flight path
            if (eff.age - eff.trailTick > 28) {
              eff.trailTick = eff.age;
              spawnParticle({
                x: curX + Math.round((Math.random() - 0.5) * 6),
                y: curY + Math.round((Math.random() - 0.5) * 6),
                vx: (Math.random() - 0.5) * 0.6,
                vy: -0.4 - Math.random() * 0.5,
                drag: 0.94,
                size: 3 + Math.random() * 3,
                alpha: 0.85,
                decay: 0.055,
                color: pal.primary,
                highlight: pal.highlight,
                additive: true,
                shape: pal.shape,
              });
            }

            if (spec.variant === 'stream') {
              for (let k = 0; k < 5; k++) {
                const subT = Math.max(0, t - k * 0.11);
                const sx = Math.round(eff.srcX + (eff.dstX - eff.srcX) * subT);
                const sy = Math.round(eff.srcY + (eff.dstY - eff.srcY) * subT - Math.sin(subT * Math.PI) * 18);
                const r = 11 - k;
                ctx.fillStyle = pal.secondary;
                ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
                ctx.fillStyle = pal.primary;
                ctx.fillRect(sx - (r >> 1), sy - (r >> 1), r, r);
                ctx.fillStyle = pal.highlight;
                ctx.fillRect(sx - 3, sy - 3, 6, 6);
              }
            } else {
              ctx.fillStyle = pal.secondary;
              ctx.fillRect(curX - 10, curY - 10, 20, 20);
              ctx.fillStyle = pal.primary;
              ctx.fillRect(curX - 7, curY - 7, 14, 14);
              ctx.fillStyle = pal.highlight;
              ctx.fillRect(curX - 3, curY - 3, 6, 6);
            }
          }

          if (actionP > 0.6 && !eff.impactSpawned) {
            eff.impactSpawned = true;
            eff.onImpact?.();
            for (let i = 0; i < Math.min(20, spec.particleCount); i++) {
              const ang = (Math.PI * 2 * i) / 20;
              spawnParticle({
                x: eff.dstX,
                y: eff.dstY,
                vx: Math.cos(ang) * (2.2 + Math.random() * 2.4),
                vy: Math.sin(ang) * (2.2 + Math.random() * 2.4),
                drag: 0.93,
                size: 4 + Math.random() * 3,
                alpha: 1,
                decay: 0.04,
                color: pal.primary,
                highlight: pal.highlight,
                additive: true,
                shape: pal.shape,
              });
            }
          }
        } else if (spec.archetype === 'beam') {
          const reach = Math.min(1, actionP * 1.5);
          const ex = Math.round(eff.srcX + (eff.dstX - eff.srcX) * reach);
          const ey = Math.round(eff.srcY + (eff.dstY - eff.srcY) * reach);
          const flicker = 1 + Math.sin(eff.age * 0.09) * 3;

          ctx.strokeStyle = pal.secondary;
          ctx.lineWidth = 14 + flicker;
          ctx.beginPath();
          ctx.moveTo(eff.srcX, eff.srcY);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          ctx.strokeStyle = pal.primary;
          ctx.lineWidth = 8 + flicker * 0.5;
          ctx.stroke();

          ctx.strokeStyle = pal.highlight;
          ctx.lineWidth = 3;
          ctx.stroke();

          if (reach >= 0.95 && !eff.impactSpawned) {
            eff.impactSpawned = true;
            eff.onImpact?.();
            for (let i = 0; i < 14; i++) {
              const ang = (Math.PI * 2 * i) / 14;
              spawnParticle({
                x: eff.dstX,
                y: eff.dstY,
                vx: Math.cos(ang) * 2.8,
                vy: Math.sin(ang) * 2.8,
                drag: 0.93,
                size: 4,
                alpha: 1,
                decay: 0.04,
                color: pal.primary,
                highlight: pal.highlight,
                additive: true,
                shape: pal.shape,
              });
            }
          }
        } else if (spec.archetype === 'contact') {
          if (!eff.impactSpawned && actionP > 0.45) {
            eff.impactSpawned = true;
            eff.onImpact?.();
          }
          if (spec.variant === 'slash') {
            ctx.fillStyle = pal.primary;
            for (let k = -18; k <= 18; k += 2) {
              ctx.fillRect(eff.dstX + k, eff.dstY + k, 4, 3);
            }
            ctx.fillStyle = pal.highlight;
            ctx.fillRect(eff.dstX - 4, eff.dstY - 4, 8, 8);
          } else if (spec.variant === 'metallic') {
            // Gleaming steel cross-flash + metallic glints
            const span = Math.round(22 * Math.sin(actionP * Math.PI));
            ctx.fillStyle = pal.highlight;
            ctx.fillRect(eff.dstX - span, eff.dstY - 2, span * 2, 4);
            ctx.fillRect(eff.dstX - 2, eff.dstY - span, 4, span * 2);
            ctx.fillStyle = pal.primary;
            ctx.fillRect(eff.dstX - 8, eff.dstY - 8, 16, 16);
          } else {
            const boxR = Math.round(12 + Math.sin(actionP * Math.PI * 3) * 14);
            ctx.strokeStyle = pal.highlight;
            ctx.lineWidth = 3;
            ctx.strokeRect(eff.dstX - boxR, eff.dstY - boxR, boxR * 2, boxR * 2);
            if (eff.age - eff.trailTick > 65) {
              eff.trailTick = eff.age;
              const ox = Math.round((Math.random() - 0.5) * 30);
              const oy = Math.round((Math.random() - 0.5) * 24);
              for (let i = 0; i < 6; i++) {
                const ang = (Math.PI * 2 * i) / 6;
                spawnParticle({
                  x: eff.dstX + ox,
                  y: eff.dstY + oy,
                  vx: Math.cos(ang) * 3.2,
                  vy: Math.sin(ang) * 3.2,
                  drag: 0.92,
                  size: 5,
                  alpha: 1,
                  decay: 0.055,
                  color: pal.primary,
                  highlight: pal.highlight,
                  shape: 'star',
                });
              }
            }
          }
        } else if (spec.archetype === 'area') {
          if (spec.variant === 'wave') {
            if (!eff.impactSpawned && actionP > 0.5) {
              eff.impactSpawned = true;
              eff.onImpact?.();
            }
            const waveX = Math.round(w * (-0.1 + actionP * 1.2));
            const waveTop = Math.round(h * 0.42);
            const waveH = Math.round(h * 0.58);
            ctx.fillStyle = pal.secondary;
            ctx.globalAlpha = 0.6;
            ctx.fillRect(waveX - 75, waveTop, 110, waveH);
            ctx.fillStyle = pal.primary;
            ctx.globalAlpha = 0.78;
            ctx.fillRect(waveX - 40, waveTop - 10, 62, waveH + 10);
            ctx.fillStyle = pal.highlight;
            ctx.fillRect(waveX - 14, waveTop - 16, 18, 22);
            if (Math.random() < 0.6) {
              spawnParticle({
                x: waveX + 8,
                y: waveTop + Math.round(Math.random() * 45),
                vx: 2 + Math.random() * 2,
                vy: -2.2 + Math.random(),
                drag: 0.96,
                size: 4,
                alpha: 0.9,
                decay: 0.04,
                color: pal.highlight,
                highlight: '#FFFFFF',
                shape: 'droplet',
                gravity: 0.25,
              });
            }
          } else if (spec.variant === 'quake' || spec.variant === 'boulders') {
            const crackY = Math.round(h * 0.74);
            ctx.fillStyle = pal.secondary;
            ctx.fillRect(0, crackY, Math.round(w * actionP), 6);
            ctx.fillStyle = pal.highlight;
            ctx.fillRect(0, crackY + 1, Math.round(w * actionP), 2);
            if (!eff.impactSpawned) {
              eff.impactSpawned = true;
              eff.onImpact?.();
              for (let i = 0; i < 18; i++) {
                spawnParticle({
                  x: Math.round((w * (i + 1)) / 19),
                  y: crackY,
                  vx: (Math.random() - 0.5) * 1.6,
                  vy: -3.5 - Math.random() * 2.8,
                  drag: 0.98,
                  size: 5,
                  alpha: 1,
                  decay: 0.032,
                  color: pal.primary,
                  highlight: pal.highlight,
                  shape: 'rock',
                  gravity: 0.34,
                });
              }
            }
          } else if (spec.variant === 'blizzard' || spec.variant === 'cyclone') {
            // Sweeping diagonal storm or whirling wind/leaf funnel across field
            if (!eff.impactSpawned && actionP > 0.45) {
              eff.impactSpawned = true;
              eff.onImpact?.();
            }
            for (let i = 0; i < 4; i++) {
              const cy = Math.round(eff.dstY + 20 - actionP * 44 - i * 8);
              const rx = Math.round(28 + i * 10);
              ctx.strokeStyle = i % 2 === 0 ? pal.primary : pal.highlight;
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.ellipse(eff.dstX, cy, rx, 9, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            if (eff.age - eff.trailTick > 35) {
              eff.trailTick = eff.age;
              spawnParticle({
                x: Math.round(Math.random() * w),
                y: Math.round(Math.random() * h * 0.6),
                vx: spec.variant === 'blizzard' ? -4.5 : 3.2,
                vy: spec.variant === 'blizzard' ? 3.2 : -1.5,
                drag: 0.97,
                size: 5,
                alpha: 0.95,
                decay: 0.038,
                color: pal.primary,
                highlight: pal.highlight,
                additive: spec.variant === 'blizzard',
                shape: pal.shape,
              });
            }
          } else {
            if (!eff.impactSpawned && actionP > 0.45) {
              eff.impactSpawned = true;
              eff.onImpact?.();
            }
            const r = Math.round(24 + actionP * w * 0.55);
            ctx.strokeStyle = pal.primary;
            ctx.lineWidth = 4;
            ctx.strokeRect(eff.srcX - r, eff.srcY - Math.round(r * 0.65), r * 2, Math.round(r * 1.3));
          }
        } else if (spec.archetype === 'status') {
          if (!eff.impactSpawned && actionP > 0.2) {
            eff.impactSpawned = true;
            eff.onImpact?.();
          }
          // Aura wrapping the sprite: soft vertical glow column + rising concentric ellipses
          ctx.globalCompositeOperation = 'lighter';
          const auraAlpha = Math.sin(actionP * Math.PI);
          ctx.fillStyle = pal.primary;
          ctx.globalAlpha = auraAlpha * 0.22;
          ctx.fillRect(eff.srcX - 24, eff.srcY - 46, 48, 76);

          ctx.globalAlpha = auraAlpha * 0.85;
          ctx.strokeStyle = pal.highlight;
          ctx.lineWidth = 2;
          for (let ring = 0; ring < 3; ring++) {
            const rp = (actionP + ring * 0.28) % 1;
            const ry = Math.round(eff.srcY + 24 - rp * 64);
            ctx.beginPath();
            ctx.ellipse(eff.srcX, ry, 28 - rp * 6, 8, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          if (spec.variant === 'blades') {
            for (let i = 0; i < 4; i++) {
              const ang = actionP * Math.PI * 3 + (i * Math.PI) / 2;
              const bx = Math.round(eff.srcX + Math.cos(ang) * 28);
              const by = Math.round(eff.srcY + Math.sin(ang) * 14 - actionP * 18);
              ctx.fillStyle = '#CBD5E1';
              ctx.fillRect(bx - 2, by - 10, 4, 16);
              ctx.fillStyle = '#F8FAFC';
              ctx.fillRect(bx - 1, by - 12, 2, 10);
            }
          }
        }

        ctx.restore();
      };

      const renderFrame = (timeMs: number) => {
        rafId = 0;
        const rawDt = Math.min(48, Math.max(4, timeMs - prevTimeMs));
        prevTimeMs = timeMs;
        const dt60 = rawDt / (1000 / 60);

        const { field: curField, p1Conditions: p1C, p2Conditions: p2C, reducedMotion: isReduced } = stateRef.current;
        const w = canvas.width;
        const h = canvas.height;

        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, w, h);

        // Persistent Side Hazards
        const drawHazards = (cond: SideConditions, cx: number, cy: number) => {
          if (cond.stealthRock) {
            const sec = timeMs * 0.0015;
            for (let i = 0; i < 4; i++) {
              const ang = sec + (i * Math.PI) / 2;
              const rx = Math.round(cx + Math.cos(ang) * 52);
              const ry = Math.round(cy + 6 + Math.sin(ang) * 11);
              ctx.fillStyle = '#B45309';
              ctx.fillRect(rx - 4, ry - 4, 8, 8);
              ctx.fillStyle = '#FDE68A';
              ctx.fillRect(rx - 2, ry - 2, 3, 3);
            }
          }
          if (cond.spikes > 0) {
            const n = cond.spikes * 2 + 1;
            for (let i = 0; i < n; i++) {
              const sx = Math.round(cx - 38 + (i * 76) / Math.max(1, n - 1));
              const sy = Math.round(cy + 20 + (i % 2) * 4);
              ctx.fillStyle = '#94A3B8';
              ctx.fillRect(sx - 3, sy - 4, 6, 4);
              ctx.fillStyle = '#E2E8F0';
              ctx.fillRect(sx - 1, sy - 7, 2, 4);
            }
          }
          if (cond.toxicSpikes > 0) {
            const n = cond.toxicSpikes * 2 + 1;
            for (let i = 0; i < n; i++) {
              const sx = Math.round(cx - 32 + (i * 64) / Math.max(1, n - 1));
              const sy = Math.round(cy + 24 - (i % 2) * 3);
              ctx.fillStyle = '#9333EA';
              ctx.fillRect(sx - 3, sy - 4, 6, 4);
              ctx.fillStyle = '#E9D5FF';
              ctx.fillRect(sx - 1, sy - 7, 2, 4);
            }
          }
        };

        drawHazards(p1C, Math.round(P1_POS.x * w), Math.round(P1_POS.y * h));
        drawHazards(p2C, Math.round(P2_POS.x * w), Math.round(P2_POS.y * h));

        // Weather Particles
        if (curField.weather && curField.weather !== 'SunnyDay' && !isReduced) {
          const wPool = weatherRef.current;
          while (wPool.length < 40) {
            wPool.push({
              x: Math.random() * w,
              y: Math.random() * h,
              vx: curField.weather === 'RainDance' ? -2.4 : curField.weather === 'Sandstorm' ? -7.2 : -1.0,
              vy: curField.weather === 'RainDance' ? 10.5 : curField.weather === 'Sandstorm' ? 1.4 : 4.2,
              len: 6 + Math.random() * 8,
            });
          }
          ctx.fillStyle =
            curField.weather === 'RainDance'
              ? 'rgba(186, 230, 253, 0.55)'
              : curField.weather === 'Sandstorm'
                ? 'rgba(217, 160, 91, 0.55)'
                : 'rgba(224, 242, 254, 0.72)';
          for (const wp of wPool) {
            wp.x = (wp.x + wp.vx * dt60 + w) % w;
            wp.y = (wp.y + wp.vy * dt60 + h) % h;
            const ix = Math.round(wp.x);
            const iy = Math.round(wp.y);
            if (curField.weather === 'RainDance') ctx.fillRect(ix, iy, 1, Math.round(wp.len));
            else ctx.fillRect(ix, iy, 3, 3);
          }
        } else if (weatherRef.current.length > 0) {
          weatherRef.current = [];
        }

        // Timed Effects (supports hit-stop freeze + secondary beat stagger delay)
        const nextEffects: ActiveTimedEffect[] = [];
        for (const eff of effectsRef.current) {
          if (eff.delayRemaining > 0) {
            eff.delayRemaining -= rawDt;
            if (eff.delayRemaining <= 0 && !eff.impactSpawned) {
              eff.impactSpawned = true;
              spawnSecondaryParticles(eff);
            }
            nextEffects.push(eff);
            continue;
          }
          if (eff.hitStopRemaining > 0) {
            eff.hitStopRemaining -= rawDt;
            renderMoveEffect(eff, w, h);
            nextEffects.push(eff);
            continue;
          }
          eff.age += rawDt;
          if (eff.age < eff.duration) {
            renderMoveEffect(eff, w, h);
            nextEffects.push(eff);
          } else {
            if (!eff.impactSpawned) {
              eff.impactSpawned = true;
              eff.onImpact?.();
            }
            eff.resolve?.();
          }
        }
        effectsRef.current = nextEffects;

        // Object-Pooled Particles with drag & gravity
        const pool = poolRef.current;
        let hasActiveParticle = false;
        ctx.save();
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = pool[i];
          if (!p.active) continue;
          const dragMul = Math.pow(p.drag, dt60);
          p.vx *= dragMul;
          p.vy = p.vy * dragMul + p.gravity * dt60;
          p.x += p.vx * dt60;
          p.y += p.vy * dt60;
          p.alpha -= p.decay * dt60;
          if (p.alpha <= 0) {
            p.active = false;
            continue;
          }
          hasActiveParticle = true;
          drawParticleShape(p);
        }
        ctx.restore();

        // Screen Impact Flash
        if (flashRef.current.alpha > 0.01) {
          ctx.save();
          ctx.globalAlpha = flashRef.current.alpha;
          ctx.fillStyle = flashRef.current.color;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
          flashRef.current.alpha *= Math.pow(0.84, dt60);
        } else {
          flashRef.current.alpha = 0;
        }

        const needsNextFrame =
          !document.hidden &&
          (effectsRef.current.length > 0 ||
            hasActiveParticle ||
            flashRef.current.alpha > 0.01 ||
            (Boolean(curField.weather) && curField.weather !== 'SunnyDay' && !isReduced) ||
            p1C.stealthRock ||
            p2C.stealthRock);

        if (needsNextFrame) {
          rafId = requestAnimationFrame(renderFrame);
        }
      };

      const kick = () => {
        if (rafId !== 0 || document.hidden) return;
        prevTimeMs = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      };
      kickRenderRef.current = kick;

      const resize = () => {
        const parent = canvas.parentElement;
        if (parent) {
          canvas.width = parent.clientWidth;
          canvas.height = parent.clientHeight;
          kick();
        }
      };
      resize();

      const ro =
        typeof ResizeObserver !== 'undefined' && canvas.parentElement ? new ResizeObserver(resize) : null;
      if (ro && canvas.parentElement) ro.observe(canvas.parentElement);
      else window.addEventListener('resize', resize);

      const onVisibilityChange = () => {
        if (document.hidden && rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        } else if (!document.hidden) {
          kick();
        }
      };
      document.addEventListener('visibilitychange', onVisibilityChange);

      kick();
      return () => {
        if (rafId !== 0) cancelAnimationFrame(rafId);
        kickRenderRef.current = null;
        document.removeEventListener('visibilitychange', onVisibilityChange);
        if (ro) ro.disconnect();
        else window.removeEventListener('resize', resize);
        for (const eff of effectsRef.current) eff.resolve?.();
        effectsRef.current = [];
      };
    }, []);

    return <canvas ref={canvasRef} className="pixelated pointer-events-none absolute inset-0 h-full w-full z-20" />;
  })
);
