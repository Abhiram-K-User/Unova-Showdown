import type { AIRequestPayload } from '../engine/BattleSession';
import { estimateEffectiveSpeed, estimateGen5Damage } from '../engine/DamageCalc';
import {
  chooseBestTeamPreviewLead,
  evaluateActiveMatchup,
  getLegalMoveIndices,
  getLegalSwitchSlots,
  isBlockedBySubstituteGen5,
  isMultiHitMove,
  isStatusBlockedByAbilityOrType,
  scoreSwitchCandidate,
  toCalcFromOpponentIntel,
  toCalcFromPokemonView,
} from './BaseAI';

export interface ScoredAction {
  choice: string;
  score: number;
}

/**
 * Evaluates all legal actions (moves & switches) for HardAI and also serves as the
 * candidate generator / pruning heuristic for MasterAI.
 */
export function rankHardAIActions(payload: AIRequestPayload): ScoredAction[] {
  const switchSlots = getLegalSwitchSlots(payload.aiTeam);
  if (payload.requestType === 'switch' || payload.mustSwitch) {
    return switchSlots
      .map((s) => ({
        choice: `switch ${s}`,
        score: scoreSwitchCandidate(payload.aiTeam[s - 1], payload.opponentActive, payload),
      }))
      .sort((a, b) => b.score - a.score);
  }

  const aiActive = payload.aiActive;
  const opp = payload.opponentActive;
  const legalIndices = getLegalMoveIndices(payload.moves);
  const actions: ScoredAction[] = [];

  if (!aiActive || !opp) {
    return legalIndices.map((idx) => ({ choice: `move ${idx}`, score: 10 }));
  }

  const aiCalc = toCalcFromPokemonView(aiActive);
  const oppCalc = toCalcFromOpponentIntel(opp);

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
  const aiFaster = payload.field.trickRoom ? aiSpeed < oppSpeed : aiSpeed > oppSpeed;

  // Estimate opponent's highest incoming threat against AI active
  const oppMovesToCheck =
    opp.revealedMoves.length > 0
      ? opp.revealedMoves.map((m) => m.id)
      : opp.types.map((t) =>
          t === 'Fire'
            ? 'fireblast'
            : t === 'Water'
              ? 'hydropump'
              : t === 'Electric'
                ? 'thunderbolt'
                : t === 'Grass'
                  ? 'leafstorm'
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
                                          ? 'bravebird'
                                          : 'return'
        );

  let maxIncomingPct = 0;
  for (const mId of oppMovesToCheck) {
    const inc = estimateGen5Damage(oppCalc, aiCalc, mId, {
      weather: payload.field.weather,
      trickRoom: payload.field.trickRoom,
      defenderReflect: payload.aiSideConditions.reflect > 0,
      defenderLightScreen: payload.aiSideConditions.lightScreen > 0,
    });
    if (inc.avgPercent > maxIncomingPct) maxIncomingPct = inc.avgPercent;
  }

  const oppRemainingCount = payload.opponentIntel.filter((s) => !s.fainted).length;
  const aiRemainingCount = payload.aiTeam.filter((s) => !s.fainted).length;
  const oppHasSleep = payload.opponentIntel.some((s) => s.status === 'slp');
  const oppHasSub = opp.volatiles.includes('substitute');
  const hasChoiceItem = aiActive.item.startsWith('Choice');

  for (const idx of legalIndices) {
    const m = payload.moves[idx - 1];
    if (!m) continue;
    let score = 0;

    if (m.category !== 'Status') {
      const dmg = estimateGen5Damage(aiCalc, oppCalc, m.id, {
        weather: payload.field.weather,
        trickRoom: payload.field.trickRoom,
        defenderReflect: payload.opponentSideConditions.reflect > 0,
        defenderLightScreen: payload.opponentSideConditions.lightScreen > 0,
      });

      if (dmg.isImmune) {
        score = -150;
      } else {
        const expectedDmg = dmg.avgPercent * (dmg.estimatedAccuracy / 100);
        score = expectedDmg;

        const isPriority = m.priority > 0;
        const multiHit = isMultiHitMove(m.id);
        const canKO = dmg.minPercent >= opp.hpPercent;
        const likelyKO = dmg.avgPercent >= opp.hpPercent;

        if (oppHasSub) {
          // Single-hit moves are absorbed by Substitute; prioritize breaking it cleanly
          if (multiHit) {
            score += 32;
            if (likelyKO && (aiFaster || isPriority)) score += 60;
          } else if (dmg.minPercent >= 25) {
            score += 22;
          } else if (dmg.avgPercent >= 25) {
            score += 16;
          }
        } else if (canKO && (aiFaster || isPriority || maxIncomingPct < aiActive.hpPercent)) {
          score += 110;
          if (isPriority && !aiFaster) score += 25;
        } else if (likelyKO && (aiFaster || isPriority)) {
          score += 75;
        }

        // Penalize self-KO or heavy recoil / stat drops unless securing KO
        if (['explosion', 'selfdestruct'].includes(m.id) && aiRemainingCount <= 1) {
          score -= 120;
        }
        if (['uturn', 'voltswitch'].includes(m.id) && switchSlots.length > 0) {
          if (!aiFaster && maxIncomingPct > 40) score += 18;
          else score += 10;
        }
        if (m.id === 'suckerpunch') {
          score += opp.hpPercent < 40 ? 22 : -5;
        }
        if (m.id === 'fakeout') {
          score += 36;
        }
      }
    } else if (hasChoiceItem && m.id !== 'trick' && m.id !== 'switcheroo') {
      // Never lock a Choice-item user into a Status move!
      score = -120;
    } else {
      // Tactical Status / Utility / Hazards / Setup / Recovery
      const id = m.id;
      if (oppHasSub && isBlockedBySubstituteGen5(id)) {
        score = -120;
      } else if (isStatusBlockedByAbilityOrType(id, opp)) {
        score = -100;
      } else if (id === 'stealthrock') {
        score =
          !payload.opponentSideConditions.stealthRock && oppRemainingCount >= 3
            ? maxIncomingPct < aiActive.hpPercent
              ? 68
              : 25
            : -90;
      } else if (id === 'spikes') {
        score =
          payload.opponentSideConditions.spikes < 3 && oppRemainingCount >= 3 && maxIncomingPct < 55
            ? 46 - payload.opponentSideConditions.spikes * 10
            : -90;
      } else if (id === 'toxicspikes') {
        score =
          payload.opponentSideConditions.toxicSpikes < 2 && oppRemainingCount >= 3 && maxIncomingPct < 55
            ? 42
            : -90;
      } else if (id === 'rapidspin') {
        const hasHazards =
          payload.aiSideConditions.stealthRock ||
          payload.aiSideConditions.spikes > 0 ||
          payload.aiSideConditions.toxicSpikes > 0;
        score = hasHazards && !opp.types.includes('Ghost') ? 56 : -50;
      } else if (['spore', 'sleeppowder', 'hypnosis', 'lovelykiss', 'darkvoid', 'yawn'].includes(id)) {
        if (oppHasSleep || opp.status || opp.types.includes('Grass') && id === 'sleeppowder') {
          score = -90;
        } else {
          const acc = m.accuracy === true ? 1 : (m.accuracy || 70) / 100;
          score = 62 * acc;
        }
      } else if (id === 'thunderwave') {
        if (opp.status || opp.types.includes('Ground') || opp.types.includes('Electric')) score = -90;
        else score = !aiFaster ? 58 : 34;
      } else if (id === 'willowisp') {
        if (opp.status || opp.types.includes('Fire')) score = -90;
        else {
          const isOppPhys = oppCalc.stats.atk >= oppCalc.stats.spa;
          score = isOppPhys ? 62 : 28;
        }
      } else if (id === 'toxic') {
        if (opp.status || opp.types.includes('Steel') || opp.types.includes('Poison')) score = -90;
        else score = opp.hpPercent > 65 ? 50 : 15;
      } else if (['recover', 'roost', 'softboiled', 'slackoff', 'synthesis', 'moonlight', 'morningsun', 'milkdrink'].includes(id)) {
        if (aiActive.hpPercent < 48 && maxIncomingPct < 45) score = 68;
        else if (aiActive.hpPercent < 60 && aiFaster && maxIncomingPct < 48) score = 52;
        else score = -40;
      } else if (['swordsdance', 'dragondance', 'nastyplot', 'quiverdance', 'shellsmash', 'calmmind', 'bulkup', 'coil'].includes(id)) {
        const currentBoosts = (aiActive.boosts.atk || 0) + (aiActive.boosts.spa || 0);
        if (currentBoosts >= 3 || aiActive.hpPercent < 55) {
          score = -50;
        } else if (maxIncomingPct < 38) {
          score = 66 - currentBoosts * 12;
        } else if (maxIncomingPct < 55 && aiActive.hpPercent > 78) {
          score = 38;
        } else {
          score = -25;
        }
      } else if (id === 'substitute') {
        score =
          !aiActive.volatiles.includes('substitute') && aiActive.hpPercent > 50 && maxIncomingPct < 30
            ? 48
            : -60;
      } else if (id === 'protect' || id === 'detect' || id === 'endure' || id === 'quickguard') {
        const hasStall = aiActive.volatiles.includes('stall');
        const hasResidualBenefit =
          aiActive.item === 'Leftovers' ||
          aiActive.item === 'Toxic Orb' ||
          aiActive.item === 'Flame Orb' ||
          opp.status === 'tox' ||
          opp.status === 'psn' ||
          opp.status === 'brn';
        score = !hasStall && hasResidualBenefit ? 28 : -95;
      } else if (id === 'taunt') {
        score = !opp.volatiles.includes('taunt') ? 32 : -70;
      } else if (id === 'leechseed') {
        score = !opp.volatiles.includes('leechseed') && !opp.types.includes('Grass') ? 46 : -90;
      } else if (id === 'roar' || id === 'whirlwind') {
        const oppBoostTotal =
          (opp.boosts.atk || 0) + (opp.boosts.spa || 0) + (opp.boosts.spe || 0) + (opp.boosts.def || 0);
        score = oppRemainingCount >= 2 && (oppHasSub || oppBoostTotal >= 2) ? 54 : -35;
      } else if (id === 'reflect' && payload.aiSideConditions.reflect === 0) {
        score = 45;
      } else if (id === 'lightscreen' && payload.aiSideConditions.lightScreen === 0) {
        score = 45;
      } else {
        score = 8;
      }
    }

    actions.push({ choice: `move ${idx}`, score });
  }

  // Evaluate tactical switches using 1v1 matchup differential + anti-oscillation guard
  if (!payload.trapped && switchSlots.length > 0) {
    const bestMoveScore = Math.max(...actions.map((a) => a.score));
    const currentBoosts =
      (aiActive.boosts.atk || 0) + (aiActive.boosts.spa || 0) + (aiActive.boosts.spe || 0);
    const matchup = evaluateActiveMatchup(aiActive, opp, payload.moves, payload);
    const consecutiveSwitches = payload.consecutiveAISwitches ?? 0;
    const lastSwitchedOut = payload.lastAISwitchedOutSpecies ?? null;

    if (
      matchup.choiceLockedBad ||
      (currentBoosts <= 0 && (matchup.isBadMatchup || bestMoveScore < 22))
    ) {
      const baseThreshold = matchup.choiceLockedBad
        ? 18
        : Math.max(24, 72 - matchup.matchupSeverity * 0.55);

      for (const s of switchSlots) {
        const mon = payload.aiTeam[s - 1];
        const swScore = scoreSwitchCandidate(mon, opp, payload);
        let adjusted = swScore - baseThreshold;

        // Anti-oscillation: avoid consecutive voluntary switches unless facing immediate OHKO or Choice-lock
        if (!matchup.immediateOHKODanger && !matchup.choiceLockedBad) {
          if (consecutiveSwitches === 1) adjusted -= 32;
          else if (consecutiveSwitches >= 2) adjusted -= 70;
          if (lastSwitchedOut && mon.species === lastSwitchedOut) {
            adjusted -= 45;
          }
        }
        actions.push({ choice: `switch ${s}`, score: adjusted });
      }
    }
  }

  // Avoid repeatedly switching if HP is already low & we have a fast move
  actions.sort((a, b) => b.score - a.score);
  return actions;
}

/**
 * Hard AI ("Elite Four"):
 * Full Gen 5 damage + speed calc, hazards, setup windows, status matching, and tactical switches.
 */
export function chooseHardAIMove(payload: AIRequestPayload): string {
  if (payload.requestType === 'teampreview') {
    return chooseBestTeamPreviewLead(payload);
  }
  const ranked = rankHardAIActions(payload);
  return ranked[0]?.choice || 'move 1';
}
