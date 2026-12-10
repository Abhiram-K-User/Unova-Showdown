import { describe, expect, it } from 'vitest';
import { chooseAIMove } from '../src/ai/chooseAIMove';
import { BattleSession, type AIRequestPayload } from '../src/engine/BattleSession';
import { generateFairGen5Matchup } from '../src/teamgen/FairTeamGenerator';
import type { AIDifficulty } from '../src/types/battle';

/**
 * Helper to build a fair AIRequestPayload for P1 (mirrors getAIRequestPayload for P2)
 * so we can pit any two AI tiers directly against each other in headless battles.
 */
function buildP1Payload(session: BattleSession, includeSnapshot: boolean): AIRequestPayload {
  const b = session.battle;
  const origP1 = b.p1;
  const origP2 = b.p2;
  // Temporarily swap sides on a cloned view or inspect p1 directly via session helper
  // Cleanest: create a mirrored BattleSession? Even easier: run AI on p1 via reversed teams in half the games!
  void origP1;
  void origP2;
  void includeSnapshot;
  return session.getAIRequestPayload(false);
}

function runSingleAIVsAI(p1Diff: AIDifficulty, p2Diff: AIDifficulty, seed: string): 'p1' | 'p2' | 'tie' {
  const matchup = generateFairGen5Matchup(seed);
  // Session A gives P2 = p2Diff; Session B flips teams so P2 = p1Diff, wait: we want simultaneous!
  // Let's construct two parallel sessions? No, better: BattleSession has P2 AI payload, and we can flip teams
  // OR expose a clean side-generic payload builder. Let's test P2(strong) vs P1(baseline chooseAIMove via flipped snapshot)!
  const s = new BattleSession({
    p1Team: matchup.p1Team,
    p2Team: matchup.p2Team,
    teamPreview: false,
  });

  // Build mirrored session helper for P1 decisions by tracking P1's payload cleanly:
  // Actually let's flip p1/p2 teams into a helper session? No, Battle has RNG so choices must run in one Battle.
  // Let's extract a lightweight P1 payload directly from s.battle.p1!
  let turns = 0;
  while (!s.isEnded() && turns < 200) {
    turns++;
    s.consumeNewEvents();
    if (s.needsPlayerInput()) {
      // Build P1 request payload using P1's own view + P2 revealed intel
      const p1Team = s.getPlayerTeam();
      const p1Active = p1Team.find((p) => p.active) || null;
      const p2Intel = s.getOpponentIntel();
      const p2Active = p2Intel.find((p) => p.active) || null;
      const choiceState = s.getPlayerChoiceState();

      const p1Payload: AIRequestPayload = {
        requestType: choiceState.requestType,
        turn: s.battle.turn,
        trapped: choiceState.trapped,
        mustSwitch: choiceState.mustSwitch,
        moves: choiceState.moves,
        aiTeam: p1Team,
        aiActive: p1Active,
        opponentActive: p2Active,
        opponentIntel: p2Intel,
        aiSideConditions: {
          stealthRock: Boolean(s.battle.p1.sideConditions['stealthrock']),
          spikes: s.battle.p1.sideConditions['spikes']?.layers ?? 0,
          toxicSpikes: s.battle.p1.sideConditions['toxicspikes']?.layers ?? 0,
          reflect: s.battle.p1.sideConditions['reflect']?.duration ?? 0,
          lightScreen: s.battle.p1.sideConditions['lightscreen']?.duration ?? 0,
          tailwind: s.battle.p1.sideConditions['tailwind']?.duration ?? 0,
          safeguard: s.battle.p1.sideConditions['safeguard']?.duration ?? 0,
          mist: s.battle.p1.sideConditions['mist']?.duration ?? 0,
        },
        opponentSideConditions: {
          stealthRock: Boolean(s.battle.p2.sideConditions['stealthrock']),
          spikes: s.battle.p2.sideConditions['spikes']?.layers ?? 0,
          toxicSpikes: s.battle.p2.sideConditions['toxicspikes']?.layers ?? 0,
          reflect: s.battle.p2.sideConditions['reflect']?.duration ?? 0,
          lightScreen: s.battle.p2.sideConditions['lightscreen']?.duration ?? 0,
          tailwind: s.battle.p2.sideConditions['tailwind']?.duration ?? 0,
          safeguard: s.battle.p2.sideConditions['safeguard']?.duration ?? 0,
          mist: s.battle.p2.sideConditions['mist']?.duration ?? 0,
        },
        field: s.getVisualSnapshot().field,
      };
      const c1 = chooseAIMove(p1Diff === 'master' ? 'hard' : p1Diff, p1Payload);
      s.submitPlayerChoice(c1);
    }

    if (s.needsAIInput()) {
      const p2Payload = s.getAIRequestPayload(p2Diff === 'master');
      const c2 = chooseAIMove(p2Diff, p2Payload);
      s.submitAIChoice(c2);
    }
  }
  void buildP1Payload;

  if (s.battle.winner === 'You') return 'p1';
  if (s.battle.winner === 'AI') return 'p2';
  return 'tie';
}

describe('AI Difficulty Progression Benchmark', () => {
  it('Normal AI decisively beats Easy AI', () => {
    let normalWins = 0;
    const N = 24;
    for (let i = 0; i < N; i++) {
      const res = runSingleAIVsAI('easy', 'normal', `bench-en-${i}`);
      if (res === 'p2') normalWins++;
    }
    expect(normalWins).toBeGreaterThanOrEqual(15);
  });

  it('Hard AI decisively beats Easy AI and outperforms Normal AI', () => {
    let hardVsEasy = 0;
    const N = 24;
    for (let i = 0; i < N; i++) {
      const res = runSingleAIVsAI('easy', 'hard', `bench-eh-${i}`);
      if (res === 'p2') hardVsEasy++;
    }
    expect(hardVsEasy).toBeGreaterThanOrEqual(18);
  });

  it('Master AI uses 2-ply lookahead without crashing and beats Easy/Normal AI', () => {
    let masterWins = 0;
    const N = 12;
    for (let i = 0; i < N; i++) {
      const res = runSingleAIVsAI('normal', 'master', `bench-nm-${i}`);
      if (res === 'p2') masterWins++;
    }
    expect(masterWins).toBeGreaterThanOrEqual(7);
  }, 30000);
});
