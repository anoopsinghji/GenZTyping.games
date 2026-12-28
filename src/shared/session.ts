import type { GameId } from "../config";
export type Mode = "arcade" | "practice" | "daily";
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export function difficulty(start: number, clears: number) {
  return Math.min(5, start + Math.floor(clears / 8));
}
export const multiplier = (combo: number) =>
  Math.min(5, 1 + Math.floor(combo / 5));
export const points = (length: number, combo: number, bonus: boolean) =>
  length * 100 * multiplier(combo) * (bonus ? 2 : 1);
export const accuracy = (correct: number, wrong: number) =>
  correct + wrong ? Math.round((1000 * correct) / (correct + wrong)) / 10 : 0;
export const kph = (correct: number, seconds: number) =>
  seconds > 0 ? Math.round((correct * 3600) / seconds) : 0;
export interface Result {
  game: GameId;
  mode: Mode;
  score: number;
  correct: number;
  wrong: number;
  clears: number;
  seconds: number;
  maxCombo: number;
  reaction: number;
  date: number;
  place: number;
}
export const levels = [
  "Beginner",
  "Easy",
  "Medium",
  "Hard",
  "Expert",
  "Master",
];
