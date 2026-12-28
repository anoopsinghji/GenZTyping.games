import type { DifficultyConfig, DigitStatsMap, FlightResult, PersistedStats } from './types';

function isBoringCode(code: string): boolean {
  // All same digit (e.g. 1111, 0000)
  if (/^(\d)\1+$/.test(code)) return true;

  // 3 identical digits in a row (e.g. 2229)
  if (/(\d)\1\1/.test(code)) return true;

  // Strictly sequential ascending or descending (e.g. 1234, 6789, 9876)
  let asc = true;
  let desc = true;
  for (let i = 1; i < code.length; i++) {
    const diff = code.charCodeAt(i) - code.charCodeAt(i - 1);
    if (diff !== 1) asc = false;
    if (diff !== -1) desc = false;
  }
  if (asc || desc) return true;

  // Simple alternating pair of length >= 4 (e.g. 1212, 5050)
  if (code.length >= 4 && code[0] === code[2] && code[1] === code[3]) {
    return true;
  }

  return false;
}

export interface DigitHealth {
  digit: string;
  avgMs: number;
  errorRate: number;
  attempts: number;
  status: 'unseen' | 'fast' | 'ok' | 'weak';
  weaknessScore: number;
}

export function analyzeDigitHealth(digitStats: DigitStatsMap): DigitHealth[] {
  const results: DigitHealth[] = [];
  let totalAttempts = 0;
  let totalMs = 0;

  for (let i = 0; i <= 9; i++) {
    const s = digitStats[String(i)];
    if (s && s.attempts > 0) {
      totalAttempts += s.attempts;
      totalMs += s.totalMs;
    }
  }
  const overallAvgMs = totalAttempts > 0 ? totalMs / totalAttempts : 420;

  for (let i = 0; i <= 9; i++) {
    const d = String(i);
    const s = digitStats[d] ?? { attempts: 0, errors: 0, totalMs: 0 };
    if (s.attempts === 0) {
      results.push({
        digit: d,
        avgMs: 0,
        errorRate: 0,
        attempts: 0,
        status: 'unseen',
        weaknessScore: 0,
      });
      continue;
    }

    const avgMs = s.totalMs / s.attempts;
    const errorRate = s.errors / (s.attempts + s.errors);
    const speedRatio = avgMs / Math.max(220, overallAvgMs);
    const weaknessScore = errorRate * 2.4 + Math.max(0, speedRatio - 1.0) * 1.1;

    let status: 'fast' | 'ok' | 'weak' = 'ok';
    if (errorRate >= 0.16 || (s.attempts >= 2 && speedRatio >= 1.28)) {
      status = 'weak';
    } else if (errorRate <= 0.04 && avgMs <= Math.max(460, overallAvgMs * 1.02)) {
      status = 'fast';
    }

    results.push({
      digit: d,
      avgMs: Math.round(avgMs),
      errorRate,
      attempts: s.attempts,
      status,
      weaknessScore,
    });
  }

  return results;
}

export function findWeakestDigit(digitStats: DigitStatsMap): DigitHealth | null {
  const health = analyzeDigitHealth(digitStats);
  let weakest: DigitHealth | null = null;
  for (const h of health) {
    if (h.attempts < 2) continue;
    if (h.status === 'weak' && (!weakest || h.weaknessScore > weakest.weaknessScore)) {
      weakest = h;
    }
  }
  return weakest;
}

export class FlightCodeGenerator {
  private recentCounts: number[] = new Array(10).fill(0);
  private lastCode = '';

  public resetForFlight(): void {
    this.recentCounts.fill(0);
    this.lastCode = '';
  }

  public getCodeLength(codesCompleted: number, diff: DifficultyConfig): number {
    const steps = Math.floor(codesCompleted / diff.codesPerLengthStep);
    return Math.min(diff.maxDigits, diff.minDigits + steps);
  }

  public nextCode(
    codesCompleted: number,
    diff: DifficultyConfig,
    combinedDigitStats: DigitStatsMap
  ): string {
    const length = this.getCodeLength(codesCompleted, diff);
    const health = analyzeDigitHealth(combinedDigitStats);

    // Build sampling weights:
    // - Encourage coverage of all 0-9 digits by boosting less-recently-seen digits
    // - Gently boost weak digits after the first 2 codes so practice feels natural
    const weights: number[] = new Array(10).fill(1);
    const minCount = Math.min(...this.recentCounts);
    const applyWeakBias = codesCompleted >= 2;

    for (let i = 0; i < 10; i++) {
      const scarcityBoost = this.recentCounts[i] <= minCount ? 1.55 : 1.0;
      let weakBoost = 1.0;
      if (applyWeakBias && health[i].attempts >= 2) {
        if (health[i].status === 'weak') {
          weakBoost = 1.55;
        } else if (health[i].weaknessScore > 0.25) {
          weakBoost = 1.25;
        }
      }
      weights[i] = scarcityBoost * weakBoost;
    }

    for (let attempt = 0; attempt < 24; attempt++) {
      let code = '';
      for (let pos = 0; pos < length; pos++) {
        const digit = this.sampleDigit(weights);
        code += digit;
      }
      if (!isBoringCode(code) && code !== this.lastCode) {
        this.lastCode = code;
        for (const ch of code) {
          this.recentCounts[Number(ch)]++;
        }
        return code;
      }
    }

    // Fallback guaranteed non-boring code
    const fallback = '482951'.slice(0, length);
    this.lastCode = fallback;
    return fallback;
  }

  private sampleDigit(weights: number[]): string {
    let sum = 0;
    for (let i = 0; i < 10; i++) sum += weights[i];
    let r = Math.random() * sum;
    for (let i = 0; i < 10; i++) {
      r -= weights[i];
      if (r <= 0) return String(i);
    }
    return String(Math.floor(Math.random() * 10));
  }
}

export function generateCoachingTip(
  result: Omit<FlightResult, 'coachingTip'>,
  persisted: PersistedStats
): string {
  const weakDigit = findWeakestDigit(result.flightDigitStats) ?? findWeakestDigit(persisted.digitStats);

  if (result.digitsTyped < 5) {
    return 'Warm up your right hand on 4-5-6 and type a couple of codes before banking!';
  }
  if (result.accuracy < 86) {
    return 'Slow down 10% and aim for clean digits. Accuracy builds your multiplier faster.';
  }
  if (weakDigit && weakDigit.errorRate >= 0.18) {
    return `Digit ${weakDigit.digit} is slowing you down. It will appear more in practice codes.`;
  }
  if (result.outcome === 'banked' && (result.finalMultiplier < 1.55 || persisted.earlyBankStreak >= 2)) {
    return 'Try staying one more code when the sky is still calm to grow your multiplier.';
  }
  if (result.dpm < 75) {
    return "Keep your fingers resting on 4-5-6 and reach without looking down.";
  }
  if (weakDigit) {
    return `Digit ${weakDigit.digit} took a little extra time. We'll mix it into upcoming flight codes.`;
  }
  if (result.outcome === 'storm') {
    return 'Great altitude! Watch for darkened clouds and wind streaks — hit Enter just as the storm builds.';
  }
  if (result.accuracy >= 97 && result.dpm >= 110) {
    return 'Crisp numpad rhythm! Try pushing one more code or stepping up a difficulty tier.';
  }
  return 'Smooth landing! Keep a steady cadence on 4-5-6 to chain 25+ combos.';
}
