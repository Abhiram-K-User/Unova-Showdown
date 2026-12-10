import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { pokemonAudio } from '../audio/PokemonAudioEngine';
import { TYPE_COLORS } from '../engine/Gen5Data';
import { ArenaCanvasRenderer } from '../graphics/ArenaCanvasRenderer';
import { ARENA_CONFIGS } from '../graphics/ArenaConfig';
import { MoveVfxCanvas, type ActiveVfxTrigger } from '../graphics/MoveVfxCanvas';
import { useBattleStore, type CalloutTone, type FloatingCallout } from '../store/useBattleStore';
import type {
  BoostStat,
  OpponentIntelSlot,
  PlaybackSpeed,
  SideConditions,
  StatusId,
  VisualSidePokemon,
} from '../types/battle';
import { PokemonSprite } from './PokemonSprite';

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
  if (pct > 50) return 'bg-[#22C55E]';
  if (pct > 20) return 'bg-[#EAB308]';
  return 'bg-[#EF4444]';
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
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
        <span key={b.label} className={`rounded border px-1.5 py-0.5 text-[10px] font-bold shadow ${b.cls}`}>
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
  speed,
  reducedMotion,
  opponentIntel,
}: {
  mon: VisualSidePokemon | null;
  party: Array<{ fainted: boolean; status: StatusId | null; hpPercent: number }>;
  isPlayer: boolean;
  speed: PlaybackSpeed;
  reducedMotion: boolean;
  opponentIntel?: OpponentIntelSlot[];
}) {
  const barRef = useRef<HTMLDivElement | null>(null);
  const prevHpRef = useRef<number>(mon?.hpPercent ?? 100);
  const prevSpeciesRef = useRef<string | null>(mon?.species ?? null);
  const hpPct = mon ? Math.max(0, Math.min(100, mon.hpPercent)) : 0;

  useEffect(() => {
    const bar = barRef.current;
    if (!bar || !mon) return;

    const speciesChanged = prevSpeciesRef.current !== mon.species;
    const prevHp = speciesChanged ? hpPct : prevHpRef.current;
    const drop = Math.max(0, prevHp - hpPct);

    prevSpeciesRef.current = mon.species;
    prevHpRef.current = hpPct;

    if (speciesChanged || reducedMotion || speed === 'instant') {
      bar.style.transitionDelay = '0ms';
      bar.style.transitionDuration = reducedMotion ? '120ms' : '0ms';
      bar.style.width = `${hpPct}%`;
      return;
    }

    const delayMs = drop > 0 ? (speed === 'fast' ? 85 : 170) : 0;
    const durationMs = Math.min(950, Math.max(220, Math.round((180 + drop * 8) * (speed === 'fast' ? 0.55 : 1))));
    bar.style.transitionDelay = `${delayMs}ms`;
    bar.style.transitionDuration = `${durationMs}ms`;
    bar.style.width = `${hpPct}%`;
  }, [mon, hpPct, speed, reducedMotion]);

  if (!mon) return null;
  const boostEntries = (Object.entries(mon.boosts) as Array<[BoostStat, number]>).filter(([, v]) => v !== 0);
  const statusBadge = mon.status ? STATUS_BADGES[mon.status] : null;

  return (
    <div className="gen5-hud w-48 sm:w-60 xl:w-64 px-3 py-2 text-[#E6EAF2] select-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-semibold text-xs sm:text-sm text-[#E6EAF2] truncate">{mon.name}</span>
          {mon.gender !== 'N' && (
            <span className={`text-xs font-bold ${mon.gender === 'M' ? 'text-sky-400' : 'text-pink-400'}`}>
              {mon.gender === 'M' ? '♂' : '♀'}
            </span>
          )}
          {statusBadge && (
            <span className={`rounded border px-1 py-0 text-[10px] font-bold ${statusBadge.cls}`}>
              {statusBadge.label}
            </span>
          )}
        </div>
        <span className="text-xs font-semibold text-[#8A94A8] shrink-0 tabular-nums">Lv.{mon.level}</span>
      </div>

      {/* Types + Party Pokéballs */}
      <div className="mt-1 flex items-center justify-between gap-2">
        <div className="flex gap-1">
          {mon.types.map((t) => {
            const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
            return (
              <span key={t} className={`rounded px-1.5 py-0 text-[10px] font-semibold uppercase ${tc.bg} ${tc.text}`}>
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
                  : 'border-rose-200 bg-[#EF4444]'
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
                <div className="pointer-events-none invisible group-hover:visible absolute left-1/2 top-full z-50 mt-1.5 w-44 -translate-x-1/2 rounded-lg border border-[#263045] bg-[#131A26]/95 p-2 text-xs text-[#E6EAF2] shadow-xl">
                  <div className="flex items-center justify-between gap-1 font-semibold">
                    <span className="truncate">{intel.species}</span>
                    <span className="text-[#8A94A8] tabular-nums">Lv.{intel.level}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#8A94A8]">
                    {intel.fainted ? 'Fainted' : `${Math.ceil(intel.hpPercent)}% HP`}
                    {intel.status ? ` · ${intel.status.toUpperCase()}` : ''}
                    {intel.knownItem ? ` · ${intel.knownItem}` : ''}
                  </div>
                  {intel.knownAbility && <div className="text-[11px] text-sky-300">Ability: {intel.knownAbility}</div>}
                  <div className="mt-1 border-t border-[#263045] pt-1 text-[11px] text-[#E6EAF2]">{movesText}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Gen 5 Stepped / Post-Impact Proportional HP Bar */}
      <div className="mt-1.5 flex items-center gap-1.5">
        <span className="rounded bg-[#0B0F17] px-1 py-0.5 text-[10px] font-bold text-[#F5B53F] border border-[#263045]">
          HP
        </span>
        <div className="h-2 flex-1 overflow-hidden rounded-full border border-[#263045] bg-[#0B0F17] p-[1px]">
          <div
            ref={barRef}
            className={`h-full rounded-full transition-[width] ease-out ${getHpColor(hpPct)}`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
        <span className="text-[11px] font-semibold text-[#E6EAF2] w-13 text-right tabular-nums">
          {isPlayer ? `${mon.hp}/${mon.maxhp}` : `${Math.ceil(hpPct)}%`}
        </span>
      </div>

      {(boostEntries.length > 0 || mon.substitute) && (
        <div className="mt-1 flex flex-wrap gap-1">
          {mon.substitute && (
            <span className="rounded bg-emerald-900/80 border border-emerald-400/50 px-1 py-0 text-[10px] font-bold text-emerald-200">
              Sub
            </span>
          )}
          {boostEntries.map(([stat, val]) => (
            <span
              key={stat}
              className={`rounded border px-1 py-0 text-[10px] font-bold ${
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

const CalloutStack = memo(function CalloutStack({ items }: { items: FloatingCallout[] }) {
  if (items.length === 0) return null;
  return (
    <div className="pointer-events-none absolute -top-7 left-1/2 z-40 w-0">
      {items.map((item, idx) => (
        <div
          key={item.id}
          style={{ top: `${-idx * 24}px` }}
          className={`animate-callout-float absolute left-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-bold shadow-md ${CALLOUT_STYLES[item.tone]}`}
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
    speed,
    phase,
    stageEffect,
    activeVfx,
    movingCamera,
    callouts,
  } = useBattleStore(
    useShallow((s) => ({
      visualState: s.visualState,
      opponentIntel: s.opponentIntel,
      arena: s.arena,
      speed: s.speed,
      phase: s.phase,
      stageEffect: s.stageEffect,
      activeVfx: s.activeVfx,
      movingCamera: s.movingCamera,
      callouts: s.callouts,
    }))
  );

  const reducedMotion = usePrefersReducedMotion();
  const arenaCfg = ARENA_CONFIGS[arena];
  const weather = visualState?.field.weather;

  const p1LowHp = Boolean(
    phase !== 'setup' &&
      phase !== 'ended' &&
      visualState?.p1Active &&
      !visualState.p1Active.fainted &&
      visualState.p1Active.hpPercent > 0 &&
      visualState.p1Active.hpPercent <= 20
  );

  useEffect(() => {
    if (p1LowHp) {
      pokemonAudio.startLowHpLoop();
    } else {
      pokemonAudio.stopLowHpLoop();
    }
    return () => pokemonAudio.stopLowHpLoop();
  }, [p1LowHp]);

  const enrichedVfx = useMemo<ActiveVfxTrigger | null>(() => {
    if (!activeVfx) return null;
    if (activeVfx.kind !== 'hit') return activeVfx;
    const recentCallouts = callouts.filter((c) => c.side === activeVfx.side);
    const hasSuper = recentCallouts.some((c) => c.text === 'SUPER!');
    const hasResisted = recentCallouts.some((c) => c.text === 'RESISTED');
    return {
      ...activeVfx,
      effectiveness: hasSuper ? 'super' : hasResisted ? 'resisted' : undefined,
    };
  }, [activeVfx, callouts]);

  const p1Callouts = useMemo(() => callouts.filter((c) => c.side === 'p1'), [callouts]);
  const p2Callouts = useMemo(() => callouts.filter((c) => c.side === 'p2'), [callouts]);

  return (
    <div className="ds-window overflow-hidden flex-1 min-h-0 flex flex-col">
      {/* Fluid 5-Layer Pixel-Art Arena Viewport */}
      <div
        className={`relative w-full flex-1 min-h-[250px] sm:min-h-[300px] lg:min-h-0 overflow-hidden bg-[#0B0F17] ${
          stageEffect.stageShake && !reducedMotion ? 'animate-stage-shake' : ''
        }`}
      >
        <ArenaCanvasRenderer
          arena={arena}
          weather={weather}
          movingCamera={movingCamera}
          cameraFocus={stageEffect.cameraFocus}
          shakeActive={stageEffect.stageShake}
          reducedMotion={reducedMotion}
        />

        {/* Subtle Move Spotlight Dimming */}
        <div
          className="pointer-events-none absolute inset-0 z-[5] transition-opacity duration-300 ease-out"
          style={{
            opacity: stageEffect.stageDim ? stageEffect.stageDim.opacity : 0,
            background: stageEffect.stageDim
              ? `radial-gradient(ellipse at 50% 48%, ${stageEffect.stageDim.tintHex}28 0%, rgba(5, 8, 18, 0.78) 70%, rgba(2, 4, 12, 0.9) 100%)`
              : 'rgba(5, 8, 18, 0.78)',
          }}
        />

        {/* Opponent Platform Contact Shadow & Sprite */}
        <div className="absolute right-[8%] sm:right-[13%] top-[22%] z-10 flex flex-col items-center">
          {visualState && (
            <div className="mb-1">
              <SideConditionBadges cond={visualState.p2Conditions} align="right" />
            </div>
          )}
          <div className="relative flex items-end justify-center">
            <div className="pointer-events-none absolute -bottom-1 h-4 w-28 sm:w-36 rounded-[100%] bg-black/45" />
            <CalloutStack items={p2Callouts} />
            <div className="relative z-10 pb-1">
              {visualState?.p2Active && !visualState.p2Active.fainted && (
                <PokemonSprite
                  species={visualState.p2Active.species}
                  num={visualState.p2Active.num}
                  shiny={visualState.p2Active.shiny}
                  substitute={visualState.p2Active.substitute}
                  animState={stageEffect.p2Anim}
                  rimColor={arenaCfg.rimColor}
                  sizeClass="h-24 w-24 sm:h-32 sm:w-32 2xl:h-40 2xl:w-40"
                />
              )}
            </div>
          </div>
        </div>

        {/* Player Platform Contact Shadow & Sprite */}
        <div className="absolute left-[7%] sm:left-[12%] bottom-[8%] z-10 flex flex-col items-center">
          <div className="relative flex items-end justify-center">
            <div className="pointer-events-none absolute -bottom-1 h-5 w-36 sm:w-44 rounded-[100%] bg-black/50" />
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
                  rimColor={arenaCfg.rimColor}
                  sizeClass="h-28 w-28 sm:h-36 sm:w-36 xl:h-40 xl:w-40 2xl:h-48 2xl:w-48"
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

        {/* Object-Pooled Pixel Move/Impact/Weather VFX */}
        {visualState && (
          <MoveVfxCanvas
            field={visualState.field}
            p1Conditions={visualState.p1Conditions}
            p2Conditions={visualState.p2Conditions}
            vfx={enrichedVfx}
            speed={speed}
            reducedMotion={reducedMotion}
          />
        )}

        {/* Fixed DS Screen Glass Scanline Overlay */}
        <div className="ds-scanlines pointer-events-none absolute inset-0 z-20 opacity-20" />

        {/* Weather / Trick Room Badges */}
        <div className="absolute top-2.5 right-3 z-30 flex flex-wrap justify-end gap-1">
          {weather && (
            <span className="rounded-md border border-[#263045] bg-[#131A26]/90 px-2 py-0.5 text-xs font-semibold text-sky-300">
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
            <span className="rounded-md border border-fuchsia-400/40 bg-[#131A26]/90 px-2 py-0.5 text-xs font-semibold text-fuchsia-300">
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
            speed={speed}
            reducedMotion={reducedMotion}
            opponentIntel={opponentIntel}
          />
        </div>

        {/* Player HUD Plate */}
        <div className="absolute right-2.5 bottom-2.5 z-30">
          <HudPlate
            mon={visualState?.p1Active ?? null}
            party={visualState?.p1Party ?? []}
            isPlayer={true}
            speed={speed}
            reducedMotion={reducedMotion}
          />
        </div>
      </div>
    </div>
  );
}
