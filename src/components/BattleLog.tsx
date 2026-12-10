import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { formatDailyShareText } from '../store/dailySeed';
import { useBattleStore } from '../store/useBattleStore';
import type { LogTone } from '../types/battle';

const TONE_CLASS: Record<LogTone, string> = {
  turn: 'mt-2 border-t border-[#2b3444] pt-2 font-bold text-sky-300 text-[13px]',
  info: 'text-slate-300',
  move: 'font-semibold text-white',
  effective: 'font-semibold text-emerald-400',
  resisted: 'text-amber-300',
  immune: 'text-slate-400 italic',
  crit: 'font-bold text-yellow-300',
  status: 'font-semibold text-purple-300',
  heal: 'text-emerald-300',
  warning: 'text-rose-300',
  win: 'mt-2 rounded border border-amber-400/50 bg-amber-950/50 px-2.5 py-2 font-bold text-amber-200',
};

export function BattleLog() {
  const {
    difficulty,
    careerStats,
    battleMode,
    isDailyRun,
    dailyProgress,
    lastDailyResult,
    matchup,
    battleLog,
    phase,
    winner,
    rawLogText,
    startNewBattle,
    startDailyBattle,
    startCustomTeamBattle,
  } = useBattleStore(
    useShallow((s) => ({
      difficulty: s.difficulty,
      careerStats: s.careerStats,
      battleMode: s.battleMode,
      isDailyRun: s.isDailyRun,
      dailyProgress: s.dailyProgress,
      lastDailyResult: s.lastDailyResult,
      matchup: s.matchup,
      battleLog: s.battleLog,
      phase: s.phase,
      winner: s.winner,
      rawLogText: s.rawLogText,
      startNewBattle: s.startNewBattle,
      startDailyBattle: s.startDailyBattle,
      startCustomTeamBattle: s.startCustomTeamBattle,
    }))
  );

  const [copiedDaily, setCopiedDaily] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [battleLog.length]);

  const handleCopyReplay = () => {
    if (rawLogText) {
      void navigator.clipboard.writeText(rawLogText);
    }
  };

  const handleCopyDaily = () => {
    if (!lastDailyResult) return;
    const txt = formatDailyShareText(lastDailyResult, dailyProgress.dailyStreak);
    void navigator.clipboard.writeText(txt);
    setCopiedDaily(true);
    setTimeout(() => setCopiedDaily(false), 1800);
  };

  const handlePlayRandomOrCustom = (withSeed?: string) => {
    if (battleMode === 'custom' && matchup) {
      void startCustomTeamBattle(matchup.p1Team, withSeed);
    } else {
      void startNewBattle(withSeed);
    }
  };

  const diffRecord = careerStats[difficulty];

  return (
    <div className="flex h-full flex-col gap-2">
      {/* Post-Match Result Box */}
      {phase === 'ended' && (
        <div
          className={`sd-panel rounded-md p-3 space-y-2 border-l-4 ${
            winner === 'p1' ? 'border-l-emerald-400' : 'border-l-rose-400'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="font-pixel text-xs font-bold text-white">
              {winner === 'p1' ? 'YOU WON!' : winner === 'p2' ? 'YOU LOST' : 'DRAW'}
            </div>
            <div className="text-[10px] font-semibold text-slate-300">
              {difficulty.toUpperCase()}: {diffRecord.wins}W–{diffRecord.losses}L (Best {diffRecord.bestStreak})
            </div>
          </div>

          {isDailyRun && lastDailyResult && (
            <div className="rounded border border-amber-500/40 bg-amber-950/35 p-2 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-pixel text-[10px] font-bold text-amber-300">
                  DAILY #{lastDailyResult.challengeNumber} • {lastDailyResult.score.toLocaleString()}
                </span>
                <span className="text-[10px] font-semibold text-amber-200">
                  Streak {dailyProgress.dailyStreak}🔥
                </span>
              </div>
              <div className="text-[11px] text-slate-300 flex items-center justify-between gap-2">
                <span>
                  {lastDailyResult.remainingAlive}/{lastDailyResult.totalTeam} alive ({lastDailyResult.remainingHpPct}% HP)
                </span>
                <span>{lastDailyResult.turns} turns</span>
              </div>
              <button
                type="button"
                onClick={handleCopyDaily}
                className="w-full rounded border border-amber-400/60 bg-amber-900/50 py-1 text-[11px] font-bold text-amber-100 hover:bg-amber-800/60 cursor-pointer"
              >
                {copiedDaily ? 'Copied Daily Card!' : 'Copy Daily Share Card'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => handlePlayRandomOrCustom()}
              className="rounded border border-sky-400 bg-[#2563eb] py-1.5 text-xs font-bold text-white hover:bg-[#3b82f6] cursor-pointer"
            >
              {battleMode === 'custom' ? 'New Opponent' : 'New Random'}
            </button>
            {isDailyRun ? (
              <button
                type="button"
                onClick={() => void startDailyBattle()}
                className="rounded border border-amber-400/60 bg-amber-900/50 py-1.5 text-xs font-bold text-amber-100 hover:bg-amber-800/60 cursor-pointer"
              >
                Retry Daily
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handlePlayRandomOrCustom(matchup?.seed)}
                className="rounded border border-[#3a4559] bg-[#222a38] py-1.5 text-xs font-bold text-slate-200 hover:bg-[#2c3648] cursor-pointer"
              >
                Rematch Seed
              </button>
            )}
          </div>
        </div>
      )}

      {/* Minimal Scrollable Battle Log */}
      <div className="sd-panel flex-1 min-h-[300px] max-h-[540px] flex flex-col rounded-md overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#2c3545] bg-[#161b24] px-3 py-1.5 text-[11px]">
          <span className="font-bold uppercase tracking-wide text-slate-300">Log</span>
          <button
            type="button"
            onClick={handleCopyReplay}
            className="font-semibold text-sky-300 hover:underline cursor-pointer"
          >
            Copy
          </button>
        </div>

        <div className="thin-scrollbar flex-1 overflow-y-auto bg-[#13171f] px-3 py-2 space-y-1 text-xs leading-relaxed">
          {battleLog.length === 0 ? (
            <div className="text-slate-500 italic">Waiting for battle events...</div>
          ) : (
            battleLog.map((entry) => (
              <div key={entry.id} className={TONE_CLASS[entry.tone]}>
                {entry.text}
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
}
