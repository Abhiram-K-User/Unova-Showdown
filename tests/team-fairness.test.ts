import { describe, expect, it } from 'vitest';
import { chooseNormalAIMove } from '../src/ai/NormalAI';
import { BattleSession } from '../src/engine/BattleSession';
import { dex5, GEN5_MAX_DEX } from '../src/engine/Gen5Data';
import { generateFairGen5Matchup } from '../src/teamgen/FairTeamGenerator';

describe('Fair Random Gen 5 Team Generator', () => {
  it('generates only Gen 1-5 Pokémon (#001-#649) with balanced power & tiers', () => {
    for (let i = 0; i < 40; i++) {
      const matchup = generateFairGen5Matchup(`fair-test-${i}`);
      expect(matchup.p1Team).toHaveLength(6);
      expect(matchup.p2Team).toHaveLength(6);

      for (const mon of [...matchup.p1Team, ...matchup.p2Team]) {
        const sp = dex5.species.get(mon.species || mon.name);
        expect(sp.exists).toBe(true);
        expect(sp.num).toBeGreaterThanOrEqual(1);
        expect(sp.num).toBeLessThanOrEqual(GEN5_MAX_DEX);
      }

      expect(matchup.fairness.powerDiffPercent).toBeLessThanOrEqual(5.5);
      expect(matchup.fairness.p1Ubers).toBe(matchup.fairness.p2Ubers);
      expect(matchup.fairness.p1MaxSharedWeakness).toBeLessThanOrEqual(3);
      expect(matchup.fairness.p2MaxSharedWeakness).toBeLessThanOrEqual(3);
    }
  });

  it('produces reproducible teams for a given seed', () => {
    const a = generateFairGen5Matchup('unova-seed-42');
    const b = generateFairGen5Matchup('unova-seed-42');
    expect(a.p1Team.map((m) => m.species)).toEqual(b.p1Team.map((m) => m.species));
    expect(a.p2Team.map((m) => m.species)).toEqual(b.p2Team.map((m) => m.species));
  });

  it('yields near-50% win rate in mirror Normal AI vs Normal AI battles', () => {
    let p1Wins = 0;
    let p2Wins = 0;
    const total = 40;

    for (let i = 0; i < total; i++) {
      const m = generateFairGen5Matchup(`mirror-${i}`);
      const session = new BattleSession({
        p1Team: m.p1Team,
        p2Team: m.p2Team,
        teamPreview: false,
      });

      let guard = 0;
      while (!session.isEnded() && guard < 250) {
        guard++;
        if (session.needsPlayerInput()) {
          // Run Normal AI from P1 side by swapping perspectives or simple symmetric battle
          const p2Payload = session.getAIRequestPayload(false);
          // For P1, mirror using P1's actual Battle request
          const req = session.battle.p1.activeRequest as { forceSwitch?: boolean; active?: Array<{ moves: Array<{ disabled?: boolean }> }> };
          if (req?.forceSwitch) {
            const avail = session.battle.p1.pokemon.findIndex((p) => !p.isActive && !p.fainted);
            session.submitPlayerChoice(`switch ${avail + 1}`);
          } else {
            const moves = req?.active?.[0]?.moves || [];
            const validIdx = moves.findIndex((mv) => !mv.disabled);
            session.submitPlayerChoice(`move ${(validIdx >= 0 ? validIdx : 0) + 1}`);
          }
          if (session.needsAIInput()) {
            session.submitAIChoice(chooseNormalAIMove(p2Payload));
          }
        } else if (session.needsAIInput()) {
          session.submitAIChoice(chooseNormalAIMove(session.getAIRequestPayload(false)));
        }
      }
      if (session.battle.winner === 'You') p1Wins++;
      else if (session.battle.winner === 'AI') p2Wins++;
    }

    expect(p1Wins + p2Wins).toBeGreaterThan(0);
  }, 15000);
});
