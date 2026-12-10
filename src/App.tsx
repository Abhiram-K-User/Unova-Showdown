import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { SetupScreen } from './components/SetupScreen';
import { AboutModal } from './components/ui/AboutModal';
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

function BattleSkeleton() {
  return (
    <div className="ds-backdrop min-h-dvh lg:h-dvh grid grid-rows-[auto_minmax(0,1fr)] text-[#E6EAF2]">
      <header className="h-12 border-b border-[#263045] bg-[#131A26] px-4 flex items-center gap-3">
        <PixelPokeballIcon className="h-5 w-5" />
        <span className="font-pixel text-sm font-bold text-[#E6EAF2]">UNOVA SHOWDOWN</span>
      </header>
      <div className="p-2 grid gap-2 xl:grid-cols-[240px_minmax(0,1fr)_320px] min-h-0">
        <div className="hidden xl:block ds-window p-4 space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton-shimmer h-14 rounded-lg" />
          ))}
        </div>
        <div className="flex flex-col gap-2 min-h-0">
          <div className="ds-window flex-1 p-6 flex items-center justify-center">
            <div className="skeleton-shimmer h-full w-full rounded-lg" />
          </div>
          <div className="ds-window p-2 grid grid-cols-2 gap-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton-shimmer h-14 rounded-lg" />
            ))}
          </div>
        </div>
        <div className="hidden lg:block ds-window p-4 space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton-shimmer h-4 rounded" />
          ))}
        </div>
      </div>
    </div>
  );
}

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
  const [aboutOpen, setAboutOpen] = useState(false);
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
      <Suspense fallback={<BattleSkeleton />}>
        <TeamPreviewModal />
      </Suspense>
    );
  }

  const showRightColumn = showLog || phase === 'ended';

  return (
    <div className="min-h-dvh lg:h-dvh lg:overflow-hidden grid grid-rows-[auto_minmax(0,1fr)] ds-backdrop text-[#E6EAF2]">
      {/* Grouped Slim Header */}
      <header className="relative z-40 h-12 border-b border-[#263045] bg-[#131A26] px-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <PixelPokeballIcon className="h-5 w-5 shrink-0" />
          <span className="font-pixel text-sm font-bold text-[#E6EAF2] truncate">
            UNOVA SHOWDOWN
          </span>
          {isDailyRun && (
            <span className="rounded-md border border-[#F5B53F]/50 bg-[#1A2333] px-2 py-0.5 text-xs font-semibold text-[#F5B53F] shrink-0">
              Daily #{getDailyChallengeNumber()}
            </span>
          )}
          <span className="rounded-md border border-[#263045] bg-[#1A2333] px-2 py-0.5 text-xs font-semibold text-[#8A94A8] tabular-nums shrink-0">
            Turn {turn}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Icon-only SFX Toggle */}
          <button
            type="button"
            onClick={() => setSfxEnabled(!sfxEnabled)}
            aria-pressed={sfxEnabled}
            aria-label={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            title={sfxEnabled ? 'SFX: On (click to mute)' : 'SFX: Muted (click to enable)'}
            className={`ds-btn ds-focus-ring p-1.5 cursor-pointer ${
              sfxEnabled ? 'ds-btn-secondary text-[#3B82F6]' : 'ds-btn-ghost'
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
            className={`ds-btn ds-focus-ring p-1.5 cursor-pointer ${
              bgmEnabled ? 'ds-btn-secondary text-[#3B82F6]' : 'ds-btn-ghost'
            }`}
          >
            <PixelMusicIcon className="h-4 w-4" />
          </button>

          {/* Settings Dropdown */}
          <div ref={settingsRef} className="relative">
            <button
              type="button"
              onClick={() => setSettingsOpen((v) => !v)}
              aria-expanded={settingsOpen}
              aria-haspopup="true"
              aria-label="Battle settings"
              title="Settings (Arena, Speed, Camera)"
              className={`ds-btn ds-focus-ring px-2.5 py-1.5 gap-1.5 cursor-pointer ${
                settingsOpen ? 'ds-btn-primary' : 'ds-btn-secondary'
              }`}
            >
              <PixelSettingsIcon className="h-4 w-4" />
              <span className="hidden sm:inline text-xs font-semibold">Settings</span>
            </button>

            {settingsOpen && (
              <div
                role="dialog"
                aria-label="Battle settings"
                className="ds-window absolute right-0 top-full z-50 mt-2 w-64 p-4 space-y-4"
              >
                <label className="block space-y-1.5">
                  <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                    Arena
                  </span>
                  <select
                    value={arena}
                    onChange={(e) => setArena(e.target.value as BattleArenaId)}
                    aria-label="Battle Arena"
                    className="w-full rounded-lg border border-[#263045] bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-[#E6EAF2] focus:border-[#3B82F6] focus:outline-none cursor-pointer"
                  >
                    {ARENA_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                    Playback Speed
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['normal', 'fast', 'instant'] as PlaybackSpeed[]).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        aria-pressed={speed === sp}
                        onClick={() => setSpeed(sp)}
                        className={`ds-focus-ring rounded-lg border py-1 text-xs font-semibold capitalize cursor-pointer ${
                          speed === sp
                            ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                            : 'border-[#263045] bg-[#0B0F17] text-[#8A94A8] hover:text-[#E6EAF2]'
                        }`}
                      >
                        {sp}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                    Camera
                  </span>
                  <button
                    type="button"
                    aria-pressed={movingCamera}
                    onClick={() => setMovingCamera(!movingCamera)}
                    className={`ds-focus-ring rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      movingCamera
                        ? 'border-[#3B82F6] bg-[#3B82F6] text-white'
                        : 'border-[#263045] bg-[#0B0F17] text-[#8A94A8]'
                    }`}
                  >
                    {movingCamera ? 'Gen 5' : 'Static'}
                  </button>
                </div>

                {bgmEnabled && currentTrackTitle && (
                  <div className="border-t border-[#263045] pt-3 flex items-center justify-between gap-2">
                    <span className="truncate text-xs text-[#8A94A8]" title={currentTrackTitle}>
                      {currentTrackTitle}
                    </span>
                    <button
                      type="button"
                      onClick={shuffleBattleTrack}
                      title="Shuffle to another random battle track"
                      className="ds-btn ds-btn-secondary px-2 py-1 gap-1 text-xs shrink-0 cursor-pointer"
                    >
                      <PixelShuffleIcon className="h-3.5 w-3.5" />
                      <span>Next</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="hidden md:inline-flex ds-btn ds-btn-ghost px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
          >
            About
          </button>

          {/* Log Toggle only on screens < 1280px */}
          {phase !== 'ended' && (
            <button
              type="button"
              onClick={() => setShowLog((v) => !v)}
              aria-pressed={showLog}
              title="Toggle battle log"
              className={`xl:hidden ds-btn ds-focus-ring px-2.5 py-1.5 gap-1.5 cursor-pointer ${
                showLog ? 'ds-btn-secondary text-[#3B82F6]' : 'ds-btn-ghost'
              }`}
            >
              <PixelLogIcon className="h-4 w-4" />
              <span className="hidden sm:inline text-xs font-semibold">Log</span>
            </button>
          )}

          {phase !== 'ended' && (
            <button
              type="button"
              onClick={forfeitBattle}
              className="ds-btn ds-btn-danger ds-focus-ring px-3 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Forfeit
            </button>
          )}

          <button
            type="button"
            onClick={returnToSetup}
            className="ds-btn ds-btn-secondary ds-focus-ring px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            Lobby
          </button>
        </div>
      </header>

      {/* Main Viewport-Fitted Battle Area */}
      <main className="min-h-0 w-full p-2 lg:overflow-hidden">
        <Suspense
          fallback={
            <div className="grid gap-2 h-full min-h-0 xl:grid-cols-[240px_minmax(0,1fr)_320px]">
              <div className="hidden xl:block ds-window p-4 space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="skeleton-shimmer h-14 rounded-lg" />
                ))}
              </div>
              <div className="flex flex-col gap-2 min-h-0">
                <div className="ds-window flex-1 p-6">
                  <div className="skeleton-shimmer h-full w-full rounded-lg" />
                </div>
                <div className="ds-window p-2 grid grid-cols-2 gap-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="skeleton-shimmer h-14 rounded-lg" />
                  ))}
                </div>
              </div>
              <div className="hidden lg:block ds-window p-4 space-y-2">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="skeleton-shimmer h-4 rounded" />
                ))}
              </div>
            </div>
          }
        >
          <div
            className={`flex flex-col gap-2 lg:grid lg:h-full lg:min-h-0 ${
              showRightColumn ? 'lg:grid-cols-[minmax(0,1fr)_300px]' : 'lg:grid-cols-1'
            } xl:grid-cols-[240px_minmax(0,1fr)_320px]`}
          >
            <div className="hidden xl:block h-full min-h-0">
              <PartyPanel variant="vertical" />
            </div>

            <div className="flex flex-col gap-2 min-h-0 lg:h-full">
              <BattleStage />
              <CommandDeck />
            </div>

            <div className={`${showRightColumn ? 'min-h-0 lg:h-full' : 'hidden xl:block xl:h-full xl:min-h-0'}`}>
              <BattleLog />
            </div>
          </div>
        </Suspense>
      </main>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}

export default App;
