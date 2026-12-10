import { useShallow } from 'zustand/react/shallow';
import { TYPE_COLORS } from '../engine/Gen5Data';
import { useBattleStore } from '../store/useBattleStore';
import { PokemonSprite } from './PokemonSprite';
import { DsWindow } from './ui/DsWindow';
import { PixelPokeballIcon } from './ui/PixelIcons';

export function TeamPreviewModal() {
  const { playerTeam, opponentIntel, submitTeamPreviewLead } = useBattleStore(
    useShallow((s) => ({
      playerTeam: s.playerTeam,
      opponentIntel: s.opponentIntel,
      submitTeamPreviewLead: s.submitTeamPreviewLead,
    }))
  );

  return (
    <div className="ds-backdrop min-h-dvh flex flex-col text-[#E6EAF2]">
      <header className="border-b border-[#263045] bg-[#131A26]/95">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-3">
            <PixelPokeballIcon className="h-6 w-6 shrink-0" />
            <span className="font-pixel text-base sm:text-xl font-bold text-[#E6EAF2]">
              UNOVA SHOWDOWN
            </span>
          </div>
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
            Team Preview
          </span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center gap-6 px-6 py-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-xl sm:text-[28px] font-bold text-[#E6EAF2] leading-tight">
            Choose Your Lead
          </h1>
          <p className="text-sm text-[#8A94A8]">Select a Pokémon from your party to start the battle.</p>
        </div>

        {/* Opponent Team */}
        <DsWindow title="OPPONENT TEAM" bodyClassName="p-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-6">
            {opponentIntel.map((opp) => (
              <div
                key={opp.slot}
                className="ds-well flex flex-col items-center p-4 text-center"
              >
                <div className="relative flex items-end justify-center pb-1">
                  <div className="pointer-events-none absolute bottom-0 h-2.5 w-14 rounded-[100%] bg-black/45" />
                  <PokemonSprite species={opp.species} num={opp.num} shiny={opp.shiny} sizeClass="h-16 w-16" />
                </div>
                <div className="mt-2 w-full truncate text-sm font-semibold text-[#E6EAF2]">{opp.species}</div>
                <div className="text-xs text-[#8A94A8] tabular-nums">Lv.{opp.level}</div>
                <div className="mt-2 flex flex-wrap justify-center gap-1">
                  {opp.types.map((t) => {
                    const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
                    return (
                      <span key={t} className={`rounded px-1.5 py-0.5 text-xs font-semibold ${tc.bg} ${tc.text}`}>
                        {t}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </DsWindow>

        {/* Player Team (Primary Selection Action) */}
        <DsWindow title="YOUR TEAM" topAccentColor="#3B82F6" bodyClassName="p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {playerTeam.map((mon) => (
              <button
                key={mon.slot}
                type="button"
                onClick={() => void submitTeamPreviewLead(mon.slot)}
                className="ds-well ds-focus-ring flex items-center gap-4 p-4 text-left transition-colors hover:border-[#3B82F6] hover:bg-[#212C40] cursor-pointer"
              >
                <div className="relative flex shrink-0 items-end justify-center pb-1">
                  <div className="pointer-events-none absolute bottom-0 h-2.5 w-14 rounded-[100%] bg-black/45" />
                  <PokemonSprite species={mon.species} num={mon.num} shiny={mon.shiny} sizeClass="h-16 w-16" />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-base font-bold text-[#E6EAF2]">{mon.species}</span>
                    <span className="text-xs font-semibold text-[#8A94A8] tabular-nums shrink-0">
                      Lv.{mon.level}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {mon.types.map((t) => {
                      const tc = TYPE_COLORS[t] || TYPE_COLORS.Normal;
                      return (
                        <span key={t} className={`rounded px-1.5 py-0.5 text-xs font-semibold ${tc.bg} ${tc.text}`}>
                          {t}
                        </span>
                      );
                    })}
                  </div>
                  <div className="truncate text-xs text-[#8A94A8]">
                    {mon.ability} · <span className="text-[#E6EAF2]">{mon.item}</span>
                  </div>
                  <div className="truncate text-xs text-[#8A94A8]">
                    {mon.moves.map((m) => m.name).join(' · ')}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </DsWindow>
      </main>
    </div>
  );
}
