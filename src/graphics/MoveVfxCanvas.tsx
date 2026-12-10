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
  play: (trigger: ActiveVfxTrigger) => Promise<void>;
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
  size: number;
  alpha: number;
  decay: number;
  color: string;
  highlight: string;
  shape: VfxParticleShape | 'pokeball' | 'arrow_up' | 'arrow_down' | 'zzz';
  gravity: number;
  age: number;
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
  duration: number;
  hitStopRemaining: number;
  isCrit: boolean;
  isUnboost: boolean;
  effectiveness?: 'super' | 'resisted' | 'immune';
  status?: string;
  impactSpawned: boolean;
  resolve?: () => void;
}

const MAX_PARTICLES = 160;
const P1_POS = { x: 0.25, y: 0.72 };
const P2_POS = { x: 0.74, y: 0.37 };

function createParticlePool(): PooledParticle[] {
  return Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 4,
    alpha: 0,
    decay: 0.03,
    color: '#FFFFFF',
    highlight: '#FFFFFF',
    shape: 'spark',
    gravity: 0,
    age: 0,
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

    const stateRef = useRef({ field, p1Conditions, p2Conditions, speed, reducedMotion });
    const kickRenderRef = useRef<(() => void) | null>(null);
    const enqueueTriggerRef = useRef<(t: ActiveVfxTrigger) => Promise<void>>(() => Promise.resolve());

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
        play: (trigger: ActiveVfxTrigger) => enqueueTriggerRef.current(trigger),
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
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = pool[i];
          if (!p.active) {
            p.active = true;
            p.x = opts.x;
            p.y = opts.y;
            p.vx = opts.vx ?? 0;
            p.vy = opts.vy ?? 0;
            p.size = opts.size ?? 4;
            p.alpha = opts.alpha ?? 1;
            p.decay = opts.decay ?? 0.035;
            p.color = opts.color ?? '#FFFFFF';
            p.highlight = opts.highlight ?? '#FFFFFF';
            p.shape = opts.shape ?? 'spark';
            p.gravity = opts.gravity ?? 0;
            p.age = 0;
            return;
          }
        }
      };

      const clearPool = () => {
        for (const p of poolRef.current) p.active = false;
      };

      const triggerEffect = (trigger: ActiveVfxTrigger): Promise<void> => {
        const { speed: curSpeed, reducedMotion: isReduced } = stateRef.current;
        if (curSpeed === 'instant') {
          clearPool();
          effectsRef.current.forEach((e) => e.resolve?.());
          effectsRef.current = [];
          flashRef.current.alpha = 0;
          return Promise.resolve();
        }

        const w = canvas.width || 640;
        const h = canvas.height || 360;
        const p1 = { x: Math.round(P1_POS.x * w), y: Math.round(P1_POS.y * h) };
        const p2 = { x: Math.round(P2_POS.x * w), y: Math.round(P2_POS.y * h) };
        const src = trigger.side === 'p1' ? p1 : p2;
        const dst = trigger.side === 'p1' ? p2 : p1;
        const speedScale = curSpeed === 'fast' ? 0.52 : 1.0;

        if (isReduced) {
          // Reduced motion: brief clean flash only, resolve cleanly
          if (trigger.kind === 'hit' || trigger.kind === 'move') {
            const pal = TYPE_VFX_PALETTE[trigger.moveType || 'Normal'] || TYPE_VFX_PALETTE.Normal;
            flashRef.current = { alpha: trigger.isCrit ? 0.45 : 0.25, color: pal.highlight };
          }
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
              duration: 180 * speedScale,
              hitStopRemaining: 0,
              isCrit: Boolean(trigger.isCrit),
              isUnboost: Boolean(trigger.isUnboost),
              effectiveness: trigger.effectiveness,
              status: trigger.status,
              impactSpawned: true,
              resolve,
            });
            kickRenderRef.current?.();
          });
        }

        return new Promise<void>((resolve) => {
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
              duration: Math.round(spec.durationMs * speedScale),
              hitStopRemaining: 0,
              isCrit: false,
              isUnboost: false,
              impactSpawned: false,
              resolve,
            });

            if (spec.archetype === 'area' && spec.variant === 'quake') {
              flashRef.current = { alpha: 0.28, color: spec.palette.highlight };
            }
          } else if (trigger.kind === 'hit') {
            const target = trigger.side === 'p1' ? p1 : p2;
            const eff = trigger.effectiveness;
            const burstCount = trigger.isCrit ? 22 : eff === 'super' ? 20 : eff === 'resisted' ? 8 : 14;
            const baseColor = trigger.isCrit
              ? '#FEF08A'
              : eff === 'super'
                ? '#F97316'
                : eff === 'resisted'
                  ? '#94A3B8'
                  : '#FFFFFF';

            if (eff === 'super' || trigger.isCrit) {
              flashRef.current = { alpha: trigger.isCrit ? 0.5 : 0.35, color: baseColor };
            }

            for (let i = 0; i < burstCount; i++) {
              const ang = (Math.PI * 2 * i) / burstCount + (Math.random() - 0.5) * 0.35;
              const spd = (eff === 'resisted' ? 1.8 : 3.4) + Math.random() * 2.5;
              spawnParticle({
                x: target.x,
                y: target.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                size: eff === 'resisted' ? 3 : 5,
                alpha: eff === 'resisted' ? 0.7 : 1,
                decay: 0.045,
                color: baseColor,
                highlight: '#FFFFFF',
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
              duration: Math.round((trigger.isCrit || eff === 'super' ? 300 : 210) * speedScale),
              hitStopRemaining: trigger.isCrit || eff === 'super' ? Math.round(70 * speedScale) : 0,
              isCrit: Boolean(trigger.isCrit),
              isUnboost: false,
              effectiveness: eff,
              impactSpawned: true,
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
              size: 7,
              alpha: 1,
              decay: 0.036,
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
                vx: Math.cos(ang) * 3.1,
                vy: Math.sin(ang) * 2.3,
                size: 4,
                alpha: 0.95,
                decay: 0.042,
                color: '#FFFFFF',
                highlight: '#BAE6FD',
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
              duration: Math.round(320 * speedScale),
              hitStopRemaining: 0,
              isCrit: false,
              isUnboost: false,
              impactSpawned: true,
              resolve,
            });
          } else if (trigger.kind === 'boost') {
            const target = trigger.side === 'p1' ? p1 : p2;
            const unboost = Boolean(trigger.isUnboost);
            for (let i = 0; i < 10; i++) {
              spawnParticle({
                x: target.x + Math.round((Math.random() - 0.5) * 44),
                y: target.y + (unboost ? -18 : 16),
                vx: 0,
                vy: unboost ? 1.8 + Math.random() * 0.8 : -1.8 - Math.random() * 0.8,
                size: 5,
                alpha: 1,
                decay: 0.03,
                color: unboost ? '#F97316' : '#38BDF8',
                highlight: '#FFFFFF',
                shape: unboost ? 'arrow_down' : 'arrow_up',
              });
            }
            effectsRef.current.push({
              kind: 'boost',
              spec: null,
              side: trigger.side,
              srcX: target.x,
              srcY: target.y,
              dstX: target.x,
              dstY: target.y,
              age: 0,
              duration: Math.round(360 * speedScale),
              hitStopRemaining: 0,
              isCrit: false,
              isUnboost: unboost,
              impactSpawned: true,
              resolve,
            });
          } else if (trigger.kind === 'heal') {
            const target = trigger.side === 'p1' ? p1 : p2;
            for (let i = 0; i < 16; i++) {
              spawnParticle({
                x: target.x + Math.round((Math.random() - 0.5) * 48),
                y: target.y + 18,
                vx: (Math.random() - 0.5) * 0.7,
                vy: -1.4 - Math.random() * 1.4,
                size: 5,
                alpha: 1,
                decay: 0.03,
                color: '#4ADE80',
                highlight: '#DCFCE7',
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
              duration: Math.round(360 * speedScale),
              hitStopRemaining: 0,
              isCrit: false,
              isUnboost: false,
              impactSpawned: true,
              resolve,
            });
          } else if (trigger.kind === 'status') {
            const target = trigger.side === 'p1' ? p1 : p2;
            const st = trigger.status;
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
                x: target.x + Math.round(Math.cos(ang) * 14),
                y: target.y + Math.round(Math.sin(ang) * 10),
                vx: Math.cos(ang) * 1.2,
                vy: st === 'slp' ? -1.4 : Math.sin(ang) * 1.2 - 0.8,
                size: 5,
                alpha: 0.95,
                decay: 0.032,
                color,
                highlight: '#FFFFFF',
                shape,
              });
            }
            effectsRef.current.push({
              kind: 'status',
              spec: null,
              side: trigger.side,
              srcX: target.x,
              srcY: target.y,
              dstX: target.x,
              dstY: target.y,
              age: 0,
              duration: Math.round(340 * speedScale),
              hitStopRemaining: 0,
              isCrit: false,
              isUnboost: false,
              status: st,
              impactSpawned: true,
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
        ctx.save();
        ctx.globalAlpha = p < 0.8 ? 1 : Math.max(0, (1 - p) / 0.2);

        if (spec.archetype === 'projectile') {
          if (spec.variant === 'bolt') {
            // Thunderbolt: jagged segmented electric bolt + sky strike
            const segs = 9;
            ctx.strokeStyle = pal.secondary;
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(eff.srcX, eff.srcY);
            for (let i = 1; i <= segs; i++) {
              const t = i / segs;
              const bx = Math.round(eff.srcX + (eff.dstX - eff.srcX) * t);
              const by = Math.round(eff.srcY + (eff.dstY - eff.srcY) * t + Math.sin(i * 4 + eff.age * 0.04) * 14);
              ctx.lineTo(bx, by);
            }
            ctx.stroke();

            ctx.strokeStyle = pal.highlight;
            ctx.lineWidth = 2;
            ctx.stroke();

            // Vertical sky bolt at destination
            ctx.fillStyle = pal.primary;
            ctx.fillRect(eff.dstX - 4, 0, 8, Math.round(eff.dstY * Math.min(1, p * 2.2)));
            ctx.fillStyle = pal.highlight;
            ctx.fillRect(eff.dstX - 1, 0, 2, Math.round(eff.dstY * Math.min(1, p * 2.2)));
          } else {
            // Flamethrower stream or Energy Orb traveling along arc
            const t = Math.min(1, p * 1.15);
            const arcLift = Math.sin(t * Math.PI) * 38;
            const curX = Math.round(eff.srcX + (eff.dstX - eff.srcX) * t);
            const curY = Math.round(eff.srcY + (eff.dstY - eff.srcY) * t - arcLift);

            if (spec.variant === 'stream') {
              // Continuous flame/stream jet
              for (let k = 0; k < 5; k++) {
                const subT = Math.max(0, t - k * 0.12);
                const sx = Math.round(eff.srcX + (eff.dstX - eff.srcX) * subT);
                const sy = Math.round(eff.srcY + (eff.dstY - eff.srcY) * subT - Math.sin(subT * Math.PI) * 20);
                const r = 12 - k;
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

          if (p > 0.35 && !eff.impactSpawned) {
            eff.impactSpawned = true;
            for (let i = 0; i < Math.min(20, spec.particleCount); i++) {
              const ang = (Math.PI * 2 * i) / 20;
              spawnParticle({
                x: eff.dstX,
                y: eff.dstY,
                vx: Math.cos(ang) * (2.2 + Math.random() * 2.5),
                vy: Math.sin(ang) * (2.2 + Math.random() * 2.5),
                size: 5,
                alpha: 1,
                decay: 0.04,
                color: pal.primary,
                highlight: pal.highlight,
                shape: pal.shape,
              });
            }
          }
        } else if (spec.archetype === 'beam') {
          const reach = Math.min(1, p * 2.1);
          const ex = Math.round(eff.srcX + (eff.dstX - eff.srcX) * reach);
          const ey = Math.round(eff.srcY + (eff.dstY - eff.srcY) * reach);
          const flicker = 1 + Math.sin(eff.age * 0.08) * 3;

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
        } else if (spec.archetype === 'contact') {
          // Close Combat rapid multi-hit bursts or Slash arcs at target
          const hitPulse = (Math.sin(p * Math.PI * 6) + 1) * 0.5;
          if (spec.variant === 'slash') {
            ctx.fillStyle = pal.primary;
            for (let k = -18; k <= 18; k += 2) {
              ctx.fillRect(eff.dstX + k, eff.dstY + k, 4, 3);
            }
            ctx.fillStyle = pal.highlight;
            ctx.fillRect(eff.dstX - 4, eff.dstY - 4, 8, 8);
          } else {
            const boxR = Math.round(14 + hitPulse * 14);
            ctx.strokeStyle = pal.highlight;
            ctx.lineWidth = 3;
            ctx.strokeRect(eff.dstX - boxR, eff.dstY - boxR, boxR * 2, boxR * 2);
            if (!eff.impactSpawned || Math.floor(p * 4) > Math.floor((p - 0.04) * 4)) {
              eff.impactSpawned = true;
              const ox = Math.round((Math.random() - 0.5) * 30);
              const oy = Math.round((Math.random() - 0.5) * 24);
              for (let i = 0; i < 6; i++) {
                const ang = (Math.PI * 2 * i) / 6;
                spawnParticle({
                  x: eff.dstX + ox,
                  y: eff.dstY + oy,
                  vx: Math.cos(ang) * 3.2,
                  vy: Math.sin(ang) * 3.2,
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
            // Surf: sweeping layered pixel ocean wave crest across field
            const waveX = Math.round(w * (-0.1 + p * 1.2));
            const waveTop = Math.round(h * 0.42);
            const waveH = Math.round(h * 0.58);
            ctx.fillStyle = pal.secondary;
            ctx.globalAlpha = 0.62;
            ctx.fillRect(waveX - 75, waveTop, 110, waveH);
            ctx.fillStyle = pal.primary;
            ctx.globalAlpha = 0.78;
            ctx.fillRect(waveX - 40, waveTop - 10, 62, waveH + 10);
            ctx.fillStyle = pal.highlight;
            ctx.fillRect(waveX - 14, waveTop - 16, 18, 22);
            if (Math.random() < 0.7) {
              spawnParticle({
                x: waveX + 8,
                y: waveTop + Math.round(Math.random() * 45),
                vx: 2 + Math.random() * 2,
                vy: -2.2 + Math.random(),
                size: 4,
                alpha: 0.9,
                decay: 0.04,
                color: pal.highlight,
                highlight: '#FFFFFF',
                shape: 'droplet',
                gravity: 0.25,
              });
            }
          } else if (spec.variant === 'quake') {
            // Earthquake: ground fissure cracks + rising debris boulders
            const crackY = Math.round(h * 0.74);
            ctx.fillStyle = pal.secondary;
            ctx.fillRect(0, crackY, Math.round(w * Math.min(1, p * 1.6)), 6);
            ctx.fillStyle = pal.highlight;
            ctx.fillRect(0, crackY + 1, Math.round(w * Math.min(1, p * 1.6)), 2);
            if (!eff.impactSpawned) {
              eff.impactSpawned = true;
              for (let i = 0; i < 18; i++) {
                spawnParticle({
                  x: Math.round((w * (i + 1)) / 19),
                  y: crackY,
                  vx: (Math.random() - 0.5) * 1.6,
                  vy: -3.5 - Math.random() * 2.8,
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
          } else {
            // Radial pulse (Discharge, Heat Wave)
            const r = Math.round(24 + p * w * 0.55);
            ctx.strokeStyle = pal.primary;
            ctx.lineWidth = 4;
            ctx.strokeRect(eff.srcX - r, eff.srcY - Math.round(r * 0.65), r * 2, Math.round(r * 1.3));
          }
        } else if (spec.archetype === 'status') {
          // Swords Dance / Calm Mind / Heal Aura on user
          if (spec.variant === 'blades') {
            for (let i = 0; i < 4; i++) {
              const ang = p * Math.PI * 3 + (i * Math.PI) / 2;
              const bx = Math.round(eff.srcX + Math.cos(ang) * 28);
              const by = Math.round(eff.srcY + Math.sin(ang) * 14 - p * 18);
              ctx.fillStyle = '#CBD5E1';
              ctx.fillRect(bx - 2, by - 10, 4, 16);
              ctx.fillStyle = '#F8FAFC';
              ctx.fillRect(bx - 1, by - 12, 2, 10);
            }
          } else {
            const auraR = Math.round(16 + Math.sin(p * Math.PI) * 18);
            ctx.strokeStyle = pal.primary;
            ctx.lineWidth = 3;
            ctx.strokeRect(eff.srcX - auraR, eff.srcY - auraR, auraR * 2, auraR * 2);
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

        // Persistent Side Hazards (pixel-snapped rocks & spikes)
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

        // Weather Particles (capped at 42 light particles, disabled motion under reducedMotion)
        if (curField.weather && curField.weather !== 'SunnyDay' && !isReduced) {
          const wPool = weatherRef.current;
          while (wPool.length < 42) {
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
            if (curField.weather === 'RainDance') {
              ctx.fillRect(ix, iy, 1, Math.round(wp.len));
            } else {
              ctx.fillRect(ix, iy, 3, 3);
            }
          }
        } else if (weatherRef.current.length > 0) {
          weatherRef.current = [];
        }

        // Timed Effects (supports hit-stop freeze)
        const nextEffects: ActiveTimedEffect[] = [];
        for (const eff of effectsRef.current) {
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
            eff.resolve?.();
          }
        }
        effectsRef.current = nextEffects;

        // Object-Pooled Particles
        const pool = poolRef.current;
        let hasActiveParticle = false;
        ctx.save();
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = pool[i];
          if (!p.active) continue;
          p.x += p.vx * dt60;
          p.y += p.vy * dt60;
          if (p.gravity) p.vy += p.gravity * dt60;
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
