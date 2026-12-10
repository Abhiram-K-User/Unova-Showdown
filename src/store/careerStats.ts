import type { AIDifficulty } from '../types/battle';

export interface DifficultyCareerRecord {
  wins: number;
  losses: number;
  streak: number;
  bestStreak: number;
}

export type CareerStatsMap = Record<AIDifficulty, DifficultyCareerRecord>;

const CAREER_KEY = 'unova_showdown_career_v1';

const EMPTY_RECORD = (): DifficultyCareerRecord => ({
  wins: 0,
  losses: 0,
  streak: 0,
  bestStreak: 0,
});

export function loadCareerStats(): CareerStatsMap {
  const defaults: CareerStatsMap = {
    easy: EMPTY_RECORD(),
    normal: EMPTY_RECORD(),
    hard: EMPTY_RECORD(),
    master: EMPTY_RECORD(),
  };
  if (typeof localStorage === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<CareerStatsMap>;
    return {
      easy: { ...EMPTY_RECORD(), ...parsed.easy },
      normal: { ...EMPTY_RECORD(), ...parsed.normal },
      hard: { ...EMPTY_RECORD(), ...parsed.hard },
      master: { ...EMPTY_RECORD(), ...parsed.master },
    };
  } catch {
    return defaults;
  }
}

export function recordBattleResult(difficulty: AIDifficulty, outcome: 'p1' | 'p2' | 'tie'): CareerStatsMap {
  const stats = loadCareerStats();
  if (outcome === 'tie') return stats;
  const rec = stats[difficulty];
  if (outcome === 'p1') {
    rec.wins += 1;
    rec.streak += 1;
    if (rec.streak > rec.bestStreak) rec.bestStreak = rec.streak;
  } else {
    rec.losses += 1;
    rec.streak = 0;
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(CAREER_KEY, JSON.stringify(stats));
    } catch {
      // ignore storage errors
    }
  }
  return stats;
}
