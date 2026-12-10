export type CameraTarget = 'neutral' | 'p1' | 'p2';
export type CameraEasing = 'easeOutCubic' | 'easeInOutCubic' | 'easeOutBack';

export interface CameraShotOptions {
  scale?: number;
  duration?: number;
  easing?: CameraEasing;
}

interface ActiveShot {
  fromX: number;
  fromY: number;
  fromScale: number;
  toX: number;
  toY: number;
  toScale: number;
  originX: string;
  originY: string;
  startTime: number;
  duration: number;
  easing: CameraEasing;
  resolve: () => void;
}

const TARGET_COORDS: Record<CameraTarget, { x: number; y: number; originX: string; originY: string }> = {
  neutral: { x: 0, y: 0, originX: '50%', originY: '50%' },
  p1: { x: 14, y: -10, originX: '28%', originY: '74%' },
  p2: { x: -14, y: 10, originX: '72%', originY: '38%' },
};

function applyEasing(t: number, kind: CameraEasing): number {
  const c = Math.max(0, Math.min(1, t));
  if (kind === 'easeOutCubic') {
    return 1 - Math.pow(1 - c, 3);
  }
  if (kind === 'easeInOutCubic') {
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

export class BattleCameraController {
  private el: HTMLElement | null = null;
  private enabled = true;
  private reducedMotion = false;
  private curX = 0;
  private curY = 0;
  private curScale = 1;
  private curOriginX = '50%';
  private curOriginY = '50%';
  private activeShot: ActiveShot | null = null;
  private shakeAmp = 0;
  private shakeEndAt = 0;
  private shakeDuration = 200;
  private rafId = 0;
  private idleStart = typeof performance !== 'undefined' ? performance.now() : 0;

  /** Shared mutable offset read by ArenaCanvasRenderer for subtle sky/far counter-parallax ONLY. */
  public readonly parallaxOffset = { x: 0, y: 0 };

  private onVisibility = () => {
    if (typeof document !== 'undefined' && document.hidden) {
      this.stopRaf();
    } else if (this.shouldRunRaf()) {
      this.ensureRaf();
    }
  };

  public attach(el: HTMLElement | null) {
    if (this.el === el) return;
    this.el = el;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility);
      if (el) {
        document.addEventListener('visibilitychange', this.onVisibility);
      }
    }
    this.applyTransform(0, 0, 1);
    if (el && this.shouldRunRaf()) {
      this.ensureRaf();
    } else if (!el) {
      this.stopRaf();
    }
  }

  public setOptions(opts: { enabled: boolean; reducedMotion: boolean }) {
    this.enabled = opts.enabled;
    this.reducedMotion = opts.reducedMotion;

    if (!this.enabled || this.reducedMotion) {
      if (this.activeShot) {
        const res = this.activeShot.resolve;
        this.activeShot = null;
        res();
      }
      this.shakeAmp = 0;
      this.curX = 0;
      this.curY = 0;
      this.curScale = 1;
      this.curOriginX = '50%';
      this.curOriginY = '50%';
      this.applyTransform(0, 0, 1);
      this.stopRaf();
      return;
    }

    if (this.el && this.shouldRunRaf()) {
      this.ensureRaf();
    }
  }

  public shot(target: CameraTarget, opts?: CameraShotOptions): Promise<void> {
    if (this.activeShot) {
      const prevResolve = this.activeShot.resolve;
      this.activeShot = null;
      prevResolve();
    }

    if (!this.enabled || this.reducedMotion || !this.el) {
      return Promise.resolve();
    }

    const dst = TARGET_COORDS[target];
    const scale = target === 'neutral' ? 1 : (opts?.scale ?? 1.08);
    const duration = Math.max(40, opts?.duration ?? 360);
    const easing = opts?.easing ?? 'easeOutCubic';

    return new Promise<void>((resolve) => {
      this.activeShot = {
        fromX: this.curX,
        fromY: this.curY,
        fromScale: this.curScale,
        toX: dst.x,
        toY: dst.y,
        toScale: scale,
        originX: dst.originX,
        originY: dst.originY,
        startTime: performance.now(),
        duration,
        easing,
        resolve,
      };
      this.curOriginX = dst.originX;
      this.curOriginY = dst.originY;
      this.ensureRaf();
    });
  }

  public shake(intensity: number, durationMs = 200) {
    if (!this.enabled || this.reducedMotion || !this.el || intensity <= 0) return;
    const now = performance.now();
    this.shakeAmp = Math.max(this.shakeAmp, intensity);
    this.shakeDuration = Math.max(60, durationMs);
    this.shakeEndAt = now + this.shakeDuration;
    this.ensureRaf();
  }

  public destroy() {
    if (this.activeShot) {
      const res = this.activeShot.resolve;
      this.activeShot = null;
      res();
    }
    this.stopRaf();
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibility);
    }
    this.el = null;
  }

  private shouldRunRaf(): boolean {
    if (!this.el || !this.enabled || this.reducedMotion) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    return true;
  }

  private ensureRaf() {
    if (this.rafId !== 0 || !this.shouldRunRaf()) return;
    this.rafId = requestAnimationFrame(this.tick);
  }

  private stopRaf() {
    if (this.rafId !== 0) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private applyTransform(x: number, y: number, scale: number) {
    this.parallaxOffset.x = x;
    this.parallaxOffset.y = y;
    if (!this.el) return;
    this.el.style.transformOrigin = `${this.curOriginX} ${this.curOriginY}`;
    this.el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  }

  private tick = (now: number) => {
    this.rafId = 0;
    if (!this.shouldRunRaf()) return;

    if (this.activeShot) {
      const s = this.activeShot;
      const elapsed = now - s.startTime;
      const t = Math.min(1, elapsed / s.duration);
      const e = applyEasing(t, s.easing);
      this.curX = s.fromX + (s.toX - s.fromX) * e;
      this.curY = s.fromY + (s.toY - s.fromY) * e;
      this.curScale = s.fromScale + (s.toScale - s.fromScale) * e;

      if (t >= 1) {
        this.curX = s.toX;
        this.curY = s.toY;
        this.curScale = s.toScale;
        this.activeShot = null;
        s.resolve();
      }
    } else {
      // Gentle idle camera sway (±4px, 8s loop) around neutral
      const phase = ((now - this.idleStart) / 8000) * Math.PI * 2;
      const idleX = Math.sin(phase) * 4;
      const idleY = Math.cos(phase * 0.5) * 1.6;
      this.curX += (idleX - this.curX) * 0.06;
      this.curY += (idleY - this.curY) * 0.06;
      this.curScale += (1 - this.curScale) * 0.08;
    }

    let sx = 0;
    let sy = 0;
    if (this.shakeAmp > 0.1 && now < this.shakeEndAt) {
      const rem = (this.shakeEndAt - now) / this.shakeDuration;
      const curAmp = this.shakeAmp * rem;
      sx = (Math.random() * 2 - 1) * curAmp;
      sy = (Math.random() * 2 - 1) * curAmp * 0.7;
    } else {
      this.shakeAmp = 0;
    }

    this.applyTransform(this.curX + sx, this.curY + sy, this.curScale);
    this.rafId = requestAnimationFrame(this.tick);
  };
}
