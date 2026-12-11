import { Battle, Teams, type AnyObject, type ID, type PokemonSet } from '@pkmn/sim';
import type {
  ActiveChoiceState,
  AnimationEvent,
  BoostStat,
  FieldState,
  MoveInfo,
  OpponentIntelSlot,
  PokemonView,
  SideConditions,
  StatusId,
  VisualSidePokemon,
  VisualStageState,
  WeatherId,
} from '../types/battle';
import { dex5 } from './Gen5Data';
import { parseProtocolLines } from './ProtocolParser';

export interface BattleSessionConfig {
  p1Team: PokemonSet[];
  p2Team: PokemonSet[];
  teamPreview: boolean;
  seed?: string;
  customTeamMode?: boolean;
}

export interface AIRequestPayload {
  requestType: 'teampreview' | 'move' | 'switch' | 'wait';
  turn: number;
  trapped: boolean;
  mustSwitch: boolean;
  moves: MoveInfo[];
  aiTeam: PokemonView[];
  aiActive: PokemonView | null;
  opponentActive: OpponentIntelSlot | null;
  opponentIntel: OpponentIntelSlot[];
  aiSideConditions: SideConditions;
  opponentSideConditions: SideConditions;
  field: FieldState;
  // Serialized battle JSON with unrevealed P1 info masked out for fair MasterAI lookahead
  fairLookaheadSnapshot?: AnyObject;
  // Optional unmasked snapshot & queued P1 decision for Champion/Master difficulty
  cheatLookaheadSnapshot?: AnyObject;
  cheatQueuedPlayerChoice?: string;
  // Voluntary switch tracking to prevent AI switch oscillation
  consecutiveAISwitches?: number;
  lastAISwitchedOutSpecies?: string | null;
}

function inferPlausibleStabMove(type: string, preferPhys: boolean): { id: string; name: string; pp: number } {
  const physMap: Record<string, string> = {
    Normal: 'return',
    Fire: 'flareblitz',
    Water: 'waterfall',
    Electric: 'wildcharge',
    Grass: 'seedbomb',
    Ice: 'icepunch',
    Fighting: 'closecombat',
    Poison: 'poisonjab',
    Ground: 'earthquake',
    Flying: 'bravebird',
    Psychic: 'zenheadbutt',
    Bug: 'xscissor',
    Rock: 'stoneedge',
    Ghost: 'shadowclaw',
    Dragon: 'outrage',
    Dark: 'crunch',
    Steel: 'ironhead',
  };
  const specMap: Record<string, string> = {
    Normal: 'hypervoice',
    Fire: 'flamethrower',
    Water: 'surf',
    Electric: 'thunderbolt',
    Grass: 'energyball',
    Ice: 'icebeam',
    Fighting: 'focusblast',
    Poison: 'sludgebomb',
    Ground: 'earthpower',
    Flying: 'airslash',
    Psychic: 'psychic',
    Bug: 'bugbuzz',
    Rock: 'powergem',
    Ghost: 'shadowball',
    Dragon: 'dragonpulse',
    Dark: 'darkpulse',
    Steel: 'flashcannon',
  };
  const chosenId = (preferPhys ? physMap[type] : specMap[type]) || 'tackle';
  const m = dex5.moves.get(chosenId);
  return {
    id: m.exists ? m.id : 'tackle',
    name: m.exists ? m.name : 'Tackle',
    pp: m.exists ? (m.pp || 15) * 1.6 : 35,
  };
}

function extractSideConditions(side: Battle['p1']): SideConditions {
  const sc = side.sideConditions;
  return {
    stealthRock: Boolean(sc['stealthrock']),
    spikes: sc['spikes']?.layers ?? 0,
    toxicSpikes: sc['toxicspikes']?.layers ?? 0,
    reflect: sc['reflect']?.duration ?? 0,
    lightScreen: sc['lightscreen']?.duration ?? 0,
    tailwind: sc['tailwind']?.duration ?? 0,
    safeguard: sc['safeguard']?.duration ?? 0,
    mist: sc['mist']?.duration ?? 0,
  };
}

function extractFieldState(battle: Battle): FieldState {
  const w = battle.field.weather;
  const weather: WeatherId | null =
    w === 'raindance'
      ? 'RainDance'
      : w === 'sunnyday'
        ? 'SunnyDay'
        : w === 'sandstorm'
          ? 'Sandstorm'
          : w === 'hail'
            ? 'Hail'
            : null;
  return {
    weather,
    trickRoom: Boolean(battle.field.pseudoWeather['trickroom']),
    gravity: Boolean(battle.field.pseudoWeather['gravity']),
  };
}

function parseCondition(condition: string): { hp: number; maxhp: number; status: StatusId | null; fainted: boolean } {
  if (!condition || condition === '0 fnt') {
    return { hp: 0, maxhp: 100, status: null, fainted: true };
  }
  const [hpPart, statusPart] = condition.split(' ');
  const [curStr, maxStr] = hpPart.split('/');
  const hp = parseInt(curStr, 10) || 0;
  const maxhp = parseInt(maxStr, 10) || 100;
  const status = (statusPart || null) as StatusId | null;
  return { hp, maxhp, status: status === ('fnt' as unknown) ? null : status, fainted: hp <= 0 };
}

function buildPokemonViewList(side: Battle['p1']): PokemonView[] {
  return side.pokemon.map((p, idx) => {
    const sp = dex5.species.get(p.species.name);
    const reqMoves = p.isActive ? (side.activeRequest as AnyObject)?.active?.[0]?.moves : null;
    const moves: MoveInfo[] = p.moveSlots.map((ms, mIdx) => {
      const mData = dex5.moves.get(ms.id);
      const reqEntry = reqMoves?.[mIdx];
      return {
        id: ms.id,
        name: ms.move,
        type: mData.exists ? mData.type : 'Normal',
        category: mData.exists ? mData.category : 'Physical',
        basePower: mData.exists ? mData.basePower : 0,
        accuracy: mData.exists ? mData.accuracy : 100,
        pp: reqEntry ? reqEntry.pp : ms.pp,
        maxpp: reqEntry ? reqEntry.maxpp : ms.maxpp,
        disabled: Boolean(reqEntry ? reqEntry.disabled : ms.disabled),
        priority: mData.exists ? mData.priority : 0,
        shortDesc: mData.shortDesc,
      };
    });

    const boosts: Partial<Record<BoostStat, number>> = {};
    for (const key of ['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion'] as BoostStat[]) {
      if (p.boosts[key]) boosts[key] = p.boosts[key];
    }

    const hpPercent = p.maxhp > 0 ? Math.max(0, Math.min(100, (p.hp / p.maxhp) * 100)) : 0;

    return {
      slot: idx + 1,
      name: p.name,
      species: p.species.name,
      num: sp.num,
      details: p.details,
      hp: p.hp,
      maxhp: p.maxhp,
      hpPercent,
      status: (p.status || null) as StatusId | null,
      fainted: p.fainted,
      active: p.isActive,
      level: p.level,
      gender: (p.gender || 'N') as 'M' | 'F' | 'N',
      shiny: p.set.shiny || false,
      types: [...p.types],
      stats: { ...p.storedStats },
      baseStats: { ...sp.baseStats },
      boosts,
      volatiles: Object.keys(p.volatiles || {}),
      ability: dex5.abilities.get(p.ability).name || p.ability,
      baseAbility: dex5.abilities.get(p.baseAbility).name || p.baseAbility,
      item: p.item ? dex5.items.get(p.item).name || p.item : 'None',
      moves,
    };
  });
}

export class BattleSession {
  public readonly battle: Battle;
  private logCursor = 0;
  private p2IntelByName = new Map<string, OpponentIntelSlot>();
  private p1IntelByName = new Map<string, OpponentIntelSlot>();
  private consecutiveAISwitches = 0;
  private lastAISwitchedOutSpecies: string | null = null;
  public readonly teamPreviewEnabled: boolean;

  constructor(config: BattleSessionConfig) {
    this.teamPreviewEnabled = config.teamPreview;
    const formatid = (
      config.customTeamMode
        ? config.teamPreview
          ? 'gen5ou'
          : 'gen5ou@@@!Team Preview'
        : config.teamPreview
          ? 'gen5randombattle@@@Team Preview'
          : 'gen5randombattle'
    ) as ID;

    this.battle = new Battle({
      formatid,
      p1: { name: 'You', team: Teams.pack(config.p1Team) },
      p2: { name: 'AI', team: Teams.pack(config.p2Team) },
    });

    // Initialize opponent intel slots (if teamPreviewEnabled, species/level/gender are public!)
    this.initIntelMap(this.battle.p2, this.p2IntelByName, config.teamPreview);
    this.initIntelMap(this.battle.p1, this.p1IntelByName, config.teamPreview);
  }

  private initIntelMap(
    side: Battle['p1'],
    map: Map<string, OpponentIntelSlot>,
    revealInTeamPreview: boolean
  ) {
    side.pokemon.forEach((p, idx) => {
      const sp = dex5.species.get(p.species.name);
      map.set(p.species.name, {
        slot: idx + 1,
        species: p.species.name,
        name: p.name,
        num: sp.num,
        level: p.level,
        gender: (p.gender || 'N') as 'M' | 'F' | 'N',
        shiny: p.set.shiny || false,
        hpPercent: 100,
        status: null,
        fainted: false,
        active: false,
        revealed: revealInTeamPreview,
        types: [...sp.types],
        boosts: {},
        volatiles: [],
        knownAbility: null,
        knownItem: null,
        revealedMoves: [],
      });
    });
  }

  private updateIntelFromReveal(
    map: Map<string, OpponentIntelSlot>,
    info: {
      species: string;
      name: string;
      num: number;
      level: number;
      gender: 'M' | 'F' | 'N';
      shiny: boolean;
      types: string[];
      hpPercent: number;
      status: StatusId | null;
      fainted: boolean;
      moveUsed?: string;
      ability?: string;
      item?: string;
      itemRemoved?: boolean;
    }
  ) {
    let slot = map.get(info.species) || map.get(info.name);
    if (!slot) {
      // Match by name prefix
      for (const candidate of map.values()) {
        if (candidate.name === info.name || candidate.species === info.species) {
          slot = candidate;
          break;
        }
      }
    }
    if (!slot) return;

    slot.revealed = true;
    if (info.hpPercent >= 0) slot.hpPercent = info.hpPercent;
    if (info.status !== undefined && info.hpPercent >= 0) slot.status = info.status;
    if (info.fainted) {
      slot.fainted = true;
      slot.hpPercent = 0;
      slot.status = null;
    }
    if (info.ability) slot.knownAbility = info.ability;
    if (info.item) {
      slot.knownItem = info.itemRemoved ? `${info.item} (used)` : info.item;
    }
    if (info.moveUsed) {
      const mData = dex5.moves.get(info.moveUsed);
      const existing = slot.revealedMoves.find((m) => m.id === mData.id);
      if (existing) {
        existing.ppUsed += 1;
      } else if (mData.exists) {
        slot.revealedMoves.push({
          id: mData.id,
          name: mData.name,
          type: mData.type,
          category: mData.category,
          basePower: mData.basePower,
          ppUsed: 1,
          maxpp: (mData.pp || 10) * 1.6,
        });
      }
    }
  }

  /**
   * Consumes any newly emitted Showdown protocol lines and returns ordered AnimationEvents.
   */
  public consumeNewEvents(): AnimationEvent[] {
    const newLines = this.battle.log.slice(this.logCursor);
    this.logCursor = this.battle.log.length;

    const events = parseProtocolLines(newLines, (info) => {
      this.updateIntelFromReveal(this.p2IntelByName, info);
    });

    // Also update P1 revealed intel (for fair AI tracking)
    parseProtocolLines(newLines, undefined);
    this.syncP1IntelFromLines(newLines);

    // Sync active flags on intel (respecting Illusion disguise so Zoroark isn't leaked)
    const activeP2 = this.battle.p2.active[0];
    const p2PublicName = activeP2 ? (activeP2.illusion ? activeP2.illusion.species.name : activeP2.species.name) : undefined;
    for (const slot of this.p2IntelByName.values()) {
      slot.active = slot.species === p2PublicName && !slot.fainted;
      if (slot.active && activeP2) {
        slot.hpPercent = activeP2.maxhp > 0 ? (activeP2.hp / activeP2.maxhp) * 100 : 0;
        slot.status = (activeP2.status || null) as StatusId | null;
        slot.fainted = activeP2.fainted;
        slot.types = activeP2.illusion ? [...activeP2.illusion.types] : [...activeP2.types];
        const b: Partial<Record<BoostStat, number>> = {};
        for (const key of ['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion'] as BoostStat[]) {
          if (activeP2.boosts[key]) b[key] = activeP2.boosts[key];
        }
        slot.boosts = b;
        slot.volatiles = Object.keys(activeP2.volatiles || {});
      }
    }

    return events;
  }

  private syncP1IntelFromLines(rawLines: string[]) {
    for (const line of rawLines) {
      if (!line.startsWith('|')) continue;
      const parts = line.slice(1).split('|');
      const cmd = parts[0];
      if ((cmd === 'switch' || cmd === 'drag' || cmd === 'replace') && parts[1]?.startsWith('p1')) {
        const name = parts[1].split(': ')[1]?.trim();
        const spName = parts[2]?.split(',')[0]?.trim();
        const slot = this.p1IntelByName.get(spName) || this.p1IntelByName.get(name);
        if (slot) slot.revealed = true;
      } else if (cmd === 'move' && parts[1]?.startsWith('p1')) {
        const name = parts[1].split(': ')[1]?.trim();
        const moveName = parts[2];
        const mData = dex5.moves.get(moveName);
        for (const slot of this.p1IntelByName.values()) {
          if (slot.name === name || slot.species === name) {
            slot.revealed = true;
            if (mData.exists && !slot.revealedMoves.some((m) => m.id === mData.id)) {
              slot.revealedMoves.push({
                id: mData.id,
                name: mData.name,
                type: mData.type,
                category: mData.category,
                basePower: mData.basePower,
                ppUsed: 1,
                maxpp: (mData.pp || 10) * 1.6,
              });
            }
          }
        }
      } else if (cmd === '-ability' && parts[1]?.startsWith('p1')) {
        const name = parts[1].split(': ')[1]?.trim();
        const ab = parts[2]?.replace(/^ability:\s*/i, '');
        for (const slot of this.p1IntelByName.values()) {
          if (slot.name === name || slot.species === name) slot.knownAbility = ab;
        }
      } else if ((cmd === '-item' || cmd === '-enditem') && parts[1]?.startsWith('p1')) {
        const name = parts[1].split(': ')[1]?.trim();
        const item = parts[2]?.replace(/^item:\s*/i, '');
        for (const slot of this.p1IntelByName.values()) {
          if (slot.name === name || slot.species === name) {
            slot.knownItem = cmd === '-enditem' ? `${item} (used)` : item;
          }
        }
      }
    }

    const p1ActiveName = this.battle.p1.active[0]?.species.name;
    for (const slot of this.p1IntelByName.values()) {
      const realMon = this.battle.p1.pokemon.find((p) => p.species.name === slot.species);
      slot.active = slot.species === p1ActiveName && !slot.fainted;
      if (realMon) {
        slot.hpPercent = realMon.maxhp > 0 ? (realMon.hp / realMon.maxhp) * 100 : 0;
        slot.status = (realMon.status || null) as StatusId | null;
        slot.fainted = realMon.fainted;
        if (slot.active) {
          slot.types = [...realMon.types];
          const b: Partial<Record<BoostStat, number>> = {};
          for (const key of ['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion'] as BoostStat[]) {
            if (realMon.boosts[key]) b[key] = realMon.boosts[key];
          }
          slot.boosts = b;
          slot.volatiles = Object.keys(realMon.volatiles || {});
        }
      }
    }
  }

  public getPlayerTeam(): PokemonView[] {
    return buildPokemonViewList(this.battle.p1);
  }

  public getOpponentIntel(): OpponentIntelSlot[] {
    return Array.from(this.p2IntelByName.values()).sort((a, b) => a.slot - b.slot);
  }

  public getVisualSnapshot(): VisualStageState {
    const p1Act = this.battle.p1.active[0];
    const p2Act = this.battle.p2.active[0];

    const toVisual = (p: Battle['p1']['active'][0] | undefined, exactHP: boolean): VisualSidePokemon | null => {
      if (!p) return null;
      const disguised = !exactHP && p.illusion ? p.illusion : p;
      const sp = dex5.species.get(disguised.species.name);
      const hpPct = p.maxhp > 0 ? Math.max(0, Math.min(100, (p.hp / p.maxhp) * 100)) : 0;
      const boosts: Partial<Record<BoostStat, number>> = {};
      for (const key of ['atk', 'def', 'spa', 'spd', 'spe', 'accuracy', 'evasion'] as BoostStat[]) {
        if (p.boosts[key]) boosts[key] = p.boosts[key];
      }
      return {
        name: disguised.name,
        species: disguised.species.name,
        num: sp.num,
        level: disguised.level,
        gender: (disguised.gender || 'N') as 'M' | 'F' | 'N',
        shiny: disguised.set.shiny || false,
        types: [...disguised.types],
        hp: exactHP ? p.hp : Math.round(hpPct),
        maxhp: exactHP ? p.maxhp : 100,
        hpPercent: hpPct,
        status: (p.status || null) as StatusId | null,
        fainted: p.fainted,
        boosts,
        volatiles: Object.keys(p.volatiles || {}),
        substitute: Boolean(p.volatiles?.['substitute']),
      };
    };

    const intel = this.getOpponentIntel();

    return {
      turn: this.battle.turn,
      p1Active: toVisual(p1Act, true),
      p2Active: toVisual(p2Act, false),
      p1Party: this.battle.p1.pokemon.map((p) => ({
        species: p.species.name,
        fainted: p.fainted,
        status: (p.status || null) as StatusId | null,
        hpPercent: p.maxhp > 0 ? (p.hp / p.maxhp) * 100 : 0,
      })),
      p2Party: intel.map((slot) => ({
        species: slot.revealed ? slot.species : 'Unknown',
        fainted: slot.fainted,
        status: slot.status,
        hpPercent: slot.hpPercent,
        revealed: slot.revealed,
      })),
      p1Conditions: extractSideConditions(this.battle.p1),
      p2Conditions: extractSideConditions(this.battle.p2),
      field: extractFieldState(this.battle),
    };
  }

  private mapRequestMoves(activeReq: AnyObject | undefined, activeMon?: Battle['p1']['active'][0]): MoveInfo[] {
    return (activeReq?.moves || []).map((m: AnyObject) => {
      const mData = dex5.moves.get(m.id || m.move);
      const slot = activeMon?.moveSlots?.find((ms) => ms.id === m.id);
      const fallbackMax = slot?.maxpp ?? (mData.pp ? Math.floor(mData.pp * 1.6) : 1);
      // Locked moves (Outrage/Thrash/Petal Dance/Recharge) & Struggle omit `pp` in Showdown requests; keep >= 1 so UI/AI never locks
      const pp = m.pp !== undefined ? m.pp : (slot && slot.pp > 0 ? slot.pp : 1);
      const maxpp = m.maxpp !== undefined ? m.maxpp : fallbackMax;
      return {
        id: m.id as string,
        name: m.move as string,
        type: mData.exists ? mData.type : 'Normal',
        category: mData.exists ? mData.category : 'Physical',
        basePower: mData.exists ? mData.basePower : 0,
        accuracy: mData.exists ? mData.accuracy : 100,
        pp,
        maxpp,
        disabled: Boolean(m.disabled),
        priority: mData.exists ? mData.priority : 0,
        shortDesc: mData.shortDesc,
      };
    });
  }

  public getPlayerChoiceState(): ActiveChoiceState {
    const req = this.battle.p1.activeRequest as AnyObject | null;
    if (!req || req.wait || this.battle.ended) {
      return { requestType: 'wait', trapped: false, mustSwitch: false, moves: [], canSwitchSlots: [] };
    }
    if (req.teamPreview) {
      return {
        requestType: 'teampreview',
        trapped: false,
        mustSwitch: false,
        moves: [],
        canSwitchSlots: Array.from({ length: this.battle.p1.pokemon.length }, (_, i) => i + 1),
      };
    }
    if (req.forceSwitch) {
      const canSwitchSlots: number[] = [];
      (req.side?.pokemon || []).forEach((p: AnyObject, idx: number) => {
        const cond = parseCondition(p.condition);
        if (!p.active && !cond.fainted) canSwitchSlots.push(idx + 1);
      });
      return {
        requestType: 'switch',
        trapped: false,
        mustSwitch: true,
        moves: [],
        canSwitchSlots,
      };
    }

    const activeReq = req.active?.[0];
    const trapped = Boolean(activeReq?.trapped || activeReq?.maybeTrapped);
    const moves = this.mapRequestMoves(activeReq, this.battle.p1.active[0]);

    const canSwitchSlots: number[] = [];
    if (!trapped) {
      (req.side?.pokemon || []).forEach((p: AnyObject, idx: number) => {
        const cond = parseCondition(p.condition);
        if (!p.active && !cond.fainted) canSwitchSlots.push(idx + 1);
      });
    }

    return {
      requestType: 'move',
      trapped,
      mustSwitch: false,
      moves,
      canSwitchSlots,
    };
  }

  public getAIRequestPayload(includeFairSnapshot = false, includeMasterCheat = false): AIRequestPayload {
    const req = this.battle.p2.activeRequest as AnyObject | null;
    const aiTeam = buildPokemonViewList(this.battle.p2);
    const aiActive = aiTeam.find((p) => p.active) || null;
    const opponentIntel = Array.from(this.p1IntelByName.values()).sort((a, b) => a.slot - b.slot);
    const opponentActive = opponentIntel.find((s) => s.active) || null;
    const p1ActiveReal = this.battle.p1.active[0];
    if (opponentActive && p1ActiveReal && !p1ActiveReal.fainted) {
      opponentActive.volatiles = Object.keys(p1ActiveReal.volatiles || {});
      opponentActive.hpPercent =
        p1ActiveReal.maxhp > 0 ? (p1ActiveReal.hp / p1ActiveReal.maxhp) * 100 : 0;
      opponentActive.status = (p1ActiveReal.status || null) as StatusId | null;
    }

    let requestType: AIRequestPayload['requestType'] = 'wait';
    let trapped = false;
    let mustSwitch = false;
    let moves: MoveInfo[] = [];

    if (req && !req.wait && !this.battle.ended) {
      if (req.teamPreview) {
        requestType = 'teampreview';
      } else if (req.forceSwitch) {
        requestType = 'switch';
        mustSwitch = true;
      } else if (req.active?.[0]) {
        requestType = 'move';
        trapped = Boolean(req.active[0].trapped || req.active[0].maybeTrapped);
        moves = this.mapRequestMoves(req.active[0], this.battle.p2.active[0]);
      }
    }

    let fairLookaheadSnapshot: AnyObject | undefined;
    if (includeFairSnapshot && requestType !== 'wait' && requestType !== 'teampreview') {
      fairLookaheadSnapshot = this.buildFairLookaheadSnapshot();
    }

    let cheatLookaheadSnapshot: AnyObject | undefined;
    let cheatQueuedPlayerChoice: string | undefined;
    if (includeMasterCheat && requestType !== 'wait') {
      if (requestType !== 'teampreview') {
        cheatLookaheadSnapshot = this.battle.toJSON() as AnyObject;
      }
      const queued = this.battle.p1.getChoice?.();
      if (typeof queued === 'string' && queued.trim().length > 0) {
        cheatQueuedPlayerChoice = queued.trim();
      }
    }

    return {
      requestType,
      turn: this.battle.turn,
      trapped,
      mustSwitch,
      moves,
      aiTeam,
      aiActive,
      opponentActive,
      opponentIntel,
      aiSideConditions: extractSideConditions(this.battle.p2),
      opponentSideConditions: extractSideConditions(this.battle.p1),
      field: extractFieldState(this.battle),
      fairLookaheadSnapshot,
      cheatLookaheadSnapshot,
      cheatQueuedPlayerChoice,
      consecutiveAISwitches: this.consecutiveAISwitches,
      lastAISwitchedOutSpecies: this.lastAISwitchedOutSpecies,
    };
  }

  /**
   * Produces a serialized Battle JSON for MasterAI's 2-ply search while hiding
   * unrevealed P1 moves, items, abilities, and unrevealed bench Pokémon.
   */
  private buildFairLookaheadSnapshot(): AnyObject {
    const snap = this.battle.toJSON() as AnyObject;
    const p1Snap = snap.sides?.[0];
    if (p1Snap?.pokemon) {
      p1Snap.pokemon = p1Snap.pokemon.map((p: AnyObject) => {
        const spName = p.speciesState?.id || p.set?.species;
        const sp = dex5.species.get(spName);
        const intel =
          this.p1IntelByName.get(sp.name) ||
          Array.from(this.p1IntelByName.values()).find((s) => s.name === p.name);

        const clone = { ...p };
        if (!intel?.knownAbility) {
          clone.ability = 'pressure' as ID;
          clone.baseAbility = 'pressure' as ID;
        }
        if (!intel?.knownItem) {
          clone.item = '' as ID;
        }
        // Infer up to 2 plausible STAB moves for unrevealed slots so MasterAI plays around
        // standard Gen 5 coverage without ever reading unrevealed actual moves
        const revealedIds = new Set((intel?.revealedMoves || []).map((m) => m.id));
        if (Array.isArray(clone.moveSlots) && clone.moveSlots.length > 0) {
          const kept = clone.moveSlots.filter((ms: AnyObject) => revealedIds.has(ms.id));
          if (kept.length > 0) {
            clone.moveSlots = kept;
          } else {
            const preferPhys = (sp.baseStats?.atk ?? 80) >= (sp.baseStats?.spa ?? 80);
            const inferredStabs = sp.types.slice(0, 2).map((t) => inferPlausibleStabMove(t, preferPhys));
            clone.moveSlots = inferredStabs.map((m) => ({
              ...clone.moveSlots[0],
              id: m.id,
              move: m.name,
              pp: m.pp,
              maxpp: m.pp,
              disabled: false,
            }));
          }
          clone.baseMoveSlots = clone.moveSlots;
        }
        return clone;
      });
    }
    return snap;
  }

  public submitPlayerChoice(choice: string): boolean {
    return this.battle.choose('p1', choice);
  }

  public submitAIChoice(choice: string): boolean {
    const req = this.battle.p2.activeRequest as AnyObject | null;
    const trimmed = choice.trim();
    const isVoluntarySwitch =
      Boolean(req && !req.forceSwitch && !req.teamPreview) && trimmed.startsWith('switch ');
    const prevActiveSpecies = this.battle.p2.active[0]?.species.name ?? null;

    const ok = this.battle.choose('p2', choice);
    if (ok) {
      if (isVoluntarySwitch) {
        this.consecutiveAISwitches += 1;
        this.lastAISwitchedOutSpecies = prevActiveSpecies;
      } else if (trimmed.startsWith('move ')) {
        this.consecutiveAISwitches = 0;
        this.lastAISwitchedOutSpecies = null;
      } else if (req?.forceSwitch) {
        this.consecutiveAISwitches = 0;
      }
    }
    if (!ok && this.needsAIInput()) {
      this.battle.p2.autoChoose();
      if (this.battle.allChoicesDone()) {
        this.battle.commitChoices();
      }
      return true;
    }
    return ok;
  }

  public isEnded(): boolean {
    return this.battle.ended;
  }

  public needsPlayerInput(): boolean {
    if (this.battle.ended) return false;
    const req = this.battle.p1.activeRequest as AnyObject | null;
    return Boolean(req && !req.wait);
  }

  public needsAIInput(): boolean {
    if (this.battle.ended) return false;
    const req = this.battle.p2.activeRequest as AnyObject | null;
    return Boolean(req && !req.wait);
  }

  public getRawLogText(): string {
    return this.battle.log.join('\n');
  }
}
