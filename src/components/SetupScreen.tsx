import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { pokemonAudio } from '../audio/PokemonAudioEngine';
import { formatResetCountdown, getDailyChallengeNumber, getDailyDateKey, getMsUntilNextDailyReset } from '../store/dailySeed';
import { prewarmMatchupGenerator, useBattleStore } from '../store/useBattleStore';
import type { AIDifficulty, ArenaTimeOfDay, PlaybackSpeed, TrainerPortraitStyle } from '../types/battle';
import { AboutModal } from './ui/AboutModal';
import { DsButton } from './ui/DsButton';
import { DsWindow } from './ui/DsWindow';
import {
  PixelCalendarIcon,
  PixelChevronIcon,
  PixelCursorIcon,
  PixelFlameIcon,
  PixelMusicIcon,
  PixelPokeballIcon,
  PixelShuffleIcon,
  PixelSparklesIcon,
  PixelSpeakerIcon,
  PixelSpeakerOffIcon,
} from './ui/PixelIcons';

const DIFFICULTIES: Array<{
  id: AIDifficulty;
  trainer: string;
  spriteSlug: string;
  tierLabel: string;
  colorHex: string;
  badgeCls: string;
  tagline: string;
}> = [
  {
    id: 'easy',
    trainer: 'Youngster',
    spriteSlug: 'youngster.png',
    tierLabel: 'Easy',
    colorHex: '#22C55E',
    badgeCls: 'border-[#22C55E]/40 bg-[#22C55E]/10 text-[#4ADE80]',
    tagline: 'Casual route battler learning Unova fundamentals.',
  },
  {
    id: 'normal',
    trainer: 'Ace Trainer',
    spriteSlug: 'acetrainer-m.png',
    tierLabel: 'Normal',
    colorHex: '#3B82F6',
    badgeCls: 'border-[#3B82F6]/40 bg-[#3B82F6]/10 text-[#60A5FA]',
    tagline: 'Balanced strategist playing STAB & type matchups.',
  },
  {
    id: 'hard',
    trainer: 'Subway Boss Ingo',
    spriteSlug: 'ingo.png',
    tierLabel: 'Hard',
    colorHex: '#A855F7',
    badgeCls: 'border-[#A855F7]/40 bg-[#A855F7]/10 text-[#C084FC]',
    tagline: 'Battle Subway veteran setting hazards & pivots.',
  },
  {
    id: 'master',
    trainer: 'Champion Iris',
    spriteSlug: 'iris.png',
    tierLabel: 'Master',
    colorHex: '#EF4444',
    badgeCls: 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#F87171]',
    tagline: 'Unova Champion reading sets with 2-ply foresight.',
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
    timeOfDay,
    trainerPortraitStyle,
    teamPreviewEnabled,
    movingCamera,
    sfxEnabled,
    bgmEnabled,
    masterVolume,
    sfxVolume,
    bgmVolume,
    careerStats,
    battleMode,
    dailyProgress,
    customTeamPaste,
    setDifficulty,
    setSpeed,
    setTimeOfDay,
    setTrainerPortraitStyle,
    setTeamPreviewEnabled,
    setMovingCamera,
    setSfxEnabled,
    setBgmEnabled,
    setMasterVolume,
    setSfxVolume,
    setBgmVolume,
    setBattleMode,
    setCustomTeamPaste,
    startNewBattle,
    startDailyBattle,
    startCustomTeamBattle,
  } = useBattleStore(
    useShallow((s) => ({
      difficulty: s.difficulty,
      speed: s.speed,
      timeOfDay: s.timeOfDay,
      trainerPortraitStyle: s.trainerPortraitStyle,
      teamPreviewEnabled: s.teamPreviewEnabled,
      movingCamera: s.movingCamera,
      sfxEnabled: s.sfxEnabled,
      bgmEnabled: s.bgmEnabled,
      masterVolume: s.masterVolume,
      sfxVolume: s.sfxVolume,
      bgmVolume: s.bgmVolume,
      careerStats: s.careerStats,
      battleMode: s.battleMode,
      dailyProgress: s.dailyProgress,
      customTeamPaste: s.customTeamPaste,
      setDifficulty: s.setDifficulty,
      setSpeed: s.setSpeed,
      setTimeOfDay: s.setTimeOfDay,
      setTrainerPortraitStyle: s.setTrainerPortraitStyle,
      setTeamPreviewEnabled: s.setTeamPreviewEnabled,
      setMovingCamera: s.setMovingCamera,
      setSfxEnabled: s.setSfxEnabled,
      setBgmEnabled: s.setBgmEnabled,
      setMasterVolume: s.setMasterVolume,
      setSfxVolume: s.setSfxVolume,
      setBgmVolume: s.setBgmVolume,
      setBattleMode: s.setBattleMode,
      setCustomTeamPaste: s.setCustomTeamPaste,
      startNewBattle: s.startNewBattle,
      startDailyBattle: s.startDailyBattle,
      startCustomTeamBattle: s.startCustomTeamBattle,
    }))
  );

  const [seedInput, setSeedInput] = useState('');
  const [seedCopied, setSeedCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [launchingKind, setLaunchingKind] = useState<'main' | 'daily' | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [resetCountdown, setResetCountdown] = useState(() => formatResetCountdown(getMsUntilNextDailyReset()));

  useEffect(() => {
    prewarmMatchupGenerator();
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setResetCountdown(formatResetCountdown(getMsUntilNextDailyReset()));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  const trainerSpriteSrc = (slug: string) =>
    trainerPortraitStyle === 'vs' ? `/sprites/vs/${slug}` : `/sprites/trainers/${slug}`;

  const isCustomMode = battleMode === 'custom';
  const todayKey = getDailyDateKey();
  const todayChallengeNum = getDailyChallengeNumber(todayKey);
  const todayRecord = dailyProgress.completedDates[todayKey];

  const activeTier = DIFFICULTIES.find((d) => d.id === difficulty) || DIFFICULTIES[1];
  const activeRecord = careerStats[activeTier.id];
  const activeTotal = activeRecord.wins + activeRecord.losses;
  const activeWinPct = activeTotal > 0 ? Math.round((activeRecord.wins / activeTotal) * 100) : 0;
  const activeUndefeated = activeRecord.wins > 0 && activeRecord.losses === 0;

  let totalWins = 0;
  let totalBattles = 0;
  let bestWinRate: number | null = null;
  for (const tier of DIFFICULTIES) {
    const rec = careerStats[tier.id];
    const total = rec.wins + rec.losses;
    totalWins += rec.wins;
    totalBattles += total;
    if (total > 0) {
      const rate = Math.round((rec.wins / total) * 100);
      if (bestWinRate === null || rate > bestWinRate) bestWinRate = rate;
    }
  }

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
    <div className="ds-backdrop min-h-dvh flex flex-col text-[#E6EAF2]">
      {/* Sticky Slim Header */}
      <header className="sticky top-0 z-30 border-b border-[#263045] bg-[#131A26]/95 backdrop-blur-xs">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-3 min-w-0">
            <PixelPokeballIcon className="h-6 w-6 shrink-0" />
            <h1 className="font-pixel text-base sm:text-xl font-bold text-[#E6EAF2] truncate">
              UNOVA SHOWDOWN
            </h1>
            <span className="hidden sm:inline-flex rounded-md border border-[#263045] bg-[#1A2333] px-2 py-0.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
              Gen 5
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <DsButton
              size="sm"
              variant={sfxEnabled ? 'secondary' : 'ghost'}
              aria-pressed={sfxEnabled}
              aria-label={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              title={sfxEnabled ? 'SFX: On (click to mute)' : 'SFX: Off (click to enable)'}
              onClick={() => setSfxEnabled(!sfxEnabled)}
              className="gap-1.5"
            >
              {sfxEnabled ? <PixelSpeakerIcon className="h-4 w-4 text-[#3B82F6]" /> : <PixelSpeakerOffIcon className="h-4 w-4" />}
              <span className="hidden sm:inline">SFX</span>
            </DsButton>

            <DsButton
              size="sm"
              variant={bgmEnabled ? 'secondary' : 'ghost'}
              aria-pressed={bgmEnabled}
              aria-label={bgmEnabled ? 'Mute background music' : 'Enable background music'}
              title={bgmEnabled ? 'BGM: On (click to mute)' : 'BGM: Off (click to enable)'}
              onClick={() => setBgmEnabled(!bgmEnabled)}
              className="gap-1.5"
            >
              <PixelMusicIcon className={`h-4 w-4 ${bgmEnabled ? 'text-[#3B82F6]' : ''}`} />
              <span className="hidden sm:inline">BGM</span>
            </DsButton>

            <DsButton size="sm" variant="ghost" onClick={() => setAboutOpen(true)}>
              About
            </DsButton>
          </div>
        </div>
      </header>

      {/* Vertically Centered 12-Column Grid */}
      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center px-6 py-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
          {/* Left Panel: Hero Summary + Selected Challenger Dossier */}
          <DsWindow
            title="CHALLENGER"
            topAccentColor={activeTier.colorHex}
            className="lg:col-span-5 flex flex-col"
            bodyClassName="flex-1 flex flex-col justify-between gap-6 p-6"
          >
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-[28px] font-bold text-[#E6EAF2] leading-tight">
                  Gen 5 Random Battles
                </h2>
                <p className="text-sm text-[#8A94A8]">
                  Authentic #001–#649 mechanics, balanced teams, 4 AI tiers.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div className="ds-well p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                    Wins
                  </div>
                  <div className="mt-1 text-xl font-bold text-[#E6EAF2] tabular-nums">{totalWins}</div>
                </div>
                <div className="ds-well p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                    Best Rate
                  </div>
                  <div className="mt-1 text-xl font-bold text-[#E6EAF2] tabular-nums">
                    {bestWinRate !== null ? `${bestWinRate}%` : '-'}
                  </div>
                </div>
                <div className="ds-well p-4">
                  <div className="text-xs font-semibold uppercase tracking-[0.08em] text-[#F5B53F]">
                    Daily Streak
                  </div>
                  <div className="mt-1 inline-flex items-center gap-1.5 text-xl font-bold text-[#F5B53F] tabular-nums">
                    <PixelFlameIcon className="h-4 w-4" />
                    <span>{dailyProgress.dailyStreak}</span>
                  </div>
                </div>
              </div>

              {totalBattles === 0 && (
                <p className="text-xs text-[#8A94A8]">
                  No battles yet. Pick a challenger to start.
                </p>
              )}
            </div>

            {/* Selected Challenger Showcase (flat raised surface, crisp sprite on elliptical shadow) */}
            <div className="ds-well flex-1 flex flex-col justify-between gap-4 p-6">
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${activeTier.badgeCls}`}>
                  {activeTier.tierLabel} Tier
                </span>
                {activeUndefeated && (
                  <span className="rounded-md border border-[#263045] bg-[#131A26] px-2.5 py-1 text-xs font-semibold text-[#E6EAF2]">
                    Undefeated
                  </span>
                )}
              </div>

              <div className="relative flex flex-col items-center justify-center py-2">
                <div className="pointer-events-none absolute bottom-1 h-4 w-32 rounded-[100%] bg-black/50" />
                <img
                  key={trainerSpriteSrc(activeTier.spriteSlug)}
                  src={trainerSpriteSrc(activeTier.spriteSlug)}
                  alt={activeTier.trainer}
                  decoding="async"
                  className="pixelated relative z-10 h-32 w-32 object-contain object-bottom"
                />
              </div>

              <div className="space-y-2 border-t border-[#263045] pt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-xl font-bold text-[#E6EAF2]">{activeTier.trainer}</div>
                  <span className="text-sm font-semibold text-[#E6EAF2] tabular-nums">
                    {activeTotal > 0 ? `${activeRecord.wins}W–${activeRecord.losses}L` : '0W–0L'}
                  </span>
                </div>
                <p className="text-sm text-[#8A94A8]">{activeTier.tagline}</p>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs text-[#8A94A8]">
                    <span className="uppercase tracking-[0.08em]">Win Rate</span>
                    <span className="font-semibold text-[#E6EAF2] tabular-nums">
                      {activeTotal > 0 ? `${activeWinPct}%` : 'No matches yet'}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                    <div
                      className="h-full bg-[#3B82F6] transition-all duration-200"
                      style={{ width: `${activeTotal > 0 ? activeWinPct : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </DsWindow>

          {/* Right Panel: Challenger Picker, Team Setup & Primary Action */}
          <DsWindow
            title="BATTLE SETUP"
            className="lg:col-span-7 flex flex-col"
            bodyClassName="flex-1 flex flex-col justify-between gap-6 p-6"
          >
            {/* 4 Challenger Cards (thin 3px top accent border, no radial glow) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                  Select Challenger
                </span>
                <span className="text-xs text-[#8A94A8]">Keys / Click</span>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {DIFFICULTIES.map((tier) => {
                  const selected = difficulty === tier.id;
                  const rec = careerStats[tier.id];
                  const total = rec.wins + rec.losses;
                  const winPct = total > 0 ? Math.round((rec.wins / total) * 100) : 0;

                  return (
                    <button
                      key={tier.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        pokemonAudio.sfxUiClick();
                        setDifficulty(tier.id);
                      }}
                      style={{ borderTopWidth: '3px', borderTopColor: tier.colorHex }}
                      className={`group ds-focus-ring flex flex-col justify-between rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#3B82F6] bg-[#1A2333]'
                          : 'border-[#263045] bg-[#131A26] hover:bg-[#1A2333]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 min-h-[20px]">
                        <span className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${tier.badgeCls}`}>
                          {tier.tierLabel}
                        </span>
                        {selected && (
                          <PixelCursorIcon className="h-3.5 w-3.5 text-[#3B82F6] animate-ds-cursor shrink-0" />
                        )}
                      </div>

                      <div className="relative my-3 flex h-18 items-end justify-center">
                        <div className="pointer-events-none absolute bottom-0 h-2.5 w-14 rounded-[100%] bg-black/45" />
                        <img
                          src={trainerSpriteSrc(tier.spriteSlug)}
                          alt={tier.trainer}
                          decoding="async"
                          className="pixelated relative z-10 h-16 w-16 object-contain object-bottom transition-transform duration-150 group-hover:-translate-y-0.5"
                        />
                      </div>

                      <div className="space-y-1.5 border-t border-[#263045] pt-2">
                        <div className="text-sm font-semibold text-[#E6EAF2] truncate">{tier.trainer}</div>
                        <div className="text-xs text-[#8A94A8] tabular-nums">
                          {rec.wins}W–{rec.losses}L
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F17]">
                          <div
                            className="h-full bg-[#3B82F6] transition-all duration-200"
                            style={{ width: `${total > 0 ? winPct : 0}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Team Source & Options */}
            <div className="space-y-4 border-t border-[#263045] pt-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div
                  role="group"
                  aria-label="Team mode"
                  className="ds-well relative grid grid-cols-2 p-1 w-full sm:w-64"
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-md bg-[#3B82F6] transition-transform duration-200 ${
                      isCustomMode ? 'translate-x-full' : 'translate-x-0'
                    }`}
                  />
                  <button
                    type="button"
                    aria-pressed={!isCustomMode}
                    onClick={() => {
                      pokemonAudio.sfxUiClick();
                      setBattleMode('random');
                      setImportError(null);
                    }}
                    className={`ds-focus-ring relative z-10 rounded-md py-1.5 text-sm font-semibold cursor-pointer transition-colors ${
                      !isCustomMode ? 'text-white' : 'text-[#8A94A8] hover:text-[#E6EAF2]'
                    }`}
                  >
                    Random Team
                  </button>
                  <button
                    type="button"
                    aria-pressed={isCustomMode}
                    onClick={() => {
                      pokemonAudio.sfxUiClick();
                      setBattleMode('custom');
                    }}
                    className={`ds-focus-ring relative z-10 rounded-md py-1.5 text-sm font-semibold cursor-pointer transition-colors ${
                      isCustomMode ? 'text-white' : 'text-[#8A94A8] hover:text-[#E6EAF2]'
                    }`}
                  >
                    Import Team
                  </button>
                </div>

                <DsButton
                  size="sm"
                  variant="secondary"
                  aria-expanded={showOptions}
                  onClick={() => setShowOptions((v) => !v)}
                  className="gap-1.5"
                >
                  <span>Options &amp; Seed</span>
                  <PixelChevronIcon
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${showOptions ? 'rotate-180' : ''}`}
                  />
                </DsButton>
              </div>

              {isCustomMode && (
                <div className="ds-well space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="team-import-textarea"
                      className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]"
                    >
                      Showdown Gen 5 Export
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomTeamPaste(SAMPLE_GEN5_OU_PASTE);
                        setImportError(null);
                      }}
                      className="ds-focus-ring rounded px-1.5 py-0.5 text-xs font-semibold text-[#3B82F6] hover:underline cursor-pointer"
                    >
                      Load Sample OU
                    </button>
                  </div>
                  <textarea
                    id="team-import-textarea"
                    value={customTeamPaste}
                    onChange={(e) => {
                      setCustomTeamPaste(e.target.value);
                      if (importError) setImportError(null);
                    }}
                    rows={5}
                    placeholder={'Tyranitar @ Leftovers\nAbility: Sand Stream\n- Stealth Rock\n- Crunch...'}
                    className="thin-scrollbar w-full rounded-lg border border-[#263045] bg-[#0B0F17] p-3 font-mono text-xs text-[#E6EAF2] placeholder-[#8A94A8]/60 focus:border-[#3B82F6] focus:outline-none"
                  />
                  {importError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-[#EF4444]/50 bg-[#EF4444]/10 px-3 py-2 text-xs font-medium text-[#FCA5A5]"
                    >
                      {importError}
                    </div>
                  )}
                </div>
              )}

              {showOptions && (
                <div className="ds-well space-y-4 p-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="battle-seed-input" className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                        Battle Seed
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="battle-seed-input"
                          type="text"
                          value={seedInput}
                          onChange={(e) => {
                            setSeedInput(e.target.value);
                            setSeedCopied(false);
                          }}
                          placeholder="Leave blank for random"
                          className="min-w-0 flex-1 rounded-lg border border-[#263045] bg-[#0B0F17] px-3 py-1.5 font-mono text-xs text-[#E6EAF2] placeholder-[#8A94A8]/60 focus:border-[#3B82F6] focus:outline-none"
                        />
                        <DsButton
                          size="sm"
                          variant="secondary"
                          title="Generate random seed"
                          onClick={() => {
                            setSeedInput(`unova-${Math.random().toString(36).slice(2, 8)}`);
                            setSeedCopied(false);
                          }}
                        >
                          Random
                        </DsButton>
                        <DsButton
                          size="sm"
                          variant="secondary"
                          disabled={!seedInput.trim()}
                          title="Copy seed"
                          onClick={() => {
                            if (!seedInput.trim()) return;
                            void navigator.clipboard?.writeText(seedInput.trim());
                            setSeedCopied(true);
                            setTimeout(() => setSeedCopied(false), 1600);
                          }}
                        >
                          {seedCopied ? 'Copied' : 'Copy'}
                        </DsButton>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                        Preferences
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <DsButton
                          size="sm"
                          variant={teamPreviewEnabled ? 'primary' : 'secondary'}
                          aria-pressed={teamPreviewEnabled}
                          onClick={() => setTeamPreviewEnabled(!teamPreviewEnabled)}
                        >
                          Preview: {teamPreviewEnabled ? 'On' : 'Off'}
                        </DsButton>
                        <DsButton
                          size="sm"
                          variant={movingCamera ? 'primary' : 'secondary'}
                          aria-pressed={movingCamera}
                          onClick={() => setMovingCamera(!movingCamera)}
                        >
                          Cam: {movingCamera ? 'Gen 5' : 'Static'}
                        </DsButton>
                        <div
                          role="group"
                          aria-label="Battle playback speed"
                          className="inline-flex rounded-lg border border-[#263045] bg-[#0B0F17] p-0.5"
                        >
                          {(['normal', 'fast', 'instant'] as PlaybackSpeed[]).map((sp) => (
                            <button
                              key={sp}
                              type="button"
                              aria-pressed={speed === sp}
                              onClick={() => setSpeed(sp)}
                              className={`ds-focus-ring rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                speed === sp ? 'bg-[#3B82F6] text-white' : 'text-[#8A94A8] hover:text-[#E6EAF2]'
                              }`}
                            >
                              {sp === 'fast' ? 'High Speed' : sp === 'instant' ? 'Instant' : 'Normal'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 border-t border-[#263045] pt-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                        Atmosphere &amp; Sprites
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <div
                          role="group"
                          aria-label="Arena time of day"
                          className="inline-flex rounded-lg border border-[#263045] bg-[#0B0F17] p-0.5"
                        >
                          {(['day', 'dusk', 'night'] as ArenaTimeOfDay[]).map((tod) => (
                            <button
                              key={tod}
                              type="button"
                              aria-pressed={timeOfDay === tod}
                              onClick={() => setTimeOfDay(tod)}
                              className={`ds-focus-ring rounded-md px-2.5 py-1 text-xs font-semibold capitalize cursor-pointer ${
                                timeOfDay === tod ? 'bg-[#3B82F6] text-white' : 'text-[#8A94A8] hover:text-[#E6EAF2]'
                              }`}
                            >
                              {tod}
                            </button>
                          ))}
                        </div>
                        <div
                          role="group"
                          aria-label="Trainer portrait style"
                          className="inline-flex rounded-lg border border-[#263045] bg-[#0B0F17] p-0.5"
                        >
                          {(['full', 'vs'] as TrainerPortraitStyle[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              aria-pressed={trainerPortraitStyle === st}
                              onClick={() => setTrainerPortraitStyle(st)}
                              className={`ds-focus-ring rounded-md px-2.5 py-1 text-xs font-semibold uppercase cursor-pointer ${
                                trainerPortraitStyle === st
                                  ? 'bg-[#3B82F6] text-white'
                                  : 'text-[#8A94A8] hover:text-[#E6EAF2]'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-[#8A94A8]">
                        Audio Levels
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          { label: 'Master', val: masterVolume, set: setMasterVolume },
                          { label: 'SFX', val: sfxVolume, set: setSfxVolume },
                          { label: 'BGM', val: bgmVolume, set: setBgmVolume },
                        ].map((ch) => (
                          <label key={ch.label} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] text-[#8A94A8] tabular-nums">
                              <span>{ch.label}</span>
                              <span>{Math.round(ch.val * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={Math.round(ch.val * 100)}
                              onChange={(e) => ch.set(Number(e.target.value) / 100)}
                              aria-label={`${ch.label} volume`}
                              className="w-full accent-[#3B82F6] cursor-pointer"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Single Dominant Primary CTA + Quieter Gold Daily CTA */}
            <div className="grid gap-4 sm:grid-cols-12">
              <DsButton
                size="lg"
                variant="primary"
                retroPress
                disabled={Boolean(launchingKind)}
                onClick={() => void handleStartMain()}
                className="sm:col-span-7 w-full gap-2.5"
              >
                {isCustomMode ? (
                  <PixelSparklesIcon className="h-4 w-4 shrink-0" />
                ) : (
                  <PixelShuffleIcon className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {launchingKind === 'main'
                    ? 'Starting...'
                    : isCustomMode
                      ? 'Battle with Team'
                      : 'Random Battle'}
                </span>
              </DsButton>

              <div className="sm:col-span-5 flex flex-col gap-1">
                <DsButton
                  size="lg"
                  variant="daily"
                  retroPress
                  disabled={Boolean(launchingKind)}
                  onClick={() => void handleStartDaily()}
                  className="w-full gap-2"
                >
                  <PixelCalendarIcon className="h-4 w-4 shrink-0" />
                  <span>
                    {launchingKind === 'daily' ? 'Loading...' : `Daily #${todayChallengeNum}`}
                  </span>
                  {todayRecord ? (
                    <span className="rounded bg-[#F5B53F]/15 px-2 py-0.5 text-xs font-semibold tabular-nums">
                      {todayRecord.score > 0 ? `${todayRecord.score}` : 'Done'}
                    </span>
                  ) : dailyProgress.dailyStreak > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded bg-[#F5B53F]/15 px-2 py-0.5 text-xs font-semibold tabular-nums">
                      <PixelFlameIcon className="h-3.5 w-3.5" />
                      {dailyProgress.dailyStreak}
                    </span>
                  ) : null}
                </DsButton>
                <div className="text-center text-[11px] text-[#8A94A8] tabular-nums">
                  Resets in {resetCountdown}
                </div>
              </div>
            </div>
          </DsWindow>
        </div>
      </main>

      {/* Muted Indie Footer */}
      <footer className="border-t border-[#263045] bg-[#131A26]/60">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-[#8A94A8]">
          <p>
            Unova Showdown · Indie Dev Collective · Fan project, not affiliated with Nintendo, Game Freak, or The
            Pokémon Company.
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="ds-focus-ring rounded hover:text-[#E6EAF2] cursor-pointer"
            >
              About &amp; Credits
            </button>
            <a
              href="https://github.com/Abhiram-K-User/Unova-Showdown"
              target="_blank"
              rel="noopener noreferrer"
              className="ds-focus-ring rounded hover:text-[#E6EAF2]"
            >
              GitHub
            </a>
          </div>
        </div>
      </footer>

      {/* Battle-Start Loading Overlay */}
      {launchingKind && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#0B0F17]/95 p-6"
        >
          <PixelPokeballIcon className="h-10 w-10" />
          <div className="font-pixel text-xl font-bold text-[#E6EAF2]">UNOVA SHOWDOWN</div>
          <p className="text-sm text-[#8A94A8]">
            {launchingKind === 'daily' ? `Preparing Daily #${todayChallengeNum}...` : 'Generating balanced Gen 5 matchup...'}
          </p>
          <div className="h-1.5 w-48 overflow-hidden rounded-full bg-[#1A2333]">
            <div className="skeleton-shimmer h-full w-full bg-[#3B82F6]" />
          </div>
        </div>
      )}

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
