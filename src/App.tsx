import { lazy, Suspense, useState } from 'react';
import { PanelRight, Shuffle, Video, Volume2, VolumeX } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { SetupScreen } from './components/SetupScreen';
import { getDailyChallengeNumber } from './store/dailySeed';
import { useBattleStore } from './store/useBattleStore';
import type { BattleArenaId, PlaybackSpeed } from './types/battle';

const BattleStage = lazy(() => import('./components/BattleStage').then((m) => ({ default: m.BattleStage })));
const CommandDeck = lazy(() => import('./components/CommandDeck').then((m) => ({ default: m.CommandDeck })));
const BattleLog = lazy(() => import('./components/BattleLog').then((m) => ({ default: m.BattleLog })));
const TeamPreviewModal = lazy(() =>
  import('./components/TeamPreviewModal').then((m) => ({ default: m.TeamPreviewModal }))
);

const ARENA_OPTIONS: Array<{ id: BattleArenaId; label: string }> = [
  { id: 'grassland', label: 'Route 10 Meadow' },
  { id: 'cave', label: 'Chargestone Cavern' },
  { id: 'city', label: 'Skyarrow Bridge' },
  { id: 'league', label: 'Unova League Hall' },
  { id: 'desert', label: 'Relic Castle' },
  { id: 'snow', label: 'Dragonspiral Peak' },
];

const NEXT_SPEED: Record<PlaybackSpeed, PlaybackSpeed> = {
  normal: 'fast',
  fast: 'instant',
  instant: 'normal',
};

const LOADING_FALLBACK = (
  <div className="min-h-screen bg-[#12161e] flex items-center justify-center text-xs text-slate-400">
    Loading battle...
  </div>
);

export function App() {
  const {
    phase,
    isDailyRun,
    arena,
    speed,
    movingCamera,
    sfxEnabled,
    bgmEnabled,
    currentTrackTitle,
    turn,
    setArena,
    setSpeed,
    setMovingCamera,
    setSfxEnabled,
    setBgmEnabled,
    shuffleBattleTrack,
    forfeitBattle,
    returnToSetup,
  } = useBattleStore(
    useShallow((s) => ({
      phase: s.phase,
      isDailyRun: s.isDailyRun,
      arena: s.arena,
      speed: s.speed,
      movingCamera: s.movingCamera,
      sfxEnabled: s.sfxEnabled,
      bgmEnabled: s.bgmEnabled,
      currentTrackTitle: s.currentTrackTitle,
      turn: s.visualState?.turn ?? 1,
      setArena: s.setArena,
      setSpeed: s.setSpeed,
      setMovingCamera: s.setMovingCamera,
      setSfxEnabled: s.setSfxEnabled,
      setBgmEnabled: s.setBgmEnabled,
      shuffleBattleTrack: s.shuffleBattleTrack,
      forfeitBattle: s.forfeitBattle,
      returnToSetup: s.returnToSetup,
    }))
  );

  const [showLog, setShowLog] = useState(true);

  if (phase === 'setup') {
    return <SetupScreen />;
  }

  if (phase === 'teampreview') {
    return (
      <Suspense fallback={LOADING_FALLBACK}>
        <TeamPreviewModal />
      </Suspense>
    );
  }

  const showRightColumn = showLog || phase === 'ended';

  return (
    <div className="min-h-screen bg-[#12161e] text-[#e6ecf5] flex flex-col">
      {/* Single Slim Battle Header */}
      <header className="border-b border-[#252d3c] bg-[#161b24] px-3 sm:px-4 h-11 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-pixel text-xs font-bold text-white tracking-tight truncate">
            UNOVA SHOWDOWN
          </span>
          {isDailyRun && (
            <span className="rounded border border-amber-400/50 bg-amber-950/60 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 shrink-0">
              Daily #{getDailyChallengeNumber()}
            </span>
          )}
          <span className="rounded bg-[#242c3b] px-1.5 py-0.5 font-pixel text-[10px] text-slate-200 shrink-0">
            T{turn}
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <select
            value={arena}
            onChange={(e) => setArena(e.target.value as BattleArenaId)}
            aria-label="Battle Arena"
            className="hidden sm:block rounded border border-[#333e50] bg-[#1c2330] px-1.5 py-1 text-[10px] font-semibold text-slate-200 focus:border-sky-500 focus:outline-none cursor-pointer"
          >
            {ARENA_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSpeed(NEXT_SPEED[speed])}
            title="Cycle playback speed"
            className="rounded border border-[#333e50] bg-[#1c2330] px-2 py-1 text-[10px] font-semibold capitalize text-slate-200 hover:border-slate-500 cursor-pointer"
          >
            {speed}
          </button>

          <button
            type="button"
            onClick={() => setMovingCamera(!movingCamera)}
            title="Toggle Gen 5 dynamic camera"
            className={`hidden md:inline-flex items-center gap-1 rounded border px-1.5 py-1 text-[10px] font-semibold cursor-pointer ${
              movingCamera
                ? 'border-sky-500/50 bg-sky-950/50 text-sky-200'
                : 'border-[#333e50] bg-[#1c2330] text-slate-400'
            }`}
          >
            <Video className="h-3 w-3" />
            Cam
          </button>

          <button
            type="button"
            onClick={() => setSfxEnabled(!sfxEnabled)}
            title="Toggle sound effects"
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-1 text-[10px] font-semibold cursor-pointer ${
              sfxEnabled
                ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                : 'border-[#333e50] bg-[#1c2330] text-slate-400'
            }`}
          >
            {sfxEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            <span className="hidden sm:inline">SFX</span>
          </button>

          <button
            type="button"
            onClick={() => setBgmEnabled(!bgmEnabled)}
            title={currentTrackTitle ? `Toggle battle music — ${currentTrackTitle}` : 'Toggle battle music'}
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-1 text-[10px] font-semibold cursor-pointer ${
              bgmEnabled
                ? 'border-sky-500/40 bg-sky-950/40 text-sky-300'
                : 'border-[#333e50] bg-[#1c2330] text-slate-400'
            }`}
          >
            {bgmEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            <span className="hidden sm:inline">BGM</span>
          </button>

          {bgmEnabled && currentTrackTitle && (
            <button
              type="button"
              onClick={shuffleBattleTrack}
              title="Click to shuffle to another random battle track"
              className="hidden xl:inline-flex items-center gap-1 max-w-[175px] truncate rounded border border-[#333e50] bg-[#1c2330] px-2 py-1 text-[10px] text-slate-300 hover:border-sky-500/50 hover:text-sky-200 cursor-pointer"
            >
              <Shuffle className="h-2.5 w-2.5 shrink-0 text-sky-400" />
              <span className="truncate">{currentTrackTitle}</span>
            </button>
          )}

          {phase !== 'ended' && (
            <button
              type="button"
              onClick={() => setShowLog((v) => !v)}
              title="Toggle battle log"
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-1 text-[10px] font-semibold cursor-pointer ${
                showLog
                  ? 'border-sky-500/40 bg-sky-950/40 text-sky-200'
                  : 'border-[#333e50] bg-[#1c2330] text-slate-400'
              }`}
            >
              <PanelRight className="h-3 w-3" />
              <span className="hidden sm:inline">Log</span>
            </button>
          )}

          {phase !== 'ended' && (
            <button
              type="button"
              onClick={forfeitBattle}
              className="rounded border border-rose-500/40 bg-rose-950/40 px-2 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-950/70 cursor-pointer"
            >
              Forfeit
            </button>
          )}

          <button
            type="button"
            onClick={returnToSetup}
            className="rounded border border-[#343f52] bg-[#1c2330] px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-[#242c3b] cursor-pointer"
          >
            Lobby
          </button>
        </div>
      </header>

      {/* Main Battle Area */}
      <main className="mx-auto w-full max-w-[1320px] flex-1 p-2.5 sm:p-3">
        <Suspense
          fallback={
            <div className="rounded-md border border-[#252d3c] bg-[#161b24] p-8 text-center text-xs text-slate-400">
              Loading arena...
            </div>
          }
        >
          {showRightColumn ? (
            <div className="grid gap-2.5 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-8">
                <BattleStage />
                <CommandDeck />
              </div>
              <div className="lg:col-span-4">
                <BattleLog />
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-4xl space-y-2">
              <BattleStage />
              <CommandDeck />
            </div>
          )}
        </Suspense>
      </main>
    </div>
  );
}

export default App;
