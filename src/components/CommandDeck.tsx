import { useCallback, useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { toCalcFromOpponentIntel, toCalcFromPokemonView } from '../ai/BaseAI';
import { pokemonAudio } from '../audio/PokemonAudioEngine';
import { estimateGen5Damage } from '../engine/DamageCalc';
import { getTypeEffectiveness, TYPE_COLORS } from '../engine/Gen5Data';
import { getIconSpriteUrl } from '../graphics/SpriteResolver';
import { computeReplayTurnMarkers, type ReplaySpeedMultiplier } from '../store/replayUtils';
import { useBattleStore } from '../store/useBattleStore';

function formatEffBadge(eff: number): { label: string; cls: string } | null {
  if (eff === 0) return { label: '0×', cls: 'bg-black/60 text-slate-300 border-white/25' };
  if (eff >= 4) return { label: '4×', cls: 'bg-emerald-950/85 text-emerald-300 border-emerald-400/60' };
  if (eff >= 2) return { label: '2×', cls: 'bg-emerald-950/80 text-emerald-300 border-emerald-400/50' };
  if (eff <= 0.25) return { label: '¼×', cls: 'bg-rose-950/80 text-rose-200 border-rose-400/50' };
  if (eff < 1) return { label: '½×', cls: 'bg-amber-950/80 text-amber-200 border-amber-400/50' };
  return null;
}

export function PartyPanel({ variant = 'horizontal' }: { variant?: 'vertical' | 'horizontal' }) {
  const { phase, choiceState, playerTeam, submitPlayerAction } = useBattleStore(
    useShallow((s) => ({
      phase: s.phase,
      choiceState: s.choiceState,
      playerTeam: s.playerTeam,
      submitPlayerAction: s.submitPlayerAction,
    }))
  );

  const canInteract = phase === 'waiting_player' || phase === 'force_switch';
  const aliveCount = playerTeam.filter((p) => !p.fainted).length;
  const isVertical = variant === 'vertical';

  return (
    <section
      aria-label="Your Party"
      className={`ds-window overflow-hidden ${isVertical ? 'flex h-full min-h-0 flex-col' : 'p-2 space-y-2'}`}
    >
      {isVertical ? (
        <header className="flex items-center justify-between gap-2 border-b border-[#263045] px-4 py-2.5 shrink-0">
          <span
            className={`text-xs font-semibold uppercase tracking-[0.08em] ${
              choiceState.mustSwitch ? 'text-[#F5B53F]' : 'text-[#8A94A8]'
            }`}
          >
            {choiceState.mustSwitch ? 'Switch In (1–6)' : 'Party'}
          </span>
          <span className="text-xs font-semibold text-[#E6EAF2] tabular-nums">{aliveCount}/6</span>
        </header>
      ) : choiceState.mustSwitch ? (
        <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#F5B53F]">
          Choose Replacement Pokémon (1–6)
        </div>
      ) : null}

      <div
        className={
          isVertical
            ? 'thin-scrollbar flex-1 min-h-0 overflow-y-auto p-2 flex flex-col gap-2'
            : 'grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6'
        }
      >
        {playerTeam.map((mon) => {
          const canSwitchHere = canInteract && choiceState.canSwitchSlots.includes(mon.slot);
          const hpPct = Math.max(0, Math.min(100, mon.hpPercent));
          return (
            <button
              key={mon.slot}
              type="button"
              disabled={!canSwitchHere}
              onClick={() => void submitPlayerAction(`switch ${mon.slot}`)}
              title={`${mon.species} Lv.${mon.level}\nAbility: ${mon.ability}\nItem: ${mon.item}\nStats: Atk ${
                mon.stats.atk
              } / Def ${mon.stats.def} / SpA ${mon.stats.spa} / SpD ${mon.stats.spd} / Spe ${
                mon.stats.spe
              }\nMoves: ${mon.moves.map((m) => m.name).join(', ')}`}
              className={`ds-focus-ring relative flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                mon.active
                  ? 'border-[#3B82F6] bg-[#1A2333]'
                  : mon.fainted
                    ? 'border-[#263045] bg-[#131A26] opacity-40 cursor-not-allowed'
                    : canSwitchHere
                      ? 'border-[#263045] bg-[#1A2333] hover:border-[#3B82F6] cursor-pointer'
                      : 'border-[#263045] bg-[#131A26] opacity-65 cursor-not-allowed'
              }`}
            >
              <span className="hidden sm:inline-block absolute right-2 top-1 text-[10px] font-medium text-[#8A94A8]">
                {choiceState.mustSwitch ? mon.slot : `⇧${mon.slot}`}
              </span>
              <img
                src={getIconSpriteUrl(mon.species, mon.num)}
                alt={mon.species}
                className="pixelated h-8 w-8 shrink-0 object-contain"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 pr-4">
                  <span className="truncate text-xs font-semibold text-[#E6EAF2]">{mon.species}</span>
                  {mon.status && (
                    <span className="rounded bg-amber-500/20 px-1 text-[10px] font-semibold uppercase text-amber-300">
                      {mon.status}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                  <div
                    className={`h-full ${
                      hpPct > 50 ? 'bg-[#22C55E]' : hpPct > 20 ? 'bg-[#EAB308]' : 'bg-[#EF4444]'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div className="mt-1 truncate text-xs text-[#8A94A8] tabular-nums">
                  {mon.fainted ? 'Fainted' : `${Math.round(hpPct)}% · ${mon.item || 'No item'}`}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function CommandDeck() {
  const {
    phase,
    speed,
    choiceState,
    playerTeam,
    opponentIntel,
    visualState,
    stageEffect,
    aiThinking,
    replay,
    recordedEvents,
    submitPlayerAction,
    pauseReplay,
    resumeReplay,
    seekReplayToEvent,
    seekReplayToTurn,
    stepReplayEvent,
    setReplaySpeed,
    exitReplay,
  } = useBattleStore(
    useShallow((s) => ({
      phase: s.phase,
      speed: s.speed,
      choiceState: s.choiceState,
      playerTeam: s.playerTeam,
      opponentIntel: s.opponentIntel,
      visualState: s.visualState,
      stageEffect: s.stageEffect,
      aiThinking: s.aiThinking,
      replay: s.replay,
      recordedEvents: s.recordedEvents,
      submitPlayerAction: s.submitPlayerAction,
      pauseReplay: s.pauseReplay,
      resumeReplay: s.resumeReplay,
      seekReplayToEvent: s.seekReplayToEvent,
      seekReplayToTurn: s.seekReplayToTurn,
      stepReplayEvent: s.stepReplayEvent,
      setReplaySpeed: s.setReplaySpeed,
      exitReplay: s.exitReplay,
    }))
  );
  const canInteract = !replay.active && (phase === 'waiting_player' || phase === 'force_switch');
  const oppTypes = visualState?.p2Active?.types;

  const activePlayer = useMemo(() => playerTeam.find((p) => p.active) ?? null, [playerTeam]);
  const activeOpponent = useMemo(() => opponentIntel.find((o) => o.active) ?? null, [opponentIntel]);

  const turnMarkers = useMemo(() => computeReplayTurnMarkers(recordedEvents), [recordedEvents]);
  const maxTurn = turnMarkers[turnMarkers.length - 1]?.turn ?? 0;
  const currentTurn = visualState?.turn ?? 0;

  const [mobileTab, setMobileTab] = useState<'fight' | 'party'>('fight');
  const effectiveMobileTab = choiceState.mustSwitch ? 'party' : mobileTab;

  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const caption = stageEffect.caption;
  const instantReveal = reducedMotion || speed === 'instant';
  const [reveal, setReveal] = useState<{ text: string; count: number }>({
    text: caption,
    count: caption.length,
  });

  useEffect(() => {
    if (instantReveal || !caption) return;
    let count = 0;
    const stepMs = speed === 'fast' ? 10 : 28;
    const id = setInterval(() => {
      count += 1;
      setReveal({ text: caption, count });
      if (count % 4 === 1 && caption[count - 1] && caption[count - 1] !== ' ') {
        pokemonAudio.sfxTextBlip();
      }
      if (count >= caption.length) {
        clearInterval(id);
      }
    }, stepMs);
    return () => clearInterval(id);
  }, [caption, instantReveal, speed]);

  const completeTypewriter = useCallback(() => {
    if (!instantReveal) {
      setReveal({ text: caption, count: caption.length });
    }
  }, [caption, instantReveal]);

  const revealedCount = instantReveal ? caption.length : reveal.text === caption ? reveal.count : 0;
  const displayedCaption = caption.slice(0, revealedCount);
  const isTyping = !instantReveal && revealedCount < caption.length;

  // Keyboard shortcuts: Replay navigation or Move/Switch hotkeys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      if (replay.active) {
        if (e.code === 'Space') {
          e.preventDefault();
          if (replay.playing) pauseReplay();
          else resumeReplay();
          return;
        }
        if (e.code === 'ArrowLeft') {
          e.preventDefault();
          seekReplayToTurn(Math.max(0, currentTurn - 1));
          return;
        }
        if (e.code === 'ArrowRight') {
          e.preventDefault();
          seekReplayToTurn(Math.min(maxTurn, currentTurn + 1));
          return;
        }
        if (e.code === 'Home') {
          e.preventDefault();
          seekReplayToEvent(0);
          return;
        }
        if (e.code === 'End') {
          e.preventDefault();
          seekReplayToEvent(recordedEvents.length);
          return;
        }
        if (e.code === 'Escape') {
          e.preventDefault();
          exitReplay();
          return;
        }
        return;
      }

      if (e.code === 'Space' || e.code === 'Enter') {
        completeTypewriter();
      }

      if (!canInteract) return;
      const codeMatch = /^Digit([1-6])$/.exec(e.code) || /^Numpad([1-6])$/.exec(e.code);
      if (!codeMatch) return;
      const num = Number(codeMatch[1]);
      completeTypewriter();

      if (e.shiftKey || choiceState.mustSwitch) {
        if (choiceState.canSwitchSlots.includes(num)) {
          e.preventDefault();
          void submitPlayerAction(`switch ${num}`);
        }
        return;
      }

      if (num >= 1 && num <= 4) {
        const mv = choiceState.moves[num - 1];
        if (mv && !mv.disabled && mv.pp > 0) {
          e.preventDefault();
          void submitPlayerAction(`move ${num}`);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canInteract,
    choiceState,
    completeTypewriter,
    currentTurn,
    exitReplay,
    maxTurn,
    pauseReplay,
    recordedEvents.length,
    replay.active,
    replay.playing,
    resumeReplay,
    seekReplayToEvent,
    seekReplayToTurn,
    submitPlayerAction,
  ]);

  const moveEstimates = useMemo(() => {
    const field = visualState?.field;
    const p2Conditions = visualState?.p2Conditions;
    const types = oppTypes ?? [];
    const skipCalc = phase === 'animating' || !activePlayer || !activeOpponent || !field || !p2Conditions;

    return choiceState.moves.map((m) => {
      const eff = m.category !== 'Status' && types.length > 0 ? getTypeEffectiveness(m.type, types) : 1;
      const effBadge = m.category !== 'Status' ? formatEffBadge(eff) : null;
      let dmgLabel: string | null = null;
      let dmgTooltip = '';
      let displayBP = m.basePower;

      if (!skipCalc && m.category !== 'Status') {
        const est = estimateGen5Damage(
          toCalcFromPokemonView(activePlayer),
          toCalcFromOpponentIntel(activeOpponent),
          m.id || m.name,
          {
            weather: field.weather,
            trickRoom: field.trickRoom,
            defenderReflect: (p2Conditions.reflect ?? 0) > 0,
            defenderLightScreen: (p2Conditions.lightScreen ?? 0) > 0,
          }
        );
        if (est.effectiveBasePower > 0) displayBP = est.effectiveBasePower;
        if (est.isImmune) {
          dmgLabel = '0%';
          dmgTooltip = '\nEst. damage: 0% (Immune)';
        } else if (est.maxPercent > 0) {
          const minP = Math.round(est.minPercent);
          const maxP = Math.round(est.maxPercent);
          dmgLabel = minP >= activeOpponent.hpPercent ? `~${minP}–${maxP}% KO` : `~${minP}–${maxP}%`;
          dmgTooltip = `\nEst. damage: ${est.minPercent.toFixed(1)}–${est.maxPercent.toFixed(1)}%`;
        }
      }

      return { effBadge, dmgLabel, dmgTooltip, displayBP };
    });
  }, [choiceState.moves, activePlayer, activeOpponent, visualState?.field, visualState?.p2Conditions, phase, oppTypes]);

  return (
    <div className="shrink-0 space-y-2">
      {/* Compact Command Panel (Merged Pixel Dialogue + 2×2 Moves) */}
      <div className="ds-window overflow-hidden">
        {/* Battle Dialogue Box (Allowed Silkscreen Pixel Font Location) */}
        <div
          onClick={completeTypewriter}
          title={isTyping ? 'Click or press Space to finish text' : undefined}
          className="flex items-center justify-between gap-2 border-b border-[#263045] bg-[#1A2333] px-4 py-2 text-[#E6EAF2] cursor-pointer select-none"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate font-pixel text-sm leading-tight">
              {displayedCaption}
            </span>
            {(canInteract || isTyping) && (
              <span aria-hidden="true" className="animate-ds-cursor text-[#3B82F6] text-xs shrink-0">
                ▼
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {/* Compact Mobile Fight / Pokémon Tabs (< 1024px only, hidden during replay) */}
            {!replay.active && (
              <div role="group" aria-label="Command mode" className="lg:hidden inline-flex rounded-md border border-[#263045] bg-[#0B0F17] p-0.5">
                <button
                  type="button"
                  disabled={choiceState.mustSwitch}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMobileTab('fight');
                  }}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                    effectiveMobileTab === 'fight' ? 'bg-[#3B82F6] text-white' : 'text-[#8A94A8]'
                  } ${choiceState.mustSwitch ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  Fight
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMobileTab('party');
                  }}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                    effectiveMobileTab === 'party' ? 'bg-[#3B82F6] text-white' : 'text-[#8A94A8]'
                  }`}
                >
                  Pokémon
                </button>
              </div>
            )}
            {replay.active && (
              <span className="rounded border border-[#3B82F6]/50 bg-[#3B82F6]/15 px-2 py-0.5 text-xs font-semibold text-[#60A5FA] tabular-nums">
                Turn {currentTurn}/{maxTurn}
              </span>
            )}
            {!replay.active && choiceState.trapped && (
              <span className="rounded border border-[#EF4444]/50 bg-[#EF4444]/10 px-2 py-0.5 text-xs font-semibold text-[#FCA5A5]">
                Trapped
              </span>
            )}
            {!replay.active && aiThinking && (
              <span className="rounded border border-[#3B82F6]/40 bg-[#3B82F6]/10 px-2 py-0.5 text-xs font-semibold text-[#60A5FA]">
                AI thinking...
              </span>
            )}
          </div>
        </div>

        {replay.active ? (
          /* Showdown-Style Replay Playback Controls */
          <div className="p-3 space-y-2.5 bg-[#131A26]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => seekReplayToEvent(0)}
                  title="Jump to start (Home)"
                  className="ds-btn ds-btn-secondary ds-focus-ring px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  |◀
                </button>
                <button
                  type="button"
                  onClick={() => seekReplayToTurn(Math.max(0, currentTurn - 1))}
                  title="Previous turn (Left Arrow)"
                  className="ds-btn ds-btn-secondary ds-focus-ring px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  ◀ Turn
                </button>
                <button
                  type="button"
                  onClick={() => (replay.playing ? pauseReplay() : resumeReplay())}
                  title="Play / Pause (Space)"
                  className="ds-btn ds-btn-primary ds-focus-ring px-4 py-1.5 text-xs font-semibold cursor-pointer min-w-[76px]"
                >
                  {replay.playing ? 'Pause' : replay.eventIndex >= recordedEvents.length ? 'Replay' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => stepReplayEvent(1)}
                  title="Step next event"
                  className="ds-btn ds-btn-secondary ds-focus-ring px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Step
                </button>
                <button
                  type="button"
                  onClick={() => seekReplayToTurn(Math.min(maxTurn, currentTurn + 1))}
                  title="Next turn (Right Arrow)"
                  className="ds-btn ds-btn-secondary ds-focus-ring px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Turn ▶
                </button>
                <button
                  type="button"
                  onClick={() => seekReplayToEvent(recordedEvents.length)}
                  title="Skip to end (End)"
                  className="ds-btn ds-btn-secondary ds-focus-ring px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  ▶|
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div
                  role="group"
                  aria-label="Replay playback speed"
                  className="inline-flex rounded-lg border border-[#263045] bg-[#0B0F17] p-0.5"
                >
                  {([0.5, 1, 2] as ReplaySpeedMultiplier[]).map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      aria-pressed={replay.speedMultiplier === mult}
                      onClick={() => setReplaySpeed(mult)}
                      className={`ds-focus-ring rounded-md px-2 py-1 text-xs font-semibold cursor-pointer tabular-nums ${
                        replay.speedMultiplier === mult
                          ? 'bg-[#3B82F6] text-white'
                          : 'text-[#8A94A8] hover:text-[#E6EAF2]'
                      }`}
                    >
                      {mult}×
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={exitReplay}
                  title="Exit replay (Esc)"
                  className="ds-btn ds-btn-danger ds-focus-ring px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Exit Replay
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-[#8A94A8] tabular-nums shrink-0">
                Event {replay.eventIndex}/{recordedEvents.length}
              </span>
              <input
                type="range"
                min={0}
                max={recordedEvents.length}
                value={replay.eventIndex}
                onChange={(e) => seekReplayToEvent(Number(e.target.value))}
                aria-label="Replay progress scrubber"
                className="min-w-0 flex-1 accent-[#3B82F6] cursor-pointer"
              />
            </div>
          </div>
        ) : (
          /* 2×2 Attack Move Grid (hidden on < 1024px when Pokémon tab is selected) */
          <div className={effectiveMobileTab === 'party' ? 'hidden lg:block' : 'block'}>
          {!choiceState.mustSwitch ? (
            <div className="grid grid-cols-2 gap-2 p-2">
              {choiceState.moves.map((m, idx) => {
                const tc = TYPE_COLORS[m.type] || TYPE_COLORS.Normal;
                const disabled = !canInteract || m.disabled || m.pp <= 0;
                const { effBadge, dmgLabel, dmgTooltip, displayBP } = moveEstimates[idx] ?? {
                  effBadge: null,
                  dmgLabel: null,
                  dmgTooltip: '',
                  displayBP: m.basePower,
                };

                return (
                  <button
                    key={`${m.id}-${idx}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => void submitPlayerAction(`move ${idx + 1}`)}
                    title={`${m.name} (${m.type} • ${m.category} • BP ${displayBP || '—'} • Acc ${
                      m.accuracy === true ? '—' : `${m.accuracy}%`
                    })${dmgTooltip}${m.shortDesc ? `\n${m.shortDesc}` : ''}`}
                    style={{ borderTopWidth: '3px', borderTopColor: disabled ? '#263045' : tc.hex }}
                    className={`ds-focus-ring flex flex-col justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                      disabled
                        ? 'border-[#263045] bg-[#131A26] opacity-45 cursor-not-allowed'
                        : 'border-[#263045] bg-[#1A2333] hover:border-[#3B82F6] hover:bg-[#212C40] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="hidden sm:inline-block rounded bg-[#0B0F17] px-1.5 py-0.5 text-xs font-semibold text-[#8A94A8]">
                          {idx + 1}
                        </span>
                        <span className="font-semibold text-sm text-[#E6EAF2] leading-tight truncate">
                          {m.name}
                        </span>
                      </div>
                      {effBadge && (
                        <span className={`shrink-0 rounded border px-1.5 py-0 text-xs font-semibold ${effBadge.cls}`}>
                          {effBadge.label}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`rounded px-1.5 py-0.5 text-xs font-semibold leading-none ${tc.bg} ${tc.text}`}>
                          {m.type}
                        </span>
                        <span className="text-xs text-[#8A94A8] truncate">
                          {dmgLabel ?? (m.category === 'Status' ? 'Status' : `BP ${displayBP || '—'}`)}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[#E6EAF2] shrink-0 tabular-nums">
                        {m.pp}/{m.maxpp}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="px-4 py-3 text-sm font-semibold text-[#F5B53F]">
              Choose a replacement Pokémon from the party panel (Keys 1–6).
            </div>
          )}
        </div>
        )}
      </div>

      {/* Horizontal Party Strip: always shown on 1024-1279px, or on < 1024px when Pokémon tab is active */}
      <div className={effectiveMobileTab === 'party' ? 'block xl:hidden' : 'hidden lg:block xl:hidden'}>
        <PartyPanel variant="horizontal" />
      </div>
    </div>
  );
}
