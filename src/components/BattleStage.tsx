import { memo, useEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { TYPE_COLORS } from '../engine/Gen5Data';
import { ArenaGroundFloor, ArenaMidgroundBackdrop, ArenaSkyBackdrop } from '../graphics/ArenaBackdrop';
import { MoveVfxCanvas } from '../graphics/MoveVfxCanvas';
import { useBattleStore, type CalloutTone, type FloatingCallout } from '../store/useBattleStore';
import type {
  BattleArenaId,
  BoostStat,
  OpponentIntelSlot,
  SideConditions,
  StatusId,
  VisualSidePokemon,
} from '../types/battle';
import { PokemonSprite } from './PokemonSprite';

const ARENA_THEMES: Record<
  BattleArenaId,
  { sky: string; ground: string; platformFill: string; platformRim: string; label: string }
> = {
  grassland: {
    sky: 'from-[#3a7ca5] via-[#6ba6c8] to-[#b5dcb8]',
    ground: 'from-[#568c4d] to-[#34592e]',
    platformFill: 'from-[#7bb65c] to-[#4e8537]',
    platformRim: 'border-[#c5e898]/70',
    label: 'Route 10 Meadow',
  },
  cave: {
    sky: 'from-[#1d1c2b] via-[#2f2d44] to-[#4a4359]',
    ground: 'from-[#3a3545] to-[#231f2b]',
    platformFill: 'from-[#6c6478] to-[#423c4c]',
    platformRim: 'border-[#7dd3fc]/45',
    label: 'Chargestone Cavern',
  },
  city: {
    sky: 'from-[#1e2c4f] via-[#34548a] to-[#7499c4]',
    ground: 'from-[#3d4759] to-[#252c38]',
    platformFill: 'from-[#6a768c] to-[#454f61]',
    platformRim: 'border-[#cbd5e1]/55',
    label: 'Skyarrow Bridge',
  },
  league: {
    sky: 'from-[#1b1533] via-[#332663] to-[#573f8f]',
    ground: 'from-[#2d254a] to-[#1a152e]',
    platformFill: 'from-[#5f508f] to-[#392e5e]',
    platformRim: 'border-[#c4b5fd]/55',
    label: 'Unova League Hall',
  },
  desert: {
    sky: 'from-[#8a512a] via-[#b87946] to-[#e0b879]',
    ground: 'from-[#a87c49] to-[#6e4c28]',
    platformFill: 'from-[#cf9e61] to-[#966a38]',
    platformRim: 'border-[#fde68a]/60',
    label: 'Relic Castle',
  },
  snow: {
    sky: 'from-[#284b6e] via-[#5c86ad] to-[#b7d6ed]',
    ground: 'from-[#9fc2db] to-[#6488a6]',
    platformFill: 'from-[#d9eefc] to-[#8cb5d4]',
    platformRim: 'border-white/75',
    label: 'Dragonspiral Peak',
  },
};

const STATUS_BADGES: Record<StatusId, { label: string; cls: string }> = {
  brn: { label: 'BRN', cls: 'bg-[#e05626] text-white border-[#fca583]' },
  par: { label: 'PAR', cls: 'bg-[#eab308] text-[#111827] border-[#fef08a]' },
  psn: { label: 'PSN', cls: 'bg-[#9333ea] text-white border-[#d8b4fe]' },
  tox: { label: 'TOX', cls: 'bg-[#7e22ce] text-white border-[#e9d5ff]' },
  slp: { label: 'SLP', cls: 'bg-[#64748b] text-white border-[#cbd5e1]' },
  frz: { label: 'FRZ', cls: 'bg-[#38bdf8] text-[#0f172a] border-[#bae6fd]' },
};

const STAT_SHORT: Record<BoostStat, string> = {
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
  accuracy: 'Acc',
  evasion: 'Eva',
};

function getHpColor(pct: number): string {
  if (pct > 50) return 'bg-[#22c55e]';
  if (pct > 20) return 'bg-[#eab308]';
  return 'bg-[#ef4444]';
}

const SideConditionBadges = memo(function SideConditionBadges({
  cond,
  align,
}: {
  cond: SideConditions;
  align: 'left' | 'right';
}) {
  const badges: Array<{ label: string; cls: string }> = [];
  if (cond.stealthRock) badges.push({ label: 'Stealth Rock', cls: 'bg-[#78350f]/90 border-[#f59e0b]/60 text-[#fde68a]' });
  if (cond.spikes > 0) badges.push({ label: `Spikes ×${cond.spikes}`, cls: 'bg-[#44403c]/90 border-[#a8a29e]/60 text-[#f5f5f4]' });
  if (cond.toxicSpikes > 0) badges.push({ label: `T-Spikes ×${cond.toxicSpikes}`, cls: 'bg-[#581c87]/90 border-[#c084fc]/60 text-[#f3e8ff]' });
  if (cond.reflect > 0) badges.push({ label: 'Reflect', cls: 'bg-[#831843]/90 border-[#f472b6]/60 text-[#fce7f3]' });
  if (cond.lightScreen > 0) badges.push({ label: 'Light Screen', cls: 'bg-[#164e63]/90 border-[#22d3ee]/60 text-[#cffafe]' });
  if (cond.tailwind > 0) badges.push({ label: 'Tailwind', cls: 'bg-[#0c4a6e]/90 border-[#38bdf8]/60 text-[#e0f2fe]' });

  if (badges.length === 0) return null;
  return (
    <div className={`flex flex-wrap gap-1 ${align === 'right' ? 'justify-end' : 'justify-start'}`}>
      {badges.map((b) => (
        <span key={b.label} className={`rounded-sm border px-1.5 py-0.5 text-[10px] font-bold shadow ${b.cls}`}>
          {b.label}
        </span>
      ))}
    </div>
  );
});

const HudPlate = memo(function HudPlate({
  mon,
  party,
  isPlayer,
  opponentIntel,
}: {
  mon: VisualSidePokemon | null;
  party: Array<{ fainted: boolean; status: StatusId | null; hpPercent: number }>;
  isPlayer: boolean;
  opponentIntel?: OpponentIntelSlot[];
}) {
  if (!mon) return null;
  const hpPct = Math.max(0, Math.min(100, mon.hpPercent));
  const boostEntries = (Object.entries(mon.boosts) as Array<[BoostStat, number]>).filter(([, v]) => v !== 0);
  const statusBadge = mon.status ? STATUS_BADGES[mon.status] : null;

  return (
    <div className="gen5-hud w-56 sm:w-68 px-3 py-2 text-slate-100 select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-bold text-xs sm:text-sm text-white truncate">{mon.name}</span>
          {mon.gender !== 'N' && (
            <span className={`text-xs font-extrabold ${mon.gender === 'M' ? 'text-sky-400' : 'text-pink-400'}`}>
              {mon.gender === 'M' ? '♂' : '♀'}
            </span>
          )}
          {statusBadge && (
            <span className={`rounded-sm border px-1 py-0 text-[9px] font-pixel font-bold ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
          )}
        </div>
        <span className="font-pixel text-[11px] font-bold text-amber-300 shrink-0">Lv{mon.level}</span>
      </div>

      {/* Types + Party Pokéballs */}
      <div className="mt-1 flex items-center justify-between gap-2">
        <div className="flex gap-1">
          {mon.types.map((t) => {
            const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
            return (
              <span key={t} className={`rounded-sm px-1.5 py-0 text-[9px] font-bold uppercase ${tc.bg} ${tc.text}`}>
                {t}
              </span>
            );
          })}
        </div>
        <div className="flex items-center gap-1">
          {party.map((slot, idx) => {
            const intel = !isPlayer ? opponentIntel?.[idx] : undefined;
            const dotClass = `block h-2 w-2 rounded-full border ${
              slot.fainted
                ? 'border-slate-600 bg-slate-800 opacity-45'
                : slot.status
                  ? 'border-amber-200 bg-amber-400'
                  : 'border-rose-200 bg-[#ef4444]'
            }`;
            if (!intel) {
              return <span key={idx} className={dotClass} />;
            }
            const movesText =
              intel.revealedMoves.length > 0
                ? intel.revealedMoves.map((m) => m.name).join(', ')
                : 'No moves revealed';
            const titleText = `${intel.species} Lv${intel.level} (${intel.fainted ? 'Fainted' : `${Math.ceil(intel.hpPercent)}%`}) — ${movesText}`;
            return (
              <div key={idx} className="group relative flex items-center justify-center" title={titleText}>
                <span className={dotClass} />
                <div className="pointer-events-none invisible group-hover:visible absolute left-1/2 top-full z-50 mt-1.5 w-44 -translate-x-1/2 rounded border border-[#3a4559] bg-[#0c1018]/95 p-2 text-[10px] text-slate-200 shadow-xl">
                  <div className="flex items-center justify-between gap-1 font-bold text-white">
                    <span className="truncate">{intel.species}</span>
                    <span className="text-amber-300">Lv{intel.level}</span>
                  </div>
                  <div className="mt-0.5 text-slate-400">
                    {intel.fainted ? 'Fainted' : `${Math.ceil(intel.hpPercent)}% HP`}
                    {intel.status ? ` · ${intel.status.toUpperCase()}` : ''}
                    {intel.knownItem ? ` · ${intel.knownItem}` : ''}
                  </div>
                  {intel.knownAbility && <div className="text-sky-300">Ability: {intel.knownAbility}</div>}
                  <div className="mt-1 border-t border-[#232c3b] pt-1 text-[9px] text-slate-300">{movesText}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Gen 5 HP Track */}
      <div className="mt-1.5 flex items-center gap-1.5">
        <span className="rounded-sm bg-[#11151d] px-1 py-0.5 font-pixel text-[9px] font-bold text-amber-400 border border-slate-600">
          HP
        </span>
        <div className="h-2.5 flex-1 overflow-hidden rounded-sm border border-slate-500 bg-[#0b0e14] p-[1px]">
          <div
            className={`h-full transition-all duration-700 ease-out ${getHpColor(hpPct)}`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
        <span className="font-pixel text-[10px] font-bold text-slate-200 w-14 text-right">
          {isPlayer ? `${mon.hp}/${mon.maxhp}` : `${Math.ceil(hpPct)}%`}
        </span>
      </div>

      {(boostEntries.length > 0 || mon.substitute) && (
        <div className="mt-1 flex flex-wrap gap-1">
          {mon.substitute && (
            <span className="rounded-sm bg-emerald-900/80 border border-emerald-400/50 px-1 py-0 text-[9px] font-bold text-emerald-200">
              Sub
            </span>
          )}
          {boostEntries.map(([stat, val]) => (
            <span
              key={stat}
              className={`rounded-sm border px-1 py-0 text-[9px] font-bold ${
                val > 0
                  ? 'border-sky-400/50 bg-sky-900/75 text-sky-200'
                  : 'border-rose-400/50 bg-rose-900/75 text-rose-200'
              }`}
            >
              {val > 0 ? `+${val}` : val} {STAT_SHORT[stat]}
            </span>
          ))}
        </div>
      )}
    </div>
  );
});

const CALLOUT_STYLES: Record<CalloutTone, string> = {
  damage: 'border-rose-400/90 bg-rose-950/92 text-rose-100',
  crit: 'border-amber-300 bg-amber-900/95 text-amber-200',
  effective: 'border-emerald-400 bg-emerald-950/92 text-emerald-200',
  heal: 'border-lime-400 bg-emerald-950/92 text-lime-200',
  boost: 'border-sky-400 bg-sky-950/92 text-sky-200',
  unboost: 'border-orange-400 bg-orange-950/92 text-orange-200',
  status: 'border-purple-400 bg-purple-950/92 text-purple-200',
};

const GEN5_IDLE_ANGLES: Array<{ x: number; y: number; zoom: number; durationMs: number }> = [
  { x: 0, y: 0, zoom: 1.02, durationMs: 5200 },
  { x: 16, y: -9, zoom: 1.07, durationMs: 4600 },
  { x: -6, y: 7, zoom: 1.05, durationMs: 4200 },
  { x: -17, y: 9, zoom: 1.07, durationMs: 4600 },
];

const CalloutStack = memo(function CalloutStack({ items }: { items: FloatingCallout[] }) {
  if (items.length === 0) return null;
  return (
    <div className="pointer-events-none absolute -top-7 left-1/2 z-40 w-0">
      {items.map((item, idx) => (
        <div
          key={item.id}
          style={{ top: `${-idx * 24}px` }}
          className={`animate-callout-float absolute left-0 whitespace-nowrap rounded-sm border px-2 py-0.5 font-pixel text-[11px] font-bold shadow-lg ${CALLOUT_STYLES[item.tone]}`}
        >
          {item.text}
        </div>
      ))}
    </div>
  );
});

export function BattleStage() {
  const {
    visualState,
    opponentIntel,
    arena,
    phase,
    stageEffect,
    activeVfx,
    aiThinking,
    movingCamera,
    callouts,
  } = useBattleStore(
    useShallow((s) => ({
      visualState: s.visualState,
      opponentIntel: s.opponentIntel,
      arena: s.arena,
      phase: s.phase,
      stageEffect: s.stageEffect,
      activeVfx: s.activeVfx,
      aiThinking: s.aiThinking,
      movingCamera: s.movingCamera,
      callouts: s.callouts,
    }))
  );
  const theme = ARENA_THEMES[arena];

  const skyLayerRef = useRef<HTMLDivElement | null>(null);
  const midLayerRef = useRef<HTMLDivElement | null>(null);
  const stageLayerRef = useRef<HTMLDivElement | null>(null);

  const cameraConfigRef = useRef<{ cameraFocus: 'neutral' | 'p1' | 'p2'; movingCamera: boolean }>({
    cameraFocus: 'neutral',
    movingCamera: true,
  });
  const kickCameraRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    cameraConfigRef.current = {
      cameraFocus: stageEffect.cameraFocus,
      movingCamera,
    };
    kickCameraRef.current?.();
  }, [stageEffect.cameraFocus, movingCamera]);

  useEffect(() => {
    let rafId = 0;
    let curX = 0;
    let curY = 0;
    let curZoom = 1.0;
    let angleIdx = 0;
    let angleStartedAt = performance.now();

    const applyTransform = (x: number, y: number, zoom: number) => {
      if (skyLayerRef.current) {
        const skyZoom = 1 + (zoom - 1) * 0.4;
        skyLayerRef.current.style.transform = `translate3d(${(x * 0.35).toFixed(2)}px, ${(y * 0.35).toFixed(2)}px, 0) scale(${skyZoom.toFixed(4)})`;
      }
      if (midLayerRef.current) {
        const midZoom = 1 + (zoom - 1) * 0.72;
        midLayerRef.current.style.transform = `translate3d(${(x * 0.65).toFixed(2)}px, ${(y * 0.65).toFixed(2)}px, 0) scale(${midZoom.toFixed(4)})`;
      }
      if (stageLayerRef.current) {
        stageLayerRef.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${zoom.toFixed(4)})`;
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (document.hidden) return;

      const cfg = cameraConfigRef.current;
      let targetX = 0;
      let targetY = 0;
      let targetZoom = 1.0;
      let damping = 0.045;

      if (!cfg.movingCamera) {
        damping = 0.11;
      } else if (cfg.cameraFocus === 'p1') {
        targetX = 24;
        targetY = -14;
        targetZoom = 1.11;
        damping = 0.095;
      } else if (cfg.cameraFocus === 'p2') {
        targetX = -24;
        targetY = 14;
        targetZoom = 1.11;
        damping = 0.095;
      } else {
        const curAngle = GEN5_IDLE_ANGLES[angleIdx];
        if (now - angleStartedAt >= curAngle.durationMs) {
          angleIdx = (angleIdx + 1) % GEN5_IDLE_ANGLES.length;
          angleStartedAt = now;
        }
        const angle = GEN5_IDLE_ANGLES[angleIdx];
        const t = now * 0.00075;
        targetX = angle.x + Math.sin(t * 0.85) * 4.5;
        targetY = angle.y + Math.cos(t * 0.65) * 2.5;
        targetZoom = angle.zoom;
        damping = 0.024;
      }

      curX += (targetX - curX) * damping;
      curY += (targetY - curY) * damping;
      curZoom += (targetZoom - curZoom) * damping;

      if (
        !cfg.movingCamera &&
        Math.abs(curX) < 0.05 &&
        Math.abs(curY) < 0.05 &&
        Math.abs(curZoom - 1) < 0.0005
      ) {
        curX = 0;
        curY = 0;
        curZoom = 1.0;
        applyTransform(0, 0, 1);
        return;
      }

      applyTransform(curX, curY, curZoom);
      rafId = requestAnimationFrame(tick);
    };

    const kick = () => {
      if (document.hidden || rafId !== 0) return;
      rafId = requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (document.hidden && rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && cameraConfigRef.current.movingCamera) {
        angleStartedAt = performance.now();
        kick();
      }
    };

    kickCameraRef.current = kick;
    document.addEventListener('visibilitychange', onVisibilityChange);
    kick();

    return () => {
      kickCameraRef.current = null;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (rafId !== 0) cancelAnimationFrame(rafId);
    };
  }, []);

  const weather = visualState?.field.weather;
  const awaitingPlayer = phase === 'waiting_player' || phase === 'force_switch';
  const p1Callouts = useMemo(() => callouts.filter((c) => c.side === 'p1'), [callouts]);
  const p2Callouts = useMemo(() => callouts.filter((c) => c.side === 'p2'), [callouts]);

  return (
    <div className="sd-panel overflow-hidden rounded-md">
      {/* Main 16:10 Gen 5 Battle Viewport */}
      <div
        className={`relative h-[320px] sm:h-[380px] w-full overflow-hidden bg-gradient-to-b ${theme.sky} ${
          stageEffect.stageShake ? 'animate-stage-shake' : ''
        }`}
      >
        {/* Parallax Layer 1 (0.35x): Distant Sky, Celestial Glow & Atmosphere */}
        <div
          ref={skyLayerRef}
          className="pointer-events-none absolute -inset-6 will-change-transform"
        >
          <ArenaSkyBackdrop arena={arena} />
        </div>

        {/* Parallax Layer 2 (0.65x): Midground Unova Landmarks & Silhouettes */}
        <div
          ref={midLayerRef}
          className="pointer-events-none absolute -inset-x-6 -top-4 h-[90%] will-change-transform"
        >
          <ArenaMidgroundBackdrop arena={arena} />
        </div>

        {/* Parallax Layer 3 (1.0x): Perspective Floor, Platforms, Sprites, Callouts & Move/Hazard VFX */}
        <div ref={stageLayerRef} className="relative h-full w-full will-change-transform">
          {/* Perspective Ground Plane */}
          <div
            className={`absolute -inset-x-6 bottom-[-18px] h-[48%] overflow-hidden bg-gradient-to-b ${theme.ground} border-t border-white/15 shadow-[inset_0_16px_26px_rgba(0,0,0,0.22)]`}
          >
            <ArenaGroundFloor arena={arena} />
          </div>

          {/* Gen 5 Dramatic Move Stage Dimming & Type-Tinted Spotlight */}
          <div
            className="pointer-events-none absolute -inset-10 z-[5] transition-opacity duration-300 ease-out"
            style={{
              opacity: stageEffect.stageDim ? stageEffect.stageDim.opacity : 0,
              background: stageEffect.stageDim
                ? `radial-gradient(ellipse at 50% 48%, ${stageEffect.stageDim.tintHex}33 0%, rgba(5, 8, 18, 0.88) 68%, rgba(2, 4, 12, 0.96) 100%)`
                : 'rgba(5, 8, 18, 0.85)',
            }}
          />

          {/* Opponent Platform & Sprite */}
          <div className="absolute right-[8%] sm:right-[13%] top-[23%] z-10 flex flex-col items-center">
            {visualState && (
              <div className="mb-1">
                <SideConditionBadges cond={visualState.p2Conditions} align="right" />
              </div>
            )}
            <div className="relative flex items-end justify-center">
              {/* Cast shadow under platform */}
              <div className="absolute -bottom-4 h-7 w-48 sm:w-56 rounded-[100%] bg-black/40 blur-[3px]" />
              {/* Beveled 3D battle base */}
              <div
                className={`absolute -bottom-3 h-10 w-44 sm:w-52 rounded-[100%] border-2 border-b-[6px] bg-gradient-to-b ${theme.platformFill} ${theme.platformRim} shadow-[0_8px_16px_rgba(0,0,0,0.5),inset_0_2px_4px_rgba(255,255,255,0.28)]`}
              >
                <div className="mx-auto mt-1.5 h-5 w-[74%] rounded-[100%] border border-white/25 bg-black/15" />
                <div className="mx-auto -mt-3.5 h-2.5 w-[44%] rounded-[100%] bg-white/10" />
              </div>
              <CalloutStack items={p2Callouts} />
              <div className="relative z-10 pb-1">
                {visualState?.p2Active && !visualState.p2Active.fainted && (
                  <PokemonSprite
                    species={visualState.p2Active.species}
                    num={visualState.p2Active.num}
                    shiny={visualState.p2Active.shiny}
                    substitute={visualState.p2Active.substitute}
                    animState={stageEffect.p2Anim}
                    sizeClass="h-28 w-28 sm:h-36 sm:w-36"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Player Platform & Sprite */}
          <div className="absolute left-[7%] sm:left-[12%] bottom-[7%] z-10 flex flex-col items-center">
            <div className="relative flex items-end justify-center">
              {/* Cast shadow under platform */}
              <div className="absolute -bottom-4 h-8 w-56 sm:w-68 rounded-[100%] bg-black/45 blur-[3px]" />
              {/* Beveled 3D battle base */}
              <div
                className={`absolute -bottom-3 h-12 w-52 sm:w-64 rounded-[100%] border-2 border-b-[7px] bg-gradient-to-b ${theme.platformFill} ${theme.platformRim} shadow-[0_10px_20px_rgba(0,0,0,0.55),inset_0_2px_5px_rgba(255,255,255,0.28)]`}
              >
                <div className="mx-auto mt-2 h-6 w-[74%] rounded-[100%] border border-white/25 bg-black/15" />
                <div className="mx-auto -mt-4 h-3 w-[44%] rounded-[100%] bg-white/10" />
              </div>
              <CalloutStack items={p1Callouts} />
              <div className="relative z-10 pb-1">
                {visualState?.p1Active && !visualState.p1Active.fainted && (
                  <PokemonSprite
                    species={visualState.p1Active.species}
                    num={visualState.p1Active.num}
                    back
                    shiny={visualState.p1Active.shiny}
                    substitute={visualState.p1Active.substitute}
                    animState={stageEffect.p1Anim}
                    sizeClass="h-32 w-32 sm:h-44 sm:w-44"
                  />
                )}
              </div>
            </div>
            {visualState && (
              <div className="mt-2">
                <SideConditionBadges cond={visualState.p1Conditions} align="left" />
              </div>
            )}
          </div>

          {/* Field Hazards, Weather Particles, Pokéball Throw & Signature Move VFX */}
          {visualState && (
            <MoveVfxCanvas
              field={visualState.field}
              p1Conditions={visualState.p1Conditions}
              p2Conditions={visualState.p2Conditions}
              vfx={activeVfx}
            />
          )}
        </div>

        {/* Fixed DS Screen Glass Elements */}
        <div className="ds-scanlines pointer-events-none absolute inset-0 z-20 opacity-25" />

        {/* Weather / Trick Room Field Badges */}
        <div className="absolute top-2.5 right-3 z-30 flex flex-wrap justify-end gap-1">
          {weather && (
            <span className="rounded-sm border border-white/40 bg-slate-950/80 px-2 py-0.5 text-[10px] font-bold text-sky-200">
              {weather === 'RainDance'
                ? 'Rain'
                : weather === 'SunnyDay'
                  ? 'Harsh Sun'
                  : weather === 'Sandstorm'
                    ? 'Sandstorm'
                    : 'Hail'}
            </span>
          )}
          {visualState?.field.trickRoom && (
            <span className="rounded-sm border border-fuchsia-300/50 bg-fuchsia-950/85 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200">
              Trick Room
            </span>
          )}
        </div>

        {/* Opponent HUD Plate */}
        <div className="absolute left-2.5 top-2.5 z-30">
          <HudPlate
            mon={visualState?.p2Active ?? null}
            party={visualState?.p2Party ?? []}
            isPlayer={false}
            opponentIntel={opponentIntel}
          />
        </div>

        {/* Player HUD Plate */}
        <div className="absolute right-2.5 bottom-2.5 z-30">
          <HudPlate
            mon={visualState?.p1Active ?? null}
            party={visualState?.p1Party ?? []}
            isPlayer={true}
          />
        </div>
      </div>

      {/* Gen 5 DS Dialogue Bar */}
      <div className="gen5-textbox flex items-center justify-between gap-3 px-3.5 py-2.5 text-slate-100">
        <div className="flex items-center gap-2 min-w-0">
          <span className="truncate font-pixel text-xs sm:text-sm">{stageEffect.caption}</span>
          {awaitingPlayer && <span className="animate-bounce text-amber-400 text-xs">▼</span>}
        </div>
        {aiThinking && (
          <span className="shrink-0 rounded-sm border border-sky-400/40 bg-sky-950/70 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
            AI thinking...
          </span>
        )}
      </div>
    </div>
  );
}
