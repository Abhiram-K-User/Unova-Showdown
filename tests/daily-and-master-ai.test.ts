import { describe, expect, it, vi } from 'vitest';
import { chooseMasterAIMove } from '../src/ai/MasterAI';
import { BattleSession } from '../src/engine/BattleSession';
import {
  computeDailyScore,
  formatDailyShareText,
  formatResetCountdown,
  getDailyArenaForDate,
  getDailyChallengeNumber,
  getDailySeedForDate,
  getMsUntilNextDailyReset,
  recordDailyResult,
} from '../src/store/dailySeed';
import { useBattleStore } from '../src/store/useBattleStore';
import { importShowdownGen5Team } from '../src/teamgen/TeamImporter';

describe('Daily Seed Challenge & Champion MasterAI', () => {
  it('computes deterministic daily seeds, arenas, scores, streaks, and share text', () => {
    const seedA = getDailySeedForDate('2026-11-18');
    const seedB = getDailySeedForDate('2026-11-18');
    expect(seedA).toBe('daily-2026-11-18');
    expect(seedA).toBe(seedB);

    const arenaA = getDailyArenaForDate('2026-11-18');
    const arenaB = getDailyArenaForDate('2026-11-18');
    expect(arenaA).toBe(arenaB);

    const n1 = getDailyChallengeNumber('2026-12-11');
    const n2 = getDailyChallengeNumber('2026-12-12');
    expect(n1).toBe(1);
    expect(n2).toBe(2);

    const masterWin = computeDailyScore({
      outcome: 'p1',
      difficulty: 'master',
      turns: 10,
      remainingAlive: 4,
      remainingHpPct: 65,
    });
    const easyWin = computeDailyScore({
      outcome: 'p1',
      difficulty: 'easy',
      turns: 10,
      remainingAlive: 4,
      remainingHpPct: 65,
    });
    expect(masterWin).toBeGreaterThan(easyWin);
    expect(computeDailyScore({ outcome: 'p2', difficulty: 'master', turns: 8, remainingAlive: 0, remainingHpPct: 0 })).toBe(0);

    const { record } = recordDailyResult({
      dateKey: '2026-11-18',
      outcome: 'p1',
      difficulty: 'master',
      arena: arenaA,
      turns: 12,
      remainingAlive: 4,
      totalTeam: 6,
      remainingHpPct: 64,
    });
    const share = formatDailyShareText(record, 3);
    expect(share).toContain('Daily #');
    expect(share).toContain('VICTORY');
    expect(share).toContain('daily-2026-11-18');
    expect(share).toContain('🟩🟩🟩🟩⬛⬛');

    const ms = getMsUntilNextDailyReset(new Date(2026, 10, 18, 22, 30, 15));
    expect(formatResetCountdown(ms)).toBe('01:29:45');
    expect(formatResetCountdown(-500)).toBe('00:00:00');
  });

  it('starts deterministic daily runs in useBattleStore and records daily completion on win/forfeit', async () => {
    const store = useBattleStore.getState();
    store.setSpeed('instant');
    store.setDifficulty('hard');
    store.setTeamPreviewEnabled(false);

    await store.startDailyBattle();
    const s1 = useBattleStore.getState();
    expect(s1.isDailyRun).toBe(true);
    expect(s1.battleMode).toBe('daily');
    expect(s1.matchup?.seed).toBe(getDailySeedForDate());
    expect(s1.arena).toBe(getDailyArenaForDate());
    const p1Lead1 = s1.playerTeam.map((p) => p.species);

    await useBattleStore.getState().startDailyBattle();
    const s2 = useBattleStore.getState();
    expect(s2.playerTeam.map((p) => p.species)).toEqual(p1Lead1);

    useBattleStore.getState().forfeitBattle();
    expect(useBattleStore.getState().phase).toBe('ended');
    expect(useBattleStore.getState().lastDailyResult?.seed).toBe(getDailySeedForDate());
  }, 15000);

  it('gives MasterAI optional cheat intel & input-reading without exposing unrevealed info in fairLookaheadSnapshot', () => {
    const p1Parsed = importShowdownGen5Team(`Heatran @ Air Balloon
Ability: Flash Fire
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Fire Blast
- Earth Power
- Hidden Power Ice
- Stealth Rock

Gyarados @ Leftovers
Ability: Intimidate
EVs: 252 Atk / 4 SpD / 252 Spe
Jolly Nature
- Dragon Dance
- Waterfall
- Bounce
- Earthquake`);

    const p2Parsed = importShowdownGen5Team(`Latios @ Choice Specs
Ability: Levitate
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Draco Meteor
- Surf
- Thunderbolt
- Psyshock`);

    expect(p1Parsed.ok && p2Parsed.ok).toBe(true);
    if (!p1Parsed.ok || !p2Parsed.ok) return;

    const session = new BattleSession({
      p1Team: p1Parsed.team,
      p2Team: p2Parsed.team,
      teamPreview: false,
      customTeamMode: true,
      seed: 'master-cheat-test',
    });
    session.consumeNewEvents();

    // Player switches Heatran out for Gyarados (which is 4x weak to Thunderbolt, whereas Surf hits Heatran)
    expect(session.submitPlayerChoice('switch 2')).toBe(true);

    const fairOnly = session.getAIRequestPayload(true, false);
    expect(fairOnly.cheatLookaheadSnapshot).toBeUndefined();
    expect(fairOnly.cheatQueuedPlayerChoice).toBeUndefined();

    const withCheat = session.getAIRequestPayload(true, true);
    expect(withCheat.cheatLookaheadSnapshot).toBeDefined();
    expect(withCheat.cheatQueuedPlayerChoice).toBe('switch 2');

    // Force input-reading branch cleanly
    const rngSpy = vi.spyOn(Math, 'random').mockReturnValue(0.1);
    try {
      const choice = chooseMasterAIMove(withCheat);
      // Slot 3 on Latios is Thunderbolt — punishes the incoming Gyarados switch-in!
      expect(choice).toBe('move 3');
    } finally {
      rngSpy.mockRestore();
    }
  });
});
