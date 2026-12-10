import type { AnimationEvent, BoostStat, OpponentIntelSlot, StatusId, WeatherId } from '../types/battle';
import { dex5 } from './Gen5Data';

function parseSide(ident: string): 'p1' | 'p2' {
  return ident.startsWith('p2') ? 'p2' : 'p1';
}

function parseNameFromIdent(ident: string): string {
  const idx = ident.indexOf(': ');
  return idx >= 0 ? ident.slice(idx + 2).trim() : ident.trim();
}

function parseDetails(details: string): {
  species: string;
  num: number;
  level: number;
  gender: 'M' | 'F' | 'N';
  shiny: boolean;
  types: string[];
} {
  const parts = details.split(',').map((s) => s.trim());
  const speciesName = parts[0] || 'Missingno';
  const sp = dex5.species.get(speciesName);
  let level = 100;
  let gender: 'M' | 'F' | 'N' = 'N';
  let shiny = false;

  for (let i = 1; i < parts.length; i++) {
    const p = parts[i];
    if (p.startsWith('L')) {
      level = parseInt(p.slice(1), 10) || 100;
    } else if (p === 'M' || p === 'F') {
      gender = p;
    } else if (p === 'shiny') {
      shiny = true;
    }
  }

  return {
    species: sp.exists ? sp.name : speciesName,
    num: sp.exists ? sp.num : 0,
    level,
    gender,
    shiny,
    types: sp.exists ? [...sp.types] : ['Normal'],
  };
}

function parseHPStatus(hpStatusStr: string): {
  hp: number;
  maxhp: number;
  hpPercent: number;
  status: StatusId | null;
  fainted: boolean;
} {
  const parts = hpStatusStr.trim().split(/\s+/);
  const hpPart = parts[0] || '0/100';
  const statusPart = (parts[1] || null) as StatusId | null;

  if (hpPart === '0' || hpPart.startsWith('0/')) {
    return { hp: 0, maxhp: 100, hpPercent: 0, status: null, fainted: true };
  }

  const [curStr, maxStr] = hpPart.split('/');
  const cur = parseFloat(curStr) || 0;
  const max = parseFloat(maxStr) || 100;
  const hpPercent = max > 0 ? Math.max(0, Math.min(100, (cur / max) * 100)) : 0;

  return {
    hp: Math.round(cur),
    maxhp: Math.round(max),
    hpPercent,
    status: statusPart === ('fnt' as unknown) ? null : statusPart,
    fainted: hpPercent <= 0,
  };
}

const STAT_LABELS: Record<string, string> = {
  atk: 'Attack',
  def: 'Defense',
  spa: 'Sp. Atk',
  spd: 'Sp. Def',
  spe: 'Speed',
  accuracy: 'Accuracy',
  evasion: 'Evasiveness',
};

const WEATHER_LABELS: Record<string, string> = {
  RainDance: 'Rain',
  SunnyDay: 'Harsh Sunlight',
  Sandstorm: 'Sandstorm',
  Hail: 'Hail',
};

const STATUS_LABELS: Record<string, string> = {
  brn: 'burned',
  par: 'paralyzed',
  psn: 'poisoned',
  tox: 'badly poisoned',
  slp: 'put to sleep',
  frz: 'frozen solid',
};

function cleanEffectName(raw: string): string {
  return raw
    .replace(/^move:\s*/i, '')
    .replace(/^ability:\s*/i, '')
    .replace(/^item:\s*/i, '')
    .trim();
}

/**
 * Resolves Showdown's `|split|p1` and `|split|p2` lines so that `p1` sees exact HP
 * for their own Pokémon and percentage HP for `p2` (never leaking AI exact HP).
 */
export function filterProtocolForPlayer(rawLines: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (line.startsWith('|split|p1')) {
      if (i + 1 < rawLines.length) out.push(rawLines[i + 1]);
      i += 2; // skip secret line + shared line
    } else if (line.startsWith('|split|p2')) {
      if (i + 2 < rawLines.length) out.push(rawLines[i + 2]);
      i += 2; // skip p2 secret line, take shared line
    } else {
      out.push(line);
    }
  }
  return out;
}

export interface IntelTracker {
  p2RevealedSpecies: Map<string, OpponentIntelSlot>;
}

/**
 * Converts a slice of Showdown protocol lines into ordered AnimationEvents
 * and updates opponent intel when new Pokémon/moves/abilities/items are revealed.
 */
export function parseProtocolLines(
  rawLines: string[],
  onRevealOpponent?: (info: {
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
  }) => void
): AnimationEvent[] {
  const lines = filterProtocolForPlayer(rawLines);
  const events: AnimationEvent[] = [];

  let pendingEffectiveness: 'super' | 'resisted' | 'immune' | undefined;
  let pendingCrit = false;

  const sidePrefix = (side: 'p1' | 'p2') => (side === 'p1' ? '' : "Foe's ");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || !line.startsWith('|')) continue;
    const parts = line.slice(1).split('|');
    const cmd = parts[0];

    switch (cmd) {
      case 'turn': {
        const turnNum = parseInt(parts[1], 10) || 1;
        events.push({ type: 'TURN', turn: turnNum });
        break;
      }

      case 'switch':
      case 'drag':
      case 'replace': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const details = parseDetails(parts[2] || name);
        const hpInfo = parseHPStatus(parts[3] || '100/100');
        const isDrag = cmd === 'drag';
        const text =
          cmd === 'replace'
            ? `${sidePrefix(side)}${name}'s Illusion wore off!`
            : isDrag
              ? `${sidePrefix(side)}${details.species} was dragged out!`
              : side === 'p1'
                ? `Go! ${name}!`
                : `Foe sent out ${details.species}!`;

        if (side === 'p2' && onRevealOpponent) {
          onRevealOpponent({
            species: details.species,
            name,
            num: details.num,
            level: details.level,
            gender: details.gender,
            shiny: details.shiny,
            types: details.types,
            hpPercent: hpInfo.hpPercent,
            status: hpInfo.status,
            fainted: hpInfo.fainted,
          });
        }

        events.push({
          type: 'SWITCH',
          side,
          name,
          species: details.species,
          num: details.num,
          level: details.level,
          gender: details.gender,
          shiny: details.shiny,
          types: details.types,
          hp: hpInfo.hp,
          maxhp: hpInfo.maxhp,
          hpPercent: hpInfo.hpPercent,
          status: hpInfo.status,
          isDrag,
          text,
        });
        break;
      }

      case 'detailschange':
      case '-formechange': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const details = parseDetails(parts[2] || name);
        events.push({
          type: 'FORM_CHANGE',
          side,
          species: details.species,
          num: details.num,
          types: details.types,
          text: `${sidePrefix(side)}${name} transformed into ${details.species}!`,
        });
        break;
      }

      case 'move': {
        pendingEffectiveness = undefined;
        pendingCrit = false;
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const moveName = parts[2] || 'Attack';
        const targetIdent = parts[3] || '';
        const targetSide = targetIdent ? parseSide(targetIdent) : side === 'p1' ? 'p2' : 'p1';
        const moveData = dex5.moves.get(moveName);

        if (side === 'p2' && onRevealOpponent) {
          onRevealOpponent({
            species: name,
            name,
            num: 0,
            level: 0,
            gender: 'N',
            shiny: false,
            types: [],
            hpPercent: -1,
            status: null,
            fainted: false,
            moveUsed: moveData.exists ? moveData.name : moveName,
          });
        }

        events.push({
          type: 'MOVE',
          side,
          moveName: moveData.exists ? moveData.name : moveName,
          moveId: moveData.id,
          moveType: moveData.exists ? moveData.type : 'Normal',
          category: moveData.exists ? moveData.category : 'Physical',
          targetSide,
          text: `${sidePrefix(side)}${name} used ${moveData.exists ? moveData.name : moveName}!`,
        });
        break;
      }

      case '-crit': {
        pendingCrit = true;
        events.push({
          type: 'MESSAGE',
          text: 'A critical hit!',
          tone: 'crit',
        });
        break;
      }

      case '-supereffective': {
        pendingEffectiveness = 'super';
        events.push({
          type: 'MESSAGE',
          text: "It's super effective!",
          tone: 'effective',
        });
        break;
      }

      case '-resisted': {
        pendingEffectiveness = 'resisted';
        events.push({
          type: 'MESSAGE',
          text: "It's not very effective...",
          tone: 'resisted',
        });
        break;
      }

      case '-immune': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        pendingEffectiveness = 'immune';
        events.push({
          type: 'MESSAGE',
          text: `It doesn't affect ${sidePrefix(side)}${name}...`,
          tone: 'immune',
        });
        break;
      }

      case '-miss': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        events.push({
          type: 'MESSAGE',
          text: `${sidePrefix(side)}${name}'s attack missed!`,
          tone: 'warning',
        });
        break;
      }

      case '-fail': {
        events.push({
          type: 'MESSAGE',
          text: 'But it failed!',
          tone: 'warning',
        });
        break;
      }

      case '-damage': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const hpInfo = parseHPStatus(parts[2] || '0/100');
        const fromRaw = parts.find((p) => p.startsWith('[from] '));
        const cause = fromRaw ? cleanEffectName(fromRaw.slice(7)) : undefined;

        if (side === 'p2' && onRevealOpponent) {
          onRevealOpponent({
            species: name,
            name,
            num: 0,
            level: 0,
            gender: 'N',
            shiny: false,
            types: [],
            hpPercent: hpInfo.hpPercent,
            status: hpInfo.status,
            fainted: hpInfo.fainted,
          });
        }

        const text = cause ? `${sidePrefix(side)}${name} was hurt by ${cause}!` : undefined;
        events.push({
          type: 'DAMAGE',
          side,
          hp: hpInfo.hp,
          maxhp: hpInfo.maxhp,
          hpPercent: hpInfo.hpPercent,
          cause,
          isCrit: pendingCrit,
          effectiveness: pendingEffectiveness,
          text,
        });
        pendingCrit = false;
        pendingEffectiveness = undefined;
        break;
      }

      case '-heal': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const hpInfo = parseHPStatus(parts[2] || '100/100');
        const fromRaw = parts.find((p) => p.startsWith('[from] '));
        const cause = fromRaw ? cleanEffectName(fromRaw.slice(7)) : undefined;

        if (side === 'p2' && onRevealOpponent) {
          onRevealOpponent({
            species: name,
            name,
            num: 0,
            level: 0,
            gender: 'N',
            shiny: false,
            types: [],
            hpPercent: hpInfo.hpPercent,
            status: hpInfo.status,
            fainted: hpInfo.fainted,
            item: fromRaw?.includes('item:') ? cause : undefined,
          });
        }

        events.push({
          type: 'HEAL',
          side,
          hp: hpInfo.hp,
          maxhp: hpInfo.maxhp,
          hpPercent: hpInfo.hpPercent,
          cause,
          text: cause
            ? `${sidePrefix(side)}${name} restored HP with ${cause}!`
            : `${sidePrefix(side)}${name} regained health!`,
        });
        break;
      }

      case '-status': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const status = parts[2] as StatusId;
        const fromRaw = parts.find((p) => p.startsWith('[from] '));
        const cause = fromRaw ? cleanEffectName(fromRaw.slice(7)) : '';

        if (side === 'p2' && onRevealOpponent && fromRaw?.includes('item:')) {
          onRevealOpponent({
            species: name,
            name,
            num: 0,
            level: 0,
            gender: 'N',
            shiny: false,
            types: [],
            hpPercent: -1,
            status,
            fainted: false,
            item: cause,
          });
        }

        events.push({
          type: 'STATUS',
          side,
          status,
          text: `${sidePrefix(side)}${name} was ${STATUS_LABELS[status] || status}${cause ? ` by ${cause}` : ''}!`,
        });
        break;
      }

      case '-curestatus': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const status = (parts[2] || null) as StatusId | null;
        events.push({
          type: 'CURE_STATUS',
          side,
          status,
          text: `${sidePrefix(side)}${name} was cured of its status!`,
        });
        break;
      }

      case '-boost':
      case '-unboost': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const stat = parts[2] as BoostStat;
        const amount = parseInt(parts[3], 10) || 1;
        const isUnboost = cmd === '-unboost';
        const adverb = amount >= 3 ? 'drastically ' : amount === 2 ? 'sharply ' : '';
        const dir = isUnboost ? 'fell' : 'rose';
        events.push({
          type: 'BOOST',
          side,
          stat,
          amount: isUnboost ? -amount : amount,
          isUnboost,
          text: `${sidePrefix(side)}${name}'s ${STAT_LABELS[stat] || stat} ${adverb}${dir}!`,
        });
        break;
      }

      case '-setboost': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const stat = parts[2] as BoostStat;
        const amount = parseInt(parts[3], 10) || 6;
        events.push({
          type: 'BOOST',
          side,
          stat,
          amount,
          isUnboost: false,
          text: `${sidePrefix(side)}${name} maximized its ${STAT_LABELS[stat] || stat}!`,
        });
        break;
      }

      case '-clearallboost':
      case '-clearboost':
      case '-clearnegativeboost': {
        const ident = parts[1] || '';
        const side = ident ? parseSide(ident) : 'p1';
        events.push({
          type: 'CLEAR_BOOSTS',
          side,
          text:
            cmd === '-clearallboost'
              ? 'All stat changes were eliminated!'
              : `${sidePrefix(side)}${parseNameFromIdent(ident)}'s stat changes were reset!`,
        });
        break;
      }

      case '-weather': {
        const weatherRaw = parts[1] || 'none';
        const upkeep = parts.includes('[upkeep]');
        const weather = weatherRaw === 'none' ? null : (weatherRaw as WeatherId);
        let text = '';
        if (!weather) {
          text = 'The weather cleared.';
        } else if (upkeep) {
          text = `The ${WEATHER_LABELS[weather] || weather} continues.`;
        } else {
          text =
            weather === 'RainDance'
              ? 'It started to rain!'
              : weather === 'SunnyDay'
                ? 'The sunlight turned harsh!'
                : weather === 'Sandstorm'
                  ? 'A sandstorm kicked up!'
                  : 'It started to hail!';
        }
        events.push({ type: 'WEATHER', weather, upkeep, text });
        break;
      }

      case '-sidestart':
      case '-sideend': {
        const side = parseSide(parts[1] || 'p1');
        const effect = cleanEffectName(parts[2] || '');
        const ended = cmd === '-sideend';
        const sideLabel = side === 'p1' ? 'your team' : "the opposing team";
        events.push({
          type: 'SIDE_CONDITION',
          side,
          effect,
          ended,
          text: ended
            ? `${effect} wore off on ${sideLabel}'s side!`
            : `${effect} was set on ${sideLabel}'s side!`,
        });
        break;
      }

      case '-fieldstart':
      case '-fieldend': {
        const effect = cleanEffectName(parts[1] || '');
        const ended = cmd === '-fieldend';
        events.push({
          type: 'FIELD_EFFECT',
          effect,
          ended,
          text: ended ? `${effect} returned to normal!` : `${effect} warped the battlefield!`,
        });
        break;
      }

      case '-start':
      case '-end': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const effect = cleanEffectName(parts[2] || '');
        const ended = cmd === '-end';
        events.push({
          type: 'VOLATILE',
          side,
          effect,
          ended,
          text: ended
            ? `${sidePrefix(side)}${name}'s ${effect} ended!`
            : `${sidePrefix(side)}${name} gained ${effect}!`,
        });
        break;
      }

      case '-ability': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const ability = cleanEffectName(parts[2] || '');
        if (side === 'p2' && onRevealOpponent) {
          onRevealOpponent({
            species: name,
            name,
            num: 0,
            level: 0,
            gender: 'N',
            shiny: false,
            types: [],
            hpPercent: -1,
            status: null,
            fainted: false,
            ability,
          });
        }
        events.push({
          type: 'ABILITY',
          side,
          ability,
          text: `[${sidePrefix(side)}${name}'s ${ability}]`,
        });
        break;
      }

      case '-item':
      case '-enditem': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const item = cleanEffectName(parts[2] || '');
        const ended = cmd === '-enditem';
        if (side === 'p2' && onRevealOpponent) {
          onRevealOpponent({
            species: name,
            name,
            num: 0,
            level: 0,
            gender: 'N',
            shiny: false,
            types: [],
            hpPercent: -1,
            status: null,
            fainted: false,
            item,
            itemRemoved: ended,
          });
        }
        events.push({
          type: 'ITEM',
          side,
          item,
          ended,
          text: ended
            ? `${sidePrefix(side)}${name} used up its ${item}!`
            : `${sidePrefix(side)}${name}'s ${item} activated!`,
        });
        break;
      }

      case '-activate': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const effect = cleanEffectName(parts[2] || '');
        events.push({
          type: 'MESSAGE',
          text: `${sidePrefix(side)}${name}'s ${effect} activated!`,
          tone: 'info',
        });
        break;
      }

      case 'cant': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const reason = cleanEffectName(parts[2] || '');
        events.push({
          type: 'MESSAGE',
          text: `${sidePrefix(side)}${name} can't move (${reason})!`,
          tone: 'warning',
        });
        break;
      }

      case 'faint': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        if (side === 'p2' && onRevealOpponent) {
          onRevealOpponent({
            species: name,
            name,
            num: 0,
            level: 0,
            gender: 'N',
            shiny: false,
            types: [],
            hpPercent: 0,
            status: null,
            fainted: true,
          });
        }
        events.push({
          type: 'FAINT',
          side,
          name,
          text: `${sidePrefix(side)}${name} fainted!`,
        });
        break;
      }

      case 'win': {
        const winnerName = parts[1] || '';
        const winner = winnerName === 'You' || winnerName === 'Player' ? 'p1' : 'p2';
        events.push({
          type: 'WIN',
          winner,
          text: winner === 'p1' ? 'You won the battle!' : `${winnerName} won the battle!`,
        });
        break;
      }

      case 'tie': {
        events.push({
          type: 'WIN',
          winner: 'tie',
          text: 'The battle ended in a tie!',
        });
        break;
      }

      case '-hitcount': {
        const count = parts[2] || '2';
        events.push({
          type: 'MESSAGE',
          text: `Hit ${count} time(s)!`,
          tone: 'info',
        });
        break;
      }

      case '-prepare': {
        const ident = parts[1] || '';
        const side = parseSide(ident);
        const name = parseNameFromIdent(ident);
        const moveName = parts[2] || '';
        events.push({
          type: 'MESSAGE',
          text: `${sidePrefix(side)}${name} is charging up ${moveName}!`,
          tone: 'info',
        });
        break;
      }

      default:
        break;
    }
  }

  return events;
}
