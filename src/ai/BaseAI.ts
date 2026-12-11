import type { AIRequestPayload } from '../engine/BattleSession';
import { estimateEffectiveSpeed, estimateGen5Damage, type CalcPokemonInput } from '../engine/DamageCalc';
import { dex5, getTypeEffectiveness } from '../engine/Gen5Data';
import type { MoveInfo, OpponentIntelSlot, PokemonView } from '../types/battle';

export function toCalcFromPokemonView(p: PokemonView): CalcPokemonInput {
  return {
    species: p.species,
    level: p.level,
    types: p.types,
    hp: p.hp,
    maxhp: p.maxhp,
    stats: p.stats,
    boosts: p.boosts,
    status: p.status,
    ability: p.ability,
    item: p.item,
  };
}

export function estimateOpponentStats(slot: OpponentIntelSlot): {
  hp: number;
  maxhp: number;
  stats: { atk: number; def: number; spa: number; spd: number; spe: number };
} {
  const sp = dex5.species.get(slot.species);
  const lv = slot.level || 80;
  const calc = (base: number, isHP: boolean) => {
    if (isHP) {
      if (base === 1) return 1;
      return Math.floor(((2 * base + 31 + 21) * lv) / 100) + lv + 10;
    }
    return Math.floor(((2 * base + 31 + 21) * lv) / 100) + 5;
  };
  const maxhp = sp.exists ? calc(sp.baseStats.hp, true) : 250;
  const hp = Math.max(1, Math.round((slot.hpPercent / 100) * maxhp));
  return {
    hp,
    maxhp,
    stats: {
      atk: sp.exists ? calc(sp.baseStats.atk, false) : 160,
      def: sp.exists ? calc(sp.baseStats.def, false) : 160,
      spa: sp.exists ? calc(sp.baseStats.spa, false) : 160,
      spd: sp.exists ? calc(sp.baseStats.spd, false) : 160,
      spe: sp.exists ? calc(sp.baseStats.spe, false) : 160,
    },
  };
}

export function toCalcFromOpponentIntel(slot: OpponentIntelSlot): CalcPokemonInput {
  const est = estimateOpponentStats(slot);
  return {
    species: slot.species,
    level: slot.level,
    types: slot.types,
    hp: est.hp,
    maxhp: est.maxhp,
    stats: est.stats,
    boosts: slot.boosts,
    status: slot.status,
    ability: slot.knownAbility,
    item: slot.knownItem,
  };
}

export function getLegalMoveIndices(moves: MoveInfo[]): number[] {
  const indices: number[] = [];
  moves.forEach((m, i) => {
    if (!m.disabled && m.pp > 0) indices.push(i + 1);
  });
  return indices.length > 0 ? indices : [1];
}

export function getLegalSwitchSlots(team: PokemonView[]): number[] {
  return team.filter((p) => !p.active && !p.fainted).map((p) => p.slot);
}

/**
 * Estimates Stealth Rock entry damage % on a switching Pokémon in Gen 5.
 */
export function estimateHazardEntryDamagePct(
  mon: PokemonView,
  stealthRock: boolean,
  spikes: number
): number {
  const abId = dex5.abilities.get(mon.ability).id;
  if (abId === 'magicguard') return 0;

  let pct = 0;
  if (stealthRock) {
    const eff = getTypeEffectiveness('Rock', mon.types);
    pct += 12.5 * eff;
  }
  const grounded = !mon.types.includes('Flying') && abId !== 'levitate';
  if (grounded && spikes > 0) {
    pct += spikes === 1 ? 12.5 : spikes === 2 ? 16.67 : 25;
  }
  return pct;
}

const SUB_BLOCKED_MOVES = new Set([
  'toxic',
  'willowisp',
  'thunderwave',
  'glare',
  'stunspore',
  'spore',
  'sleeppowder',
  'hypnosis',
  'yawn',
  'darkvoid',
  'lovelykiss',
  'sing',
  'grasswhistle',
  'poisonpowder',
  'poisongas',
  'leechseed',
  'trick',
  'switcheroo',
  'swagger',
  'flatter',
  'confuseray',
  'supersonic',
  'sweetkiss',
  'attract',
  'painsplit',
  'charm',
  'featherdance',
  'screech',
  'metalsound',
  'tickle',
  'captivate',
  'memento',
  'gastroacid',
  'worryseed',
  'simplebeam',
  'entrainment',
  'nightmare',
  'embargo',
  'healblock',
]);

const MULTI_HIT_MOVES = new Set([
  'rockblast',
  'iciclespear',
  'bulletseed',
  'bonemerang',
  'dualchop',
  'doublehit',
  'geargrind',
  'tailslap',
  'pinmissile',
  'armthrust',
  'furyattack',
  'spikecannon',
  'triplekick',
  'doublekick',
  'twineedle',
  'bonerush',
  'watershuriken',
]);

/**
 * In Gen 5, single-target status, Leech Seed, Trick/Switcheroo, Pain Split,
 * confusion, and targeted stat drops fail against an active Substitute.
 * (Moves like Roar, Whirlwind, Haze, Perish Song, Encore, and Taunt bypass Sub in Gen 5.)
 */
export function isBlockedBySubstituteGen5(moveId: string): boolean {
  return SUB_BLOCKED_MOVES.has(moveId);
}

export function isMultiHitMove(moveId: string): boolean {
  return MULTI_HIT_MOVES.has(moveId);
}

/**
 * Checks whether a targeted status move is guaranteed to fail or backfire
 * against the opponent's known ability or typing in Gen 5.
 */
export function isStatusBlockedByAbilityOrType(moveId: string, opp: OpponentIntelSlot): boolean {
  const abId = opp.knownAbility ? dex5.abilities.get(opp.knownAbility).id : '';

  if (abId === 'magicbounce') {
    const m = dex5.moves.get(moveId);
    if (m.exists && m.category === 'Status' && m.flags?.reflectable) {
      return true;
    }
  }

  if (moveId === 'toxic' || moveId === 'poisonpowder' || moveId === 'poisongas') {
    if (opp.types.includes('Steel') || opp.types.includes('Poison') || abId === 'immunity') {
      return true;
    }
  }
  if (moveId === 'willowisp') {
    if (opp.types.includes('Fire') || abId === 'waterveil' || abId === 'flashfire') {
      return true;
    }
  }
  if (moveId === 'thunderwave') {
    if (
      opp.types.includes('Ground') ||
      abId === 'limber' ||
      abId === 'voltabsorb' ||
      abId === 'motordrive' ||
      abId === 'lightningrod'
    ) {
      return true;
    }
  }
  if (moveId === 'glare' || moveId === 'stunspore') {
    if (abId === 'limber') return true;
  }
  if (
    moveId === 'spore' ||
    moveId === 'sleeppowder' ||
    moveId === 'hypnosis' ||
    moveId === 'yawn' ||
    moveId === 'darkvoid' ||
    moveId === 'lovelykiss' ||
    moveId === 'sing' ||
    moveId === 'grasswhistle'
  ) {
    if (abId === 'insomnia' || abId === 'vitalspirit') return true;
    if ((moveId === 'spore' || moveId === 'sleeppowder' || moveId === 'grasswhistle') && abId === 'sapsipper') {
      return true;
    }
  }
  if (moveId === 'leechseed') {
    if (opp.types.includes('Grass') || abId === 'sapsipper') return true;
  }
  return false;
}

export interface ActiveMatchupEval {
  maxIncomingPct: number;
  bestDamagingPct: number;
  bestDamagingPriority: number;
  aiFaster: boolean;
  turnsToKO: number;
  turnsToBeKOd: number;
  choiceLockedBad: boolean;
  immediateOHKODanger: boolean;
  isBadMatchup: boolean;
  matchupSeverity: number;
}

export function getOpponentThreatMoveIds(opponent: OpponentIntelSlot): string[] {
  if (opponent.revealedMoves.length > 0) {
    return opponent.revealedMoves.map((m) => m.id);
  }
  return opponent.types.map((t) =>
    t === 'Fire'
      ? 'flamethrower'
      : t === 'Water'
        ? 'surf'
        : t === 'Electric'
          ? 'thunderbolt'
          : t === 'Grass'
            ? 'energyball'
            : t === 'Ice'
              ? 'icebeam'
              : t === 'Fighting'
                ? 'closecombat'
                : t === 'Ground'
                  ? 'earthquake'
                  : t === 'Dragon'
                    ? 'outrage'
                    : t === 'Psychic'
                      ? 'psychic'
                      : t === 'Dark'
                        ? 'crunch'
                        : t === 'Ghost'
                          ? 'shadowball'
                          : t === 'Rock'
                            ? 'stoneedge'
                            : t === 'Steel'
                              ? 'ironhead'
                              : t === 'Bug'
                                ? 'bugbuzz'
                                : t === 'Poison'
                                  ? 'sludgebomb'
                                  : t === 'Flying'
                                    ? 'airslash'
                                    : 'return'
  );
}

/**
 * Evaluates the current 1v1 matchup between the AI's active Pokémon and the opponent's active Pokémon.
 */
export function evaluateActiveMatchup(
  aiActive: PokemonView,
  opponent: OpponentIntelSlot,
  moves: MoveInfo[],
  payload: AIRequestPayload
): ActiveMatchupEval {
  const aiCalc = toCalcFromPokemonView(aiActive);
  const oppCalc = toCalcFromOpponentIntel(opponent);

  const aiSpeed = estimateEffectiveSpeed(
    aiCalc,
    payload.field.weather,
    payload.aiSideConditions.tailwind > 0
  );
  const oppSpeed = estimateEffectiveSpeed(
    oppCalc,
    payload.field.weather,
    payload.opponentSideConditions.tailwind > 0
  );
  const aiFaster = payload.field.trickRoom ? aiSpeed < oppSpeed : aiSpeed >= oppSpeed;

  let maxIncomingPct = 0;
  for (const mId of getOpponentThreatMoveIds(opponent)) {
    const est = estimateGen5Damage(oppCalc, aiCalc, mId, {
      weather: payload.field.weather,
      trickRoom: payload.field.trickRoom,
      defenderReflect: payload.aiSideConditions.reflect > 0,
      defenderLightScreen: payload.aiSideConditions.lightScreen > 0,
    });
    if (est.avgPercent > maxIncomingPct) maxIncomingPct = est.avgPercent;
  }

  const legalMoves = moves.filter((m) => !m.disabled && m.pp > 0);
  let bestDamagingPct = 0;
  let bestDamagingPriority = 0;
  for (const m of legalMoves) {
    if (m.category === 'Status') continue;
    const est = estimateGen5Damage(aiCalc, oppCalc, m.id, {
      weather: payload.field.weather,
      trickRoom: payload.field.trickRoom,
      defenderReflect: payload.opponentSideConditions.reflect > 0,
      defenderLightScreen: payload.opponentSideConditions.lightScreen > 0,
    });
    if (est.avgPercent > bestDamagingPct) {
      bestDamagingPct = est.avgPercent;
      bestDamagingPriority = m.priority;
    }
  }

  const turnsToKO = bestDamagingPct > 0.5 ? Math.ceil(opponent.hpPercent / bestDamagingPct) : 99;
  const turnsToBeKOd = maxIncomingPct > 0.5 ? Math.ceil(aiActive.hpPercent / maxIncomingPct) : 99;

  const isChoiceItem =
    aiActive.item === 'Choice Band' ||
    aiActive.item === 'Choice Specs' ||
    aiActive.item === 'Choice Scarf';
  const lockedIntoSingleMove = legalMoves.length === 1 && moves.length > 1;
  const lockedMove = lockedIntoSingleMove ? legalMoves[0] : null;
  const choiceLockedBad =
    Boolean(isChoiceItem && lockedMove) &&
    (lockedMove!.category === 'Status' || bestDamagingPct < 22);

  const canKOFirst =
    bestDamagingPct >= opponent.hpPercent * 0.95 && (aiFaster || bestDamagingPriority > 0);
  const immediateOHKODanger = maxIncomingPct >= aiActive.hpPercent * 0.9 && !canKOFirst;

  // Losing 1v1: OHKO'd before KOing, cleanly 2HKO'd while taking 4+ hits back, or walled while taking >= 40%
  const twoHkoDisadvantage =
    turnsToBeKOd <= 2 && turnsToKO >= 4 && !canKOFirst && maxIncomingPct >= 42;
  const walledAndThreatened = bestDamagingPct < 22 && maxIncomingPct >= 38 && !canKOFirst;
  const slowerLosingRace = !aiFaster && turnsToBeKOd <= turnsToKO && turnsToBeKOd <= 2 && turnsToKO >= 3;

  const isBadMatchup =
    !canKOFirst &&
    (choiceLockedBad ||
      immediateOHKODanger ||
      twoHkoDisadvantage ||
      walledAndThreatened ||
      slowerLosingRace);

  let matchupSeverity = 0;
  if (choiceLockedBad) matchupSeverity = Math.max(matchupSeverity, bestDamagingPct < 1 ? 95 : 72);
  if (immediateOHKODanger) matchupSeverity = Math.max(matchupSeverity, aiFaster ? 65 : 85);
  if (twoHkoDisadvantage) matchupSeverity = Math.max(matchupSeverity, 62);
  if (walledAndThreatened) matchupSeverity = Math.max(matchupSeverity, 58);
  if (slowerLosingRace) matchupSeverity = Math.max(matchupSeverity, 52);

  return {
    maxIncomingPct,
    bestDamagingPct,
    bestDamagingPriority,
    aiFaster,
    turnsToKO,
    turnsToBeKOd,
    choiceLockedBad,
    immediateOHKODanger,
    isBadMatchup,
    matchupSeverity,
  };
}

/**
 * Scores how good a bench Pokémon is to switch into the current opponent active Pokémon.
 */
export function scoreSwitchCandidate(
  candidate: PokemonView,
  opponent: OpponentIntelSlot | null,
  payload: AIRequestPayload
): number {
  const hazardPct = estimateHazardEntryDamagePct(
    candidate,
    payload.aiSideConditions.stealthRock,
    payload.aiSideConditions.spikes
  );
  if (candidate.hpPercent <= hazardPct + 1) return -500; // Would die on entry!

  const effectiveHp = candidate.hpPercent - hazardPct;
  let score = effectiveHp - hazardPct * 0.5;

  if (!opponent) return score;

  const candCalc = toCalcFromPokemonView(candidate);
  const oppCalc = toCalcFromOpponentIntel(opponent);

  // Defensive resistance against opponent's STAB / revealed moves
  const oppThreats = getOpponentThreatMoveIds(opponent);

  let maxIncomingPct = 0;
  for (const mId of oppThreats) {
    const est = estimateGen5Damage(oppCalc, candCalc, mId, {
      weather: payload.field.weather,
      trickRoom: payload.field.trickRoom,
      defenderReflect: payload.aiSideConditions.reflect > 0,
      defenderLightScreen: payload.aiSideConditions.lightScreen > 0,
    });
    if (est.avgPercent > maxIncomingPct) maxIncomingPct = est.avgPercent;
  }

  // Offensive threat back
  let maxOutgoingPct = 0;
  for (const m of candidate.moves) {
    if (m.category === 'Status' || m.pp <= 0) continue;
    const est = estimateGen5Damage(candCalc, oppCalc, m.id, {
      weather: payload.field.weather,
      trickRoom: payload.field.trickRoom,
      defenderReflect: payload.opponentSideConditions.reflect > 0,
      defenderLightScreen: payload.opponentSideConditions.lightScreen > 0,
    });
    if (est.avgPercent > maxOutgoingPct) maxOutgoingPct = est.avgPercent;
  }

  const candSpeed = estimateEffectiveSpeed(
    candCalc,
    payload.field.weather,
    payload.aiSideConditions.tailwind > 0
  );
  const oppSpeed = estimateEffectiveSpeed(
    oppCalc,
    payload.field.weather,
    payload.opponentSideConditions.tailwind > 0
  );
  const faster = payload.field.trickRoom ? candSpeed < oppSpeed : candSpeed > oppSpeed;

  score += maxOutgoingPct * 0.9 - maxIncomingPct * 1.25;
  if (faster && maxOutgoingPct >= opponent.hpPercent) score += 45;
  if (maxIncomingPct < 20) score += 26;
  else if (maxIncomingPct < 32 && maxOutgoingPct >= 45) score += 18;

  // Switch-in survivability: takes a free hit on entry + hazards
  if (maxIncomingPct >= effectiveHp * 0.95) {
    score -= 130; // KO'd on the switch-in!
  } else if (!faster && maxIncomingPct * 2 >= effectiveHp * 0.95) {
    score -= 65; // Slower and 2HKO'd before it can even act
  }

  return score;
}

export function chooseBestTeamPreviewLead(payload: AIRequestPayload): string {
  // Prefer hazard setters or fast weather/offensive leads
  const scored = payload.aiTeam.map((mon) => {
    let s = mon.stats.spe * 0.4;
    if (mon.moves.some((m) => m.id === 'stealthrock' || m.id === 'spikes')) s += 80;
    if (['Drizzle', 'Drought', 'Sand Stream', 'Snow Warning'].includes(mon.ability)) s += 95;
    if (mon.moves.some((m) => m.id === 'uturn' || m.id === 'voltswitch')) s += 35;
    return { slot: mon.slot, score: s };
  });
  scored.sort((a, b) => b.score - a.score);
  const rest = scored.map((x) => x.slot).join('');
  return `team ${rest}`;
}
