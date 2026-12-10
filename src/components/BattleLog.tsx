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
    returnToSetup,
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
      returnToSetup: s.returnToSetup,
    }))
  );

  const [copiedDaily, setCopiedDaily] = useState(false);
  const [dismissedOutcomeKey, setDismissedOutcomeKey] = useState<string | null>(null);
  const logScrollRef = useRef<HTMLDivElement | null>(null);

  const outcomeKey = phase === 'ended' ? `${matchup?.seed ?? 'match'}:${winner ?? ''}:${battleLog.length}` : null;
  const modalDismissed = outcomeKey !== null && dismissedOutcomeKey === outcomeKey;

  useEffect(() => {
    const el = logScrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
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

  const renderResultActions = () => (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={() => handlePlayRandomOrCustom()}
        className="ds-btn ds-btn-primary ds-cta-press py-2.5 text-sm font-semibold cursor-pointer"
      >
        {battleMode === 'custom' ? 'New Opponent' : 'New Random'}
      </button>
      {isDailyRun ? (
        <button
          type="button"
          onClick={() => void startDailyBattle()}
          className="ds-btn ds-btn-daily py-2.5 text-sm font-semibold cursor-pointer"
        >
          Retry Daily
        </button>
      ) : (
        <button
          type="button"
          onClick={() => handlePlayRandomOrCustom(matchup?.seed)}
          className="ds-btn ds-btn-secondary py-2.5 text-sm font-semibold cursor-pointer"
        >
          Rematch
        </button>
      )}
    </div>
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-2">
      {/* Compact Inline Result Card when modal dismissed */}
      {phase === 'ended' && modalDismissed && (
        <div
          className={`ds-window shrink-0 p-4 space-y-3 border-t-[3px] ${
            winner === 'p1' ? 'border-t-[#22C55E]' : winner === 'p2' ? 'border-t-[#EF4444]' : 'border-t-[#3B82F6]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-pixel text-sm font-bold text-[#E6EAF2]">
              {winner === 'p1' ? 'YOU WON!' : winner === 'p2' ? 'YOU LOST' : 'DRAW'}
            </span>
            <span className="text-xs font-semibold text-[#8A94A8] tabular-nums">
              {diffRecord.wins}W–{diffRecord.losses}L
            </span>
          </div>
          {renderResultActions()}
        </div>
      )}

      {/* Unified Victory / Defeat Result Modal */}
      {phase === 'ended' && !modalDismissed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="result-banner-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0F17]/80 backdrop-blur-xs p-4"
        >
          <div
            style={{
              borderTopWidth: '3px',
              borderTopColor: winner === 'p1' ? '#22C55E' : winner === 'p2' ? '#EF4444' : '#3B82F6',
            }}
            className="ds-window w-full max-w-md p-6 space-y-6"
          >
            <div className="space-y-2 text-center">
              <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                Battle Complete · {difficulty} AI
              </div>
              <h2 id="result-banner-title" className="font-pixel text-[28px] font-bold text-[#E6EAF2]">
                {winner === 'p1' ? 'YOU WON!' : winner === 'p2' ? 'YOU LOST' : 'DRAW'}
              </h2>
              <p className="text-sm text-[#8A94A8] tabular-nums">
                Updated Record: <span className="font-semibold text-[#E6EAF2]">{diffRecord.wins}W–{diffRecord.losses}L</span>{' '}
                (Best Streak {diffRecord.bestStreak})
              </p>
            </div>

            {isDailyRun && lastDailyResult && (
              <div className="ds-well p-4 space-y-2 border-[#F5B53F]/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#F5B53F] tabular-nums">
                    Daily #{lastDailyResult.challengeNumber} · Score {lastDailyResult.score.toLocaleString()}
                  </span>
                  <span className="text-xs font-semibold text-[#F5B53F] tabular-nums">
                    Streak {dailyProgress.dailyStreak}
                  </span>
                </div>
                <div className="text-xs text-[#8A94A8] flex items-center justify-between gap-2 tabular-nums">
                  <span>
                    {lastDailyResult.remainingAlive}/{lastDailyResult.totalTeam} alive ({lastDailyResult.remainingHpPct}% HP)
                  </span>
                  <span>{lastDailyResult.turns} turns</span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyDaily}
                  className="ds-btn ds-btn-daily w-full py-2 text-xs font-semibold cursor-pointer"
                >
                  {copiedDaily ? 'Copied Daily Card!' : 'Copy Daily Share Card'}
                </button>
              </div>
            )}

            <div className="space-y-3">
              {renderResultActions()}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={returnToSetup}
                  className="ds-btn ds-btn-secondary py-2 text-xs font-semibold cursor-pointer"
                >
                  Back to Lobby
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedOutcomeKey(outcomeKey)}
                  className="ds-btn ds-btn-ghost py-2 text-xs font-semibold cursor-pointer"
                >
                  Inspect Log
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Internally Scrollable Battle Log */}
      <div className="ds-window flex-1 min-h-[240px] lg:min-h-0 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#263045] px-4 py-2.5 shrink-0">
          <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
            Battle Log
          </span>
          <button
            type="button"
            onClick={handleCopyReplay}
            className="ds-focus-ring rounded text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
          >
            Copy
          </button>
        </div>

        <div
          ref={logScrollRef}
          className="thin-scrollbar flex-1 min-h-0 overflow-y-auto bg-[#0B0F17]/40 px-4 py-3 space-y-1 text-xs leading-relaxed"
        >
          {battleLog.length === 0 ? (
            <div className="text-[#8A94A8]">Battle log will appear here as turns unfold.</div>
          ) : (
            battleLog.map((entry) => (
              <div key={entry.id} className={TONE_CLASS[entry.tone]}>
                {entry.text}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
