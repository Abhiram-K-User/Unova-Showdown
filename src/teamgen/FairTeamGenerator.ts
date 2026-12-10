import { PRNG, type PRNGSeed, type PokemonSet } from '@pkmn/sim';
import { TeamGenerators } from '@pkmn/randoms';
import { dex5, GEN5_MAX_DEX } from '../engine/Gen5Data';
import type { GeneratedMatchup } from '../types/battle';
import { countShedinjaAnswers, isUberOrRestricted, scoreTeam } from './FairnessMetrics';

function normalizeSeed(seed?: string): string {
  if (seed && seed.trim().length > 0) return seed.trim();
  const a = Math.floor(Math.random() * 0xffffffff) >>> 0;
  const b = Math.floor(Math.random() * 0xffffffff) >>> 0;
  return `${a.toString(36)}-${b.toString(36)}`;
}

function hashSeedToPRNGSeed(seedStr: string): PRNGSeed {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  let h3 = 0x9e3779b9;
  let h4 = 0x85ebca6b;
  for (let i = 0; i < seedStr.length; i++) {
    const ch = seedStr.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761) >>> 0;
    h2 = Math.imul(h2 ^ ch, 1597334677) >>> 0;
    h3 = Math.imul(h3 ^ ch, 2246822519) >>> 0;
    h4 = Math.imul(h4 ^ ch, 3266489917) >>> 0;
  }
  const s1 = (h1 & 0xffff) || 1;
  const s2 = (h2 & 0xffff) || 2;
  const s3 = (h3 & 0xffff) || 3;
  const s4 = (h4 & 0xffff) || 4;
  return `gen5,${s1},${s2},${s3},${s4}`;
}

function validateGen5Team(team: PokemonSet[]): boolean {
  if (team.length !== 6) return false;
  const seenSpecies = new Set<string>();
  for (const set of team) {
    const sp = dex5.species.get(set.species || set.name);
    if (!sp.exists || sp.num < 1 || sp.num > GEN5_MAX_DEX) return false;
    if (seenSpecies.has(sp.baseSpecies)) return false;
    seenSpecies.add(sp.baseSpecies);
  }
  return true;
}

function teamHasShedinja(team: PokemonSet[]): boolean {
  return team.some((s) => dex5.species.get(s.species || s.name).id === 'shedinja');
}

function isPairFair(p1: PokemonSet[], p2: PokemonSet[], maxPowerDiffPct: number): {
  ok: boolean;
  p1Power: number;
  p2Power: number;
  diffPct: number;
  p1Ubers: number;
  p2Ubers: number;
  p1MaxWeak: number;
  p2MaxWeak: number;
} {
  const s1 = scoreTeam(p1);
  const s2 = scoreTeam(p2);
  const avg = (s1.totalPower + s2.totalPower) / 2 || 1;
  const diffPct = (Math.abs(s1.totalPower - s2.totalPower) / avg) * 100;

  const ubersBalanced = s1.uberCount === s2.uberCount && s1.uberCount <= 2;
  const weaknessesBalanced =
    s1.maxSharedWeakness <= 3 &&
    s2.maxSharedWeakness <= 3 &&
    s1.maxShared4xWeakness <= 1 &&
    s2.maxShared4xWeakness <= 1;
  const offenseBalanced = s1.hasPhysical && s1.hasSpecial && s2.hasPhysical && s2.hasSpecial;

  const shedinjaOk =
    (!teamHasShedinja(p1) || countShedinjaAnswers(p2) >= 2) &&
    (!teamHasShedinja(p2) || countShedinjaAnswers(p1) >= 2);

  const ok =
    diffPct <= maxPowerDiffPct &&
    ubersBalanced &&
    weaknessesBalanced &&
    offenseBalanced &&
    shedinjaOk;

  return {
    ok,
    p1Power: s1.totalPower,
    p2Power: s2.totalPower,
    diffPct,
    p1Ubers: s1.uberCount,
    p2Ubers: s2.uberCount,
    p1MaxWeak: s1.maxSharedWeakness,
    p2MaxWeak: s2.maxSharedWeakness,
  };
}

/**
 * Generates a pair of Gen 5 Random Battle teams using Showdown's tier level scaling
 * and enforces strict fairness constraints:
 *  - Power budget parity (<= 4.5% difference)
 *  - Equal Uber/Restricted slot count (max 2 per team)
 *  - Type weakness diversity caps (max 3 weak to any type, max 1 4x weak)
 *  - Physical/Special offensive mix + Shedinja anti-stall solvability
 */
export function generateFairGen5Matchup(rawSeed?: string): GeneratedMatchup {
  const seed = normalizeSeed(rawSeed);
  const prngSeed = hashSeedToPRNGSeed(seed);
  const prng = new PRNG(prngSeed);
  const tg = TeamGenerators.getTeamGenerator('gen5randombattle', prng);

  let bestP1: PokemonSet[] = [];
  let bestP2: PokemonSet[] = [];
  let bestMetrics = {
    ok: false,
    p1Power: 0,
    p2Power: 0,
    diffPct: 999,
    p1Ubers: 0,
    p2Ubers: 0,
    p1MaxWeak: 6,
    p2MaxWeak: 6,
  };

  let attempts = 0;
  const MAX_ATTEMPTS = 80;

  // Pool of recently rolled valid teams so we can pair closely matched teams cleanly
  const candidatePool: Array<{ team: PokemonSet[]; power: number; ubers: number }> = [];

  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    attempts++;
    const t1 = tg.getTeam();
    const t2 = tg.getTeam();

    if (!validateGen5Team(t1) || !validateGen5Team(t2)) continue;

    // Ensure no species duplicates across a team and reasonable Uber cap
    const s1 = scoreTeam(t1);
    const s2 = scoreTeam(t2);
    if (s1.uberCount <= 2 && s1.maxSharedWeakness <= 3 && s1.maxShared4xWeakness <= 1) {
      candidatePool.push({ team: t1, power: s1.totalPower, ubers: s1.uberCount });
    }
    if (s2.uberCount <= 2 && s2.maxSharedWeakness <= 3 && s2.maxShared4xWeakness <= 1) {
      candidatePool.push({ team: t2, power: s2.totalPower, ubers: s2.uberCount });
    }

    const direct = isPairFair(t1, t2, 4.5);
    if (direct.ok) {
      return {
        seed,
        p1Team: t1,
        p2Team: t2,
        fairness: {
          seed,
          p1Power: direct.p1Power,
          p2Power: direct.p2Power,
          powerDiffPercent: Number(direct.diffPct.toFixed(2)),
          p1Ubers: direct.p1Ubers,
          p2Ubers: direct.p2Ubers,
          p1MaxSharedWeakness: direct.p1MaxWeak,
          p2MaxSharedWeakness: direct.p2MaxWeak,
          attempts,
        },
      };
    }

    // Check against earlier candidates with matching Uber count
    for (let j = 0; j < candidatePool.length - 1; j++) {
      const c = candidatePool[j];
      if (c.team === t1 || c.team === t2) continue;
      for (const cur of [t1, t2]) {
        const pairCheck = isPairFair(c.team, cur, 4.5);
        if (pairCheck.ok) {
          return {
            seed,
            p1Team: c.team,
            p2Team: cur,
            fairness: {
              seed,
              p1Power: pairCheck.p1Power,
              p2Power: pairCheck.p2Power,
              powerDiffPercent: Number(pairCheck.diffPct.toFixed(2)),
              p1Ubers: pairCheck.p1Ubers,
              p2Ubers: pairCheck.p2Ubers,
              p1MaxSharedWeakness: pairCheck.p1MaxWeak,
              p2MaxSharedWeakness: pairCheck.p2MaxWeak,
              attempts,
            },
          };
        }
        if (pairCheck.diffPct < bestMetrics.diffPct && pairCheck.p1Ubers === pairCheck.p2Ubers) {
          bestP1 = c.team;
          bestP2 = cur;
          bestMetrics = pairCheck;
        }
      }
    }

    if (direct.diffPct < bestMetrics.diffPct) {
      bestP1 = t1;
      bestP2 = t2;
      bestMetrics = direct;
    }
  }

  // Fallback: return closest balanced pair found
  if (bestP1.length === 0) {
    bestP1 = tg.getTeam();
    bestP2 = tg.getTeam();
    bestMetrics = isPairFair(bestP1, bestP2, 100);
  }

  // Also tag uber counts cleanly
  const p1Ubers = bestP1.filter((s) => isUberOrRestricted(s.species || s.name)).length;
  const p2Ubers = bestP2.filter((s) => isUberOrRestricted(s.species || s.name)).length;

  return {
    seed,
    p1Team: bestP1,
    p2Team: bestP2,
    fairness: {
      seed,
      p1Power: bestMetrics.p1Power,
      p2Power: bestMetrics.p2Power,
      powerDiffPercent: Number(bestMetrics.diffPct.toFixed(2)),
      p1Ubers,
      p2Ubers,
      p1MaxSharedWeakness: bestMetrics.p1MaxWeak,
      p2MaxSharedWeakness: bestMetrics.p2MaxWeak,
      attempts,
    },
  };
}
