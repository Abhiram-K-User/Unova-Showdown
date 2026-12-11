import { forwardRef, memo, useEffect, useImperativeHandle, useRef, type RefObject } from 'react';
import type { FieldState, PlaybackSpeed, SideConditions } from '../types/battle';
import {
  getGlowStamp,
  getVfxCel,
  sampleColorRamp,
  type VfxCelKind,
  type VfxColorRamp,
} from './VfxCelAtlas';
import {
  drawAnimeSlash,
  drawElementalVortex,
  drawFractalLightning,
  drawGroundLightPool,
  drawGroundShockwave,
  drawSurfWave,
  drawTaperedRibbon,
  drawTectonicFissure,
  type BoltPoint,
} from './VfxPrimitives';
import {
  resolveMoveVfx,
  TYPE_VFX_PALETTE,
  type MoveVfxSpec,
  type VfxAftermathKind,
} from './VfxRegistry';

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
  backCanvasRef?: RefObject<HTMLCanvasElement | null>;
  speed?: PlaybackSpeed;
  reducedMotion?: boolean;
}

interface PooledParticle {
  active: boolean;
  plane: 'back' | 'front';
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  bounceY: number;
  rot: number;
  vRot: number;
  scaleStart: number;
  scaleEnd: number;
  size: number;
  age: number;
  maxLife: number;
  celKind: VfxCelKind;
  celFrameOffset: number;
  ramp: VfxColorRamp;
  additive: boolean;
  glow: boolean;
}

interface ActiveTimedEffect {
  kind: 'move' | 'hit' | 'switch' | 'heal' | 'boost' | 'status' | 'shockwave';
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
  ramp: VfxColorRamp;
  anticipationSpawned: boolean;
  impactSpawned: boolean;
  trailTick: number;
  onImpact?: () => void;
  resolve?: () => void;
}

const MAX_PARTICLES = 260;
const P1_POS = { x: 0.25, y: 0.71 };
const P2_POS = { x: 0.74, y: 0.35 };
const P1_FOOT = { x: 0.25, y: 0.84 };
const P2_FOOT = { x: 0.74, y: 0.44 };

const DEFAULT_RAMP: VfxColorRamp = {
  core: '#FFFFFF',
  primary: '#E2E8F0',
  secondary: '#94A3B8',
  deep: '#475569',
};

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function createParticlePool(): PooledParticle[] {
  return Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    plane: 'front',
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    drag: 0.97,
    gravity: 0,
    bounceY: -1,
    rot: 0,
    vRot: 0,
    scaleStart: 1,
    scaleEnd: 0.4,
    size: 14,
    age: 0,
    maxLife: 450,
    celKind: 'starburst',
    celFrameOffset: 0,
    ramp: DEFAULT_RAMP,
    additive: false,
    glow: false,
  }));
}

export const MoveVfxCanvas = memo(
  forwardRef<MoveVfxHandle, MoveVfxCanvasProps>(function MoveVfxCanvas(
    { field, p1Conditions, p2Conditions, vfx, backCanvasRef, speed = 'normal', reducedMotion = false },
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
        const speedLifeScale = stateRef.current.speed === 'fast' ? 0.72 : 1.35;
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = pool[i];
          if (!p.active) {
            p.active = true;
            p.plane = opts.plane ?? 'front';
            p.x = opts.x;
            p.y = opts.y;
            p.vx = opts.vx ?? 0;
            p.vy = opts.vy ?? 0;
            p.drag = opts.drag ?? 0.96;
            p.gravity = opts.gravity ?? 0;
            p.bounceY = opts.bounceY ?? -1;
            p.rot = opts.rot ?? 0;
            p.vRot = opts.vRot ?? 0;
            p.scaleStart = opts.scaleStart ?? 1;
            p.scaleEnd = opts.scaleEnd ?? 0.35;
            p.size = opts.size ?? 14;
            p.age = 0;
            p.maxLife = Math.max(120, Math.round((opts.maxLife ?? 420) * speedLifeScale));
            p.celKind = opts.celKind ?? 'starburst';
            p.celFrameOffset = opts.celFrameOffset ?? (i & 3);
            p.ramp = opts.ramp ?? DEFAULT_RAMP;
            p.additive = Boolean(opts.additive);
            p.glow = Boolean(opts.glow);
            return;
          }
        }
      };

      const clearPool = () => {
        for (const p of poolRef.current) p.active = false;
      };

      const spawnAftermath = (kind: VfxAftermathKind, tx: number, ty: number, floorY: number, ramp: VfxColorRamp) => {
        if (kind === 'none') return;
        const count = 6;
        for (let i = 0; i < count; i++) {
          if (kind === 'smoke') {
            spawnParticle({
              x: tx + (Math.random() - 0.5) * 32,
              y: ty + (Math.random() - 0.5) * 18,
              vx: (Math.random() - 0.5) * 0.6,
              vy: -0.7 - Math.random() * 0.6,
              drag: 0.98,
              size: 14,
              scaleStart: 0.7,
              scaleEnd: 1.5,
              maxLife: 620,
              celKind: 'smokePuff',
              ramp: { core: '#94A3B8', primary: '#64748B', secondary: '#475569', deep: '#1E293B' },
            });
          } else if (kind === 'frost') {
            spawnParticle({
              x: tx + (Math.random() - 0.5) * 42,
              y: ty + (Math.random() - 0.5) * 34,
              vx: (Math.random() - 0.5) * 0.4,
              vy: 0.35 + Math.random() * 0.4,
              vRot: (Math.random() - 0.5) * 0.08,
              size: 13,
              scaleStart: 0.95,
              scaleEnd: 0.2,
              maxLife: 640,
              celKind: 'iceCrystal',
              ramp,
              additive: true,
              glow: true,
            });
          } else if (kind === 'static') {
            spawnParticle({
              x: tx + (Math.random() - 0.5) * 44,
              y: ty + (Math.random() - 0.5) * 32,
              vx: (Math.random() - 0.5) * 1.4,
              vy: (Math.random() - 0.5) * 1.4,
              size: 12,
              scaleStart: 0.9,
              scaleEnd: 0.1,
              maxLife: 440,
              celKind: 'crossGlint',
              ramp,
              additive: true,
              glow: true,
            });
          } else if (kind === 'mist' || kind === 'spores') {
            spawnParticle({
              x: tx + (Math.random() - 0.5) * 40,
              y: ty + 8 + Math.random() * 14,
              vx: (Math.random() - 0.5) * 0.8,
              vy: -0.8 - Math.random() * 0.7,
              size: 11,
              scaleStart: 0.85,
              scaleEnd: 0.3,
              maxLife: 560,
              celKind: kind === 'mist' ? 'foam' : 'leaf',
              ramp,
              vRot: 0.05,
              additive: kind === 'spores',
            });
          } else if (kind === 'dust') {
            spawnParticle({
              x: tx + (Math.random() - 0.5) * 46,
              y: floorY - 4,
              vx: (Math.random() - 0.5) * 2.1,
              vy: -1.4 - Math.random() * 1.2,
              gravity: 0.18,
              bounceY: floorY,
              size: 12,
              scaleStart: 0.9,
              scaleEnd: 0.4,
              maxLife: 540,
              celKind: 'rock',
              ramp,
              vRot: (Math.random() - 0.5) * 0.2,
            });
          }
        }
      };

      const spawnSecondaryParticles = (eff: ActiveTimedEffect) => {
        if (eff.kind === 'boost') {
          const unboost = eff.isUnboost;
          const ramp: VfxColorRamp = unboost
            ? { core: '#FFEDD5', primary: '#F97316', secondary: '#C2410C', deep: '#7C2D12' }
            : { core: '#E0F2FE', primary: '#38BDF8', secondary: '#2563EB', deep: '#1E3A8A' };
          for (let i = 0; i < 12; i++) {
            spawnParticle({
              plane: i % 3 === 0 ? 'back' : 'front',
              x: eff.srcX + Math.round((Math.random() - 0.5) * 52),
              y: eff.srcY + (unboost ? -20 : 18),
              vx: 0,
              vy: unboost ? 1.5 + Math.random() * 0.8 : -1.5 - Math.random() * 0.8,
              drag: 0.99,
              size: 13,
              scaleStart: 1.0,
              scaleEnd: 0.55,
              maxLife: 480,
              celKind: unboost ? 'arrowDown' : 'arrowUp',
              ramp,
              additive: !unboost,
              glow: !unboost,
            });
          }
        } else if (eff.kind === 'status') {
          const st = eff.status;
          const pal =
            st === 'brn'
              ? TYPE_VFX_PALETTE.Fire
              : st === 'par'
                ? TYPE_VFX_PALETTE.Electric
                : st === 'psn' || st === 'tox'
                  ? TYPE_VFX_PALETTE.Poison
                  : st === 'frz'
                    ? TYPE_VFX_PALETTE.Ice
                    : TYPE_VFX_PALETTE.Normal;
          const celKind: VfxCelKind =
            st === 'brn'
              ? 'flame'
              : st === 'par'
                ? 'crossGlint'
                : st === 'psn' || st === 'tox'
                  ? 'bubble'
                  : st === 'frz'
                    ? 'iceCrystal'
                    : 'zzz';

          for (let i = 0; i < 12; i++) {
            const ang = (Math.PI * 2 * i) / 12;
            spawnParticle({
              plane: i % 2 === 0 ? 'front' : 'back',
              x: eff.srcX + Math.round(Math.cos(ang) * 18),
              y: eff.srcY + Math.round(Math.sin(ang) * 10),
              vx: Math.cos(ang) * 1.1,
              vy: st === 'slp' ? -1.2 : Math.sin(ang) * 0.9 - 0.7,
              drag: 0.96,
              size: 13,
              scaleStart: 1,
              scaleEnd: 0.4,
              maxLife: 480,
              celKind,
              ramp: pal,
              additive: st === 'par' || st === 'brn',
              glow: st === 'par' || st === 'brn',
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
        const p1FloorY = Math.round(P1_FOOT.y * h);
        const p2FloorY = Math.round(P2_FOOT.y * h);
        const src = trigger.side === 'p1' ? p1 : p2;
        const dst = trigger.side === 'p1' ? p2 : p1;
        const speedScale = curSpeed === 'fast' ? 0.62 : 1.65;

        if (isReduced) {
          const pal = TYPE_VFX_PALETTE[trigger.moveType || 'Normal'] || TYPE_VFX_PALETTE.Normal;
          if (trigger.kind === 'hit' || trigger.kind === 'move') {
            flashRef.current = { alpha: trigger.isCrit ? 0.4 : 0.22, color: pal.core };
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
              duration: 180 * (curSpeed === 'fast' ? 0.55 : 1),
              hitStopRemaining: 0,
              isCrit: Boolean(trigger.isCrit),
              isUnboost: Boolean(trigger.isUnboost),
              effectiveness: trigger.effectiveness,
              status: trigger.status,
              ramp: pal,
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
              ramp: spec.palette,
              anticipationSpawned: false,
              impactSpawned: false,
              trailTick: 0,
              onImpact,
              resolve,
            });

            if (spec.archetype === 'area' && spec.variant === 'quake') {
              flashRef.current = { alpha: 0.2, color: spec.palette.core };
            }
          } else if (trigger.kind === 'hit') {
            lastHitTimeRef.current = now;
            onImpact?.();
            const target = trigger.side === 'p1' ? p1 : p2;
            const targetFloorY = trigger.side === 'p1' ? p1FloorY : p2FloorY;
            const eff = trigger.effectiveness;
            const burstCount = trigger.isCrit ? 24 : eff === 'super' ? 20 : eff === 'resisted' ? 8 : 14;
            const ramp: VfxColorRamp = trigger.isCrit
              ? { core: '#FFFFFF', primary: '#FDE047', secondary: '#F59E0B', deep: '#92400E' }
              : eff === 'super'
                ? TYPE_VFX_PALETTE.Fire
                : eff === 'resisted'
                  ? { core: '#F8FAFC', primary: '#94A3B8', secondary: '#64748B', deep: '#334155' }
                  : DEFAULT_RAMP;

            if (eff === 'super' || trigger.isCrit) {
              flashRef.current = { alpha: trigger.isCrit ? 0.45 : 0.3, color: ramp.core };
            }

            // Ground shockwave effect synced onto Back Plane
            effectsRef.current.push({
              kind: 'shockwave',
              spec: null,
              side: trigger.side,
              srcX: target.x,
              srcY: targetFloorY - 4,
              dstX: target.x,
              dstY: targetFloorY - 4,
              age: 0,
              delayRemaining: 0,
              duration: Math.round((trigger.isCrit || eff === 'super' ? 360 : 260) * speedScale),
              hitStopRemaining: 0,
              isCrit: Boolean(trigger.isCrit),
              isUnboost: false,
              effectiveness: eff,
              ramp,
              anticipationSpawned: true,
              impactSpawned: true,
              trailTick: 0,
            });

            for (let i = 0; i < burstCount; i++) {
              const ang = (Math.PI * 2 * i) / burstCount + (Math.random() - 0.5) * 0.35;
              const spd = (eff === 'resisted' ? 1.8 : 3.4) + Math.random() * 2.8;
              spawnParticle({
                plane: i % 4 === 0 ? 'back' : 'front',
                x: target.x,
                y: target.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 0.6,
                drag: 0.93,
                gravity: 0.14,
                bounceY: targetFloorY,
                vRot: (Math.random() - 0.5) * 0.25,
                size: eff === 'resisted' ? 11 : 15 + Math.random() * 4,
                scaleStart: 1.05,
                scaleEnd: 0.25,
                maxLife: trigger.isCrit || eff === 'super' ? 420 : 320,
                celKind: trigger.isCrit || eff === 'super' ? 'starburst' : 'crossGlint',
                ramp,
                additive: trigger.isCrit || eff === 'super',
                glow: trigger.isCrit || eff === 'super',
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
              ramp,
              anticipationSpawned: true,
              impactSpawned: true,
              trailTick: 0,
              resolve,
            });
          } else if (trigger.kind === 'switch') {
            const target = trigger.side === 'p1' ? p1 : p2;
            const floorY = trigger.side === 'p1' ? p1FloorY : p2FloorY;
            const originX = trigger.side === 'p1' ? Math.round(w * 0.08) : Math.round(w * 0.92);
            const originY = trigger.side === 'p1' ? Math.round(h * 0.85) : Math.round(h * 0.22);
            const steps = 18;
            spawnParticle({
              x: originX,
              y: originY,
              vx: (target.x - originX) / steps,
              vy: (target.y - originY) / steps - 3.4,
              drag: 0.99,
              gravity: 0.4,
              bounceY: floorY,
              vRot: 0.35,
              size: 16,
              scaleStart: 1.1,
              scaleEnd: 0.8,
              maxLife: 460,
              celKind: 'pokeball',
              ramp: { core: '#F8FAFC', primary: '#EF4444', secondary: '#991B1B', deep: '#0F172A' },
            });
            for (let i = 0; i < 14; i++) {
              const ang = (Math.PI * 2 * i) / 14;
              spawnParticle({
                plane: i % 3 === 0 ? 'back' : 'front',
                x: target.x,
                y: target.y,
                vx: Math.cos(ang) * 3.1,
                vy: Math.sin(ang) * 2.2,
                drag: 0.94,
                size: 14,
                scaleStart: 1.1,
                scaleEnd: 0.2,
                maxLife: 400,
                celKind: 'crossGlint',
                ramp: { core: '#FFFFFF', primary: '#BAE6FD', secondary: '#38BDF8', deep: '#0284C7' },
                additive: true,
                glow: true,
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
              ramp: { core: '#FFFFFF', primary: '#BAE6FD', secondary: '#38BDF8', deep: '#0284C7' },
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
              ramp: TYPE_VFX_PALETTE.Psychic,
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
            const healRamp: VfxColorRamp = {
              core: '#FFFFFF',
              primary: '#4ADE80',
              secondary: '#16A34A',
              deep: '#14532D',
            };
            for (let i = 0; i < 16; i++) {
              spawnParticle({
                plane: i % 3 === 0 ? 'back' : 'front',
                x: target.x + Math.round((Math.random() - 0.5) * 50),
                y: target.y + 18,
                vx: (Math.random() - 0.5) * 0.5,
                vy: -1.4 - Math.random() * 1.4,
                drag: 0.99,
                size: 13,
                scaleStart: 1.0,
                scaleEnd: 0.35,
                maxLife: 480,
                celKind: 'crossGlint',
                ramp: healRamp,
                additive: true,
                glow: true,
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
              ramp: healRamp,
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

      const drawParticleCel = (targetCtx: CanvasRenderingContext2D, p: PooledParticle) => {
        const lifeT = Math.min(1, p.age / Math.max(1, p.maxLife));
        const alpha = lifeT < 0.72 ? 1 : Math.max(0, (1 - lifeT) / 0.28);
        const scale = p.scaleStart + (p.scaleEnd - p.scaleStart) * lifeT;
        const drawSize = Math.max(4, Math.round(p.size * scale));

        targetCtx.save();
        targetCtx.globalAlpha = alpha;
        targetCtx.globalCompositeOperation = p.additive ? 'lighter' : 'source-over';
        targetCtx.translate(Math.round(p.x), Math.round(p.y));
        if (p.rot !== 0) targetCtx.rotate(p.rot);

        if (p.glow) {
          const glow = getGlowStamp(p.ramp.primary);
          if (glow) {
            const gs = Math.round(drawSize * 1.9);
            targetCtx.globalAlpha = alpha * 0.55;
            targetCtx.drawImage(glow, -Math.round(gs / 2), -Math.round(gs / 2), gs, gs);
            targetCtx.globalAlpha = alpha;
          }
        }

        const celFrame = p.celFrameOffset + Math.floor(p.age / 95);
        const cel = getVfxCel(p.celKind, celFrame, p.ramp);
        if (cel) {
          targetCtx.imageSmoothingEnabled = false;
          targetCtx.drawImage(cel, -Math.round(drawSize / 2), -Math.round(drawSize / 2), drawSize, drawSize);
        } else {
          targetCtx.fillStyle = sampleColorRamp(p.ramp, lifeT);
          targetCtx.fillRect(-Math.round(drawSize / 2), -Math.round(drawSize / 2), drawSize, drawSize);
        }
        targetCtx.restore();
      };

      const renderMoveEffect = (
        eff: ActiveTimedEffect,
        frontCtx: CanvasRenderingContext2D,
        backCtx: CanvasRenderingContext2D | null,
        w: number,
        h: number
      ) => {
        if (eff.kind === 'shockwave') {
          if (backCtx) {
            const swP = Math.min(1, eff.age / Math.max(1, eff.duration));
            const glow = getGlowStamp(eff.ramp.primary);
            drawGroundShockwave(
              backCtx,
              eff.srcX,
              eff.srcY,
              eff.isCrit || eff.effectiveness === 'super' ? 68 : 48,
              swP,
              eff.ramp,
              glow
            );
          }
          return;
        }

        const spec = eff.spec;
        if (!spec) return;

        const p = Math.min(1, eff.age / Math.max(1, eff.duration));
        const pal = spec.palette;
        const glow = getGlowStamp(pal.primary);
        const dstFloorY = Math.round((eff.side === 'p1' ? P2_FOOT.y : P1_FOOT.y) * h);
        const srcFloorY = Math.round((eff.side === 'p1' ? P1_FOOT.y : P2_FOOT.y) * h);

        // BEAT 1: Anticipation (p < 0.24) — 3D back+front inward elemental vortex + glowing muzzle + ground pool
        if (p < 0.24) {
          const ant = easeOutCubic(p / 0.24);
          if (!eff.anticipationSpawned) {
            eff.anticipationSpawned = true;
            for (let i = 0; i < 8; i++) {
              const ang = (Math.PI * 2 * i) / 8;
              spawnParticle({
                plane: i % 2 === 0 ? 'front' : 'back',
                x: eff.srcX + Math.round(Math.cos(ang) * 34),
                y: eff.srcY + Math.round(Math.sin(ang) * 22),
                vx: -Math.cos(ang) * 2.1,
                vy: -Math.sin(ang) * 1.4,
                drag: 0.96,
                size: 13,
                scaleStart: 0.85,
                scaleEnd: 0.3,
                maxLife: 240,
                celKind: pal.celKind,
                ramp: pal,
                additive: true,
                glow: true,
              });
            }
          }
          if (backCtx) {
            drawGroundLightPool(backCtx, eff.srcX, srcFloorY - 4, 42, 0.35 * ant, glow);
            drawElementalVortex(backCtx, eff.srcX, eff.srcY, 26, ant, pal, glow, true);
          }
          drawElementalVortex(frontCtx, eff.srcX, eff.srcY, 26, ant, pal, glow, false);
          return;
        }

        // BEAT 2 & 3: Action -> Impact -> Aftermath (actionP 0..1)
        const actionP = easeOutCubic((p - 0.24) / 0.76);
        const triggerImpactOnce = () => {
          if (eff.impactSpawned) return;
          eff.impactSpawned = true;
          eff.onImpact?.();
          spawnAftermath(spec.aftermath, eff.dstX, eff.dstY, dstFloorY, pal);
        };

        if (spec.archetype === 'projectile') {
          if (spec.variant === 'bolt' || spec.variant === 'thunderstrike') {
            const boltSeed = 10 + Math.floor(eff.age / 48);
            const reachT = Math.min(1, actionP * 1.35);
            const reachX = eff.srcX + (eff.dstX - eff.srcX) * reachT;
            const reachY = eff.srcY + (eff.dstY - eff.srcY) * reachT;
            drawFractalLightning(frontCtx, eff.srcX, eff.srcY, reachX, reachY, boltSeed, pal, glow, 3.2, 2);

            if (spec.variant === 'thunderstrike' || actionP > 0.45) {
              const skyY = Math.round(eff.dstY * Math.min(1, actionP * 1.65));
              drawFractalLightning(frontCtx, eff.dstX, 0, eff.dstX, skyY, boltSeed + 77, pal, glow, 4.2, 3);
            }
            if (backCtx) {
              drawGroundLightPool(backCtx, eff.dstX, dstFloorY - 4, 56, Math.sin(actionP * Math.PI) * 0.65, glow);
              drawGroundShockwave(backCtx, eff.dstX, dstFloorY - 4, 52, actionP, pal, glow);
            }
          } else if (spec.variant === 'ribbon') {
            const reachT = Math.min(1, actionP * 1.25);
            const makeRibbon = (sign: number): BoltPoint[] => {
              const pts: BoltPoint[] = [];
              const segs = 12;
              for (let i = 0; i <= segs; i++) {
                const t = (i / segs) * reachT;
                const wave = Math.sin(t * Math.PI * 3.5 + eff.age * 0.022) * 18 * sign * (1 - t * 0.35);
                pts.push({
                  x: eff.srcX + (eff.dstX - eff.srcX) * t,
                  y: eff.srcY + (eff.dstY - eff.srcY) * t + wave,
                });
              }
              return pts;
            };
            drawTaperedRibbon(frontCtx, makeRibbon(1), 5, 11, pal, glow, eff.age * 0.01);
            drawTaperedRibbon(frontCtx, makeRibbon(-1), 4, 9, pal, glow, eff.age * 0.01 + 1.5);
            if (backCtx) {
              const gx = eff.srcX + (eff.dstX - eff.srcX) * reachT;
              const gy = srcFloorY + (dstFloorY - srcFloorY) * reachT;
              drawGroundLightPool(backCtx, gx, gy, 44, 0.48, glow);
            }
          } else if (spec.variant === 'drain') {
            // Siphon glowing orbs flowing target -> attacker
            const pts: BoltPoint[] = [];
            for (let i = 0; i <= 10; i++) {
              const t = i / 10;
              pts.push({
                x: eff.dstX + (eff.srcX - eff.dstX) * t,
                y: eff.dstY + (eff.srcY - eff.dstY) * t - Math.sin(t * Math.PI) * 24,
              });
            }
            drawTaperedRibbon(frontCtx, pts, 3, 7, pal, glow, eff.age * 0.014);
            if (eff.age - eff.trailTick > 42) {
              eff.trailTick = eff.age;
              spawnParticle({
                x: eff.dstX + (Math.random() - 0.5) * 16,
                y: eff.dstY + (Math.random() - 0.5) * 16,
                vx: (eff.srcX - eff.dstX) * 0.055,
                vy: (eff.srcY - eff.dstY) * 0.055,
                drag: 0.99,
                size: 13,
                scaleStart: 1,
                scaleEnd: 0.5,
                maxLife: 340,
                celKind: 'crossGlint',
                ramp: pal,
                additive: true,
                glow: true,
              });
            }
          } else if (spec.variant === 'rings' || spec.variant === 'sonic') {
            for (let ring = 0; ring < 4; ring++) {
              const rt = Math.max(0, Math.min(1, actionP * 1.2 - ring * 0.14));
              if (rt <= 0) continue;
              const rx = Math.round(eff.srcX + (eff.dstX - eff.srcX) * rt);
              const ry = Math.round(eff.srcY + (eff.dstY - eff.srcY) * rt);
              const radius = Math.round(10 + ring * 6 + Math.sin(rt * Math.PI) * 10);
              frontCtx.save();
              frontCtx.globalCompositeOperation = 'lighter';
              frontCtx.strokeStyle = ring % 2 === 0 ? pal.primary : pal.core;
              frontCtx.lineWidth = spec.variant === 'sonic' ? 3.5 : 2.5;
              frontCtx.globalAlpha = (1 - ring * 0.16) * 0.9;
              frontCtx.beginPath();
              frontCtx.ellipse(rx, ry, radius, Math.round(radius * 0.68), 0, 0, Math.PI * 2);
              frontCtx.stroke();
              frontCtx.restore();
            }
            if (backCtx) {
              drawGroundLightPool(backCtx, eff.dstX, dstFloorY - 4, 48, actionP * 0.45, glow);
            }
          } else if (spec.variant === 'wisps' || spec.variant === 'bubbles') {
            const t = Math.min(1, actionP * 1.2);
            const arcLift = Math.sin(t * Math.PI) * 26;
            const curX = Math.round(eff.srcX + (eff.dstX - eff.srcX) * t);
            const curY = Math.round(eff.srcY + (eff.dstY - eff.srcY) * t - arcLift);

            if (spec.variant === 'wisps') {
              // Dark-void core with luminous violet rim + orbiting cel wisps
              frontCtx.save();
              if (glow) {
                frontCtx.globalCompositeOperation = 'lighter';
                frontCtx.drawImage(glow, curX - 24, curY - 24, 48, 48);
              }
              frontCtx.globalCompositeOperation = 'source-over';
              frontCtx.fillStyle = pal.deep;
              frontCtx.beginPath();
              frontCtx.arc(curX, curY, 11, 0, Math.PI * 2);
              frontCtx.fill();
              frontCtx.strokeStyle = pal.primary;
              frontCtx.lineWidth = 2.5;
              frontCtx.stroke();
              frontCtx.restore();
            }

            const count = 6;
            for (let i = 0; i < count; i++) {
              const ang = (Math.PI * 2 * i) / count + eff.age * 0.015;
              const spread = spec.variant === 'wisps' ? 16 : (1 - t * 0.7) * 26;
              const wx = Math.round(curX + Math.cos(ang) * spread);
              const wy = Math.round(curY + Math.sin(ang) * spread * 0.65);
              const cel = getVfxCel(spec.variant === 'wisps' ? 'wisp' : 'bubble', Math.floor(eff.age / 90) + i, pal);
              if (cel) {
                frontCtx.drawImage(cel, wx - 8, wy - 8, 16, 16);
              }
            }
            if (backCtx) {
              drawGroundLightPool(backCtx, curX, srcFloorY + (dstFloorY - srcFloorY) * t, 36, 0.42, glow);
            }
          } else if (spec.variant === 'boulders') {
            for (let i = 0; i < 4; i++) {
              const dropP = Math.max(0, Math.min(1, actionP * 1.4 - i * 0.12));
              const bx = Math.round(eff.dstX + (i - 1.5) * 16);
              const by = Math.round((eff.dstY - 84) * (1 - dropP) + eff.dstY * dropP);
              const cel = getVfxCel('rock', i, pal);
              if (cel) {
                frontCtx.save();
                frontCtx.translate(bx, by);
                frontCtx.rotate(dropP * 4 + i);
                frontCtx.drawImage(cel, -11, -11, 22, 22);
                frontCtx.restore();
              }
            }
            if (backCtx && actionP > 0.55) {
              drawGroundShockwave(backCtx, eff.dstX, dstFloorY - 4, 54, (actionP - 0.55) / 0.45, pal, glow);
            }
          } else {
            // Standard orb / flamethrower stream -> drawTaperedRibbon + cel flame/droplet trail + gliding ground light pool
            const t = Math.min(1, actionP * 1.15);
            const arcLift = spec.variant === 'stream' ? Math.sin(t * Math.PI) * 16 : Math.sin(t * Math.PI) * 34;
            const curX = Math.round(eff.srcX + (eff.dstX - eff.srcX) * t);
            const curY = Math.round(eff.srcY + (eff.dstY - eff.srcY) * t - arcLift);

            if (spec.variant === 'stream') {
              const pts: BoltPoint[] = [];
              for (let k = 0; k <= 8; k++) {
                const subT = Math.max(0, t * (k / 8));
                pts.push({
                  x: eff.srcX + (eff.dstX - eff.srcX) * subT,
                  y: eff.srcY + (eff.dstY - eff.srcY) * subT - Math.sin(subT * Math.PI) * 16 + Math.sin(subT * 10 + eff.age * 0.03) * 5,
                });
              }
              drawTaperedRibbon(frontCtx, pts, 5, 16, pal, glow, eff.age * 0.015);
            } else {
              frontCtx.save();
              frontCtx.globalCompositeOperation = 'lighter';
              if (glow) frontCtx.drawImage(glow, curX - 24, curY - 24, 48, 48);
              frontCtx.fillStyle = pal.primary;
              frontCtx.beginPath();
              frontCtx.arc(curX, curY, 9, 0, Math.PI * 2);
              frontCtx.fill();
              frontCtx.fillStyle = pal.core;
              frontCtx.beginPath();
              frontCtx.arc(curX, curY, 4.5, 0, Math.PI * 2);
              frontCtx.fill();
              frontCtx.restore();
            }

            if (eff.age - eff.trailTick > 32) {
              eff.trailTick = eff.age;
              spawnParticle({
                x: curX + (Math.random() - 0.5) * 10,
                y: curY + (Math.random() - 0.5) * 10,
                vx: (Math.random() - 0.5) * 0.9,
                vy: -0.6 - Math.random() * 0.6,
                vRot: (Math.random() - 0.5) * 0.2,
                size: 14,
                scaleStart: 1.05,
                scaleEnd: 0.25,
                maxLife: 320,
                celKind: pal.celKind,
                ramp: pal,
                additive: true,
                glow: true,
              });
            }

            if (backCtx) {
              drawGroundLightPool(backCtx, curX, srcFloorY + (dstFloorY - srcFloorY) * t, 46, 0.52, glow);
            }
          }

          if (actionP > 0.6 && !eff.impactSpawned) {
            triggerImpactOnce();
            for (let i = 0; i < Math.min(20, spec.particleCount); i++) {
              const ang = (Math.PI * 2 * i) / 20;
              spawnParticle({
                plane: i % 4 === 0 ? 'back' : 'front',
                x: eff.dstX,
                y: eff.dstY,
                vx: Math.cos(ang) * (2.4 + Math.random() * 2.4),
                vy: Math.sin(ang) * (2.4 + Math.random() * 2.4) - 0.5,
                drag: 0.93,
                gravity: 0.12,
                bounceY: dstFloorY,
                vRot: (Math.random() - 0.5) * 0.2,
                size: 15,
                scaleStart: 1.1,
                scaleEnd: 0.25,
                maxLife: 380,
                celKind: pal.celKind,
                ramp: pal,
                additive: true,
                glow: true,
              });
            }
          }
        } else if (spec.archetype === 'beam') {
          const reach = Math.min(1, actionP * 1.45);
          const pts: BoltPoint[] = [];
          for (let i = 0; i <= 10; i++) {
            const sub = (i / 10) * reach;
            pts.push({
              x: eff.srcX + (eff.dstX - eff.srcX) * sub,
              y: eff.srcY + (eff.dstY - eff.srcY) * sub,
            });
          }
          drawTaperedRibbon(frontCtx, pts, 7, 15, pal, glow, eff.age * 0.018);

          if (backCtx) {
            drawGroundLightPool(backCtx, eff.srcX, srcFloorY - 4, 38, 0.4, glow);
            if (reach > 0.85) {
              drawGroundLightPool(backCtx, eff.dstX, dstFloorY - 4, 54, 0.6, glow);
              drawGroundShockwave(backCtx, eff.dstX, dstFloorY - 4, 52, actionP, pal, glow);
            }
          }

          if (reach >= 0.95 && !eff.impactSpawned) {
            triggerImpactOnce();
            for (let i = 0; i < 16; i++) {
              const ang = (Math.PI * 2 * i) / 16;
              spawnParticle({
                x: eff.dstX,
                y: eff.dstY,
                vx: Math.cos(ang) * 3.0,
                vy: Math.sin(ang) * 3.0,
                drag: 0.93,
                size: 15,
                scaleStart: 1.05,
                scaleEnd: 0.2,
                maxLife: 360,
                celKind: pal.celKind,
                ramp: pal,
                additive: true,
                glow: true,
              });
            }
          }
        } else if (spec.archetype === 'contact') {
          if (!eff.impactSpawned && actionP > 0.42) {
            triggerImpactOnce();
          }

          if (spec.variant === 'slash') {
            drawAnimeSlash(frontCtx, eff.dstX, eff.dstY, -0.55, 34, actionP, pal, glow);
          } else if (spec.variant === 'xslash') {
            drawAnimeSlash(frontCtx, eff.dstX, eff.dstY, -0.65, 34, actionP, pal, glow);
            if (actionP > 0.2) {
              drawAnimeSlash(frontCtx, eff.dstX, eff.dstY, 0.95, 34, (actionP - 0.2) / 0.8, pal, glow);
            }
          } else if (spec.variant === 'metallic') {
            drawAnimeSlash(frontCtx, eff.dstX, eff.dstY, -0.35, 32, actionP, pal, glow);
            const crossCel = getVfxCel('crossGlint', 0, pal);
            if (crossCel) {
              const sz = Math.round(32 * Math.sin(actionP * Math.PI));
              frontCtx.drawImage(crossCel, eff.dstX - sz / 2, eff.dstY - sz / 2, sz, sz);
            }
          } else {
            // Close Combat / barrage / lunge -> angled impact arcs + starbursts + ground shockwave
            drawAnimeSlash(frontCtx, eff.dstX, eff.dstY, actionP * 4.5, 28, (actionP * 2) % 1, pal, glow);
            if (eff.age - eff.trailTick > 70) {
              eff.trailTick = eff.age;
              const ox = Math.round((Math.random() - 0.5) * 34);
              const oy = Math.round((Math.random() - 0.5) * 26);
              for (let i = 0; i < 6; i++) {
                const ang = (Math.PI * 2 * i) / 6;
                spawnParticle({
                  x: eff.dstX + ox,
                  y: eff.dstY + oy,
                  vx: Math.cos(ang) * 3.1,
                  vy: Math.sin(ang) * 3.1,
                  drag: 0.92,
                  size: 14,
                  scaleStart: 1.0,
                  scaleEnd: 0.2,
                  maxLife: 280,
                  celKind: 'starburst',
                  ramp: pal,
                  additive: true,
                  glow: true,
                });
              }
            }
          }

          if (backCtx && actionP > 0.35) {
            drawGroundShockwave(backCtx, eff.dstX, dstFloorY - 4, 48, (actionP - 0.35) / 0.65, pal, glow);
          }
        } else if (spec.archetype === 'area') {
          if (spec.variant === 'wave') {
            if (!eff.impactSpawned && actionP > 0.5) triggerImpactOnce();
            if (backCtx) drawSurfWave(backCtx, w, h, actionP, pal, glow, true);
            drawSurfWave(frontCtx, w, h, actionP, pal, glow, false);
            if (Math.random() < 0.65) {
              const wx = Math.round(w * (-0.1 + actionP * 1.35));
              spawnParticle({
                x: wx + (Math.random() - 0.5) * 24,
                y: Math.round(h * 0.48 + Math.random() * 44),
                vx: 2.2 + Math.random() * 2.2,
                vy: -2.4 + Math.random(),
                drag: 0.96,
                gravity: 0.24,
                bounceY: Math.round(P1_FOOT.y * h),
                size: 13,
                scaleStart: 1.0,
                scaleEnd: 0.45,
                maxLife: 420,
                celKind: 'droplet',
                ramp: pal,
              });
            }
          } else if (spec.variant === 'quake' || spec.variant === 'boulders') {
            if (backCtx) {
              drawTectonicFissure(backCtx, eff.dstX, dstFloorY - 2, w * 0.55, actionP, pal);
              drawGroundShockwave(backCtx, eff.dstX, dstFloorY - 2, 72, actionP, pal, glow);
            }
            if (!eff.impactSpawned) {
              triggerImpactOnce();
              for (let i = 0; i < 16; i++) {
                spawnParticle({
                  plane: i % 3 === 0 ? 'back' : 'front',
                  x: Math.round((w * (i + 1)) / 17),
                  y: dstFloorY - 6,
                  vx: (Math.random() - 0.5) * 2.2,
                  vy: -3.6 - Math.random() * 2.8,
                  drag: 0.98,
                  gravity: 0.3,
                  bounceY: Math.round(h * 0.86),
                  vRot: (Math.random() - 0.5) * 0.25,
                  size: 16,
                  scaleStart: 1.1,
                  scaleEnd: 0.65,
                  maxLife: 540,
                  celKind: 'rock',
                  ramp: pal,
                });
              }
            }
          } else if (spec.variant === 'blizzard' || spec.variant === 'cyclone') {
            if (!eff.impactSpawned && actionP > 0.45) triggerImpactOnce();
            if (backCtx) drawElementalVortex(backCtx, eff.dstX, eff.dstY, 44, actionP, pal, glow, true);
            drawElementalVortex(frontCtx, eff.dstX, eff.dstY, 44, actionP, pal, glow, false);
            if (eff.age - eff.trailTick > 36) {
              eff.trailTick = eff.age;
              spawnParticle({
                plane: Math.random() < 0.35 ? 'back' : 'front',
                x: Math.round(Math.random() * w),
                y: Math.round(Math.random() * h * 0.65),
                vx: spec.variant === 'blizzard' ? -4.4 : 3.2,
                vy: spec.variant === 'blizzard' ? 3.0 : -1.5,
                vRot: 0.14,
                size: 14,
                scaleStart: 1.0,
                scaleEnd: 0.4,
                maxLife: 460,
                celKind: pal.celKind,
                ramp: pal,
                additive: spec.variant === 'blizzard',
                glow: spec.variant === 'blizzard',
              });
            }
          } else {
            if (!eff.impactSpawned && actionP > 0.45) triggerImpactOnce();
            if (backCtx) {
              drawGroundLightPool(backCtx, eff.srcX, srcFloorY - 4, 80, Math.sin(actionP * Math.PI) * 0.65, glow);
              drawGroundShockwave(backCtx, eff.srcX, srcFloorY - 4, Math.round(w * 0.45), actionP, pal, glow);
            }
          }
        } else if (spec.archetype === 'status') {
          if (!eff.impactSpawned && actionP > 0.2) triggerImpactOnce();
          if (backCtx) {
            drawGroundLightPool(backCtx, eff.srcX, srcFloorY - 4, 44, Math.sin(actionP * Math.PI) * 0.5, glow);
            drawElementalVortex(backCtx, eff.srcX, eff.srcY, 32, actionP, pal, glow, true);
          }
          drawElementalVortex(frontCtx, eff.srcX, eff.srcY, 32, actionP, pal, glow, false);

          if (spec.variant === 'blades') {
            for (let i = 0; i < 4; i++) {
              const ang = actionP * Math.PI * 3 + (i * Math.PI) / 2;
              const bx = Math.round(eff.srcX + Math.cos(ang) * 32);
              const by = Math.round(eff.srcY + Math.sin(ang) * 14 - actionP * 18);
              const isBack = Math.sin(ang) < 0;
              const targetCanvas = isBack && backCtx ? backCtx : frontCtx;
              const blade = getVfxCel('icicle', 0, TYPE_VFX_PALETTE.Steel);
              if (blade) {
                targetCanvas.drawImage(blade, bx - 8, by - 8, 16, 16);
              }
            }
          }
        }
      };

      const renderFrame = (timeMs: number) => {
        rafId = 0;
        const rawDt = Math.min(48, Math.max(4, timeMs - prevTimeMs));
        prevTimeMs = timeMs;
        const dt60 = rawDt / (1000 / 60);

        const { field: curField, p1Conditions: p1C, p2Conditions: p2C, reducedMotion: isReduced } = stateRef.current;
        const w = canvas.width;
        const h = canvas.height;
        const backCanvas = backCanvasRef?.current ?? null;
        const backCtx = backCanvas ? backCanvas.getContext('2d') : null;

        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, w, h);
        if (backCtx && backCanvas) {
          backCtx.imageSmoothingEnabled = false;
          backCtx.clearRect(0, 0, backCanvas.width, backCanvas.height);
        }

        // Persistent Side Hazards (drawn on Back Plane so sprites stand cleanly in front!)
        const hazardCtx = backCtx ?? ctx;
        const drawHazards = (cond: SideConditions, cx: number, cy: number) => {
          if (cond.stealthRock) {
            const sec = timeMs * 0.0015;
            const cel = getVfxCel('rock', 0, TYPE_VFX_PALETTE.Rock);
            for (let i = 0; i < 4; i++) {
              const ang = sec + (i * Math.PI) / 2;
              const rx = Math.round(cx + Math.cos(ang) * 52);
              const ry = Math.round(cy + 6 + Math.sin(ang) * 11);
              if (cel) hazardCtx.drawImage(cel, rx - 6, ry - 6, 12, 12);
              else {
                hazardCtx.fillStyle = '#B45309';
                hazardCtx.fillRect(rx - 4, ry - 4, 8, 8);
              }
            }
          }
          if (cond.spikes > 0) {
            const n = cond.spikes * 2 + 1;
            for (let i = 0; i < n; i++) {
              const sx = Math.round(cx - 38 + (i * 76) / Math.max(1, n - 1));
              const sy = Math.round(cy + 20 + (i % 2) * 4);
              hazardCtx.fillStyle = '#94A3B8';
              hazardCtx.fillRect(sx - 3, sy - 4, 6, 4);
              hazardCtx.fillStyle = '#E2E8F0';
              hazardCtx.fillRect(sx - 1, sy - 7, 2, 4);
            }
          }
          if (cond.toxicSpikes > 0) {
            const n = cond.toxicSpikes * 2 + 1;
            for (let i = 0; i < n; i++) {
              const sx = Math.round(cx - 32 + (i * 64) / Math.max(1, n - 1));
              const sy = Math.round(cy + 24 - (i % 2) * 3);
              hazardCtx.fillStyle = '#9333EA';
              hazardCtx.fillRect(sx - 3, sy - 4, 6, 4);
              hazardCtx.fillStyle = '#E9D5FF';
              hazardCtx.fillRect(sx - 1, sy - 7, 2, 4);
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
            renderMoveEffect(eff, ctx, backCtx, w, h);
            nextEffects.push(eff);
            continue;
          }
          eff.age += rawDt;
          if (eff.age < eff.duration) {
            renderMoveEffect(eff, ctx, backCtx, w, h);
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

        // Object-Pooled Physics Particles with rotation, scale curves, 4-stop ramps & ground bounce
        const pool = poolRef.current;
        let hasActiveParticle = false;
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = pool[i];
          if (!p.active) continue;
          p.age += rawDt;
          if (p.age >= p.maxLife) {
            p.active = false;
            continue;
          }
          const dragMul = Math.pow(p.drag, dt60);
          p.vx *= dragMul;
          p.vy = p.vy * dragMul + p.gravity * dt60;
          p.x += p.vx * dt60;
          p.y += p.vy * dt60;
          p.rot += p.vRot * dt60;

          if (p.bounceY > 0 && p.y >= p.bounceY && p.vy > 0) {
            p.y = p.bounceY;
            p.vy = -p.vy * 0.46;
            p.vx *= 0.72;
          }

          hasActiveParticle = true;
          const targetCanvasCtx = p.plane === 'back' && backCtx ? backCtx : ctx;
          drawParticleCel(targetCanvasCtx, p);
        }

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
          const backCanvas = backCanvasRef?.current;
          if (backCanvas) {
            backCanvas.width = parent.clientWidth;
            backCanvas.height = parent.clientHeight;
          }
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
    }, [backCanvasRef]);

    return <canvas ref={canvasRef} className="pixelated pointer-events-none absolute inset-0 h-full w-full z-20" />;
  })
);
