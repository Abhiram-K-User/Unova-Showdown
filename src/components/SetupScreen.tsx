import { Calendar, ChevronDown, Shuffle, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { pokemonAudio } from '../audio/PokemonAudioEngine';
import { getDailyChallengeNumber, getDailyDateKey } from '../store/dailySeed';
import { prewarmMatchupGenerator, useBattleStore } from '../store/useBattleStore';
import type { AIDifficulty, PlaybackSpeed } from '../types/battle';

const DIFFICULTIES: Array<{
  id: AIDifficulty;
  trainer: string;
  sprite: string;
  tierLabel: string;
  accentCls: string;
}> = [
  {
    id: 'easy',
    trainer: 'Youngster',
    sprite: '/sprites/trainers/youngster.png',
    tierLabel: 'Easy',
    accentCls: 'border-emerald-400/70 bg-emerald-950/35 text-emerald-300',
  },
  {
    id: 'normal',
    trainer: 'Ace Trainer',
    sprite: '/sprites/trainers/acetrainer-m.png',
    tierLabel: 'Normal',
    accentCls: 'border-sky-400/70 bg-sky-950/35 text-sky-300',
  },
  {
    id: 'hard',
    trainer: 'Subway Boss Ingo',
    sprite: '/sprites/trainers/ingo.png',
    tierLabel: 'Hard',
    accentCls: 'border-violet-400/70 bg-violet-950/35 text-violet-300',
  },
  {
    id: 'master',
    trainer: 'Champion Iris',
    sprite: '/sprites/trainers/iris.png',
    tierLabel: 'Master',
    accentCls: 'border-rose-400/75 bg-rose-950/35 text-rose-300',
  },
];

const SAMPLE_GEN5_OU_PASTE = `Tyranitar @ Leftovers
Ability: Sand Stream
EVs: 252 HP / 4 Atk / 252 SpD
Careful Nature
- Stealth Rock
- Crunch
- Pursuit
- Stone Edge

Landorus-Therian @ Choice Scarf
Ability: Intimidate
EVs: 4 HP / 252 Atk / 252 Spe
Naive Nature
- Earthquake
- Stone Edge
- U-turn
- Superpower

Keldeo @ Choice Specs
Ability: Justified
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Hydro Pump
- Secret Sword
- Surf
- Icy Wind

Ferrothorn @ Rocky Helmet
Ability: Iron Barbs
EVs: 252 HP / 88 Def / 168 SpD
Relaxed Nature
IVs: 0 Spe
- Spikes
- Leech Seed
- Power Whip
- Gyro Ball

Latios @ Life Orb
Ability: Levitate
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Draco Meteor
- Psyshock
- Surf
- Recover

Jirachi @ Leftovers
Ability: Serene Grace
EVs: 252 HP / 224 SpD / 32 Spe
Careful Nature
- Iron Head
- Body Slam
- Wish
- Fire Punch`;

export function SetupScreen() {
  const {
    difficulty,
    speed,
    teamPreviewEnabled,
    movingCamera,
    sfxEnabled,
    bgmEnabled,
    careerStats,
    battleMode,
    dailyProgress,
    customTeamPaste,
    setDifficulty,
    setSpeed,
    setTeamPreviewEnabled,
    setMovingCamera,
    setSfxEnabled,
    setBgmEnabled,
    setBattleMode,
    setCustomTeamPaste,
    startNewBattle,
    startDailyBattle,
    startCustomTeamBattle,
  } = useBattleStore(
    useShallow((s) => ({
      difficulty: s.difficulty,
      speed: s.speed,
      teamPreviewEnabled: s.teamPreviewEnabled,
      movingCamera: s.movingCamera,
      sfxEnabled: s.sfxEnabled,
      bgmEnabled: s.bgmEnabled,
      careerStats: s.careerStats,
      battleMode: s.battleMode,
      dailyProgress: s.dailyProgress,
      customTeamPaste: s.customTeamPaste,
      setDifficulty: s.setDifficulty,
      setSpeed: s.setSpeed,
      setTeamPreviewEnabled: s.setTeamPreviewEnabled,
      setMovingCamera: s.setMovingCamera,
      setSfxEnabled: s.setSfxEnabled,
      setBgmEnabled: s.setBgmEnabled,
      setBattleMode: s.setBattleMode,
      setCustomTeamPaste: s.setCustomTeamPaste,
      startNewBattle: s.startNewBattle,
      startDailyBattle: s.startDailyBattle,
      startCustomTeamBattle: s.startCustomTeamBattle,
    }))
  );

  const [seedInput, setSeedInput] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [launchingKind, setLaunchingKind] = useState<'main' | 'daily' | null>(null);
  const [showOptions, setShowOptions] = useState(false);

  useEffect(() => {
    prewarmMatchupGenerator();
  }, []);

  const isCustomMode = battleMode === 'custom';
  const todayKey = getDailyDateKey();
  const todayChallengeNum = getDailyChallengeNumber(todayKey);
  const todayRecord = dailyProgress.completedDates[todayKey];

  const handleStartMain = async () => {
    if (launchingKind) return;
    pokemonAudio.sfxUiClick();
    setImportError(null);

    if (isCustomMode) {
      setLaunchingKind('main');
      try {
        const { importShowdownGen5Team } = await import('../teamgen/TeamImporter');
        const parsed = importShowdownGen5Team(customTeamPaste);
        if (!parsed.ok) {
          setImportError(parsed.error);
          return;
        }
        await startCustomTeamBattle(parsed.team, seedInput.trim() || undefined);
      } finally {
        setLaunchingKind(null);
      }
      return;
    }

    setBattleMode('random');
    setLaunchingKind('main');
    try {
      await startNewBattle(seedInput.trim() || undefined);
    } finally {
      setLaunchingKind(null);
    }
  };

  const handleStartDaily = async () => {
    if (launchingKind) return;
    pokemonAudio.sfxUiClick();
    setImportError(null);
    setLaunchingKind('daily');
    try {
      await startDailyBattle();
    } finally {
      setLaunchingKind(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#0c1018] px-4 py-6 text-[#e8eef8] flex items-center justify-center">
      <div className="w-full max-w-2xl space-y-3">
        {/* Minimal Brand + Mute Bar */}
        <header className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-gradient-to-b from-rose-500 from-50% to-slate-100 to-50%">
              <div className="h-2 w-2 rounded-full border border-slate-900 bg-white" />
            </div>
            <span className="font-pixel text-sm font-bold tracking-tight text-white">UNOVA SHOWDOWN</span>
            <span className="rounded border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
              Gen 5
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => setSfxEnabled(!sfxEnabled)}
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold cursor-pointer transition ${
                sfxEnabled
                  ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
                  : 'border-white/10 bg-[#141a26] text-slate-500'
              }`}
            >
              {sfxEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              SFX
            </button>
            <button
              type="button"
              onClick={() => setBgmEnabled(!bgmEnabled)}
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold cursor-pointer transition ${
                bgmEnabled
                  ? 'border-sky-500/40 bg-sky-950/40 text-sky-300'
                  : 'border-white/10 bg-[#141a26] text-slate-500'
              }`}
            >
              {bgmEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
              BGM
            </button>
          </div>
        </header>

        {/* Single Compact Lobby Card */}
        <main className="rounded-xl border border-white/10 bg-[#121824] p-4 sm:p-5 shadow-xl space-y-4">
          {/* 4-Tier Challenger Selector */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {DIFFICULTIES.map((tier) => {
              const selected = difficulty === tier.id;
              const rec = careerStats[tier.id];
              const total = rec.wins + rec.losses;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => {
                    pokemonAudio.sfxUiClick();
                    setDifficulty(tier.id);
                  }}
                  className={`flex flex-col items-center rounded-lg border px-2 py-2.5 text-center transition cursor-pointer ${
                    selected
                      ? tier.accentCls
                      : 'border-white/10 bg-[#161d2c] text-slate-300 hover:border-white/25 hover:bg-[#1a2233]'
                  }`}
                >
                  <img
                    src={tier.sprite}
                    alt={tier.trainer}
                    decoding="async"
                    className="pixelated h-16 w-16 object-contain object-bottom"
                  />
                  <span className="mt-1 text-xs font-bold leading-tight text-white">{tier.trainer}</span>
                  <span className="text-[10px] font-semibold opacity-85">{tier.tierLabel}</span>
                  {total > 0 && (
                    <span className="mt-0.5 text-[9px] text-slate-400">
                      {rec.wins}W–{rec.losses}L
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Mode Toggle: Random vs Import Team */}
          <div className="flex items-center justify-between gap-2 border-t border-white/8 pt-3">
            <div className="inline-flex rounded-lg border border-white/10 bg-[#0d121c] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setBattleMode('random');
                  setImportError(null);
                }}
                className={`rounded-md px-3 py-1 font-semibold cursor-pointer transition ${
                  !isCustomMode ? 'bg-[#22304a] text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Random Team
              </button>
              <button
                type="button"
                onClick={() => setBattleMode('custom')}
                className={`rounded-md px-3 py-1 font-semibold cursor-pointer transition ${
                  isCustomMode ? 'bg-[#22304a] text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Import Team
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowOptions((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              Options &amp; Seed
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showOptions ? 'rotate-180' : ''}`} />
            </button>
          </div>

          {/* Custom Team Import Box */}
          {isCustomMode && (
            <div className="space-y-2 rounded-lg border border-white/10 bg-[#0d121c] p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-300">Showdown Gen 5 Export</span>
                <button
                  type="button"
                  onClick={() => {
                    setCustomTeamPaste(SAMPLE_GEN5_OU_PASTE);
                    setImportError(null);
                  }}
                  className="font-semibold text-sky-400 hover:underline cursor-pointer"
                >
                  Load Sample OU
                </button>
              </div>
              <textarea
                value={customTeamPaste}
                onChange={(e) => {
                  setCustomTeamPaste(e.target.value);
                  if (importError) setImportError(null);
                }}
                rows={5}
                placeholder="Paste a Showdown Gen 5 team export..."
                className="thin-scrollbar w-full rounded border border-white/10 bg-[#121824] p-2 font-mono text-[11px] text-slate-200 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
              {importError && <div className="text-[11px] text-rose-300">{importError}</div>}
            </div>
          )}

          {/* Collapsible Options & Seed */}
          {showOptions && (
            <div className="grid gap-2.5 sm:grid-cols-2 rounded-lg border border-white/10 bg-[#0d121c] p-3 text-xs">
              <label className="space-y-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Battle Seed (optional)
                </span>
                <input
                  type="text"
                  value={seedInput}
                  onChange={(e) => setSeedInput(e.target.value)}
                  placeholder="Leave blank for random"
                  className="w-full rounded border border-white/10 bg-[#121824] px-2.5 py-1.5 font-mono text-[11px] text-slate-200 placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />
              </label>

              <div className="flex flex-wrap items-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setTeamPreviewEnabled(!teamPreviewEnabled)}
                  className={`rounded border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                    teamPreviewEnabled
                      ? 'border-sky-500/50 bg-sky-950/50 text-sky-200'
                      : 'border-white/10 bg-[#121824] text-slate-400'
                  }`}
                >
                  Team Preview: {teamPreviewEnabled ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => setMovingCamera(!movingCamera)}
                  className={`rounded border px-2 py-1.5 text-[11px] font-semibold cursor-pointer ${
                    movingCamera
                      ? 'border-sky-500/50 bg-sky-950/50 text-sky-200'
                      : 'border-white/10 bg-[#121824] text-slate-400'
                  }`}
                >
                  Cam: {movingCamera ? 'Gen 5' : 'Static'}
                </button>
                <div className="inline-flex rounded border border-white/10 bg-[#121824] p-0.5">
                  {(['normal', 'fast', 'instant'] as PlaybackSpeed[]).map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setSpeed(sp)}
                      className={`rounded px-1.5 py-1 text-[10px] font-semibold capitalize cursor-pointer ${
                        speed === sp ? 'bg-[#24324c] text-white' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Primary Action Row */}
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={Boolean(launchingKind)}
              onClick={() => void handleStartMain()}
              className="flex items-center justify-center gap-2 rounded-lg bg-[#2563eb] py-2.5 px-4 text-sm font-bold text-white shadow hover:bg-[#3b82f6] disabled:opacity-60 cursor-pointer transition"
            >
              {isCustomMode ? <Sparkles className="h-4 w-4" /> : <Shuffle className="h-4 w-4" />}
              {launchingKind === 'main'
                ? 'Starting...'
                : isCustomMode
                  ? 'Battle with Team'
                  : 'Random Battle'}
            </button>

            <button
              type="button"
              disabled={Boolean(launchingKind)}
              onClick={() => void handleStartDaily()}
              className="flex items-center justify-center gap-2 rounded-lg border border-amber-400/50 bg-amber-950/40 py-2.5 px-4 text-sm font-bold text-amber-200 hover:bg-amber-900/50 disabled:opacity-60 cursor-pointer transition"
            >
              <Calendar className="h-4 w-4 text-amber-300" />
              <span>
                {launchingKind === 'daily' ? 'Loading...' : `Daily #${todayChallengeNum}`}
              </span>
              {todayRecord ? (
                <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                  {todayRecord.score > 0 ? `${todayRecord.score}` : 'Played'}
                </span>
              ) : dailyProgress.dailyStreak > 0 ? (
                <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                  {dailyProgress.dailyStreak}🔥
                </span>
              ) : null}
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
