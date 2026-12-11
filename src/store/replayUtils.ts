import type {
  AnimationEvent,
  BattleLogEntry,
  LogTone,
  OpponentIntelSlot,
  PokemonView,
  VisualStageState,
} from '../types/battle';

export type ReplaySpeedMultiplier = 0.5 | 1 | 2;

export interface ReplayTurnMarker {
  turn: number;
  eventIndex: number;
}

export function cloneVisual(v: VisualStageState): VisualStageState {
  return {
    turn: v.turn,
    p1Active: v.p1Active
      ? {
          ...v.p1Active,
          boosts: { ...v.p1Active.boosts },
          volatiles: [...v.p1Active.volatiles],
          types: [...v.p1Active.types],
        }
      : null,
    p2Active: v.p2Active
      ? {
          ...v.p2Active,
          boosts: { ...v.p2Active.boosts },
          volatiles: [...v.p2Active.volatiles],
          types: [...v.p2Active.types],
        }
      : null,
    p1Party: v.p1Party.map((p) => ({ ...p })),
    p2Party: v.p2Party.map((p) => ({ ...p })),
    p1Conditions: { ...v.p1Conditions },
    p2Conditions: { ...v.p2Conditions },
    field: { ...v.field },
  };
}

export function buildInitialReplayVisual(
  p1Team: PokemonView[],
  opponentIntel: OpponentIntelSlot[],
  teamPreviewEnabled: boolean
): VisualStageState {
  return {
    turn: 0,
    p1Active: null,
    p2Active: null,
    p1Party: p1Team.map((p) => ({
      species: p.species,
      fainted: false,
      status: null,
      hpPercent: 100,
    })),
    p2Party: opponentIntel.map((o) => ({
      species: o.species,
      fainted: false,
      status: null,
      hpPercent: 100,
      revealed: teamPreviewEnabled,
    })),
    p1Conditions: {
      stealthRock: false,
      spikes: 0,
      toxicSpikes: 0,
      reflect: 0,
      lightScreen: 0,
      tailwind: 0,
      safeguard: 0,
      mist: 0,
    },
    p2Conditions: {
      stealthRock: false,
      spikes: 0,
      toxicSpikes: 0,
      reflect: 0,
      lightScreen: 0,
      tailwind: 0,
      safeguard: 0,
      mist: 0,
    },
    field: {
      weather: null,
      trickRoom: false,
      gravity: false,
    },
  };
}

function findPartyIndex(
  party: Array<{ species: string; revealed?: boolean }>,
  species: string,
  preferUnrevealedFallback = false
): number {
  const exact = party.findIndex((p) => p.species === species);
  if (exact >= 0) return exact;

  const lower = species.toLowerCase();
  const base = lower.split('-')[0];
  const ci = party.findIndex((p) => {
    const pLower = p.species.toLowerCase();
    return pLower === lower || pLower.split('-')[0] === base;
  });
  if (ci >= 0) return ci;

  if (preferUnrevealedFallback) {
    const firstUnrevealed = party.findIndex((p) => p.revealed === false);
    if (firstUnrevealed >= 0) return firstUnrevealed;
  }

  return -1;
}

export function applyEventToVisual(state: VisualStageState, ev: AnimationEvent): VisualStageState {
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
      if (ev.side === 'p1') {
        next.p1Active = targetActive;
        const idx = findPartyIndex(next.p1Party, ev.species);
        if (idx >= 0) {
          next.p1Party[idx] = {
            ...next.p1Party[idx],
            hpPercent: ev.hpPercent,
            status: ev.status,
            fainted: ev.hp <= 0,
          };
        }
      } else {
        next.p2Active = targetActive;
        const idx = findPartyIndex(next.p2Party, ev.species, true);
        if (idx >= 0) {
          next.p2Party[idx] = {
            ...next.p2Party[idx],
            species: ev.species,
            revealed: true,
            hpPercent: ev.hpPercent,
            status: ev.status,
            fainted: ev.hp <= 0,
          };
        }
      }
      break;
    }

    case 'FORM_CHANGE': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) {
        const prevSpecies = target.species;
        target.species = ev.species;
        target.num = ev.num;
        target.types = ev.types;
        if (ev.side === 'p1') {
          const idx = findPartyIndex(next.p1Party, prevSpecies);
          if (idx >= 0) next.p1Party[idx].species = ev.species;
        } else {
          const idx = findPartyIndex(next.p2Party, prevSpecies);
          if (idx >= 0) next.p2Party[idx].species = ev.species;
        }
      }
      break;
    }

    case 'DAMAGE':
    case 'HEAL': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) {
        target.hp = ev.hp;
        target.maxhp = ev.maxhp;
        target.hpPercent = ev.hpPercent;
        if (ev.side === 'p1') {
          const idx = findPartyIndex(next.p1Party, target.species);
          if (idx >= 0) next.p1Party[idx].hpPercent = ev.hpPercent;
        } else {
          const idx = findPartyIndex(next.p2Party, target.species);
          if (idx >= 0) next.p2Party[idx].hpPercent = ev.hpPercent;
        }
      }
      break;
    }

    case 'STATUS': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) {
        target.status = ev.status;
        if (ev.side === 'p1') {
          const idx = findPartyIndex(next.p1Party, target.species);
          if (idx >= 0) next.p1Party[idx].status = ev.status;
        } else {
          const idx = findPartyIndex(next.p2Party, target.species);
          if (idx >= 0) next.p2Party[idx].status = ev.status;
        }
      }
      break;
    }

    case 'CURE_STATUS': {
      const target = ev.side === 'p1' ? next.p1Active : next.p2Active;
      if (target) {
        target.status = null;
        if (ev.side === 'p1') {
          const idx = findPartyIndex(next.p1Party, target.species);
          if (idx >= 0) next.p1Party[idx].status = null;
        } else {
          const idx = findPartyIndex(next.p2Party, target.species);
          if (idx >= 0) next.p2Party[idx].status = null;
        }
      }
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
        if (ev.side === 'p1') {
          const idx = findPartyIndex(next.p1Party, target.species);
          if (idx >= 0) {
            next.p1Party[idx].hpPercent = 0;
            next.p1Party[idx].fainted = true;
            next.p1Party[idx].status = null;
          }
        } else {
          const idx = findPartyIndex(next.p2Party, target.species);
          if (idx >= 0) {
            next.p2Party[idx].hpPercent = 0;
            next.p2Party[idx].fainted = true;
            next.p2Party[idx].status = null;
          }
        }
      }
      break;
    }

    default:
      break;
  }
  return next;
}

export function getEventLogEntry(ev: AnimationEvent): { text: string; tone: LogTone } | null {
  switch (ev.type) {
    case 'TURN':
      return { text: `Turn ${ev.turn}`, tone: 'turn' };
    case 'SWITCH':
      return { text: ev.text, tone: 'info' };
    case 'MOVE':
      return { text: ev.text, tone: 'move' };
    case 'DAMAGE':
      return ev.text ? { text: ev.text, tone: 'info' } : null;
    case 'HEAL':
      return ev.text ? { text: ev.text, tone: 'heal' } : null;
    case 'STATUS':
      return { text: ev.text, tone: 'status' };
    case 'CURE_STATUS':
      return { text: ev.text, tone: 'heal' };
    case 'BOOST':
      return { text: ev.text, tone: ev.isUnboost ? 'warning' : 'effective' };
    case 'CLEAR_BOOSTS':
    case 'FORM_CHANGE':
    case 'SIDE_CONDITION':
    case 'FIELD_EFFECT':
    case 'VOLATILE':
    case 'ABILITY':
    case 'ITEM':
      return { text: ev.text, tone: 'info' };
    case 'WEATHER':
      return { text: ev.text, tone: 'info' };
    case 'FAINT':
      return { text: ev.text, tone: 'warning' };
    case 'MESSAGE':
      return { text: ev.text, tone: ev.tone };
    case 'WIN':
      return { text: ev.text, tone: 'win' };
    default:
      return null;
  }
}

export function computeReplayTurnMarkers(events: AnimationEvent[]): ReplayTurnMarker[] {
  const markers: ReplayTurnMarker[] = [{ turn: 0, eventIndex: 0 }];
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.type === 'TURN') {
      markers.push({ turn: ev.turn, eventIndex: i });
    }
  }
  return markers;
}

export function reconstructReplayStateAt(
  initialVisual: VisualStageState,
  events: AnimationEvent[],
  targetIndex: number
): { visualState: VisualStageState; battleLog: BattleLogEntry[]; caption: string } {
  const clamped = Math.max(0, Math.min(events.length, Math.floor(targetIndex)));
  let visual = cloneVisual(initialVisual);
  const battleLog: BattleLogEntry[] = [];
  let caption = 'Battle Replay — Start';

  for (let i = 0; i < clamped; i++) {
    const ev = events[i];
    visual = applyEventToVisual(visual, ev);
    const entry = getEventLogEntry(ev);
    if (entry && entry.text) {
      battleLog.push({
        id: `replay-log-${i}`,
        turn: visual.turn,
        text: entry.text,
        tone: entry.tone,
      });
      if (ev.type !== 'WEATHER' || !ev.upkeep) {
        caption = entry.text;
      }
    }
  }

  return { visualState: visual, battleLog, caption };
}
