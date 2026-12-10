import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { pokemonAudio } from '../audio/PokemonAudioEngine';
import { getDailyChallengeNumber, getDailyDateKey } from '../store/dailySeed';
import { prewarmMatchupGenerator, useBattleStore } from '../store/useBattleStore';
import type { AIDifficulty, PlaybackSpeed } from '../types/battle';
import { DsButton } from './ui/DsButton';
import { DsWindow, type DsHeaderTone } from './ui/DsWindow';
import {
  PixelCalendarIcon,
  PixelCheckIcon,
  PixelChevronIcon,
  PixelCrownIcon,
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
  sprite: string;
  tierLabel: string;
  headerTone: DsHeaderTone;
  tagline: string;
  cardBorderCls: string;
  topBarCls: string;
  badgeCls: string;
  glowStyle: string;
  barFillCls: string;
}> = [
  {
    id: 'easy',
    trainer: 'Youngster',
    sprite: '/sprites/trainers/youngster.png',
    tierLabel: 'Easy',
    headerTone: 'easy',
    tagline: 'Casual route battler learning Unova fundamentals.',
    cardBorderCls: 'border-[#4ade80] bg-[#14231c]',
    topBarCls: 'bg-[#16a34a]',
    badgeCls: 'border-[#4ade80]/70 bg-[#14532d] text-[#dcfce7]',
    glowStyle: 'radial-gradient(circle, rgba(34,197,94,0.28) 0%, rgba(34,197,94,0) 70%)',
    barFillCls: 'bg-[#22c55e]',
  },
  {
    id: 'normal',
    trainer: 'Ace Trainer',
    sprite: '/sprites/trainers/acetrainer-m.png',
    tierLabel: 'Normal',
    headerTone: 'normal',
    tagline: 'Balanced strategist playing STAB & type matchups.',
    cardBorderCls: 'border-[#38bdf8] bg-[#13202e]',
    topBarCls: 'bg-[#0284c7]',
    badgeCls: 'border-[#38bdf8]/70 bg-[#0c4a6e] text-[#e0f2fe]',
    glowStyle: 'radial-gradient(circle, rgba(56,189,248,0.28) 0%, rgba(56,189,248,0) 70%)',
    barFillCls: 'bg-[#38bdf8]',
  },
  {
    id: 'hard',
    trainer: 'Subway Boss Ingo',
    sprite: '/sprites/trainers/ingo.png',
    tierLabel: 'Hard',
    headerTone: 'hard',
    tagline: 'Battle Subway veteran setting hazards & pivots.',
    cardBorderCls: 'border-[#c084fc] bg-[#1e172c]',
    topBarCls: 'bg-[#7c3aed]',
    badgeCls: 'border-[#c084fc]/70 bg-[#4c1d95] text-[#f3e8ff]',
    glowStyle: 'radial-gradient(circle, rgba(168,85,247,0.28) 0%, rgba(168,85,247,0) 70%)',
    barFillCls: 'bg-[#a855f7]',
  },
  {
    id: 'master',
    trainer: 'Champion Iris',
    sprite: '/sprites/trainers/iris.png',
    tierLabel: 'Master',
    headerTone: 'master',
    tagline: 'Unova Champion reading sets with 2-ply foresight.',
    cardBorderCls: 'border-[#fbbf24] bg-[#26171d]',
    topBarCls: 'bg-gradient-to-r from-[#dc2626] to-[#d97706]',
    badgeCls: 'border-[#fbbf24]/80 bg-[#7f1d1d] text-[#fef3c7]',
    glowStyle: 'radial-gradient(circle, rgba(239,68,68,0.28) 0%, rgba(234,179,8,0.12) 48%, rgba(239,68,68,0) 72%)',
    barFillCls: 'bg-gradient-to-r from-[#ef4444] to-[#eab308]',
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

  const activeTier = DIFFICULTIES.find((d) => d.id === difficulty) || DIFFICULTIES[1];
  const activeRecord = careerStats[activeTier.id];
  const activeTotal = activeRecord.wins + activeRecord.losses;
  const activeWinPct = activeTotal > 0 ? Math.round((activeRecord.wins / activeTotal) * 100) : 0;
  const activeUndefeated = activeRecord.wins > 0 && activeRecord.losses === 0;

  let totalWins = 0;
  let bestWinRate: number | null = null;
  for (const tier of DIFFICULTIES) {
    const rec = careerStats[tier.id];
    totalWins += rec.wins;
    const total = rec.wins + rec.losses;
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
    <div className="ds-backdrop min-h-screen flex flex-col text-[#eef2f7]">
      {/* Sticky Slim DS Top Bar */}
      <header className="sticky top-0 z-30 border-b-2 border-[#3a4760] bg-[#141925]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <PixelPokeballIcon className="h-6 w-6 shrink-0" />
            <h1 className="font-arcade text-xs sm:text-sm tracking-tight text-white truncate">
              UNOVA SHOWDOWN
            </h1>
            <span className="shrink-0 rounded-sm border-2 border-[#0f172a] bg-[#eef2f7] px-2 py-0.5 font-pixel text-sm font-bold leading-none text-[#10141c]">
              GEN V
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <DsButton
              size="sm"
              variant={sfxEnabled ? 'primary' : 'neutral'}
              aria-pressed={sfxEnabled}
              aria-label={sfxEnabled ? 'Mute sound effects' : 'Enable sound effects'}
              onClick={() => setSfxEnabled(!sfxEnabled)}
              className="gap-1.5"
            >
              {sfxEnabled ? <PixelSpeakerIcon className="h-4 w-4" /> : <PixelSpeakerOffIcon className="h-4 w-4" />}
              <span className="font-pixel text-sm leading-none">SFX</span>
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-xs ${sfxEnabled ? 'bg-[#86efac]' : 'bg-slate-500'}`}
              />
            </DsButton>

            <DsButton
              size="sm"
              variant={bgmEnabled ? 'primary' : 'neutral'}
              aria-pressed={bgmEnabled}
              aria-label={bgmEnabled ? 'Mute background music' : 'Enable background music'}
              onClick={() => setBgmEnabled(!bgmEnabled)}
              className="gap-1.5"
            >
              <PixelMusicIcon className="h-4 w-4" />
              <span className="font-pixel text-sm leading-none">BGM</span>
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-xs ${bgmEnabled ? 'bg-[#86efac]' : 'bg-slate-500'}`}
              />
            </DsButton>
          </div>
        </div>
      </header>

      {/* Dual-Screen DS Lobby Workspace */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-5 sm:py-7">
        <div className="grid gap-4 lg:grid-cols-12 lg:items-stretch">
          {/* TOP SCREEN: Hero + Career Stats + Selected Challenger Showcase */}
          <DsWindow
            title="Top Screen · Challenger Dossier"
            headerTone={activeTier.headerTone}
            rightSlot={
              <span className="rounded-sm border border-white/30 bg-black/30 px-2 py-0.5 font-pixel text-sm font-bold leading-none">
                {activeTier.tierLabel}
              </span>
            }
            className="lg:col-span-5 flex flex-col animate-ds-card-in"
            bodyClassName="flex-1 flex flex-col justify-between gap-4 p-4 sm:p-5"
          >
            {/* Wordmark Tagline + Career Stats */}
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-pixel text-lg sm:text-xl font-bold text-white leading-tight">
                  Gen 5 Random Battles
                </p>
                <span className="text-xs font-semibold text-slate-300 shrink-0">#001–#649</span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="ds-well rounded-md px-2.5 py-2 text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Total Wins
                  </div>
                  <div className="font-pixel text-lg font-bold text-white leading-snug">{totalWins}</div>
                </div>
                <div className="ds-well rounded-md px-2.5 py-2 text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Best Rate
                  </div>
                  <div className="font-pixel text-lg font-bold text-sky-300 leading-snug">
                    {bestWinRate !== null ? `${bestWinRate}%` : '—'}
                  </div>
                </div>
                <div className="ds-well rounded-md px-2.5 py-2 text-center">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Streak
                  </div>
                  <div className="inline-flex items-center justify-center gap-1 font-pixel text-lg font-bold text-amber-300 leading-snug">
                    <PixelFlameIcon className="h-4 w-4" />
                    <span>{dailyProgress.dailyStreak}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Selected Challenger Spotlight */}
            <div className="ds-well relative flex-1 flex flex-col justify-between overflow-hidden rounded-lg p-4">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-sm border px-2 py-0.5 font-pixel text-sm font-bold leading-none ${activeTier.badgeCls}`}
                >
                  {activeTier.tierLabel} Tier
                </span>
                {activeUndefeated && (
                  <span className="inline-flex items-center gap-1 rounded-sm border border-[#fde047]/70 bg-[#78350f]/80 px-2 py-0.5 font-pixel text-sm font-bold leading-none text-[#fef08a]">
                    <PixelCrownIcon className="h-3.5 w-3.5" />
                    Undefeated
                  </span>
                )}
              </div>

              <div className="relative my-3 flex flex-col items-center justify-center py-2">
                <div
                  className="pointer-events-none absolute inset-x-4 top-0 bottom-2 rounded-full"
                  style={{ background: activeTier.glowStyle }}
                />
                <div className="pointer-events-none absolute bottom-1 h-4 w-32 rounded-[100%] border border-white/15 bg-black/55" />
                <img
                  key={activeTier.sprite}
                  src={activeTier.sprite}
                  alt={activeTier.trainer}
                  decoding="async"
                  className="pixelated animate-ds-bob relative z-10 h-28 w-28 sm:h-32 sm:w-32 object-contain object-bottom drop-shadow-[0_6px_0_rgba(0,0,0,0.45)]"
                />
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-pixel text-xl font-bold text-white leading-tight">
                    {activeTier.trainer}
                  </h3>
                  <span className="text-xs font-bold text-slate-200 shrink-0">
                    {activeTotal > 0 ? `${activeRecord.wins}W–${activeRecord.losses}L` : '0W–0L'}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{activeTier.tagline}</p>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
                    <span>Matchup Win Rate</span>
                    <span>{activeTotal > 0 ? `${activeWinPct}%` : 'Unplayed'}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-xs border border-[#3a4760] bg-[#090d14]">
                    <div
                      className={`h-full transition-all duration-200 ${activeTier.barFillCls}`}
                      style={{ width: `${activeTotal > 0 ? activeWinPct : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </DsWindow>

          {/* Subtle DS Hardware Hinge Divider (stacked mobile/tablet view) */}
          <div className="ds-hinge lg:hidden my-0.5" aria-hidden="true" />

          {/* BOTTOM SCREEN: Touch Controls, Opponent Picker, Mode & CTAs */}
          <DsWindow
            title="Bottom Screen · Battle Setup"
            headerTone="slate"
            rightSlot={
              <span className="font-pixel text-sm font-bold text-sky-300 leading-none">
                {isCustomMode ? 'Custom Team' : 'Random Battle'}
              </span>
            }
            className="lg:col-span-7 flex flex-col animate-ds-card-in"
            bodyClassName="flex-1 flex flex-col justify-between gap-4 p-4 sm:p-5"
          >
            {/* Step 1: Opponent Cards */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-pixel text-base font-bold text-white">Select Challenger</span>
                <span className="text-xs text-slate-300">4 AI Tiers</span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {DIFFICULTIES.map((tier, idx) => {
                  const selected = difficulty === tier.id;
                  const rec = careerStats[tier.id];
                  const total = rec.wins + rec.losses;
                  const winPct = total > 0 ? Math.round((rec.wins / total) * 100) : 0;
                  const undefeated = rec.wins > 0 && rec.losses === 0;

                  return (
                    <button
                      key={tier.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        pokemonAudio.sfxUiClick();
                        setDifficulty(tier.id);
                      }}
                      style={{ animationDelay: `${idx * 45}ms` }}
                      className={`group ds-focus-ring animate-ds-card-in relative flex flex-col justify-between overflow-hidden rounded-lg border-2 text-left transition-transform duration-150 cursor-pointer ${
                        selected
                          ? `${tier.cardBorderCls} -translate-y-0.5 shadow-[3px_3px_0_#070a10]`
                          : 'border-[#334058] bg-[#161c28] hover:-translate-y-0.5 hover:border-[#536485] shadow-[2px_2px_0_#070a10]'
                      }`}
                    >
                      {/* Tier Color Top Bar */}
                      <div className={`h-1.5 w-full ${tier.topBarCls}`} />

                      {/* Selection Cursor / Undefeated Crown Row */}
                      <div className="flex items-center justify-between px-2 pt-1.5 min-h-[20px]">
                        {selected ? (
                          <span className="inline-flex items-center gap-1 font-pixel text-sm font-bold leading-none text-white">
                            <PixelCursorIcon className="h-3 w-3 animate-ds-cursor text-[#fde047]" />
                            <PixelCheckIcon className="h-3.5 w-3.5 text-[#86efac]" />
                          </span>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400">{tier.tierLabel}</span>
                        )}
                        {undefeated && (
                          <span title="Undefeated record">
                            <PixelCrownIcon className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </div>

                      {/* Trainer Sprite with Tier Radial Glow */}
                      <div className="relative mx-auto my-1.5 flex h-18 w-full items-end justify-center">
                        <div
                          className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
                            selected ? 'opacity-100' : 'opacity-45 group-hover:opacity-85'
                          }`}
                          style={{ background: tier.glowStyle }}
                        />
                        <img
                          src={tier.sprite}
                          alt={tier.trainer}
                          decoding="async"
                          className="pixelated relative z-10 h-16 w-16 object-contain object-bottom transition-transform duration-150 group-hover:-translate-y-1"
                        />
                      </div>

                      {/* Card Footer */}
                      <div className="space-y-1.5 border-t border-white/10 bg-black/25 px-2.5 py-2">
                        <div className="font-pixel text-sm font-bold leading-tight text-white truncate">
                          {tier.trainer}
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span
                            className={`rounded-xs border px-1.5 py-0.5 font-semibold leading-none ${tier.badgeCls}`}
                          >
                            {tier.tierLabel}
                          </span>
                          <span className="font-semibold text-slate-200">
                            {rec.wins}W–{rec.losses}L
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-xs bg-[#0b0f17]">
                          <div
                            className={`h-full transition-all duration-200 ${tier.barFillCls}`}
                            style={{ width: `${total > 0 ? winPct : 0}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Team Source Segmented Control + Options & Seed */}
            <div className="space-y-2.5 border-t border-white/10 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Sliding Segmented Control */}
                <div
                  role="group"
                  aria-label="Team mode"
                  className="ds-well relative grid grid-cols-2 rounded-lg p-1 w-full sm:w-64"
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-md border border-[#60a5fa] bg-[#1e3a8a] shadow-[2px_2px_0_#070a10] transition-transform duration-200 ease-out ${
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
                    className={`ds-focus-ring relative z-10 rounded-md py-1.5 font-pixel text-sm font-bold leading-none cursor-pointer transition-colors ${
                      !isCustomMode ? 'text-white' : 'text-slate-300 hover:text-white'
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
                    className={`ds-focus-ring relative z-10 rounded-md py-1.5 font-pixel text-sm font-bold leading-none cursor-pointer transition-colors ${
                      isCustomMode ? 'text-white' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Import Team
                  </button>
                </div>

                <DsButton
                  size="sm"
                  variant="neutral"
                  aria-expanded={showOptions}
                  onClick={() => setShowOptions((v) => !v)}
                  className="gap-1.5 py-1.5 px-3"
                >
                  <span className="font-pixel text-sm leading-none">Options &amp; Seed</span>
                  <PixelChevronIcon
                    className={`h-3.5 w-3.5 transition-transform duration-150 ${showOptions ? 'rotate-180' : ''}`}
                  />
                </DsButton>
              </div>

              {/* Custom Team Import Box */}
              {isCustomMode && (
                <div className="ds-well space-y-2 rounded-lg p-3 animate-ds-card-in">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="team-import-textarea" className="text-xs font-bold text-slate-200">
                      Showdown Gen 5 Export
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomTeamPaste(SAMPLE_GEN5_OU_PASTE);
                        setImportError(null);
                      }}
                      className="ds-focus-ring rounded px-1.5 py-0.5 text-xs font-bold text-sky-300 hover:text-sky-200 hover:underline cursor-pointer"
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
                    className="thin-scrollbar w-full rounded-md border-2 border-[#2f3c52] bg-[#0b0f17] p-2.5 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-[#38bdf8] focus:outline-none"
                  />
                  {importError && (
                    <div
                      role="alert"
                      className="rounded border border-rose-500/70 bg-rose-950/60 px-2.5 py-1.5 text-xs font-semibold text-rose-200"
                    >
                      {importError}
                    </div>
                  )}
                </div>
              )}

              {/* Smooth Collapsible Options & Seed Drawer */}
              {showOptions && (
                <div className="ds-well grid gap-3 sm:grid-cols-2 rounded-lg p-3 animate-ds-card-in">
                  <label className="space-y-1">
                    <span className="block text-xs font-bold uppercase tracking-wide text-slate-300">
                      Battle Seed (optional)
                    </span>
                    <input
                      type="text"
                      value={seedInput}
                      onChange={(e) => setSeedInput(e.target.value)}
                      placeholder="Leave blank for random"
                      className="w-full rounded-md border-2 border-[#2f3c52] bg-[#0b0f17] px-2.5 py-1.5 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-[#38bdf8] focus:outline-none"
                    />
                  </label>

                  <div className="space-y-1">
                    <span className="block text-xs font-bold uppercase tracking-wide text-slate-300">
                      Battle Preferences
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <DsButton
                        size="sm"
                        variant={teamPreviewEnabled ? 'primary' : 'neutral'}
                        aria-pressed={teamPreviewEnabled}
                        onClick={() => setTeamPreviewEnabled(!teamPreviewEnabled)}
                      >
                        <span className="font-pixel text-sm leading-none">
                          Preview: {teamPreviewEnabled ? 'On' : 'Off'}
                        </span>
                      </DsButton>
                      <DsButton
                        size="sm"
                        variant={movingCamera ? 'primary' : 'neutral'}
                        aria-pressed={movingCamera}
                        onClick={() => setMovingCamera(!movingCamera)}
                      >
                        <span className="font-pixel text-sm leading-none">
                          Cam: {movingCamera ? 'Gen 5' : 'Static'}
                        </span>
                      </DsButton>
                      <div
                        role="group"
                        aria-label="Battle playback speed"
                        className="inline-flex rounded-md border-2 border-[#334058] bg-[#0b0f17] p-0.5"
                      >
                        {(['normal', 'fast', 'instant'] as PlaybackSpeed[]).map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            aria-pressed={speed === sp}
                            onClick={() => setSpeed(sp)}
                            className={`ds-focus-ring rounded px-2 py-1 text-xs font-bold capitalize cursor-pointer ${
                              speed === sp
                                ? 'bg-[#2563eb] text-white'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {sp}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Step 3: Dominant Primary CTA + Featured Gold Daily Challenge */}
            <div className="grid gap-3 sm:grid-cols-12 pt-1">
              <DsButton
                size="lg"
                variant="primary"
                disabled={Boolean(launchingKind)}
                onClick={() => void handleStartMain()}
                className="sm:col-span-7 w-full gap-2.5 py-3.5"
              >
                {isCustomMode ? (
                  <PixelSparklesIcon className="h-5 w-5 shrink-0" />
                ) : (
                  <PixelShuffleIcon className="h-5 w-5 shrink-0" />
                )}
                <span className="font-pixel text-lg sm:text-xl font-bold tracking-wide leading-none">
                  {launchingKind === 'main'
                    ? 'STARTING...'
                    : isCustomMode
                      ? 'BATTLE WITH TEAM'
                      : 'RANDOM BATTLE'}
                </span>
              </DsButton>

              <DsButton
                size="lg"
                variant="gold"
                disabled={Boolean(launchingKind)}
                onClick={() => void handleStartDaily()}
                className="sm:col-span-5 w-full flex-col gap-1 py-2.5"
              >
                <div className="flex items-center gap-2">
                  <PixelCalendarIcon className="h-4 w-4 shrink-0 text-[#fef08a]" />
                  <span className="font-pixel text-base sm:text-lg font-bold tracking-wide leading-none">
                    {launchingKind === 'daily' ? 'LOADING...' : `DAILY #${todayChallengeNum}`}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#fef3c7]">
                  {todayRecord ? (
                    <span className="rounded-xs bg-black/30 px-2 py-0.5">
                      {todayRecord.score > 0 ? `Score ${todayRecord.score}` : 'Played Today'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-xs bg-black/30 px-2 py-0.5">
                      <PixelFlameIcon className="h-3.5 w-3.5" />
                      <span>Streak {dailyProgress.dailyStreak}</span>
                    </span>
                  )}
                </div>
              </DsButton>
            </div>
          </DsWindow>
        </div>
      </main>
    </div>
  );
}
