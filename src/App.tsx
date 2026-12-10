import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { SetupScreen } from './components/SetupScreen';
import {
  PixelLogIcon,
  PixelMusicIcon,
  PixelPokeballIcon,
  PixelSettingsIcon,
  PixelShuffleIcon,
  PixelSpeakerIcon,
  PixelSpeakerOffIcon,
} from './components/ui/PixelIcons';
import { getDailyChallengeNumber } from './store/dailySeed';
import { useBattleStore } from './store/useBattleStore';
import type { BattleArenaId, PlaybackSpeed } from './types/battle';

const BattleStage = lazy(() => import('./components/BattleStage').then((m) => ({ default: m.BattleStage })));
const CommandDeck = lazy(() => import('./components/CommandDeck').then((m) => ({ default: m.CommandDeck })));
const PartyPanel = lazy(() => import('./components/CommandDeck').then((m) => ({ default: m.PartyPanel })));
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

const LOADING_FALLBACK = (
  <div className="min-h-dvh ds-backdrop flex items-center justify-center text-xs text-slate-300">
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const settingsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSettingsOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [settingsOpen]);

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
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden grid grid-rows-[auto_minmax(0,1fr)] ds-backdrop text-[#eef2f7]">
      {/* Grouped Compact Battle Header */}
      <header className="relative z-40 h-11 border-b-2 border-[#3a4760] bg-[#141925] px-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <PixelPokeballIcon className="h-5 w-5 shrink-0" />
          <span className="font-arcade text-[10px] sm:text-xs text-white tracking-tight truncate">
            UNOVA SHOWDOWN
          </span>
          {isDailyRun && (
            <span className="rounded-sm border border-amber-400/60 bg-amber-950/70 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 shrink-0">
              Daily #{getDailyChallengeNumber()}
            </span>
          )}
          <span className="rounded-sm border border-[#3a4760] bg-[#20293a] px-1.5 py-0.5 font-pixel text-sm font-bold leading-none text-white shrink-0">
            T{turn}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Icon-only SFX Toggle */}
          <button
            type="button"
            onClick={() => setSfxEnabled(!sfxEnabled)}
            aria-pressed={sfxEnabled}
            aria-label={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={sfxEnabled ? 'SFX: On (click to mute)' : 'SFX: Muted (click to enable)'}
            className={`ds-btn ds-focus-ring rounded-md p-1.5 cursor-pointer ${
              sfxEnabled ? 'ds-btn-primary' : 'ds-btn-neutral opacity-75'
            }`}
          >
            {sfxEnabled ? <PixelSpeakerIcon className="h-4 w-4" /> : <PixelSpeakerOffIcon className="h-4 w-4" />}
          </button>

          {/* Icon-only BGM Toggle */}
          <button
            type="button"
            onClick={() => setBgmEnabled(!bgmEnabled)}
            aria-pressed={bgmEnabled}
            aria-label={bgmEnabled ? 'Mute background music' : 'Enable background music'}
            title={
              currentTrackTitle
                ? `BGM (${bgmEnabled ? 'On' : 'Off'}): ${currentTrackTitle}`
                : `BGM: ${bgmEnabled ? 'On' : 'Off'}`
            }
            className={`ds-btn ds-focus-ring rounded-md p-1.5 cursor-pointer ${
              bgmEnabled ? 'ds-btn-primary' : 'ds-btn-neutral opacity-75'
            }`}
          >
            <PixelMusicIcon className="h-4 w-4" />
          </button>

          {/* Settings Dropdown (Arena, Speed, Camera, Track Shuffle) */}
          <div ref={settingsRef} className="relative">
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              aria-expanded={settingsOpen}
              aria-haspopup="true"
              aria-label="Battle settings"
              title="Battle settings (Arena, Speed, Camera)"
              className={`ds-btn ds-focus-ring rounded-md px-2 py-1.5 gap-1.5 cursor-pointer ${
                settingsOpen ? 'ds-btn-primary' : 'ds-btn-neutral'
              }`}
            >
              <PixelSettingsIcon className="h-4 w-4" />
              <span className="hidden sm:inline text-xs font-bold leading-none">Settings</span>
            </button>

            {settingsOpen && (
              <div
                role="dialog"
                aria-label="Battle settings"
                className="ds-window absolute right-0 top-full z-50 mt-2 w-64 rounded-lg p-3 space-y-3"
              >
                <label className="block space-y-1">
                  <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-300">
                    Arena
                  </span>
                  <select
                    value={arena}
                    onChange={(e) => setArena(e.target.value as BattleArenaId)}
                    aria-label="Battle Arena"
                    className="w-full rounded border-2 border-[#334058] bg-[#0f141d] px-2 py-1.5 text-xs font-semibold text-slate-100 focus:border-[#38bdf8] focus:outline-none cursor-pointer"
                  >
                    {ARENA_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1">
                  <span className="block text-[11px] font-bold uppercase tracking-wide text-slate-300">
                    Playback Speed
                  </span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['normal', 'fast', 'instant'] as PlaybackSpeed[]).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        aria-pressed={speed === sp}
                        onClick={() => setSpeed(sp)}
                        className={`ds-focus-ring rounded border-2 py-1 text-xs font-bold capitalize cursor-pointer ${
                          speed === sp
                            ? 'border-[#60a5fa] bg-[#1e3a8a] text-white'
                            : 'border-[#2f3b52] bg-[#0f141d] text-slate-300 hover:text-white'
                        }`}
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-slate-300">
                    Dynamic Camera
                  </span>
                  <button
                    type="button"
                    aria-pressed={movingCamera}
                    onClick={() => setMovingCamera(!movingCamera)}
                    className={`ds-focus-ring rounded border-2 px-2.5 py-1 text-xs font-bold cursor-pointer ${
                      movingCamera
                        ? 'border-[#60a5fa] bg-[#1e3a8a] text-white'
                        : 'border-[#2f3b52] bg-[#0f141d] text-slate-300'
                    }`}
                  >
                    {movingCamera ? 'Gen 5' : 'Static'}
                  </button>
                </div>

                {bgmEnabled && currentTrackTitle && (
                  <div className="border-t border-white/10 pt-2 flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] text-slate-300" title={currentTrackTitle}>
                      {currentTrackTitle}
                    </span>
                    <button
                      type="button"
                      onClick={shuffleBattleTrack}
                      title="Shuffle to another random battle track"
                      className="ds-btn ds-btn-neutral rounded px-2 py-1 gap-1 text-[11px] shrink-0 cursor-pointer"
                    >
                      <PixelShuffleIcon className="h-3.5 w-3.5" />
                      <span>Next</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Log Toggle only on screens < 1280px */}
          {phase !== 'ended' && (
            <button
              type="button"
              onClick={() => setShowLog((v) => !v)}
              aria-pressed={showLog}
              title="Toggle battle log"
              className={`xl:hidden ds-btn ds-focus-ring rounded-md px-2 py-1.5 gap-1 cursor-pointer ${
                showLog ? 'ds-btn-primary' : 'ds-btn-neutral'
              }`}
            >
              <PixelLogIcon className="h-4 w-4" />
              <span className="hidden sm:inline text-xs font-bold leading-none">Log</span>
            </button>
          )}

          {/* Always-Visible Forfeit & Lobby */}
          {phase !== 'ended' && (
            <button
              type="button"
              onClick={forfeitBattle}
              className="ds-btn ds-btn-danger ds-focus-ring rounded-md px-2.5 py-1 text-xs font-bold cursor-pointer"
            >
              Forfeit
            </button>
          )}

          <button
            type="button"
            onClick={returnToSetup}
            className="ds-btn ds-btn-neutral ds-focus-ring rounded-md px-2.5 py-1 text-xs font-bold cursor-pointer"
          >
            Lobby
          </button>
        </div>
      </header>

      {/* Main Viewport-Fitted Battle Area */}
      <main className="min-h-0 w-full p-2 lg:overflow-hidden">
        <Suspense
          fallback={
            <div className="ds-window rounded-lg p-8 text-center text-xs text-slate-300">
              Loading arena...
            </div>
          }
        >
          <div
            className={`flex flex-col gap-2.5 lg:grid lg:h-full lg:min-h-0 ${
              showRightColumn
                ? 'lg:grid-cols-[minmax(0,1fr)_300px]'
                : 'lg:grid-cols-1'
            } xl:grid-cols-[240px_minmax(0,1fr)_320px]`}
          >
            {/* Left 240px Party Panel (Desktop >= 1280px) */}
            <div className="hidden xl:block h-full min-h-0">
              <PartyPanel variant="vertical" />
            </div>

            {/* Center 1fr Stage + Command Area (No max-width cap) */}
            <div className="flex flex-col gap-2 min-h-0 lg:h-full">
              <BattleStage />
              <CommandDeck />
            </div>

            {/* Right 320px Log Panel (Always visible >= 1280px; toggleable < 1280px) */}
            <div className={`${showRightColumn ? 'min-h-0 lg:h-full' : 'hidden xl:block xl:h-full xl:min-h-0'}`}>
              <BattleLog />
            </div>
          </div>
        </Suspense>
      </main>
    </div>
  );
}

export default App;
