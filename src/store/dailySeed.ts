import type { AIDifficulty, BattleArenaId } from '../types/battle';

export interface DailyRunRecord {
  dateKey: string;
  challengeNumber: number;
  seed: string;
  outcome: 'p1' | 'p2';
  difficulty: AIDifficulty;
  arena: BattleArenaId;
  turns: number;
  remainingAlive: number;
  totalTeam: number;
  remainingHpPct: number;
  score: number;
  completedAt: string;
}

export interface DailyProgressState {
  dailyStreak: number;
  bestDailyStreak: number;
  lastWinDateKey: string | null;
  completedDates: Record<string, DailyRunRecord>;
}

const DAILY_STORAGE_KEY = 'unova_showdown_daily_v1';
const DAILY_ARENAS: BattleArenaId[] = [
  'grassland',
  'forest',
  'subway',
  'cave',
  'city',
  'league',
  'desert',
  'snow',
];
const EPOCH_UTC_MS = Date.UTC(2026, 11, 11); // 2026-12-11 = Day #1

const DIFFICULTY_MULT: Record<AIDifficulty, number> = {
  easy: 0.75,
  normal: 1.0,
  hard: 1.3,
  master: 1.7,
};

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function getMsUntilNextDailyReset(now = new Date()): number {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, nextMidnight.getTime() - now.getTime());
}

export function formatResetCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function getDailyDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function parseDateKeyUtcMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return EPOCH_UTC_MS;
  return Date.UTC(y, m - 1, d);
}

export function getDailyChallengeNumber(dateKey = getDailyDateKey()): number {
  const diffDays = Math.floor((parseDateKeyUtcMs(dateKey) - EPOCH_UTC_MS) / 86400000);
  return Math.max(1, diffDays + 1);
}

export function getPreviousDateKey(dateKey: string): string {
  const prevMs = parseDateKeyUtcMs(dateKey) - 86400000;
  const d = new Date(prevMs);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function getDailySeedForDate(dateKey = getDailyDateKey()): string {
  return `daily-${dateKey}`;
}

export function getDailyArenaForDate(dateKey = getDailyDateKey()): BattleArenaId {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return DAILY_ARENAS[hash % DAILY_ARENAS.length];
}

export function computeDailyScore(params: {
  outcome: 'p1' | 'p2';
  difficulty: AIDifficulty;
  turns: number;
  remainingAlive: number;
  remainingHpPct: number;
}): number {
  if (params.outcome !== 'p1') return 0;
  const baseWin = 500;
  const aliveBonus = params.remainingAlive * 85;
  const hpBonus = Math.round(params.remainingHpPct * 4);
  const speedBonus = Math.max(0, 320 - Math.max(0, params.turns - 6) * 14);
  return Math.round((baseWin + aliveBonus + hpBonus + speedBonus) * DIFFICULTY_MULT[params.difficulty]);
}

export function loadDailyProgress(): DailyProgressState {
  const defaults: DailyProgressState = {
    dailyStreak: 0,
    bestDailyStreak: 0,
    lastWinDateKey: null,
    completedDates: {},
  };
  if (typeof localStorage === 'undefined') return defaults;
  try {
    const raw = localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<DailyProgressState>;
    return {
      dailyStreak: parsed.dailyStreak ?? 0,
      bestDailyStreak: parsed.bestDailyStreak ?? 0,
      lastWinDateKey: parsed.lastWinDateKey ?? null,
      completedDates: parsed.completedDates ?? {},
    };
  } catch {
    return defaults;
  }
}

export function recordDailyResult(input: {
  dateKey?: string;
  outcome: 'p1' | 'p2';
  difficulty: AIDifficulty;
  arena: BattleArenaId;
  turns: number;
  remainingAlive: number;
  totalTeam: number;
  remainingHpPct: number;
}): { progress: DailyProgressState; record: DailyRunRecord } {
  const dateKey = input.dateKey || getDailyDateKey();
  const progress = loadDailyProgress();
  const challengeNumber = getDailyChallengeNumber(dateKey);
  const score = computeDailyScore(input);

  const record: DailyRunRecord = {
    dateKey,
    challengeNumber,
    seed: getDailySeedForDate(dateKey),
    outcome: input.outcome,
    difficulty: input.difficulty,
    arena: input.arena,
    turns: input.turns,
    remainingAlive: input.remainingAlive,
    totalTeam: input.totalTeam,
    remainingHpPct: Math.round(input.remainingHpPct),
    score,
    completedAt: new Date().toISOString(),
  };

  // Preserve the player's first official win score if replayed, or keep best win on the day
  const existing = progress.completedDates[dateKey];
  if (!existing || (existing.outcome !== 'p1' && input.outcome === 'p1') || score > existing.score) {
    progress.completedDates[dateKey] = record;
  }

  if (input.outcome === 'p1') {
    if (progress.lastWinDateKey !== dateKey) {
      const yesterday = getPreviousDateKey(dateKey);
      progress.dailyStreak = progress.lastWinDateKey === yesterday ? progress.dailyStreak + 1 : 1;
      progress.lastWinDateKey = dateKey;
      if (progress.dailyStreak > progress.bestDailyStreak) {
        progress.bestDailyStreak = progress.dailyStreak;
      }
    }
  } else if (!existing) {
    const yesterday = getPreviousDateKey(dateKey);
    if (progress.lastWinDateKey !== yesterday && progress.lastWinDateKey !== dateKey) {
      progress.dailyStreak = 0;
    }
  }

  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage quota errors
    }
  }

  return { progress, record: progress.completedDates[dateKey] };
}

export function formatDailyShareText(record: DailyRunRecord, dailyStreak: number): string {
  const trainerByDiff: Record<AIDifficulty, string> = {
    easy: 'Youngster (Easy)',
    normal: 'Ace Trainer (Normal)',
    hard: 'Subway Boss Ingo (Hard)',
    master: 'Champion Iris (Master)',
  };
  const blocks = Array.from({ length: Math.max(1, record.totalTeam) }, (_, i) =>
    i < record.remainingAlive ? (record.outcome === 'p1' ? '🟩' : '🟨') : '⬛'
  ).join('');
  const statusLine = record.outcome === 'p1' ? '🏆 VICTORY' : '❌ DEFEAT';

  return [
    `UNOVA SHOWDOWN: Daily #${record.challengeNumber} (${record.dateKey})`,
    `${statusLine} vs ${trainerByDiff[record.difficulty]}`,
    `Score: ${record.score.toLocaleString()} • Turns: ${record.turns} • Alive: ${record.remainingAlive}/${record.totalTeam} (${record.remainingHpPct}% HP)${dailyStreak > 0 ? ` • Streak: ${dailyStreak}🔥` : ''}`,
    `${blocks} | Seed: ${record.seed}`,
  ].join('\n');
}
