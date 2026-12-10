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
      {/* Compact Command Panel (Merged Pixel Dialogue + 2×2 Moves) */}
      <div className="ds-window overflow-hidden">
        {/* Battle Dialogue Box (Allowed Silkscreen Pixel Font Location) */}
        <div className="flex items-center justify-between gap-2 border-b border-[#263045] bg-[#1A2333] px-4 py-2 text-[#E6EAF2]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate font-pixel text-sm leading-tight">
              {stageEffect.caption}
            </span>
            {canInteract && (
              <span aria-hidden="true" className="animate-ds-cursor text-[#3B82F6] text-xs shrink-0">
                ▼
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {choiceState.trapped && (
              <span className="rounded border border-[#EF4444]/50 bg-[#EF4444]/10 px-2 py-0.5 text-xs font-semibold text-[#FCA5A5]">
                Trapped
              </span>
            )}
            {aiThinking && (
              <span className="rounded border border-[#3B82F6]/40 bg-[#3B82F6]/10 px-2 py-0.5 text-xs font-semibold text-[#60A5FA]">
                AI thinking...
              </span>
            )}
          </div>
        </div>

        {/* 2×2 Attack Move Grid */}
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

      {/* Horizontal Party Strip on < 1280px screens */}
      <div className="xl:hidden">
        <PartyPanel variant="horizontal" />
      </div>
    </div>
  );
}
