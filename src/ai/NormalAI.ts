import type { AIRequestPayload } from '../engine/BattleSession';
import { estimateGen5Damage } from '../engine/DamageCalc';
import { getTypeEffectiveness } from '../engine/Gen5Data';
import {
  getLegalMoveIndices,
  getLegalSwitchSlots,
  isBlockedBySubstituteGen5,
  isMultiHitMove,
  isStatusBlockedByAbilityOrType,
  scoreSwitchCandidate,
  toCalcFromOpponentIntel,
  toCalcFromPokemonView,
} from './BaseAI';

/**
 * Normal AI ("Ace Trainer"):
 * - Understands Gen 5 type chart, STAB, Physical/Special split, and basic damage calc
 * - Avoids immunities and wasted status moves
 * - Switches out of terrible 4x/2x losing matchups when a healthy resist exists
 */
export function chooseNormalAIMove(payload: AIRequestPayload, rng: () => number = Math.random): string {
  if (payload.requestType === 'teampreview') {
    return 'team 123456';
  }

  const switchSlots = getLegalSwitchSlots(payload.aiTeam);
  if (payload.requestType === 'switch' || payload.mustSwitch) {
    let bestSlot = switchSlots[0] ?? 1;
    let bestScore = -Infinity;
    for (const s of switchSlots) {
      const mon = payload.aiTeam[s - 1];
      const sc = scoreSwitchCandidate(mon, payload.opponentActive, payload);
      if (sc > bestScore) {
        bestScore = sc;
        bestSlot = s;
      }
    }
    return `switch ${bestSlot}`;
  }

  const aiActive = payload.aiActive;
  const opp = payload.opponentActive;
  const legalIndices = getLegalMoveIndices(payload.moves);

  if (!aiActive || !opp) {
    return `move ${legalIndices[0]}`;
  }

  const aiCalc = toCalcFromPokemonView(aiActive);
  const oppCalc = toCalcFromOpponentIntel(opp);
  const oppHasSub = opp.volatiles.includes('substitute');

  let bestMoveIdx = legalIndices[0];
  let bestMoveScore = -Infinity;

  for (const idx of legalIndices) {
    const m = payload.moves[idx - 1];
    if (!m) continue;
    let score = 0;

    if (m.category === 'Status') {
      if (oppHasSub && isBlockedBySubstituteGen5(m.id)) {
        score = -120;
      } else if (isStatusBlockedByAbilityOrType(m.id, opp)) {
        score = -90;
      } else if (['thunderwave', 'toxic', 'willowisp', 'spore', 'sleeppowder', 'hypnosis', 'stunspore', 'glare', 'yawn'].includes(m.id)) {
        if (opp.status) score = -40;
        else score = 26;
      } else if (m.id === 'stealthrock' && !payload.opponentSideConditions.stealthRock && payload.turn <= 4) {
        score = 34;
      } else if (['recover', 'roost', 'softboiled', 'slackoff', 'synthesis', 'moonlight', 'morningsun'].includes(m.id)) {
        score = aiActive.hpPercent < 50 ? 40 : -20;
      } else if (['swordsdance', 'dragondance', 'calmmind', 'nastyplot', 'quiverdance', 'bulkup'].includes(m.id)) {
        const boostTotal = Object.values(aiActive.boosts).reduce((a, b) => a + (b || 0), 0);
        score = aiActive.hpPercent > 65 && boostTotal < 2 ? 32 : -15;
      } else if (['protect', 'detect', 'endure', 'quickguard'].includes(m.id)) {
        const hasStall = aiActive.volatiles.includes('stall');
        const hasResidual =
          aiActive.item === 'Leftovers' ||
          aiActive.item === 'Toxic Orb' ||
          aiActive.item === 'Flame Orb' ||
          Boolean(opp.status);
        score = !hasStall && hasResidual ? 14 : -95;
      } else {
        score = 12;
      }
    } else {
      const dmg = estimateGen5Damage(aiCalc, oppCalc, m.id, {
        weather: payload.field.weather,
        trickRoom: payload.field.trickRoom,
        defenderReflect: payload.opponentSideConditions.reflect > 0,
        defenderLightScreen: payload.opponentSideConditions.lightScreen > 0,
      });
      score = dmg.isImmune ? -100 : dmg.avgPercent * (dmg.estimatedAccuracy / 100);
      if (!dmg.isImmune) {
        if (oppHasSub) {
          if (isMultiHitMove(m.id)) score += 24;
          else if (dmg.avgPercent >= 25) score += 14;
        } else if (dmg.avgPercent >= opp.hpPercent) {
          score += 35;
        }
      }
    }

    // Small noise so Normal AI isn't 100% deterministic on close ties
    score += (rng() - 0.5) * 6;
    if (score > bestMoveScore) {
      bestMoveScore = score;
      bestMoveIdx = idx;
    }
  }

  // Consider switching if current active deals very little and takes 2x/4x from opponent STAB
  const consecutiveSwitches = payload.consecutiveAISwitches ?? 0;
  if (!payload.trapped && switchSlots.length > 0 && bestMoveScore < 22 && consecutiveSwitches === 0) {
    const oppThreat = opp.types.some((t) => getTypeEffectiveness(t, aiActive.types) >= 2);
    if (oppThreat) {
      let bestSwitch = -1;
      let bestSwitchScore = 55; // threshold to justify spending a turn switching
      for (const s of switchSlots) {
        const sc = scoreSwitchCandidate(payload.aiTeam[s - 1], opp, payload);
        if (sc > bestSwitchScore) {
          bestSwitchScore = sc;
          bestSwitch = s;
        }
      }
      if (bestSwitch !== -1 && rng() < 0.75) {
        return `switch ${bestSwitch}`;
      }
    }
  }

  return `move ${bestMoveIdx}`;
}
