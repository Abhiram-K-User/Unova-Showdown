import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { pokemonAudio } from '../audio/PokemonAudioEngine';
import { dex5, TYPE_COLORS } from '../engine/Gen5Data';
import { ArenaCanvasRenderer } from '../graphics/ArenaCanvasRenderer';
import { ARENA_CONFIGS } from '../graphics/ArenaConfig';
import { BattleCameraController } from '../graphics/BattleCameraController';
import { MoveVfxCanvas, type MoveVfxHandle } from '../graphics/MoveVfxCanvas';
import { getIconSpriteUrl } from '../graphics/SpriteResolver';
import { resolveMoveVfx, TYPE_VFX_PALETTE } from '../graphics/VfxRegistry';
import { registerStageAnimator, useBattleStore, type CalloutTone, type FloatingCallout } from '../store/useBattleStore';
import type {
  AIDifficulty,
  BoostStat,
  OpponentIntelSlot,
  PlaybackSpeed,
  PokemonView,
  SideConditions,
  StatusId,
  VisualSidePokemon,
  VisualStageState,
} from '../types/battle';
import { PokemonSprite } from './PokemonSprite';
import { PixelPokeballIcon } from './ui/PixelIcons';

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

    const delayMs = drop > 0 ? (speed === 'fast' ? 95 : 260) : 0;
    const durationMs = Math.min(1250, Math.max(360, Math.round((340 + drop * 10) * (speed === 'fast' ? 0.48 : 1))));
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
            const dotClass = `block h-2 w-2 rounded-full border ${slot.fainted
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

      {/* Post-Impact Proportional HP Drain Bar */}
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
              className={`rounded border px-1 py-0 text-[10px] font-bold ${val > 0
                ? 'border-sky-400/50 bg-sky-900/75 text-sky-200'
                : 'border-rose-400/50 bg-rose-900/75 text-rose-200'
                }`}
            >
              {val > 0 ? `+${val}` : val} {STAT_SHORT[stat]}
            </span>
          ))}
        </div>
      )}

      {isPlayer && (
        <div className="mt-1.5 flex items-center gap-1.5">
          <span className="text-[9px] font-bold tracking-wider text-[#60A5FA]">EXP</span>
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#0B0F17]">
            <div
              className="h-full rounded-full bg-[#38BDF8]"
              style={{ width: `${32 + ((mon.num * 37 + mon.level * 13) % 58)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
});

const CALLOUT_STYLES: Record<CalloutTone, string> = {
  damage: 'border-[#EF4444] bg-[#7F1D1D]/95 text-[#FEE2E2]',
  crit: 'border-[#F5B53F] bg-[#78350F]/95 text-[#FEF3C7]',
  effective: 'border-[#22C55E] bg-[#14532D]/95 text-[#DCFCE7]',
  heal: 'border-[#22C55E] bg-[#14532D]/95 text-[#DCFCE7]',
  boost: 'border-[#3B82F6] bg-[#1E3A8A]/95 text-[#DBEAFE]',
  unboost: 'border-[#F97316] bg-[#7C2D12]/95 text-[#FFEDD5]',
  status: 'border-[#A855F7] bg-[#4C1D95]/95 text-[#F3E8FF]',
};

/**
 * Sequential 1-at-a-time popup queue anchored above the sprite's head inside World.
 * Damage pops first, then heal (e.g. Leftovers) plays after a 300ms stagger at the exact same anchor.
 */
const QueuedPopupStack = memo(function QueuedPopupStack({
  items,
  speed,
}: {
  items: FloatingCallout[];
  speed: PlaybackSpeed;
}) {
  const [active, setActive] = useState<FloatingCallout | null>(null);
  const queueRef = useRef<FloatingCallout[]>([]);
  const seenIdsRef = useRef<Set<number>>(new Set());
  const busyUntilRef = useRef<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    for (const item of items) {
      if (!seenIdsRef.current.has(item.id)) {
        seenIdsRef.current.add(item.id);
        queueRef.current.push(item);
      }
    }
    if (seenIdsRef.current.size > 120) {
      seenIdsRef.current.clear();
      for (const item of items) seenIdsRef.current.add(item.id);
    }

    const staggerMs = speed === 'fast' ? 180 : 420;
    const lifeMs = speed === 'fast' ? 560 : 1250;

    const drainNext = () => {
      timerRef.current = null;
      const next = queueRef.current.shift();
      if (!next) return;

      if (clearRef.current) clearTimeout(clearRef.current);
      setActive(next);
      busyUntilRef.current = performance.now() + staggerMs;

      if (queueRef.current.length > 0) {
        timerRef.current = setTimeout(drainNext, staggerMs);
      } else {
        clearRef.current = setTimeout(() => {
          setActive(null);
        }, lifeMs);
      }
    };

    if (queueRef.current.length > 0 && timerRef.current === null) {
      const wait = Math.max(0, busyUntilRef.current - performance.now());
      timerRef.current = setTimeout(drainNext, wait);
    }
  }, [items, speed]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (clearRef.current) clearTimeout(clearRef.current);
    };
  }, []);

  if (!active) return null;

  const displayLabel = active.tone === 'crit' ? 'Critical!' : active.text;

  return (
    <div className="pointer-events-none absolute -top-7 left-1/2 z-40 w-0">
      <div
        key={active.id}
        className={`animate-popup-pop absolute left-0 whitespace-nowrap rounded-md border px-2.5 py-0.5 text-xs font-bold shadow-md tabular-nums ${CALLOUT_STYLES[active.tone]}`}
      >
        {displayLabel}
      </div>
    </div>
  );
});

const STATUS_DOT: Record<StatusId, string> = {
  brn: 'bg-[#e05626]',
  par: 'bg-[#eab308]',
  psn: 'bg-[#9333ea]',
  tox: 'bg-[#7e22ce]',
  slp: 'bg-[#64748b]',
  frz: 'bg-[#38bdf8]',
};

const OPPONENT_NAME: Record<AIDifficulty, string> = {
  easy: 'Youngster',
  normal: 'Ace Trainer',
  hard: 'Ingo',
  master: 'Iris',
};

const TeamIconStrip = memo(function TeamIconStrip({
  visualState,
  playerTeam,
  opponentIntel,
  difficulty,
  replayActive,
}: {
  visualState: VisualStageState | null;
  playerTeam: PokemonView[];
  opponentIntel: OpponentIntelSlot[];
  difficulty: AIDifficulty;
  replayActive: boolean;
}) {
  if (!visualState) return null;

  const p1ActiveSpecies = visualState.p1Active?.species;
  const p2ActiveSpecies = visualState.p2Active?.species;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#263045] bg-[#131A26] px-3 py-1.5 rounded-t-xl shrink-0">
      {/* Player Team Pixel Sprite Icons */}
      <div className="flex items-center gap-1.5 min-w-0">
        <span className="hidden sm:inline text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8A94A8] mr-1">
          You
        </span>
        <div className="flex items-center gap-1" aria-label="Your team">
          {visualState.p1Party.map((slot, idx) => {
            const view = playerTeam.find((p) => p.species === slot.species) ?? playerTeam[idx];
            const num = view?.num ?? dex5.species.get(slot.species).num;
            const isActive = Boolean(p1ActiveSpecies && p1ActiveSpecies === slot.species && !slot.fainted);
            const hpPct = Math.max(0, Math.min(100, slot.hpPercent));
            const tooltip = view
              ? `${view.species} Lv.${view.level} (${slot.fainted ? 'Fainted' : `${Math.ceil(hpPct)}% HP`})\n${view.ability} · ${view.item}\n${view.moves.map((m) => m.name).join(', ')}`
              : `${slot.species} (${slot.fainted ? 'Fainted' : `${Math.ceil(hpPct)}% HP`})`;

            return (
              <div
                key={`p1-icon-${idx}`}
                title={tooltip}
                className={`relative flex flex-col items-center rounded-md border p-0.5 transition-colors ${
                  isActive
                    ? 'border-[#3B82F6] bg-[#1A2333]'
                    : slot.fainted
                      ? 'border-[#263045] bg-[#0B0F17]/60'
                      : 'border-[#263045] bg-[#0B0F17]'
                }`}
              >
                <img
                  src={getIconSpriteUrl(slot.species, num)}
                  alt={slot.species}
                  decoding="async"
                  className={`pixelated h-6 w-6 sm:h-7 sm:w-7 object-contain ${
                    slot.fainted ? 'grayscale opacity-35' : ''
                  }`}
                />
                {!slot.fainted && slot.status && (
                  <span
                    className={`absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-[#0B0F17] ${STATUS_DOT[slot.status]}`}
                  />
                )}
                <div className="mt-0.5 h-[2px] w-6 sm:w-7 overflow-hidden rounded-full bg-[#131A26]">
                  <div className={`h-full ${getHpColor(hpPct)}`} style={{ width: `${hpPct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Center VS / Replay Pill */}
      <div className="hidden md:flex items-center">
        {replayActive ? (
          <span className="rounded border border-[#3B82F6]/60 bg-[#3B82F6]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#60A5FA]">
            Replay
          </span>
        ) : (
          <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#8A94A8]">VS</span>
        )}
      </div>

      {/* Opponent Team Pixel Sprite Icons */}
      <div className="flex items-center gap-1.5 min-w-0">
        <div className="flex items-center gap-1" aria-label="Opponent team">
          {visualState.p2Party.map((slot, idx) => {
            const intel = opponentIntel.find((o) => o.species === slot.species) ?? opponentIntel[idx];
            const isRevealed = Boolean(slot.revealed && slot.species !== 'Unknown');
            const num = isRevealed ? (intel?.num ?? dex5.species.get(slot.species).num) : 0;
            const isActive = Boolean(isRevealed && p2ActiveSpecies && p2ActiveSpecies === slot.species && !slot.fainted);
            const hpPct = Math.max(0, Math.min(100, slot.hpPercent));

            if (!isRevealed) {
              return (
                <div
                  key={`p2-icon-${idx}`}
                  title="Unrevealed Pokémon"
                  className="flex h-8 w-7 sm:h-9 sm:w-8 items-center justify-center rounded-md border border-[#263045] bg-[#0B0F17]/80"
                >
                  <PixelPokeballIcon className="h-4 w-4 opacity-45" />
                </div>
              );
            }

            const movesText =
              intel && intel.revealedMoves.length > 0
                ? intel.revealedMoves.map((m) => m.name).join(', ')
                : 'No moves revealed';
            const titleText = `${slot.species}${intel ? ` Lv.${intel.level}` : ''} (${
              slot.fainted ? 'Fainted' : `${Math.ceil(hpPct)}% HP`
            })${movesText !== 'No moves revealed' ? ` — ${movesText}` : ''}`;

            return (
              <div
                key={`p2-icon-${idx}`}
                title={titleText}
                className={`group relative flex flex-col items-center rounded-md border p-0.5 transition-colors ${
                  isActive
                    ? 'border-[#EF4444] bg-[#1A2333]'
                    : slot.fainted
                      ? 'border-[#263045] bg-[#0B0F17]/60'
                      : 'border-[#263045] bg-[#0B0F17]'
                }`}
              >
                <img
                  src={getIconSpriteUrl(slot.species, num)}
                  alt={slot.species}
                  decoding="async"
                  className={`pixelated h-6 w-6 sm:h-7 sm:w-7 object-contain ${
                    slot.fainted ? 'grayscale opacity-35' : ''
                  }`}
                />
                {!slot.fainted && slot.status && (
                  <span
                    className={`absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-[#0B0F17] ${STATUS_DOT[slot.status]}`}
                  />
                )}
                <div className="mt-0.5 h-[2px] w-6 sm:w-7 overflow-hidden rounded-full bg-[#131A26]">
                  <div className={`h-full ${getHpColor(hpPct)}`} style={{ width: `${hpPct}%` }} />
                </div>

                {intel && (
                  <div className="pointer-events-none invisible group-hover:visible absolute right-0 top-full z-50 mt-1.5 w-44 rounded-lg border border-[#263045] bg-[#131A26]/95 p-2 text-xs text-[#E6EAF2] shadow-xl">
                    <div className="flex items-center justify-between gap-1 font-semibold">
                      <span className="truncate">{slot.species}</span>
                      <span className="text-[#8A94A8] tabular-nums">Lv.{intel.level}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#8A94A8]">
                      {slot.fainted ? 'Fainted' : `${Math.ceil(hpPct)}% HP`}
                      {slot.status ? ` · ${slot.status.toUpperCase()}` : ''}
                      {intel.knownItem ? ` · ${intel.knownItem}` : ''}
                    </div>
                    {intel.knownAbility && <div className="text-[11px] text-sky-300">Ability: {intel.knownAbility}</div>}
                    <div className="mt-1 border-t border-[#263045] pt-1 text-[11px] text-[#E6EAF2]">{movesText}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <span className="hidden sm:inline text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8A94A8] ml-1">
          {OPPONENT_NAME[difficulty]}
        </span>
      </div>
    </div>
  );
});

export function BattleStage() {
  const {
    visualState,
    playerTeam,
    opponentIntel,
    difficulty,
    replayActive,
    matchupSeed,
    arena,
    timeOfDay,
    speed,
    phase,
    stageEffect,
    activeVfx,
    movingCamera,
    callouts,
  } = useBattleStore(
    useShallow((s) => ({
      visualState: s.visualState,
      playerTeam: s.playerTeam,
      opponentIntel: s.opponentIntel,
      difficulty: s.difficulty,
      replayActive: s.replay.active,
      matchupSeed: s.matchup?.seed ?? '',
      arena: s.arena,
      timeOfDay: s.timeOfDay,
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
  const activeMoveRim =
    activeVfx?.kind === 'move' && activeVfx.moveType && TYPE_VFX_PALETTE[activeVfx.moveType]
      ? `${TYPE_VFX_PALETTE[activeVfx.moveType].primary}AA`
      : null;
  const p1RimColor =
    stageEffect.p1Anim === 'lunge' && activeMoveRim
      ? activeMoveRim
      : stageEffect.p1Anim === 'hit' && activeMoveRim
        ? activeMoveRim
        : arenaCfg.rimColor;
  const p2RimColor =
    stageEffect.p2Anim === 'lunge' && activeMoveRim
      ? activeMoveRim
      : stageEffect.p2Anim === 'hit' && activeMoveRim
        ? activeMoveRim
        : arenaCfg.rimColor;

  const [cameraCtrl] = useState(() => new BattleCameraController());
  const vfxRef = useRef<MoveVfxHandle | null>(null);
  const backVfxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animOptsRef = useRef({ movingCamera, reducedMotion });

  useEffect(() => {
    animOptsRef.current = { movingCamera, reducedMotion };
  }, [movingCamera, reducedMotion]);

  const attachCamera = useCallback(
    (el: HTMLDivElement | null) => {
      cameraCtrl.attach(el);
    },
    [cameraCtrl]
  );

  useEffect(() => {
    return () => cameraCtrl.destroy();
  }, [cameraCtrl]);

  useEffect(() => {
    cameraCtrl.setOptions({ enabled: movingCamera, reducedMotion });
  }, [cameraCtrl, movingCamera, reducedMotion]);

  // Unified Stage Animator Bridge: drives MoveVfxCanvas + BattleCameraController and resolves Promises for the battle queue
  useEffect(() => {
    registerStageAnimator(async (ev, trigger, curSpeed, onImpact) => {
      if (curSpeed === 'instant') {
        onImpact?.();
        return;
      }

      const s = curSpeed === 'fast' ? 0.55 : 1.55;
      const { movingCamera: camOn, reducedMotion: isReduced } = animOptsRef.current;

      const vfxPromise =
        trigger && vfxRef.current
          ? vfxRef.current.play(trigger, onImpact)
          : new Promise<void>((resolve) => {
              onImpact?.();
              const ms = ev.type === 'FAINT' ? Math.round(620 * s) : Math.round(320 * s);
              setTimeout(resolve, ms);
            });

      let camPromise: Promise<void> = Promise.resolve();
      if (camOn && !isReduced) {
        if (ev.type === 'MOVE') {
          const attacker = ev.side;
          const target = attacker === 'p1' ? 'p2' : 'p1';
          const spec = resolveMoveVfx(ev.moveId, ev.moveType, ev.category);
          const isAreaShake = spec.archetype === 'area' && spec.shakeIntensity >= 4;

          camPromise = (async () => {
            await cameraCtrl.shot(attacker, {
              scale: 1.08,
              duration: Math.round(160 * s),
              easing: 'easeOutCubic',
            });
            if (ev.category !== 'Status') {
              if (isAreaShake) {
                cameraCtrl.shake(spec.shakeIntensity, Math.round(210 * s));
              }
              await cameraCtrl.shot(target, {
                scale: spec.shakeIntensity >= 4 ? 1.14 : 1.11,
                duration: Math.round(200 * s),
                easing: 'easeInOutCubic',
              });
            }
            await cameraCtrl.shot('neutral', {
              scale: 1,
              duration: Math.round(260 * s),
              easing: 'easeOutCubic',
            });
          })();
        } else if (ev.type === 'DAMAGE') {
          const isHeavy = Boolean(ev.isCrit || ev.effectiveness === 'super');
          cameraCtrl.shake(isHeavy ? 7 : 3, Math.round(200 * s));
          camPromise = (async () => {
            await cameraCtrl.shot(ev.side, {
              scale: isHeavy ? 1.14 : 1.1,
              duration: Math.round(140 * s),
              easing: 'easeOutCubic',
            });
            await cameraCtrl.shot('neutral', {
              scale: 1,
              duration: Math.round(240 * s),
              easing: 'easeOutCubic',
            });
          })();
        } else if (ev.type === 'SWITCH') {
          camPromise = (async () => {
            await cameraCtrl.shot(ev.side, {
              scale: 1.07,
              duration: Math.round(220 * s),
              easing: 'easeOutCubic',
            });
            await cameraCtrl.shot('neutral', {
              scale: 1,
              duration: Math.round(220 * s),
              easing: 'easeOutCubic',
            });
          })();
        } else if (ev.type === 'FAINT') {
          camPromise = (async () => {
            await cameraCtrl.shot(ev.side, {
              scale: 1.08,
              duration: Math.round(220 * s),
              easing: 'easeOutCubic',
            });
            await cameraCtrl.shot('neutral', {
              scale: 1,
              duration: Math.round(260 * s),
              easing: 'easeOutCubic',
            });
          })();
        }
      }

      await Promise.all([vfxPromise, camPromise]);
    });

    return () => registerStageAnimator(null);
  }, [cameraCtrl]);

  // Low-HP Warning Loop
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

  const p1Callouts = useMemo(() => callouts.filter((c) => c.side === 'p1'), [callouts]);
  const p2Callouts = useMemo(() => callouts.filter((c) => c.side === 'p2'), [callouts]);

  const stageAnimStyle = useMemo(
    () => ({ '--battle-anim-scale': speed === 'fast' ? 0.55 : 1 }) as CSSProperties,
    [speed]
  );

  return (
    <div style={stageAnimStyle} className="ds-window flex-1 min-h-0 flex flex-col">
      {/* Screen-Space Player & Opponent Pixel Sprite Team Icons */}
      <TeamIconStrip
        visualState={visualState}
        playerTeam={playerTeam}
        opponentIntel={opponentIntel}
        difficulty={difficulty}
        replayActive={replayActive}
      />

      {/* 1. VIEWPORT (fixed screen-space container, overflow hidden) */}
      <div className="relative w-full flex-1 min-h-[250px] sm:min-h-[300px] lg:min-h-0 overflow-hidden rounded-b-xl bg-[#0B0F17]">
        {/* 2. CAMERA (ONLY element transformed by camera zoom/pan/shake) */}
        <div ref={attachCamera} className="relative h-full w-full will-change-transform">
          {/* 3. WORLD (fixed shared coordinate space: terrain, platforms, shadows, sprites, VFX, popups) */}
          <div className="relative h-full w-full">
            <ArenaCanvasRenderer
              arena={arena}
              timeOfDay={timeOfDay}
              weather={weather}
              reducedMotion={reducedMotion}
              cameraParallax={cameraCtrl.parallaxOffset}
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

            {/* Back-Plane VFX Canvas INSIDE World (behind Pokémon sprites for true 3D depth) */}
            <canvas
              ref={backVfxCanvasRef}
              className="pixelated pointer-events-none absolute inset-0 h-full w-full z-[8]"
            />

            {/* Opponent Grounded Platform, Contact Shadow, Sprite & World-Space Popups */}
            <div className="absolute left-[74%] top-[46%] -translate-x-1/2 -translate-y-full z-10 flex flex-col items-center">
              {visualState && (
                <div className="mb-1">
                  <SideConditionBadges cond={visualState.p2Conditions} align="right" />
                </div>
              )}
              <div className="relative flex items-end justify-center">
                {/* Calm material-matched grounded terrain platform */}
                <div
                  style={{
                    backgroundColor: arenaCfg.palette.platformTop,
                    borderColor: arenaCfg.palette.platformEdge,
                  }}
                  className="pointer-events-none absolute -bottom-2.5 h-8 w-36 sm:w-44 rounded-[100%] border-2 shadow-[0_3px_8px_rgba(0,0,0,0.35)]"
                />
                {/* Soft contact shadow directly under sprite feet */}
                <div className="pointer-events-none absolute -bottom-1 h-3.5 w-24 sm:w-28 rounded-[100%] bg-black/50" />
                <QueuedPopupStack items={p2Callouts} speed={speed} />
                <div className="relative z-10 pb-1">
                  {visualState?.p2Active && !visualState.p2Active.fainted && (
                    <PokemonSprite
                      species={visualState.p2Active.species}
                      num={visualState.p2Active.num}
                      shiny={visualState.p2Active.shiny}
                      substitute={visualState.p2Active.substitute}
                      animState={stageEffect.p2Anim}
                      rimColor={p2RimColor}
                      sizeClass="h-24 w-24 sm:h-32 sm:w-32 2xl:h-40 2xl:w-40"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Player Grounded Platform, Contact Shadow, Sprite & World-Space Popups */}
            <div className="absolute left-[25%] top-[86%] -translate-x-1/2 -translate-y-full z-10 flex flex-col items-center">
              <div className="relative flex items-end justify-center">
                {/* Calm material-matched grounded terrain platform (larger perspective) */}
                <div
                  style={{
                    backgroundColor: arenaCfg.palette.platformTop,
                    borderColor: arenaCfg.palette.platformEdge,
                  }}
                  className="pointer-events-none absolute -bottom-3 h-10 w-44 sm:w-56 rounded-[100%] border-2 shadow-[0_4px_10px_rgba(0,0,0,0.4)]"
                />
                {/* Soft contact shadow directly under sprite feet */}
                <div className="pointer-events-none absolute -bottom-1 h-4 w-32 sm:w-40 rounded-[100%] bg-black/55" />
                <QueuedPopupStack items={p1Callouts} speed={speed} />
                <div className="relative z-10 pb-1">
                  {visualState?.p1Active && !visualState.p1Active.fainted && (
                    <PokemonSprite
                      species={visualState.p1Active.species}
                      num={visualState.p1Active.num}
                      back
                      shiny={visualState.p1Active.shiny}
                      substitute={visualState.p1Active.substitute}
                      animState={stageEffect.p1Anim}
                      rimColor={p1RimColor}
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

            {/* VFX Canvas INSIDE World so attacks track with camera */}
            {visualState && (
              <MoveVfxCanvas
                ref={vfxRef}
                backCanvasRef={backVfxCanvasRef}
                field={visualState.field}
                p1Conditions={visualState.p1Conditions}
                p2Conditions={visualState.p2Conditions}
                vfx={null}
                speed={speed}
                reducedMotion={reducedMotion}
              />
            )}
          </div>
        </div>

        {/* Gen 5-inspired brief Battle Start Encounter Shutter Wipe & Flash */}
        {matchupSeed && !reducedMotion && speed !== 'instant' && (
          <div key={matchupSeed} aria-hidden="true" className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
            <div className="animate-encounter-shutter-top absolute inset-x-0 top-0 h-1/2 bg-[#0B0F17]" />
            <div className="animate-encounter-shutter-bottom absolute inset-x-0 bottom-0 h-1/2 bg-[#0B0F17]" />
            <div className="animate-encounter-flash absolute inset-0 bg-white" />
          </div>
        )}

        {/* Fixed Screen-Space Glass Scanlines */}
        <div className="ds-scanlines pointer-events-none absolute inset-0 z-20 opacity-20" />

        {/* Screen-Space Weather / Trick Room Field Badges */}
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

        {/* Screen-Space Opponent HUD Plate (OUTSIDE Camera) */}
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

        {/* Screen-Space Player HUD Plate (OUTSIDE Camera) */}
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
