export type GamePhase =
  | 'menu'
  | 'countdown'
  | 'flying'
  | 'storm-warning'
  | 'banking'
  | 'storm-loss'
  | 'results';

export type DifficultyKey = 'rookie' | 'pilot' | 'captain';

export interface DifficultyConfig {
  key: DifficultyKey;
  label: string;
  tagline: string;
  minDigits: number;
  maxDigits: number;
  /** Codes completed needed to step up code length */
  codesPerLengthStep: number;
  /** Base multiplier growth rate per second */
  multBaseRate: number;
  /** Extra multiplier acceleration with elapsed seconds */
  multAccelRate: number;
  /** Boost multiplier rate factor on code completion */
  boostRateFactor: number;
  /** Min/max seconds before hidden storm hits */
  stormMinSec: number;
  stormMaxSec: number;
  /** Fraction of storm time before storm when subtle warnings begin (randomized around this) */
  warningLeadMinSec: number;
  warningLeadMaxSec: number;
  /** Warning visual strength multiplier (1.0 = normal, >1 = stronger, <1 = subtler) */
  warningStrength: number;
  /** Base points per correct digit */
  pointsPerDigit: number;
  /** Code completion bonus multiplier */
  codeBonusFactor: number;
  /** Penalty points on wrong digit */
  wrongPenalty: number;
}

export interface DigitStat {
  attempts: number;
  errors: number;
  totalMs: number;
}

export type DigitStatsMap = Record<string, DigitStat>;

export interface PersistedStats {
  bestBankedScore: number;
  bestMultiplier: number;
  totalFlights: number;
  successfulLandings: number;
  stormLosses: number;
  bestAccuracy: number;
  bestDpm: number;
  preferredDifficulty: DifficultyKey;
  muted: boolean;
  digitStats: DigitStatsMap;
  earlyBankStreak: number;
}

export interface SessionStats {
  totalBankedScore: number;
  flightsPlayed: number;
  successfulLandings: number;
  stormLosses: number;
  bestMultiplier: number;
}

export interface FlightResult {
  outcome: 'banked' | 'storm';
  bankedPoints: number;
  lostPoints: number;
  unbankedPoints: number;
  finalMultiplier: number;
  codesCompleted: number;
  digitsTyped: number;
  correctDigits: number;
  wrongDigits: number;
  accuracy: number;
  dpm: number;
  bestCombo: number;
  flightSeconds: number;
  reaction: number;
  coachingTip: string;
  isNewBestScore: boolean;
  isNewBestMultiplier: boolean;
  flightDigitStats: DigitStatsMap;
}

export interface FloatingPopup {
  id: number;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  scale: number;
}
