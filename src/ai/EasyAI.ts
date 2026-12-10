import type { AIRequestPayload } from '../engine/BattleSession';
import { getTypeEffectiveness } from '../engine/Gen5Data';
import { getLegalMoveIndices, getLegalSwitchSlots } from './BaseAI';

/**
 * Easy AI ("Youngster"):
 * - Picks legal moves mostly at random with a light bias toward damaging non-immune moves
 * - Avoids spamming status on an already-statused foe most of the time
 * - Never switches voluntarily (only on faint)
 */
export function chooseEasyAIMove(payload: AIRequestPayload, rng: () => number = Math.random): string {
  if (payload.requestType === 'teampreview') {
    return 'team 123456';
  }

  const switchSlots = getLegalSwitchSlots(payload.aiTeam);
  if (payload.requestType === 'switch' || payload.mustSwitch) {
    const pick = switchSlots[Math.floor(rng() * switchSlots.length)] ?? 1;
    return `switch ${pick}`;
  }

  const legalIndices = getLegalMoveIndices(payload.moves);
  const opp = payload.opponentActive;

  const weighted: Array<{ index: number; weight: number }> = legalIndices.map((idx) => {
    const m = payload.moves[idx - 1];
    if (!m) return { index: idx, weight: 1 };

    let weight = m.category === 'Status' ? 0.55 : 1.4;

    if (opp) {
      if (m.category !== 'Status') {
        const eff = getTypeEffectiveness(m.type, opp.types);
        if (eff === 0) weight = 0.08;
        else if (eff >= 2) weight *= 1.35;
      } else if (opp.status && ['thunderwave', 'toxic', 'willowisp', 'spore', 'sleeppowder', 'hypnosis'].includes(m.id)) {
        weight = 0.15;
      }
    }

    return { index: idx, weight };
  });

  const total = weighted.reduce((sum, w) => sum + w.weight, 0);
  let r = rng() * total;
  for (const item of weighted) {
    r -= item.weight;
    if (r <= 0) return `move ${item.index}`;
  }
  return `move ${legalIndices[0]}`;
}
