import type { DifficultyConfig, DifficultyKey } from './types';

export const DIFFICULTIES: Record<DifficultyKey, DifficultyConfig> = {
  rookie: {
    key: 'rookie',
    label: 'Rookie',
    tagline: '3–4 digits · Calm skies',
    minDigits: 3,
    maxDigits: 4,
    codesPerLengthStep: 4,
    multBaseRate: 0.032,
    multAccelRate: 0.0014,
    boostRateFactor: 1.55,
    stormMinSec: 38,
    stormMaxSec: 62,
    warningLeadMinSec: 9,
    warningLeadMaxSec: 15,
    warningStrength: 1.25,
    pointsPerDigit: 22,
    codeBonusFactor: 1.0,
    wrongPenalty: 12,
  },
  pilot: {
    key: 'pilot',
    label: 'Pilot',
    tagline: '3–5 digits · Balanced',
    minDigits: 3,
    maxDigits: 5,
    codesPerLengthStep: 3,
    multBaseRate: 0.044,
    multAccelRate: 0.0021,
    boostRateFactor: 1.75,
    stormMinSec: 26,
    stormMaxSec: 52,
    warningLeadMinSec: 6.5,
    warningLeadMaxSec: 12,
    warningStrength: 1.0,
    pointsPerDigit: 28,
    codeBonusFactor: 1.25,
    wrongPenalty: 18,
  },
  captain: {
    key: 'captain',
    label: 'Captain',
    tagline: '4–6 digits · High stakes',
    minDigits: 4,
    maxDigits: 6,
    codesPerLengthStep: 3,
    multBaseRate: 0.062,
    multAccelRate: 0.003,
    boostRateFactor: 1.95,
    stormMinSec: 19,
    stormMaxSec: 42,
    warningLeadMinSec: 4.5,
    warningLeadMaxSec: 9,
    warningStrength: 0.72,
    pointsPerDigit: 36,
    codeBonusFactor: 1.6,
    wrongPenalty: 25,
  },
};

export const COMBO_TIERS = [
  { min: 50, label: 'SUPERCHARGED', color: '#FF4F8B', glow: 'rgba(255, 79, 139, 0.55)', level: 3 },
  { min: 25, label: 'BLAZING', color: '#FF8A2B', glow: 'rgba(255, 138, 43, 0.5)', level: 2 },
  { min: 10, label: 'ON FIRE', color: '#84E116', glow: 'rgba(132, 225, 22, 0.45)', level: 1 },
] as const;

export function getComboTier(combo: number): {
  level: number;
  label: string;
  color: string;
  glow: string;
} {
  for (const tier of COMBO_TIERS) {
    if (combo >= tier.min) {
      return tier;
    }
  }
  return { level: 0, label: '', color: '#5D6C89', glow: 'transparent' };
}

export const NUMPAD_LAYOUT: Array<{ key: string; label: string; kind: 'digit' | 'enter' }> = [
  { key: '7', label: '7', kind: 'digit' },
  { key: '8', label: '8', kind: 'digit' },
  { key: '9', label: '9', kind: 'digit' },
  { key: '4', label: '4', kind: 'digit' },
  { key: '5', label: '5', kind: 'digit' },
  { key: '6', label: '6', kind: 'digit' },
  { key: '1', label: '1', kind: 'digit' },
  { key: '2', label: '2', kind: 'digit' },
  { key: '3', label: '3', kind: 'digit' },
  { key: '0', label: '0', kind: 'digit' },
  { key: 'Enter', label: 'BANK ↵', kind: 'enter' },
];
