import type { PokemonSet } from '@pkmn/sim';
import { create } from 'zustand';
import { aiClient } from '../ai/AIClient';
import { pokemonAudio } from '../audio/PokemonAudioEngine';
import { BattleSession } from '../engine/BattleSession';
import { dex5, TYPE_COLORS } from '../engine/Gen5Data';
import { getDefaultArenaForDifficulty } from '../graphics/ArenaConfig';
import type { ActiveVfxTrigger } from '../graphics/MoveVfxCanvas';
import { preloadTeamSprites } from '../graphics/SpriteResolver';
import { loadCareerStats, recordBattleResult, type CareerStatsMap } from './careerStats';
import {
  getDailyArenaForDate,
  getDailyDateKey,
  getDailySeedForDate,
  loadDailyProgress,
  recordDailyResult,
  type DailyProgressState,
  type DailyRunRecord,
} from './dailySeed';
import type {
  ActiveChoiceState,
  AIDifficulty,
  AnimationEvent,
  ArenaTimeOfDay,
  BattleArenaId,
  BattleLogEntry,
  BattlePhase,
  GeneratedMatchup,
  LogTone,
  OpponentIntelSlot,
  PlaybackSpeed,
  PokemonView,
  TrainerPortraitStyle,
  VisualStageState,
} from '../types/battle';

export type SpriteAnimState = 'idle' | 'lunge' | 'hit' | 'faint' | 'sendout';

export type CalloutTone = 'damage' | 'heal' | 'crit' | 'effective' | 'boost' | 'unboost' | 'status';

export interface FloatingCallout {
  id: number;
  side: 'p1' | 'p2';
  text: string;
  tone: CalloutTone;
}

export interface StageDimState {
  opacity: number;
  tintHex: string;
}

export interface StageEffectState {
  p1Anim: SpriteAnimState;
  p2Anim: SpriteAnimState;
  stageShake: boolean;
  cameraFocus: 'neutral' | 'p1' | 'p2';
  caption: string;
  stageDim?: StageDimState;
}

interface BattleStoreState {
  difficulty: AIDifficulty;
  speed: PlaybackSpeed;
  arena: BattleArenaId;
  timeOfDay: ArenaTimeOfDay;
  trainerPortraitStyle: TrainerPortraitStyle;
  teamPreviewEnabled: boolean;
  movingCamera: boolean;
  sfxEnabled: boolean;
  bgmEnabled: boolean;
  masterVolume: number;
  sfxVolume: number;
  bgmVolume: number;
  volume: number;
  careerStats: CareerStatsMap;
  battleMode: 'random' | 'custom' | 'daily';
  isDailyRun: boolean;
  dailyProgress: DailyProgressState;
  lastDailyResult: DailyRunRecord | null;
  customTeamPaste: string;

  phase: BattlePhase;
  aiThinking: boolean;
  matchup: GeneratedMatchup | null;
  visualState: VisualStageState | null;
  playerTeam: PokemonView[];
  opponentIntel: OpponentIntelSlot[];
  choiceState: ActiveChoiceState;
  battleLog: BattleLogEntry[];
  activeVfx: ActiveVfxTrigger | null;
  callouts: FloatingCallout[];
  stageEffect: StageEffectState;
  winner: 'p1' | 'p2' | 'tie' | null;
  rawLogText: string;
  currentTrackTitle: string | null;

  setDifficulty: (d: AIDifficulty) => void;
  setSpeed: (s: PlaybackSpeed) => void;
  setArena: (a: BattleArenaId) => void;
  setTimeOfDay: (t: ArenaTimeOfDay) => void;
  setTrainerPortraitStyle: (s: TrainerPortraitStyle) => void;
  setTeamPreviewEnabled: (v: boolean) => void;
  setMovingCamera: (v: boolean) => void;
  setSfxEnabled: (v: boolean) => void;
  setBgmEnabled: (v: boolean) => void;
  setMasterVolume: (v: number) => void;
  setSfxVolume: (v: number) => void;
  setBgmVolume: (v: number) => void;
  setVolume: (v: number) => void;
  shuffleBattleTrack: () => void;
  setBattleMode: (m: 'random' | 'custom' | 'daily') => void;
  setCustomTeamPaste: (paste: string) => void;

  startNewBattle: (seed?: string) => Promise<void>;
  startDailyBattle: () => Promise<void>;
  startCustomTeamBattle: (p1Team: PokemonSet[], customSeed?: string) => Promise<void>;
  submitTeamPreviewLead: (leadSlot: number) => Promise<void>;
  submitPlayerAction: (choice: string) => Promise<void>;
  forfeitBattle: () => void;
  returnToSetup: () => void;
}

let activeSession: BattleSession | null = null;
let battleRunCounter = 0;
let vfxCounter = 0;
let calloutCounter = 0;
let logCounter = 0;

export type StageEventAnimator = (
  ev: AnimationEvent,
  trigger: ActiveVfxTrigger | null,
  speed: PlaybackSpeed,
  onImpact?: () => void
) => Promise<void>;

let stageAnimator: StageEventAnimator | null = null;

/**
 * Registers the mounted BattleStage VFX + camera animator bridge so battle event
 * playback awaits real Canvas/Camera Promises and syncs hit SFX to impact frames.
 */
export function registerStageAnimator(animator: StageEventAnimator | null): void {
  stageAnimator = animator;
}

const STAT_LABEL: Record<string, string> = {
  atk: 'Atk',
  def: 'Def',
  spa: 'SpA',
  spd: 'SpD',
  spe: 'Spe',
  accuracy: 'Acc',
  evasion: 'Eva',
};

const ANIMATED_EVENT_TYPES = new Set(['MOVE', 'DAMAGE', 'SWITCH', 'HEAL', 'STATUS', 'BOOST', 'FAINT']);

const DEFAULT_CHOICE_STATE: ActiveChoiceState = {
  requestType: 'wait',
  trapped: false,
  mustSwitch: false,
  moves: [],
  canSwitchSlots: [],
};

const DEFAULT_STAGE_EFFECT: StageEffectState = {
  p1Anim: 'idle',
  p2Anim: 'idle',
  stageShake: false,
  cameraFocus: 'neutral',
  caption: 'What will you do?',
};

function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const SIGNATURE_DRAMATIC_MOVES = new Set([
  'outrage',
  'dracometeor',
  'fireblast',
  'overheat',
  'eruption',
  'flareblitz',
  'blueflare',
  'fusionflare',
  'boltstrike',
  'fusionbolt',
  'thunder',
  'hurricane',
  'closecombat',
  'superpower',
  'hydropump',
  'blizzard',
  'hyperbeam',
  'gigaimpact',
  'earthquake',
  'focusblast',
  'psychic',
  'psystrike',
  'surf',
  'vcreate',
  'secretsword',
]);

function getMoveSpotlightDim(
  moveId: string,
  moveType: string,
  category: 'Physical' | 'Special' | 'Status'
): { dim: StageDimState | undefined; isHeavy: boolean } {
  const tintHex = TYPE_COLORS[moveType]?.hex || '#38bdf8';
  if (category === 'Status') return { dim: undefined, isHeavy: false };
  const bp = dex5.moves.get(moveId).basePower || 0;
  if (SIGNATURE_DRAMATIC_MOVES.has(moveId) || bp >= 100) {
    return { dim: { opacity: 0.56, tintHex }, isHeavy: true };
  }
  if (bp >= 70) {
    return { dim: { opacity: 0.28, tintHex }, isHeavy: false };
  }
  return { dim: undefined, isHeavy: false };
}

function getDelayForEvent(ev: AnimationEvent, speed: PlaybackSpeed): number {
  if (speed === 'instant') return 0;
  const mult = speed === 'fast' ? 0.52 : 1.0;
  switch (ev.type) {
    case 'TURN':
      return Math.round(420 * mult);
    case 'SWITCH':
      return Math.round(800 * mult);
    case 'MOVE':
      return Math.round(880 * mult);
    case 'DAMAGE':
      return Math.round(740 * mult);
    case 'FAINT':
      return Math.round(940 * mult);
    case 'STATUS':
    case 'BOOST':
    case 'HEAL':
    case 'WEATHER':
      return Math.round(620 * mult);
    case 'WIN':
      return Math.round(700 * mult);
    default:
      return Math.round(460 * mult);
  }
}

function cloneVisual(v: VisualStageState): VisualStageState {
  return {
    turn: v.turn,
    p1Active: v.p1Active
      ? { ...v.p1Active, boosts: { ...v.p1Active.boosts }, volatiles: [...v.p1Active.volatiles], types: [...v.p1Active.types] }
      : null,
    p2Active: v.p2Active
      ? { ...v.p2Active, boosts: { ...v.p2Active.boosts }, volatiles: [...v.p2Active.volatiles], types: [...v.p2Active.types] }
      : null,
    p1Party: v.p1Party.map((p) => ({ ...p })),
    p2Party: v.p2Party.map((p) => ({ ...p })),
    p1Conditions: { ...v.p1Conditions },
    p2Conditions: { ...v.p2Conditions },
    field: { ...v.field },
  };
}

function applyEventToVisual(state: VisualStageState, ev: AnimationEvent): VisualStageState {
  const next = cloneVisual(state);
  switch (ev.type) {
    case 'TURN':
      next.turn = ev.turn;
      break;

    case 'SWITCH': {
      const targetActive = {
        name: ev.name,
        species: ev.species,
        num: ev.num,
        level: ev.level,
        gender: ev.gender,
        shiny: ev.shiny,
        types: ev.types,
        hp: ev.hp,
        maxhp: ev.maxhp,
        hpPercent: ev.hpPercent,
        status: ev.status,
        fainted: false,
        boosts: {},
        volatiles: [],
        substitute: false,
      };
      if (ev.side === 'p1') next.p1Active = targetActive;
      else next.p2Active = targetActive;
      break;
    }

    case 'FORM_CHANGE': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) {
        target.species = ev.species;
        target.num = ev.num;
        target.types = ev.types;
      }
      break;
    }

    case 'DAMAGE': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) {
        target.hp = ev.hp;
        target.maxhp = ev.maxhp;
        target.hpPercent = ev.hpPercent;
      }
      break;
    }

    case 'HEAL': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) {
        target.hp = ev.hp;
        target.maxhp = ev.maxhp;
        target.hpPercent = ev.hpPercent;
      }
      break;
    }

    case 'STATUS': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) target.status = ev.status;
      break;
    }

    case 'CURE_STATUS': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) target.status = null;
      break;
    }

    case 'BOOST': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) {
        const cur = target.boosts[ev.stat] || 0;
        target.boosts[ev.stat] = Math.max(-6, Math.min(6, cur + ev.amount));
      }
      break;
    }

    case 'CLEAR_BOOSTS': {
      if (ev.text.includes('All stat changes')) {
        if (next.p1Active) next.p1Active.boosts = {};
        if (next.p2Active) next.p2Active.boosts = {};
      } else {
        const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
        if (target) target.boosts = {};
      }
      break;
    }

    case 'WEATHER':
      next.field.weather = ev.weather;
      break;

    case 'SIDE_CONDITION': {
      const cond = ev.side === 'p1' ? next.p1Conditions : next.p2Conditions;
      const eff = ev.effect.toLowerCase();
      if (eff === 'stealth rock') cond.stealthRock = !ev.ended;
      else if (eff === 'spikes') cond.spikes = ev.ended ? 0 : Math.min(3, cond.spikes + 1);
      else if (eff === 'toxic spikes') cond.toxicSpikes = ev.ended ? 0 : Math.min(2, cond.toxicSpikes + 1);
      else if (eff === 'reflect') cond.reflect = ev.ended ? 0 : 5;
      else if (eff === 'light screen') cond.lightScreen = ev.ended ? 0 : 5;
      else if (eff === 'tailwind') cond.tailwind = ev.ended ? 0 : 4;
      break;
    }

    case 'FIELD_EFFECT': {
      const eff = ev.effect.toLowerCase();
      if (eff === 'trick room') next.field.trickRoom = !ev.ended;
      else if (eff === 'gravity') next.field.gravity = !ev.ended;
      break;
    }

    case 'VOLATILE': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) {
        const eff = ev.effect.toLowerCase();
        if (eff === 'substitute') target.substitute = !ev.ended;
        if (ev.ended) target.volatiles = target.volatiles.filter((v) => v !== eff);
        else if (!target.volatiles.includes(eff)) target.volatiles.push(eff);
      }
      break;
    }

    case 'FAINT': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) {
        target.hp = 0;
        target.hpPercent = 0;
        target.fainted = true;
        target.status = null;
      }
      break;
    }

    default:
      break;
  }
  return next;
}

function appendLog(log: BattleLogEntry[], turn: number, text: string, tone: LogTone): BattleLogEntry[] {
  if (!text) return log;
  return [...log, { id: `log-${++logCounter}`, turn, text, tone }];
}

export const useBattleStore = create<BattleStoreState>((set, get) => {
  function pushCallout(runId: number, side: 'p1' | 'p2', text: string, tone: CalloutTone) {
    const speed = get().speed;
    if (speed === 'instant' || !text) return;
    const id = ++calloutCounter;
    set((prev) => ({
      callouts: [...prev.callouts.slice(-5), { id, side, text, tone }],
    }));
    const ttl = speed === 'fast' ? 920 : 1550;
    setTimeout(() => {
      if (runId !== battleRunCounter) return;
      set((prev) => ({ callouts: prev.callouts.filter((c) => c.id !== id) }));
    }, ttl);
  }

  async function playEventsAndContinue(runId: number, events: AnimationEvent[]) {
    if (runId !== battleRunCounter || !activeSession) return;

    set({ phase: 'animating' });
    let activeMoveDim: StageDimState | undefined;
    let activeMoveHeavy = false;

    for (const ev of events) {
      if (runId !== battleRunCounter || !activeSession) return;
      const speed = get().speed;
      const curVisual = get().visualState;
      const nextVisual = curVisual ? applyEventToVisual(curVisual, ev) : curVisual;

      let nextCaption = get().stageEffect.caption;
      let p1Anim: SpriteAnimState = 'idle';
      let p2Anim: SpriteAnimState = 'idle';
      let stageShake = false;
      let cameraFocus: 'neutral' | 'p1' | 'p2' = 'neutral';
      let stageDim: StageDimState | undefined;
      let vfxTrigger: ActiveVfxTrigger | null = null;
      let onImpactCallback: (() => void) | undefined;
      let logTone: LogTone = 'info';
      let logText = '';

      switch (ev.type) {
        case 'TURN':
          activeMoveDim = undefined;
          activeMoveHeavy = false;
          logTone = 'turn';
          logText = `Turn ${ev.turn}`;
          nextCaption = `Turn ${ev.turn}`;
          break;

        case 'SWITCH':
          activeMoveDim = undefined;
          activeMoveHeavy = false;
          logTone = 'info';
          logText = ev.text;
          nextCaption = ev.text;
          if (ev.side === 'p1') p1Anim = 'sendout';
          else p2Anim = 'sendout';
          cameraFocus = ev.side;
          vfxTrigger = { id: ++vfxCounter, kind: 'switch', side: ev.side };
          if (speed !== 'instant') {
            pokemonAudio.sfxBallThrow();
            setTimeout(() => {
              if (runId === battleRunCounter) pokemonAudio.playCry(ev.species, ev.num, false);
            }, speed === 'fast' ? 60 : 120);
          }
          break;

        case 'MOVE': {
          logTone = 'move';
          logText = ev.text;
          nextCaption = ev.text;
          if (ev.side === 'p1') p1Anim = 'lunge';
          else p2Anim = 'lunge';
          cameraFocus = ev.side;
          const spotlight = getMoveSpotlightDim(ev.moveId, ev.moveType, ev.category);
          activeMoveDim = spotlight.dim;
          activeMoveHeavy = spotlight.isHeavy;
          stageDim = activeMoveDim;
          vfxTrigger = {
            id: ++vfxCounter,
            kind: 'move',
            side: ev.side,
            moveId: ev.moveId,
            moveType: ev.moveType,
            category: ev.category,
          };
          if (speed !== 'instant') {
            pokemonAudio.sfxMoveAttack(ev.category, ev.moveType);
          }
          break;
        }

        case 'DAMAGE': {
          logTone = 'info';
          logText = ev.text || '';
          if (ev.text) nextCaption = ev.text;
          if (ev.side === 'p1') p1Anim = 'hit';
          else p2Anim = 'hit';
          cameraFocus = ev.side;
          stageShake = Boolean(ev.isCrit || ev.effectiveness === 'super' || activeMoveHeavy);
          // Carry softer spotlight fade through impact, then clear
          stageDim = activeMoveDim ? { ...activeMoveDim, opacity: activeMoveDim.opacity * 0.65 } : undefined;
          activeMoveDim = undefined;
          activeMoveHeavy = false;
          vfxTrigger = {
            id: ++vfxCounter,
            kind: 'hit',
            side: ev.side,
            isCrit: ev.isCrit,
            effectiveness: ev.effectiveness,
          };
          const prevMon = ev.side === 'p1' ? curVisual?.p1Active : curVisual?.p2Active;
          const deltaPct = prevMon ? Math.max(0, Math.round(prevMon.hpPercent - ev.hpPercent)) : 0;
          if (deltaPct > 0) pushCallout(runId, ev.side, `-${deltaPct}%`, 'damage');
          if (ev.isCrit) pushCallout(runId, ev.side, 'CRIT!', 'crit');
          if (ev.effectiveness === 'super') pushCallout(runId, ev.side, 'SUPER!', 'effective');
          else if (ev.effectiveness === 'resisted') pushCallout(runId, ev.side, 'RESISTED', 'damage');

          let playImpactSfx = () => {};
          if (speed !== 'instant') {
            playImpactSfx = () => {
              if (runId !== battleRunCounter) return;
              pokemonAudio.sfxHit(ev.effectiveness, ev.isCrit);
              if (ev.side === 'p1' && prevMon && prevMon.hpPercent > 20 && ev.hpPercent > 0 && ev.hpPercent <= 20) {
                pokemonAudio.sfxLowHpWarning();
              }
            };
          }
          onImpactCallback = playImpactSfx;
          break;
        }

        case 'HEAL': {
          logTone = 'heal';
          logText = ev.text || '';
          if (ev.text) nextCaption = ev.text;
          vfxTrigger = { id: ++vfxCounter, kind: 'heal', side: ev.side };
          const prevMon = ev.side === 'p1' ? curVisual?.p1Active : curVisual?.p2Active;
          const deltaPct = prevMon ? Math.max(0, Math.round(ev.hpPercent - prevMon.hpPercent)) : 0;
          if (deltaPct > 0) pushCallout(runId, ev.side, `+${deltaPct}%`, 'heal');
          if (speed !== 'instant') pokemonAudio.sfxHeal();
          break;
        }

        case 'STATUS':
          logTone = 'status';
          logText = ev.text;
          nextCaption = ev.text;
          vfxTrigger = { id: ++vfxCounter, kind: 'status', side: ev.side, status: ev.status };
          pushCallout(runId, ev.side, ev.status.toUpperCase(), 'status');
          if (speed !== 'instant') pokemonAudio.sfxStatus(ev.status);
          break;

        case 'CURE_STATUS':
          logTone = 'heal';
          logText = ev.text;
          nextCaption = ev.text;
          break;

        case 'BOOST': {
          logTone = ev.isUnboost ? 'warning' : 'effective';
          logText = ev.text;
          nextCaption = ev.text;
          vfxTrigger = { id: ++vfxCounter, kind: 'boost', side: ev.side, isUnboost: ev.isUnboost };
          const label = STAT_LABEL[ev.stat] || ev.stat;
          const sign = ev.amount > 0 ? `+${ev.amount}` : `${ev.amount}`;
          pushCallout(runId, ev.side, `${sign} ${label}`, ev.isUnboost ? 'unboost' : 'boost');
          if (speed !== 'instant') pokemonAudio.sfxBoost(ev.isUnboost);
          break;
        }

        case 'CLEAR_BOOSTS':
        case 'FORM_CHANGE':
        case 'SIDE_CONDITION':
        case 'FIELD_EFFECT':
        case 'VOLATILE':
        case 'ABILITY':
        case 'ITEM':
          logTone = 'info';
          logText = ev.text;
          nextCaption = ev.text;
          break;

        case 'WEATHER':
          logTone = 'info';
          logText = ev.text;
          if (!ev.upkeep) {
            nextCaption = ev.text;
            if (speed !== 'instant') pokemonAudio.sfxWeather(ev.weather);
          }
          break;

        case 'FAINT': {
          logTone = 'warning';
          logText = ev.text;
          nextCaption = ev.text;
          if (ev.side === 'p1') p1Anim = 'faint';
          else p2Anim = 'faint';
          const faintMon = ev.side === 'p1' ? curVisual?.p1Active : curVisual?.p2Active;
          if (speed !== 'instant' && faintMon) {
            pokemonAudio.playCry(faintMon.species, faintMon.num, true);
          }
          break;
        }

        case 'MESSAGE':
          logTone = ev.tone;
          logText = ev.text;
          nextCaption = ev.text;
          break;

        case 'WIN':
          logTone = 'win';
          logText = ev.text;
          nextCaption = ev.text;
          if (speed !== 'instant') {
            pokemonAudio.sfxVictory(ev.winner === 'p1');
          }
          if (get().winner === null) {
            finalizeBattleOutcome(ev.winner, nextVisual?.turn ?? 1);
          }
          break;
      }

      set((prev) => ({
        visualState: nextVisual,
        activeVfx: vfxTrigger ?? prev.activeVfx,
        battleLog: logText ? appendLog(prev.battleLog, nextVisual?.turn ?? 0, logText, logTone) : prev.battleLog,
        stageEffect: {
          p1Anim,
          p2Anim,
          stageShake,
          cameraFocus,
          caption: nextCaption,
          stageDim,
        },
      }));

      let impactFired = false;
      const fireImpactOnce = () => {
        if (impactFired) return;
        impactFired = true;
        onImpactCallback?.();
      };

      if (speed !== 'instant' && stageAnimator && ANIMATED_EVENT_TYPES.has(ev.type)) {
        const capMs = speed === 'fast' ? 800 : 1400;
        await Promise.race([
          stageAnimator(ev, vfxTrigger, speed, fireImpactOnce).catch(() => undefined),
          sleep(capMs),
        ]);
        fireImpactOnce();
      } else {
        fireImpactOnce();
        await sleep(getDelayForEvent(ev, speed));
      }
    }

    if (runId !== battleRunCounter || !activeSession) return;

    // Reset transient sprite anims & stage dim
    set((prev) => ({
      stageEffect: {
        ...prev.stageEffect,
        p1Anim: 'idle',
        p2Anim: 'idle',
        stageShake: false,
        cameraFocus: 'neutral',
        stageDim: undefined,
      },
    }));

    // Check if AI needs a post-faint switch while player is waiting
    if (!activeSession.isEnded() && activeSession.needsAIInput() && !activeSession.needsPlayerInput()) {
      set({ aiThinking: true });
      const diff = get().difficulty;
      const aiChoice = await aiClient.getChoice(
        diff,
        activeSession.getAIRequestPayload(diff === 'master', diff === 'master')
      );
      if (runId !== battleRunCounter || !activeSession) return;
      set({ aiThinking: false });
      activeSession.submitAIChoice(aiChoice);
      const followUpEvents = activeSession.consumeNewEvents();
      if (followUpEvents.length > 0) {
        await playEventsAndContinue(runId, followUpEvents);
        return;
      }
    }

    if (runId !== battleRunCounter || !activeSession) return;

    const choiceState = activeSession.getPlayerChoiceState();
    const ended = activeSession.isEnded();

    set({
      visualState: activeSession.getVisualSnapshot(),
      playerTeam: activeSession.getPlayerTeam(),
      opponentIntel: activeSession.getOpponentIntel(),
      choiceState,
      rawLogText: activeSession.getRawLogText(),
      phase: ended ? 'ended' : choiceState.mustSwitch ? 'force_switch' : 'waiting_player',
      stageEffect: {
        p1Anim: 'idle',
        p2Anim: 'idle',
        stageShake: false,
        cameraFocus: 'neutral',
        caption: ended
          ? get().winner === 'p1'
            ? 'Victory! You defeated the AI!'
            : get().winner === 'p2'
              ? 'Defeat! Better luck next battle.'
              : 'Battle ended in a tie.'
          : choiceState.mustSwitch
            ? 'Choose a Pokémon to send out!'
            : `What will ${activeSession.getPlayerTeam().find((p) => p.active)?.name || 'your Pokémon'} do?`,
      },
    });
  }

  function finalizeBattleOutcome(outcome: 'p1' | 'p2' | 'tie', turnsCount: number) {
    const state = get();
    const updatedStats = recordBattleResult(state.difficulty, outcome);
    let nextDailyProgress = state.dailyProgress;
    let dailyRec: DailyRunRecord | null = state.lastDailyResult;

    if (state.isDailyRun && outcome !== 'tie') {
      const team = activeSession ? activeSession.getPlayerTeam() : state.playerTeam;
      const totalTeam = Math.max(1, team.length);
      const aliveMons = team.filter((m) => !m.fainted && m.hp > 0);
      const avgHpPct =
        team.reduce((acc, m) => acc + (m.fainted ? 0 : Math.max(0, m.hpPercent)), 0) / totalTeam;
      const res = recordDailyResult({
        outcome,
        difficulty: state.difficulty,
        arena: state.arena,
        turns: Math.max(1, turnsCount),
        remainingAlive: aliveMons.length,
        totalTeam,
        remainingHpPct: avgHpPct,
      });
      nextDailyProgress = res.progress;
      dailyRec = res.record;
    }

    set({
      winner: outcome,
      careerStats: updatedStats,
      dailyProgress: nextDailyProgress,
      lastDailyResult: dailyRec,
    });
  }

  async function launchMatchup(
    runId: number,
    matchup: GeneratedMatchup,
    customTeamMode: boolean,
    options?: { fixedArena?: BattleArenaId; isDailyRun?: boolean }
  ) {
    if (runId !== battleRunCounter) return;
    const { teamPreviewEnabled, difficulty } = get();
    const chosenArena = options?.fixedArena ?? getDefaultArenaForDifficulty(difficulty);

    preloadTeamSprites(matchup.p1Team, matchup.p2Team);

    activeSession = new BattleSession({
      p1Team: matchup.p1Team,
      p2Team: matchup.p2Team,
      teamPreview: teamPreviewEnabled,
      seed: matchup.seed,
      customTeamMode,
    });

    const track = pokemonAudio.playRandomBGM();

    const initialEvents = activeSession.consumeNewEvents();
    const choiceState = activeSession.getPlayerChoiceState();

    set({
      matchup,
      arena: chosenArena,
      isDailyRun: Boolean(options?.isDailyRun),
      lastDailyResult: null,
      winner: null,
      aiThinking: false,
      battleLog: [],
      activeVfx: null,
      callouts: [],
      playerTeam: activeSession.getPlayerTeam(),
      opponentIntel: activeSession.getOpponentIntel(),
      choiceState,
      visualState: activeSession.getVisualSnapshot(),
      rawLogText: activeSession.getRawLogText(),
      currentTrackTitle: track.title,
      stageEffect: { ...DEFAULT_STAGE_EFFECT, caption: options?.isDailyRun ? 'Daily Challenge started!' : 'Battle started!' },
    });

    if (teamPreviewEnabled && choiceState.requestType === 'teampreview') {
      set({ phase: 'teampreview' });
    } else {
      await playEventsAndContinue(runId, initialEvents);
    }
  }

  return {
    difficulty: 'normal',
    speed: 'normal',
    arena: 'grassland',
    timeOfDay: 'day',
    trainerPortraitStyle: 'full',
    teamPreviewEnabled: true,
    movingCamera: true,
    sfxEnabled: pokemonAudio.sfxEnabled,
    bgmEnabled: pokemonAudio.bgmEnabled,
    masterVolume: pokemonAudio.masterVolume,
    sfxVolume: pokemonAudio.sfxVolume,
    bgmVolume: pokemonAudio.bgmVolume,
    volume: pokemonAudio.sfxVolume,
    careerStats: loadCareerStats(),
    battleMode: 'random',
    isDailyRun: false,
    dailyProgress: loadDailyProgress(),
    lastDailyResult: null,
    customTeamPaste: '',

    phase: 'setup',
    aiThinking: false,
    matchup: null,
    visualState: null,
    playerTeam: [],
    opponentIntel: [],
    choiceState: DEFAULT_CHOICE_STATE,
    battleLog: [],
    activeVfx: null,
    callouts: [],
    stageEffect: DEFAULT_STAGE_EFFECT,
    winner: null,
    rawLogText: '',
    currentTrackTitle: null,

    setDifficulty: (d) => set({ difficulty: d }),
    setSpeed: (s) => set({ speed: s }),
    setArena: (a) => set({ arena: a }),
    setTimeOfDay: (t) => set({ timeOfDay: t }),
    setTrainerPortraitStyle: (s) => set({ trainerPortraitStyle: s }),
    setTeamPreviewEnabled: (v) => set({ teamPreviewEnabled: v }),
    setMovingCamera: (v) => set({ movingCamera: v }),
    setSfxEnabled: (v) => {
      pokemonAudio.setSfxEnabled(v);
      set({ sfxEnabled: v });
    },
    setBgmEnabled: (v) => {
      pokemonAudio.setBgmEnabled(v);
      set({ bgmEnabled: v, currentTrackTitle: pokemonAudio.getCurrentTrack()?.title ?? null });
    },
    setMasterVolume: (v) => {
      pokemonAudio.setMasterVolume(v);
      set({ masterVolume: v });
    },
    setSfxVolume: (v) => {
      pokemonAudio.setSfxVolume(v);
      set({ sfxVolume: v, sfxEnabled: pokemonAudio.sfxEnabled });
    },
    setBgmVolume: (v) => {
      pokemonAudio.setBgmVolume(v);
      if (get().bgmEnabled && get().phase !== 'setup') pokemonAudio.playBGM();
      set({ bgmVolume: v, bgmEnabled: pokemonAudio.bgmEnabled });
    },
    setVolume: (v) => {
      pokemonAudio.setSfxVolume(v);
      pokemonAudio.setBgmVolume(v);
      if (get().bgmEnabled && get().phase !== 'setup') pokemonAudio.playBGM();
      set({
        volume: v,
        sfxVolume: v,
        bgmVolume: v,
        sfxEnabled: pokemonAudio.sfxEnabled,
        bgmEnabled: pokemonAudio.bgmEnabled,
      });
    },
    shuffleBattleTrack: () => {
      const track = pokemonAudio.playRandomBGM();
      set({ currentTrackTitle: track.title });
    },
    setBattleMode: (m) => set({ battleMode: m }),
    setCustomTeamPaste: (paste) => set({ customTeamPaste: paste }),

    startNewBattle: async (seed) => {
      const runId = ++battleRunCounter;
      const { generateFairGen5Matchup } = await import('../teamgen/FairTeamGenerator');
      const matchup = generateFairGen5Matchup(seed);
      await launchMatchup(runId, matchup, false, { isDailyRun: false });
    },

    startDailyBattle: async () => {
      const runId = ++battleRunCounter;
      const dateKey = getDailyDateKey();
      const seed = getDailySeedForDate(dateKey);
      const fixedArena = getDailyArenaForDate(dateKey);
      set({ battleMode: 'daily' });
      const { generateFairGen5Matchup } = await import('../teamgen/FairTeamGenerator');
      const matchup = generateFairGen5Matchup(seed);
      await launchMatchup(runId, matchup, false, { fixedArena, isDailyRun: true });
    },

    startCustomTeamBattle: async (p1Team, customSeed) => {
      const runId = ++battleRunCounter;
      const { buildFairMatchupForCustomTeam } = await import('../teamgen/TeamImporter');
      const matchup = buildFairMatchupForCustomTeam(p1Team, customSeed);
      await launchMatchup(runId, matchup, true, { isDailyRun: false });
    },

    submitTeamPreviewLead: async (leadSlot) => {
      if (!activeSession) return;
      const runId = battleRunCounter;
      pokemonAudio.sfxUiClick();

      const teamSize = Math.max(1, get().playerTeam.length || 6);
      const slots = Array.from({ length: teamSize }, (_, idx) => idx + 1).filter((s) => s !== leadSlot);
      const p1Order = `team ${leadSlot}${slots.join('')}`;

      activeSession.submitPlayerChoice(p1Order);
      if (activeSession.needsAIInput()) {
        set({ aiThinking: true });
        const diff = get().difficulty;
        const aiOrder = await aiClient.getChoice(
          diff,
          activeSession.getAIRequestPayload(false, diff === 'master')
        );
        if (runId !== battleRunCounter || !activeSession) return;
        set({ aiThinking: false });
        activeSession.submitAIChoice(aiOrder);
      }

      const events = activeSession.consumeNewEvents();
      await playEventsAndContinue(runId, events);
    },

    submitPlayerAction: async (choice) => {
      if (!activeSession) return;
      const phase = get().phase;
      if (phase !== 'waiting_player' && phase !== 'force_switch') return;

      const runId = battleRunCounter;
      pokemonAudio.sfxUiClick();

      // Only ask AI right now if AI was ALREADY waiting for a decision on this same turn/faint
      const aiAlsoNeedsChoiceThisStep = activeSession.needsAIInput();

      try {
        const ok = activeSession.submitPlayerChoice(choice);
        if (!ok) return;

        if (aiAlsoNeedsChoiceThisStep && activeSession.needsAIInput()) {
          set({ aiThinking: true, phase: 'animating' });
          const diff = get().difficulty;
          const aiChoice = await aiClient.getChoice(
            diff,
            activeSession.getAIRequestPayload(diff === 'master', diff === 'master')
          );
          if (runId !== battleRunCounter || !activeSession) return;
          set({ aiThinking: false });
          activeSession.submitAIChoice(aiChoice);
        }

        const events = activeSession.consumeNewEvents();
        await playEventsAndContinue(runId, events);
      } catch (err) {
        console.error('Battle turn error:', err);
        if (runId === battleRunCounter && activeSession) {
          const choiceState = activeSession.getPlayerChoiceState();
          set({
            aiThinking: false,
            visualState: activeSession.getVisualSnapshot(),
            playerTeam: activeSession.getPlayerTeam(),
            opponentIntel: activeSession.getOpponentIntel(),
            choiceState,
            phase: activeSession.isEnded()
              ? 'ended'
              : choiceState.mustSwitch
                ? 'force_switch'
                : 'waiting_player',
          });
        }
      }
    },

    forfeitBattle: () => {
      if (!activeSession || activeSession.isEnded()) return;
      battleRunCounter++;
      activeSession.battle.lose('p1');
      pokemonAudio.sfxVictory(false);
      if (get().winner === null) {
        finalizeBattleOutcome('p2', get().visualState?.turn ?? 1);
      }
      set((prev) => ({
        phase: 'ended',
        aiThinking: false,
        battleLog: appendLog(prev.battleLog, prev.visualState?.turn ?? 0, 'You forfeited the battle.', 'win'),
        stageEffect: { ...prev.stageEffect, caption: 'You forfeited the battle.' },
        rawLogText: activeSession?.getRawLogText() || prev.rawLogText,
      }));
    },

    returnToSetup: () => {
      battleRunCounter++;
      activeSession = null;
      pokemonAudio.stopBGM(true);
      set((prev) => ({
        phase: 'setup',
        winner: null,
        aiThinking: false,
        visualState: null,
        callouts: [],
        isDailyRun: false,
        lastDailyResult: null,
        currentTrackTitle: null,
        battleMode: prev.battleMode === 'daily' ? 'random' : prev.battleMode,
      }));
    },
  };
});

let prewarmedMatchup = false;

/**
 * Lazily warms up `@pkmn/randoms` team generator during browser idle time
 * so clicking Battle starts almost instantaneously.
 */
export function prewarmMatchupGenerator(): void {
  if (prewarmedMatchup || typeof window === 'undefined') return;
  prewarmedMatchup = true;
  const load = () => {
    void import('../teamgen/FairTeamGenerator');
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(load, { timeout: 1500 });
  } else {
    setTimeout(load, 750);
  }
}
