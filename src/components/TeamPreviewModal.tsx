import { useShallow } from 'zustand/react/shallow';
import { TYPE_COLORS } from '../engine/Gen5Data';
import { useBattleStore } from '../store/useBattleStore';
import { PokemonSprite } from './PokemonSprite';

export function TeamPreviewModal() {
  const { playerTeam, opponentIntel, submitTeamPreviewLead } = useBattleStore(
    useShallow((s) => ({
      playerTeam: s.playerTeam,
      opponentIntel: s.opponentIntel,
      submitTeamPreviewLead: s.submitTeamPreviewLead,
    }))
  );

  return (
    <div className="min-h-screen bg-[#12161e] px-4 py-6 text-[#e6ecf5] flex items-center justify-center">
      <div className="w-full max-w-3xl space-y-3">
        <div className="flex items-baseline justify-between px-1">
          <h2 className="font-pixel text-sm font-bold text-white tracking-wide">Choose Your Lead</h2>
          <span className="text-xs text-slate-400">Click a Pokémon to start</span>
        </div>

        {/* Opponent's 6 Pokémon */}
        <div className="sd-panel rounded-md p-3 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wide text-rose-300">Opponent</div>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {opponentIntel.map((opp) => (
              <div
                key={opp.slot}
                className="sd-panel-inset flex flex-col items-center rounded p-2 text-center"
              >
                <PokemonSprite species={opp.species} num={opp.num} shiny={opp.shiny} sizeClass="h-14 w-14" />
                <div className="mt-1 w-full truncate text-[11px] font-bold text-white">{opp.species}</div>
                <div className="text-[10px] text-slate-400">Lv.{opp.level}</div>
                <div className="mt-1 flex flex-wrap justify-center gap-0.5">
                  {opp.types.map((t) => {
                    const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
                    return (
                      <span key={t} className={`rounded px-1 py-0 text-[8px] font-bold ${tc.bg} ${tc.text}`}>
                        {t}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Player's 6 Pokémon (Click to Lead) */}
        <div className="sd-panel rounded-md p-3 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wide text-sky-300">Your Team</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {playerTeam.map((mon) => (
              <button
                key={mon.slot}
                type="button"
                onClick={() => void submitTeamPreviewLead(mon.slot)}
                className="sd-panel-inset flex items-center gap-2.5 rounded p-2 text-left transition-colors hover:border-sky-400 hover:bg-[#1e293b] cursor-pointer"
              >
                <PokemonSprite species={mon.species} num={mon.num} shiny={mon.shiny} sizeClass="h-14 w-14" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-white">{mon.species}</span>
                    <span className="font-pixel text-[10px] text-amber-300">Lv{mon.level}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {mon.types.map((t) => {
                      const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
                      return (
                        <span key={t} className={`rounded px-1 py-0 text-[8px] font-bold ${tc.bg} ${tc.text}`}>
                          {t}
                        </span>
                      );
                    })}
                  </div>
                  <div className="truncate text-[10px] text-slate-400">
                    {mon.ability} • <span className="text-amber-200">{mon.item}</span>
                  </div>
                  <div className="truncate text-[10px] text-slate-300">
                    {mon.moves.map((m) => m.name).join(' · ')}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
