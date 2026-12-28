import type { DifficultyKey, DigitStatsMap, PersistedStats } from './types';

export const flightLogKey = 'genztyping_altitude_rush_v1';

export function createEmptyDigitStats(): DigitStatsMap {
  const map: DigitStatsMap = {};
  for (let i = 0; i <= 9; i++) {
    map[String(i)] = { attempts: 0, errors: 0, totalMs: 0 };
  }
  return map;
}

export function createDefaultStats(): PersistedStats {
  return {
    bestBankedScore: 0,
    bestMultiplier: 1.0,
    totalFlights: 0,
    successfulLandings: 0,
    stormLosses: 0,
    bestAccuracy: 0,
    bestDpm: 0,
    preferredDifficulty: 'pilot',
    muted: false,
    digitStats: createEmptyDigitStats(),
    earlyBankStreak: 0,
  };
}

export function loadPersistedStats(): PersistedStats {
  const fallback = createDefaultStats();
  try {
    const raw = window.localStorage.getItem(flightLogKey);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedStats>;
    const validDiff: DifficultyKey =
      parsed.preferredDifficulty === 'rookie' ||
      parsed.preferredDifficulty === 'pilot' ||
      parsed.preferredDifficulty === 'captain'
        ? parsed.preferredDifficulty
        : 'pilot';

    const digitStats = createEmptyDigitStats();
    if (parsed.digitStats && typeof parsed.digitStats === 'object') {
      for (let i = 0; i <= 9; i++) {
        const k = String(i);
        const entry = parsed.digitStats[k];
        if (entry && typeof entry === 'object') {
          digitStats[k] = {
            attempts: Math.max(0, Number(entry.attempts) || 0),
            errors: Math.max(0, Number(entry.errors) || 0),
            totalMs: Math.max(0, Number(entry.totalMs) || 0),
          };
        }
      }
    }

    return {
      bestBankedScore: Math.max(0, Math.round(Number(parsed.bestBankedScore) || 0)),
      bestMultiplier: Math.max(1.0, Number(parsed.bestMultiplier) || 1.0),
      totalFlights: Math.max(0, Math.round(Number(parsed.totalFlights) || 0)),
      successfulLandings: Math.max(0, Math.round(Number(parsed.successfulLandings) || 0)),
      stormLosses: Math.max(0, Math.round(Number(parsed.stormLosses) || 0)),
      bestAccuracy: Math.min(100, Math.max(0, Number(parsed.bestAccuracy) || 0)),
      bestDpm: Math.max(0, Math.round(Number(parsed.bestDpm) || 0)),
      preferredDifficulty: validDiff,
      muted: Boolean(parsed.muted),
      digitStats,
      earlyBankStreak: Math.max(0, Math.round(Number(parsed.earlyBankStreak) || 0)),
    };
  } catch {
    return fallback;
  }
}

export function savePersistedStats(stats: PersistedStats): void {
  try {
    window.localStorage.setItem(flightLogKey, JSON.stringify(stats));
  } catch {
    // Ignore quota or private-mode errors gracefully
  }
}
