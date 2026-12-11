import { Battle, type AnyObject } from '@pkmn/sim';
import type { AIRequestPayload } from '../engine/BattleSession';
import { estimateGen5Damage } from '../engine/DamageCalc';
import { dex5 } from '../engine/Gen5Data';
import type { OpponentIntelSlot, PokemonView, StatusId } from '../types/battle';
import {
  chooseBestTeamPreviewLead,
  evaluateActiveMatchup,
  getLegalSwitchSlots,
  isBlockedBySubstituteGen5,
  scoreSwitchCandidate,
  toCalcFromOpponentIntel,
  toCalcFromPokemonView,
} from './BaseAI';
import { rankHardAIActions } from './HardAI';

const INPUT_READ_CHANCE = 0.6;
const SETUP_THREAT_IDS = new Set([
  'dragondance',
  'quiverdance',
  'swordsdance',
  'nastyplot',
  'calmmind',
  'shellsmash',
  'bulkup',
  'bellydrum',
  'coil',
  'shiftgear',
  'tailglow',
]);

/**
 * Enriches AI intel from unmasked Battle JSON when Master/Champion cheat intel is enabled.
 * Keeps the incoming `payload` pristine while giving downstream heuristics exact moves, items & abilities.
 */
function buildCheatAwarePayload(payload: AIRequestPayload): AIRequestPayload {
  const snap = payload.cheatLookaheadSnapshot;
  const p1Side = snap?.sides?.[0];
  if (!snap || !Array.isArray(p1Side?.pokemon)) return payload;

  const fullIntel: OpponentIntelSlot[] = p1Side.pokemon.map((p: AnyObject, idx: number) => {
    const spName = p.speciesState?.id || p.set?.species || p.name;
    const sp = dex5.species.get(spName);
    const maxhp = Math.max(1, Number(p.maxhp) || 100);
    const hp = Math.max(0, Number(p.hp) || 0);
    const abId = p.ability || p.baseAbility || p.set?.ability || '';
    const abData = dex5.abilities.get(abId);
    const itemId = p.item || p.set?.item || '';
    const itemData = dex5.items.get(itemId);

    const revealedMoves = (Array.isArray(p.moveSlots) ? p.moveSlots : []).map((ms: AnyObject) => {
      const mv = dex5.moves.get(ms.id || ms.move);
      const maxpp = Number(ms.maxpp) || (mv.exists ? mv.pp || 15 : 15);
      const pp = typeof ms.pp === 'number' ? ms.pp : maxpp;
      return {
        id: mv.exists ? mv.id : String(ms.id || 'tackle'),
        name: mv.exists ? mv.name : String(ms.move || 'Tackle'),
        type: mv.exists ? mv.type : 'Normal',
        category: mv.exists ? mv.category : 'Physical',
        basePower: mv.exists ? mv.basePower || 0 : 60,
        ppUsed: Math.max(0, maxpp - pp),
        maxpp,
      };
    });

    return {
      slot: idx + 1,
      species: sp.exists ? sp.name : String(spName),
      name: String(p.name || sp.name),
      num: sp.exists ? sp.num : 0,
      level: Number(p.level || p.set?.level || 80),
      gender: (p.gender || p.set?.gender || 'N') as 'M' | 'F' | 'N',
      shiny: Boolean(p.set?.shiny),
      hpPercent: p.fainted || hp <= 0 ? 0 : (hp / maxhp) * 100,
      status: (p.status || null) as StatusId | null,
      fainted: Boolean(p.fainted || hp <= 0),
      active: Boolean(p.isActive),
      revealed: true,
      types: sp.exists ? [...sp.types] : ['Normal'],
      boosts: { ...(p.boosts || {}) },
      volatiles: Object.keys(p.volatiles || {}),
      knownAbility: abData.exists ? abData.name : abId || null,
      knownItem: itemData.exists ? itemData.name : itemId || null,
      revealedMoves,
    };
  });

  const fullActive = fullIntel.find((m) => m.active) || payload.opponentActive;
  return {
    ...payload,
    opponentIntel: fullIntel,
    opponentActive: fullActive,
  };
}

function chooseCounterLeadFromTeamPreview(payload: AIRequestPayload): string | null {
  const queued = payload.cheatQueuedPlayerChoice;
  if (!queued || !queued.startsWith('team ') || payload.opponentIntel.length === 0) {
    return null;
  }
  const firstDigit = Number(queued.slice(5, 6));
  if (!Number.isInteger(firstDigit) || firstDigit < 1 || firstDigit > payload.opponentIntel.length) {
    return null;
  }
  if (Math.random() >= INPUT_READ_CHANCE) {
    return null;
  }

  const p1Lead = payload.opponentIntel[firstDigit - 1];
  if (!p1Lead) return null;

  let bestSlot = 1;
  let bestScore = -Infinity;
  for (const mon of payload.aiTeam) {
    const sc = scoreSwitchCandidate(mon, p1Lead, payload);
    if (sc > bestScore) {
      bestScore = sc;
      bestSlot = mon.slot;
    }
  }
  const rest = payload.aiTeam.map((m) => m.slot).filter((s) => s !== bestSlot);
  return `team ${bestSlot}${rest.join('')}`;
}

/**
 * Estimates peak immediate damage % one Pokemon threatens on the other in a simulated Battle.
 */
function estimateBestMatchupPressurePct(
  attackerSim: AnyObject,
  defenderSim: AnyObject,
  sim: Battle
): number {
  const weather = (sim.field.weather ? dex5.conditions.get(sim.field.weather).name : null) as
    | 'RainDance'
    | 'SunnyDay'
    | 'Sandstorm'
    | 'Hail'
    | null;
  const trickRoom = Boolean(sim.field.pseudoWeather['trickroom']);

  const toCalc = (m: AnyObject) => ({
    species: m.species?.name || m.name,
    level: m.level || 80,
    types: [...(m.types || ['Normal'])],
    hp: m.hp || 0,
    maxhp: Math.max(1, m.maxhp || 100),
    stats: { ...m.storedStats },
    boosts: { ...(m.boosts || {}) },
    status: (m.status || null) as StatusId | null,
    ability: m.ability || null,
    item: m.item || null,
  });

  const atkC = toCalc(attackerSim);
  const defC = toCalc(defenderSim);
  let best = 0;
  for (const ms of attackerSim.moveSlots || []) {
    if (ms.disabled || ms.pp <= 0) continue;
    const est = estimateGen5Damage(atkC, defC, ms.id, { weather, trickRoom });
    if (est.avgPercent > best) best = est.avgPercent;
  }
  return best;
}

/**
 * Evaluates a post-turn cloned Battle state from p2 (AI)'s perspective.
 * Higher score = better position for AI.
 */
function evaluateSimulatedBattleState(sim: Battle): number {
  if (sim.ended) {
    if (sim.winner === 'AI') return 12000;
    if (sim.winner === 'You') return -12000;
    return 0;
  }

  let score = 0;

  // 1. Remaining HP % and alive count differential
  let p1Alive = 0;
  let p2Alive = 0;
  let p1HpTotal = 0;
  let p2HpTotal = 0;

  for (const p of sim.p1.pokemon) {
    if (!p.fainted && p.hp > 0) {
      p1Alive++;
      p1HpTotal += (p.hp / Math.max(1, p.maxhp)) * 100;
      if (p.status === 'brn' || p.status === 'tox') score += 16;
      else if (p.status === 'par') score += 18;
      else if (p.status === 'slp' || p.status === 'frz') score += 30;
    }
  }

  for (const p of sim.p2.pokemon) {
    if (!p.fainted && p.hp > 0) {
      p2Alive++;
      p2HpTotal += (p.hp / Math.max(1, p.maxhp)) * 100;
      if (p.status === 'brn' || p.status === 'tox') score -= 16;
      else if (p.status === 'par') score -= 18;
      else if (p.status === 'slp' || p.status === 'frz') score -= 30;
    }
  }

  score += (p2Alive - p1Alive) * 155;
  score += (p2HpTotal - p1HpTotal) * 1.15;

  // 2. Entry hazards & screens differential
  const p1SC = sim.p1.sideConditions;
  const p2SC = sim.p2.sideConditions;
  if (p1SC['stealthrock']) score += 26;
  if (p2SC['stealthrock']) score -= 26;
  score += (p1SC['spikes']?.layers ?? 0) * 13;
  score -= (p2SC['spikes']?.layers ?? 0) * 13;
  score += (p1SC['toxicspikes']?.layers ?? 0) * 11;
  score -= (p2SC['toxicspikes']?.layers ?? 0) * 11;
  if (p2SC['reflect']) score += 14;
  if (p2SC['lightscreen']) score += 14;
  if (p1SC['reflect']) score -= 12;
  if (p1SC['lightscreen']) score -= 12;

  // 3. Active Pokemon boosts, anti-sweep urgency & Substitute
  const p1Act = sim.p1.active[0];
  const p2Act = sim.p2.active[0];

  if (p2Act && !p2Act.fainted) {
    const posBoosts =
      Math.max(0, p2Act.boosts.atk) +
      Math.max(0, p2Act.boosts.spa) +
      Math.max(0, p2Act.boosts.spe) * 1.35 +
      Math.max(0, p2Act.boosts.def) * 0.7 +
      Math.max(0, p2Act.boosts.spd) * 0.7;
    const negBoosts =
      Math.min(0, p2Act.boosts.atk) +
      Math.min(0, p2Act.boosts.spa) +
      Math.min(0, p2Act.boosts.spe);
    score += posBoosts * 24 + negBoosts * 16;
    if (p2Act.volatiles['substitute']) score += 45;
  }

  if (p1Act && !p1Act.fainted) {
    const posBoosts =
      Math.max(0, p1Act.boosts.atk) +
      Math.max(0, p1Act.boosts.spa) +
      Math.max(0, p1Act.boosts.spe) * 1.45 +
      Math.max(0, p1Act.boosts.def) * 0.65 +
      Math.max(0, p1Act.boosts.spd) * 0.65;
    // Escalating penalty for allowing player sweeper to stack boosts
    score -= posBoosts * 28 + (posBoosts >= 2 ? 24 : 0);
    if (p1Act.volatiles['substitute']) score -= 55;
  }

  // 4. Post-turn speed control & offensive pressure differential
  if (p1Act && !p1Act.fainted && p2Act && !p2Act.fainted) {
    const trickRoom = Boolean(sim.field.pseudoWeather['trickroom']);
    const spe1 = p1Act.getStat('spe');
    const spe2 = p2Act.getStat('spe');
    const p2Faster = trickRoom ? spe2 < spe1 : spe2 > spe1;
    score += p2Faster ? 24 : -12;

    const aiPressure = estimateBestMatchupPressurePct(p2Act, p1Act, sim);
    const p1Pressure = estimateBestMatchupPressurePct(p1Act, p2Act, sim);
    score += (Math.min(100, aiPressure) - Math.min(100, p1Pressure)) * 0.45;
  }

  return score;
}

function getOpponentCandidateChoices(sim: Battle, payload: AIRequestPayload): string[] {
  const req = sim.p1.activeRequest as AnyObject | null;
  if (!req || req.wait) return ['default'];

  if (req.forceSwitch) {
    const slots: string[] = [];
    (req.side?.pokemon || []).forEach((p: AnyObject, idx: number) => {
      if (!p.active && p.condition !== '0 fnt') slots.push(`switch ${idx + 1}`);
    });
    return slots.slice(0, 2);
  }

  const p1Moves: AnyObject[] = req.active?.[0]?.moves || [];
  const oppActive = payload.opponentActive;
  const aiActive = payload.aiActive;
  const trapped = Boolean(req.active?.[0]?.trapped || req.active?.[0]?.maybeTrapped);

  // Rank opponent's moves including setup/status threats alongside direct damage
  const moveChoices = p1Moves
    .map((m, idx) => {
      let threat = 18;
      if (SETUP_THREAT_IDS.has(m.id)) {
        threat = 52;
      } else if (oppActive && aiActive) {
        const est = estimateGen5Damage(
          toCalcFromOpponentIntel(oppActive),
          toCalcFromPokemonView(aiActive),
          m.id,
          {
            weather: payload.field.weather,
            trickRoom: payload.field.trickRoom,
            defenderReflect: payload.aiSideConditions.reflect > 0,
            defenderLightScreen: payload.aiSideConditions.lightScreen > 0,
          }
        );
        threat = est.avgPercent * (est.estimatedAccuracy / 100);
        const mvData = dex5.moves.get(m.id);
        if (mvData.category === 'Status' && !aiActive.status) {
          threat = Math.max(threat, 28);
        }
      }
      return { choice: `move ${idx + 1}`, threat, disabled: Boolean(m.disabled) };
    })
    .filter((m) => !m.disabled)
    .sort((a, b) => b.threat - a.threat)
    .slice(0, 3)
    .map((m) => m.choice);

  // Also model player switching out of terrible matchups so MasterAI anticipates switches
  if (!trapped && aiActive && payload.opponentIntel.length > 1) {
    const p1ReqMon: AnyObject[] = req.side?.pokemon || [];
    let bestP1Switch: { choice: string; score: number } | null = null;
    const aiAsIntel: OpponentIntelSlot = {
      slot: 1,
      species: aiActive.species,
      name: aiActive.name,
      num: aiActive.num,
      level: aiActive.level,
      gender: aiActive.gender,
      shiny: aiActive.shiny,
      hpPercent: aiActive.hpPercent,
      status: aiActive.status,
      fainted: aiActive.fainted,
      active: true,
      revealed: true,
      types: aiActive.types,
      boosts: aiActive.boosts,
      volatiles: aiActive.volatiles,
      knownAbility: aiActive.ability,
      knownItem: aiActive.item,
      revealedMoves: aiActive.moves.map((m) => ({ ...m, ppUsed: 0 })),
    };

    p1ReqMon.forEach((p, idx) => {
      if (p.active || p.condition === '0 fnt') return;
      const intel = payload.opponentIntel[idx];
      if (!intel) return;
      const asView: PokemonView = {
        slot: idx + 1,
        name: intel.name,
        species: intel.species,
        num: intel.num,
        details: '',
        hp: Math.round(intel.hpPercent),
        maxhp: 100,
        hpPercent: intel.hpPercent,
        status: intel.status,
        fainted: intel.fainted,
        active: false,
        level: intel.level,
        gender: intel.gender,
        shiny: intel.shiny,
        types: intel.types,
        stats: { atk: 120, def: 120, spa: 120, spd: 120, spe: 120 },
        baseStats: dex5.species.get(intel.species).baseStats,
        boosts: intel.boosts,
        volatiles: intel.volatiles,
        ability: intel.knownAbility || '',
        baseAbility: intel.knownAbility || '',
        item: intel.knownItem || '',
        moves: intel.revealedMoves.map((rm) => ({
          id: rm.id,
          name: rm.name,
          type: rm.type,
          category: rm.category,
          basePower: rm.basePower,
          accuracy: 100,
          pp: rm.maxpp,
          maxpp: rm.maxpp,
          priority: dex5.moves.get(rm.id).priority || 0,
        })),
      };
      const swScore = scoreSwitchCandidate(asView, aiAsIntel, payload);
      if (!bestP1Switch || swScore > bestP1Switch.score) {
        bestP1Switch = { choice: `switch ${idx + 1}`, score: swScore };
      }
    });

    if (bestP1Switch && (bestP1Switch as { choice: string; score: number }).score > 25) {
      moveChoices.push((bestP1Switch as { choice: string; score: number }).choice);
    }
  }

  return moveChoices.length > 0 ? moveChoices : ['move 1'];
}

/**
 * Master AI ("Champion"):
 * Runs 2-ply Expectimax lookahead over cloned @pkmn/sim Gen 5 battle states.
 * When Champion cheat flags are attached (`cheatLookaheadSnapshot` / `cheatQueuedPlayerChoice`),
 * it uses true hidden set intel and reads queued player moves/switches ~60% of the time.
 */
export function chooseMasterAIMove(rawPayload: AIRequestPayload): string {
  const payload = buildCheatAwarePayload(rawPayload);

  if (payload.requestType === 'teampreview') {
    return chooseCounterLeadFromTeamPreview(payload) || chooseBestTeamPreviewLead(payload);
  }

  const hardRanked = rankHardAIActions(payload);
  if (hardRanked.length <= 1) {
    return hardRanked[0]?.choice || 'move 1';
  }

  const activeSnap = payload.cheatLookaheadSnapshot ?? payload.fairLookaheadSnapshot;

  // On forced switch, run 1-ply simulation over legal switch slots when snapshot is available
  if (payload.requestType === 'switch' || payload.mustSwitch) {
    const switchSlots = getLegalSwitchSlots(payload.aiTeam);
    if (switchSlots.length <= 1) return `switch ${switchSlots[0] ?? 1}`;
    if (!activeSnap) return hardRanked[0].choice;

    let bestSw = hardRanked[0].choice;
    let bestSwVal = -Infinity;
    for (const sw of hardRanked.slice(0, 4)) {
      try {
        const sim = Battle.fromJSON(activeSnap);
        const ok = sim.choose('p2', sw.choice);
        if (!ok) continue;
        const val = evaluateSimulatedBattleState(sim) + sw.score * 0.35;
        if (val > bestSwVal) {
          bestSwVal = val;
          bestSw = sw.choice;
        }
      } catch {
        // Fallback smoothly
      }
    }
    return bestSw;
  }

  // Only skip search when an uncontested guaranteed OHKO wins cleanly without switch traps
  if (hardRanked[0].score >= 165 && hardRanked[0].score - hardRanked[1].score > 115) {
    return hardRanked[0].choice;
  }

  if (!activeSnap) {
    return hardRanked[0].choice;
  }

  const matchup =
    payload.aiActive && payload.opponentActive
      ? evaluateActiveMatchup(payload.aiActive, payload.opponentActive, payload.moves, payload)
      : null;
  const oppHasSub = Boolean(payload.opponentActive?.volatiles.includes('substitute'));
  const aiHasStall = Boolean(payload.aiActive?.volatiles.includes('stall'));
  const consecutiveSwitches = payload.consecutiveAISwitches ?? 0;
  const lastSwitchedOut = payload.lastAISwitchedOutSpecies ?? null;

  // Take top 4 tactical moves (excluding moves guaranteed to fail into Substitute or consecutive Protect/stall)
  const candidates: Array<{ choice: string; prior: number }> = [];
  const seen = new Set<string>();
  for (const act of hardRanked) {
    if (act.choice.startsWith('move ')) {
      const idx = Number(act.choice.slice(5));
      const m = payload.moves[idx - 1];
      if (m && oppHasSub && isBlockedBySubstituteGen5(m.id)) continue;
      if (m && aiHasStall && (m.id === 'protect' || m.id === 'detect' || m.id === 'endure' || m.id === 'quickguard')) {
        continue;
      }
    }
    if (!seen.has(act.choice)) {
      seen.add(act.choice);
      candidates.push({ choice: act.choice, prior: act.score });
    }
    if (candidates.length >= 4) break;
  }
  if (candidates.length === 0) {
    candidates.push({ choice: hardRanked[0].choice, prior: hardRanked[0].score });
    seen.add(hardRanked[0].choice);
  }

  if (!payload.trapped && payload.opponentActive) {
    const switchSlots = getLegalSwitchSlots(payload.aiTeam);
    const bestSwitches = switchSlots
      .map((s) => ({
        choice: `switch ${s}`,
        score: scoreSwitchCandidate(payload.aiTeam[s - 1], payload.opponentActive!, payload),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);

    const switchPriorOffset = matchup?.choiceLockedBad
      ? 18
      : matchup?.isBadMatchup
        ? 30
        : 55;

    for (const sw of bestSwitches) {
      if (!seen.has(sw.choice)) {
        seen.add(sw.choice);
        candidates.push({ choice: sw.choice, prior: sw.score - switchPriorOffset });
      }
    }
  }

  const startTime = Date.now();
  const TIME_BUDGET_MS = 320;

  let oppActions: string[] = ['move 1'];
  const useInputRead =
    Boolean(payload.cheatQueuedPlayerChoice) && Math.random() < INPUT_READ_CHANCE;

  if (useInputRead && payload.cheatQueuedPlayerChoice) {
    oppActions = [payload.cheatQueuedPlayerChoice];
  } else {
    try {
      const probeSim = Battle.fromJSON(activeSnap);
      oppActions = getOpponentCandidateChoices(probeSim, payload);
    } catch {
      return hardRanked[0].choice;
    }
  }

  let bestChoice = candidates[0].choice;
  let bestExpectedValue = -Infinity;

  for (const cand of candidates) {
    if (Date.now() - startTime > TIME_BUDGET_MS) break;

    let worstCaseScore = Infinity;
    let avgScore = 0;
    let evalCount = 0;

    for (const oppChoice of oppActions) {
      if (Date.now() - startTime > TIME_BUDGET_MS) break;

      try {
        const sim = Battle.fromJSON(activeSnap);
        let p1Ok = sim.choose('p1', oppChoice);
        if (!p1Ok) {
          // If input-read branch wasn't legal in cloned state, retry default fallback
          p1Ok = sim.choose('p1', 'default');
        }
        const p2Ok = sim.choose('p2', cand.choice);
        if (!p1Ok && !p2Ok) continue;

        const val = evaluateSimulatedBattleState(sim);
        if (val < worstCaseScore) worstCaseScore = val;
        avgScore += val;
        evalCount++;
      } catch {
        // Ignore invalid branch
      }
    }

    if (evalCount > 0) {
      const mean = avgScore / evalCount;
      const priorWeight = useInputRead ? 0.15 : 0.3;
      let combined = worstCaseScore * 0.45 + mean * 0.55 + cand.prior * priorWeight;

      // Apply voluntary-switch tempo & anti-oscillation penalty so MasterAI commits to attacks
      // unless the current matchup is genuinely bad or the positional gain is overwhelming.
      if (cand.choice.startsWith('switch ')) {
        const swSlot = Number(cand.choice.slice(7));
        const swMon = payload.aiTeam[swSlot - 1];
        let switchPenalty = 0;
        if (!matchup || (!matchup.isBadMatchup && !matchup.choiceLockedBad)) {
          switchPenalty += 22;
        }
        if (!matchup?.immediateOHKODanger && !matchup?.choiceLockedBad) {
          if (consecutiveSwitches === 1) switchPenalty += 34;
          else if (consecutiveSwitches >= 2) switchPenalty += 75;
          if (lastSwitchedOut && swMon?.species === lastSwitchedOut) {
            switchPenalty += 48;
          }
        }
        combined -= switchPenalty;
      }

      if (combined > bestExpectedValue) {
        bestExpectedValue = combined;
        bestChoice = cand.choice;
      }
    }
  }

  return bestChoice;
}
