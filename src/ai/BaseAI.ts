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
  if (candidate.hpPercent <= hazardPct) return -500; // Would die on entry!

  let score = candidate.hpPercent - hazardPct * 1.2;

  if (!opponent) return score;

  const candCalc = toCalcFromPokemonView(candidate);
  const oppCalc = toCalcFromOpponentIntel(opponent);

  // Defensive resistance against opponent's STAB / revealed moves
  const oppThreats =
    opponent.revealedMoves.length > 0
      ? opponent.revealedMoves.map((m) => m.id)
      : opponent.types.map((t) =>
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

  score += maxOutgoingPct * 0.9 - maxIncomingPct * 1.15;
  if (faster && maxOutgoingPct >= opponent.hpPercent) score += 45;
  if (maxIncomingPct < 20) score += 20;
  if (maxIncomingPct >= candidate.hpPercent) score -= 90;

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
