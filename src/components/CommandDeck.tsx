import { useEffect, useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { toCalcFromOpponentIntel, toCalcFromPokemonView } from '../ai/BaseAI';
import { estimateGen5Damage } from '../engine/DamageCalc';
import { getTypeEffectiveness, TYPE_COLORS } from '../engine/Gen5Data';
import { getIconSpriteUrl } from '../graphics/SpriteResolver';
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
      className={`ds-window rounded-lg overflow-hidden ${isVertical ? 'flex h-full min-h-0 flex-col' : 'p-2 space-y-1.5'}`}
    >
      {isVertical ? (
        <header className="flex items-center justify-between gap-2 border-b-2 border-[#3a4760] bg-[#20293a] px-3 py-1.5 shrink-0">
          <span className={`font-pixel text-sm font-bold leading-none ${choiceState.mustSwitch ? 'text-amber-300' : 'text-white'}`}>
            {choiceState.mustSwitch ? 'Switch In (1–6)' : 'Party'}
          </span>
          <span className="text-[11px] font-bold text-slate-300 tabular-nums">{aliveCount}/6</span>
        </header>
      ) : choiceState.mustSwitch ? (
        <div className="text-xs font-bold uppercase tracking-wide text-amber-300">
          Choose Replacement Pokémon (1–6)
        </div>
      ) : null}

      <div
        className={
          isVertical
            ? 'thin-scrollbar flex-1 min-h-0 overflow-y-auto p-1.5 flex flex-col gap-1.5'
            : 'grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-6'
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
              className={`ds-focus-ring relative flex items-center gap-2 rounded-md border-2 px-2 py-1.5 text-left transition-colors ${
                mon.active
                  ? 'border-[#38bdf8] bg-[#1a2b42]'
                  : mon.fainted
                    ? 'border-[#252c38] bg-[#12161f] opacity-40 cursor-not-allowed'
                    : canSwitchHere
                      ? 'border-[#3a4760] bg-[#161d29] hover:border-[#4ade80] hover:bg-[#1a2b28] cursor-pointer'
                      : 'border-[#283142] bg-[#141923] opacity-65 cursor-not-allowed'
              }`}
            >
              <span className="hidden sm:inline-block absolute right-1.5 top-0.5 text-[9px] font-bold text-slate-400">
                {choiceState.mustSwitch ? mon.slot : `⇧${mon.slot}`}
              </span>
              <img
                src={getIconSpriteUrl(mon.species, mon.num)}
                alt={mon.species}
                className="pixelated h-8 w-8 shrink-0 object-contain"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1 pr-4">
                  <span className="truncate text-xs font-bold text-slate-100">{mon.species}</span>
                  {mon.status && (
                    <span className="rounded-sm bg-amber-500/20 px-1 text-[9px] font-bold uppercase text-amber-300">
                      {mon.status}
                    </span>
                  )}
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-[#090d14]">
                  <div
                    className={`h-full ${
                      hpPct > 50 ? 'bg-[#22c55e]' : hpPct > 20 ? 'bg-[#eab308]' : 'bg-[#ef4444]'
                    }`}
                    style={{ width: `${hpPct}%` }}
                  />
                </div>
                <div className="mt-0.5 truncate text-[10px] text-slate-300">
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
  const { phase, choiceState, playerTeam, opponentIntel, visualState, stageEffect, aiThinking, submitPlayerAction } =
    useBattleStore(
      useShallow((s) => ({
        phase: s.phase,
        choiceState: s.choiceState,
        playerTeam: s.playerTeam,
        opponentIntel: s.opponentIntel,
        visualState: s.visualState,
        stageEffect: s.stageEffect,
        aiThinking: s.aiThinking,
        submitPlayerAction: s.submitPlayerAction,
      }))
    );
  const canInteract = phase === 'waiting_player' || phase === 'force_switch';
  const oppTypes = visualState?.p2Active?.types;

  const activePlayer = useMemo(() => playerTeam.find((p) => p.active) ?? null, [playerTeam]);
  const activeOpponent = useMemo(() => opponentIntel.find((o) => o.active) ?? null, [opponentIntel]);

  // Keyboard shortcuts: 1-4 for moves, Shift+1-6 (or 1-6 during forced switch) for switches
  useEffect(() => {
    if (!canInteract) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const codeMatch = /^Digit([1-6])$/.exec(e.code) || /^Numpad([1-6])$/.exec(e.code);
      if (!codeMatch) return;
      const num = Number(codeMatch[1]);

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
  }, [canInteract, choiceState, submitPlayerAction]);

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
      {/* Compact Command Panel (Merged Dialogue + 2×2 Moves) */}
      <div className="ds-window rounded-lg overflow-hidden">
        {/* Merged Gen 5 Dialogue Bar */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#2c374c] bg-[#0f141d] px-3 py-1.5 text-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate font-pixel text-sm sm:text-base leading-tight">
              {stageEffect.caption}
            </span>
            {canInteract && (
              <span aria-hidden="true" className="animate-ds-cursor text-amber-300 text-xs shrink-0">
                ▼
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {choiceState.trapped && (
              <span className="rounded bg-rose-950/90 border border-rose-500/60 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                Trapped
              </span>
            )}
            {aiThinking && (
              <span className="rounded-sm border border-sky-400/50 bg-sky-950/80 px-2 py-0.5 text-[11px] font-semibold text-sky-200">
                AI thinking...
              </span>
            )}
          </div>
        </div>

        {/* 2×2 Attack Move Grid */}
        {!choiceState.mustSwitch ? (
          <div className="grid grid-cols-2 gap-1.5 p-2">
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
                  style={{
                    borderColor: disabled ? '#2c3442' : tc.hex,
                    background: disabled
                      ? '#151922'
                      : `linear-gradient(180deg, ${tc.hex}42 0%, ${tc.hex}1c 100%)`,
                  }}
                  className={`ds-btn ds-focus-ring flex flex-col justify-between rounded-md px-2.5 py-2 text-left ${
                    disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="hidden sm:inline-block rounded-sm bg-black/45 px-1.5 py-0 text-[10px] font-bold text-slate-300">
                        {idx + 1}
                      </span>
                      <span className="font-bold text-xs sm:text-sm text-white leading-tight truncate">
                        {m.name}
                      </span>
                    </div>
                    {effBadge && (
                      <span className={`shrink-0 rounded-sm border px-1 py-0 text-[10px] font-bold ${effBadge.cls}`}>
                        {effBadge.label}
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none ${tc.bg} ${tc.text}`}>
                        {m.type}
                      </span>
                      <span className="text-[11px] text-slate-300 font-medium truncate">
                        {dmgLabel ?? (m.category === 'Status' ? 'Status' : `BP ${displayBP || '—'}`)}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-100 shrink-0 tabular-nums">
                      {m.pp}/{m.maxpp}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="px-3 py-2 text-xs font-bold text-amber-300">
            Choose a replacement Pokémon from the party panel (Keys 1–6).
          </div>
        )}
      </div>

      {/* Horizontal Party Strip on < 1280px screens */}
      <div className="xl:hidden">
        <PartyPanel variant="horizontal" />
      </div>
    </div>
  );
}
