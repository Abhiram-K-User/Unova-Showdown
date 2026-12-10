import { PRNG, Teams, type PokemonSet } from '@pkmn/sim';
import { TeamGenerators } from '@pkmn/randoms';
import { dex5, GEN5_MAX_DEX } from '../engine/Gen5Data';
import type { GeneratedMatchup } from '../types/battle';
import { isUberOrRestricted, scoreTeam } from './FairnessMetrics';

export interface TeamImportResult {
  ok: true;
  team: PokemonSet[];
}

export interface TeamImportError {
  ok: false;
  error: string;
}

export function importShowdownGen5Team(paste: string): TeamImportResult | TeamImportError {
  const trimmed = paste.trim();
  if (!trimmed) {
    return { ok: false, error: 'Paste a Pokémon Showdown export team first.' };
  }

  let parsed: PokemonSet[] | null = null;
  try {
    parsed = Teams.import(trimmed);
  } catch {
    return { ok: false, error: 'Could not parse Showdown team format.' };
  }

  if (!parsed || parsed.length === 0) {
    return { ok: false, error: 'No valid Pokémon sets found in paste.' };
  }
  if (parsed.length > 6) {
    return { ok: false, error: 'Teams may have at most 6 Pokémon.' };
  }

  const seenBaseSpecies = new Set<string>();
  const normalized: PokemonSet[] = [];

  for (const raw of parsed) {
    const sp = dex5.species.get(raw.species || raw.name);
    if (!sp.exists || sp.num < 1 || sp.num > GEN5_MAX_DEX || sp.isNonstandard) {
      return {
        ok: false,
        error: `"${raw.species || raw.name}" is not available in Generation V (#001–#649).`,
      };
    }
    if (seenBaseSpecies.has(sp.baseSpecies)) {
      return {
        ok: false,
        error: `Species Clause violation: duplicate ${sp.baseSpecies}.`,
      };
    }
    seenBaseSpecies.add(sp.baseSpecies);

    const validMoves = (raw.moves || [])
      .map((m) => dex5.moves.get(m))
      .filter((m) => m.exists && !m.isNonstandard);

    if (validMoves.length === 0) {
      return { ok: false, error: `${sp.name} has no legal Gen 5 moves.` };
    }

    const level = Math.max(1, Math.min(100, raw.level || 100));
    const itemObj = raw.item ? dex5.items.get(raw.item) : null;
    const abilityObj = raw.ability ? dex5.abilities.get(raw.ability) : null;

    normalized.push({
      ...raw,
      name: raw.name || sp.name,
      species: sp.name,
      level,
      item: itemObj && itemObj.exists && !itemObj.isNonstandard ? itemObj.name : '',
      ability:
        abilityObj && abilityObj.exists && !abilityObj.isNonstandard
          ? abilityObj.name
          : sp.abilities[0],
      moves: validMoves.slice(0, 4).map((m) => m.name),
      nature: raw.nature || 'Serious',
      evs: raw.evs || { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      ivs: raw.ivs || { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    });
  }

  return { ok: true, team: normalized };
}

/**
 * Pairs a user's imported Gen 5 team against a balanced random opponent team scaled
 * to a matching power budget (adjusting opponent levels proportionally if the user runs Lv 100).
 */
export function buildFairMatchupForCustomTeam(p1Team: PokemonSet[], customSeed?: string): GeneratedMatchup {
  const seed = customSeed?.trim() || `custom-${Math.random().toString(36).slice(2, 8)}`;
  const p1Score = scoreTeam(p1Team);
  const avgP1Level = p1Team.reduce((sum, p) => sum + (p.level || 100), 0) / p1Team.length;

  const prng = new PRNG();
  const tg = TeamGenerators.getTeamGenerator('gen5randombattle', prng);

  let bestP2: PokemonSet[] = tg.getTeam();
  let bestDiff = Infinity;

  for (let i = 0; i < 40; i++) {
    const candidate = tg.getTeam().slice(0, p1Team.length).map((set) => {
      // Scale candidate level gently toward user's average level while keeping tier offsets
      if (avgP1Level >= 95) {
        const boosted = Math.min(100, Math.round((set.level || 80) + 12));
        return { ...set, level: boosted };
      }
      return set;
    });
    const s2 = scoreTeam(candidate);
    const diff = Math.abs(s2.totalPower - p1Score.totalPower);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestP2 = candidate;
    }
  }

  const p2Score = scoreTeam(bestP2);
  const avgPower = (p1Score.totalPower + p2Score.totalPower) / 2 || 1;
  const powerDiffPercent = Number(((Math.abs(p1Score.totalPower - p2Score.totalPower) / avgPower) * 100).toFixed(2));

  return {
    seed,
    p1Team,
    p2Team: bestP2,
    fairness: {
      seed,
      p1Power: p1Score.totalPower,
      p2Power: p2Score.totalPower,
      powerDiffPercent,
      p1Ubers: p1Team.filter((s) => isUberOrRestricted(s.species || s.name)).length,
      p2Ubers: bestP2.filter((s) => isUberOrRestricted(s.species || s.name)).length,
      p1MaxSharedWeakness: p1Score.maxSharedWeakness,
      p2MaxSharedWeakness: p2Score.maxSharedWeakness,
      attempts: 40,
    },
  };
}
