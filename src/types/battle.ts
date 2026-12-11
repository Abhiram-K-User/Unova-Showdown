import type { PokemonSet } from '@pkmn/sim';

export type AIDifficulty = 'easy' | 'normal' | 'hard' | 'master';

export type PlaybackSpeed = 'normal' | 'fast' | 'instant';

export type BattleArenaId =
  | 'grassland'
  | 'forest'
  | 'subway'
  | 'cave'
  | 'desert'
  | 'city'
  | 'league'
  | 'snow';

export type ArenaTimeOfDay = 'day' | 'dusk' | 'night';

export type TrainerPortraitStyle = 'full' | 'vs';

export type StatusId = 'brn' | 'par' | 'psn' | 'tox' | 'slp' | 'frz';

export type BoostStat = 'atk' | 'def' | 'spa' | 'spd' | 'spe' | 'accuracy' | 'evasion';

export type WeatherId = 'RainDance' | 'SunnyDay' | 'Sandstorm' | 'Hail';

export interface MoveInfo {
  id: string;
  name: string;
  type: string;
  category: 'Physical' | 'Special' | 'Status';
  basePower: number;
  accuracy: number | true;
  pp: number;
  maxpp: number;
  disabled?: boolean;
  priority: number;
  shortDesc?: string;
}

export interface PokemonView {
  slot: number; // 1..6
  name: string;
  species: string;
  num: number;
  details: string;
  hp: number;
  maxhp: number;
  hpPercent: number;
  status: StatusId | null;
  fainted: boolean;
  active: boolean;
  level: number;
  gender: 'M' | 'F' | 'N';
  shiny: boolean;
  types: string[];
  stats: {
    atk: number;
    def: number;
    spa: number;
    spd: number;
    spe: number;
  };
  baseStats: {
    hp: number;
    atk: number;
    def: number;
    spa: number;
    spd: number;
    spe: number;
  };
  boosts: Partial<Record<BoostStat, number>>;
  volatiles: string[];
  ability: string;
  baseAbility: string;
  item: string;
  moves: MoveInfo[];
}

export interface OpponentIntelSlot {
  slot: number;
  species: string;
  name: string;
  num: number;
  level: number;
  gender: 'M' | 'F' | 'N';
  shiny: boolean;
  hpPercent: number;
  status: StatusId | null;
  fainted: boolean;
  active: boolean;
  revealed: boolean;
  types: string[];
  boosts: Partial<Record<BoostStat, number>>;
  volatiles: string[];
  knownAbility: string | null;
  knownItem: string | null;
  revealedMoves: Array<{
    id: string;
    name: string;
    type: string;
    category: 'Physical' | 'Special' | 'Status';
    basePower: number;
    ppUsed: number;
    maxpp: number;
  }>;
}

export interface SideConditions {
  stealthRock: boolean;
  spikes: number;
  toxicSpikes: number;
  reflect: number;
  lightScreen: number;
  tailwind: number;
  safeguard: number;
  mist: number;
}

export interface FieldState {
  weather: WeatherId | null;
  trickRoom: boolean;
  gravity: boolean;
}

export interface VisualSidePokemon {
  name: string;
  species: string;
  num: number;
  level: number;
  gender: 'M' | 'F' | 'N';
  shiny: boolean;
  types: string[];
  hp: number;
  maxhp: number;
  hpPercent: number;
  status: StatusId | null;
  fainted: boolean;
  boosts: Partial<Record<BoostStat, number>>;
  volatiles: string[];
  substitute: boolean;
}

export interface VisualStageState {
  turn: number;
  p1Active: VisualSidePokemon | null;
  p2Active: VisualSidePokemon | null;
  p1Party: Array<{ species: string; fainted: boolean; status: StatusId | null; hpPercent: number }>;
  p2Party: Array<{ species: string; fainted: boolean; status: StatusId | null; hpPercent: number; revealed: boolean }>;
  p1Conditions: SideConditions;
  p2Conditions: SideConditions;
  field: FieldState;
}

export type LogTone = 'turn' | 'info' | 'move' | 'effective' | 'resisted' | 'immune' | 'crit' | 'status' | 'heal' | 'warning' | 'win';

export interface BattleLogEntry {
  id: string;
  turn: number;
  text: string;
  tone: LogTone;
}

export type AnimationEvent =
  | { type: 'TURN'; turn: number }
  | {
      type: 'SWITCH';
      side: 'p1' | 'p2';
      name: string;
      species: string;
      num: number;
      level: number;
      gender: 'M' | 'F' | 'N';
      shiny: boolean;
      types: string[];
      hp: number;
      maxhp: number;
      hpPercent: number;
      status: StatusId | null;
      isDrag: boolean;
      text: string;
    }
  | {
      type: 'MOVE';
      side: 'p1' | 'p2';
      moveName: string;
      moveId: string;
      moveType: string;
      category: 'Physical' | 'Special' | 'Status';
      targetSide: 'p1' | 'p2';
      text: string;
    }
  | {
      type: 'DAMAGE';
      side: 'p1' | 'p2';
      hp: number;
      maxhp: number;
      hpPercent: number;
      cause?: string;
      isCrit?: boolean;
      effectiveness?: 'super' | 'resisted' | 'immune';
      text?: string;
    }
  | {
      type: 'HEAL';
      side: 'p1' | 'p2';
      hp: number;
      maxhp: number;
      hpPercent: number;
      cause?: string;
      text?: string;
    }
  | {
      type: 'STATUS';
      side: 'p1' | 'p2';
      status: StatusId;
      text: string;
    }
  | {
      type: 'CURE_STATUS';
      side: 'p1' | 'p2';
      status: StatusId | null;
      text: string;
    }
  | {
      type: 'BOOST';
      side: 'p1' | 'p2';
      stat: BoostStat;
      amount: number;
      isUnboost: boolean;
      text: string;
    }
  | {
      type: 'CLEAR_BOOSTS';
      side: 'p1' | 'p2';
      text: string;
    }
  | {
      type: 'WEATHER';
      weather: WeatherId | null;
      upkeep: boolean;
      text: string;
    }
  | {
      type: 'SIDE_CONDITION';
      side: 'p1' | 'p2';
      effect: string;
      ended: boolean;
      text: string;
    }
  | {
      type: 'FIELD_EFFECT';
      effect: string;
      ended: boolean;
      text: string;
    }
  | {
      type: 'VOLATILE';
      side: 'p1' | 'p2';
      effect: string;
      ended: boolean;
      text: string;
    }
  | {
      type: 'ABILITY';
      side: 'p1' | 'p2';
      ability: string;
      text: string;
    }
  | {
      type: 'ITEM';
      side: 'p1' | 'p2';
      item: string;
      ended: boolean;
      text: string;
    }
  | {
      type: 'FAINT';
      side: 'p1' | 'p2';
      name: string;
      text: string;
    }
  | {
      type: 'FORM_CHANGE';
      side: 'p1' | 'p2';
      species: string;
      num: number;
      types: string[];
      text: string;
    }
  | {
      type: 'MESSAGE';
      text: string;
      tone: LogTone;
    }
  | {
      type: 'WIN';
      winner: 'p1' | 'p2' | 'tie';
      text: string;
    };

export interface TeamFairnessReport {
  seed: string;
  p1Power: number;
  p2Power: number;
  powerDiffPercent: number;
  p1Ubers: number;
  p2Ubers: number;
  p1MaxSharedWeakness: number;
  p2MaxSharedWeakness: number;
  attempts: number;
}

export interface GeneratedMatchup {
  seed: string;
  p1Team: PokemonSet[];
  p2Team: PokemonSet[];
  fairness: TeamFairnessReport;
}

export type BattlePhase =
  | 'setup'
  | 'teampreview'
  | 'waiting_player'
  | 'animating'
  | 'force_switch'
  | 'ended';

export interface ActiveChoiceState {
  requestType: 'teampreview' | 'move' | 'switch' | 'wait';
  trapped: boolean;
  mustSwitch: boolean;
  moves: MoveInfo[];
  canSwitchSlots: number[]; // 1-based slots
}
