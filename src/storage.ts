import { games, type GameId } from "./config";
import type { Result } from "./shared/session";
export const storageKey = "numpad-arcade.v1";
export const defaults = {
  mute: false,
  light: true,
  effects: 0.45,
  ui: 0.25,
  motion: false,
  intensity: 0.7,
  level: 0,
};
type Prefs = typeof defaults;
export interface Profile {
  version: 1;
  prefs: Prefs;
  best: Partial<Record<GameId, number>>;
  raceTime: number;
  recent: Result[];
  played: number;
  correct: number;
  wrong: number;
  achievements: string[];
}
export const blank = (): Profile => ({
  version: 1,
  prefs: { ...defaults },
  best: {},
  raceTime: 0,
  recent: [],
  played: 0,
  correct: 0,
  wrong: 0,
  achievements: [],
});
const finite = (n: unknown): n is number =>
  typeof n === "number" && Number.isFinite(n) && n >= 0;
export function decode(raw: string | null) {
  const p = blank();
  try {
    const v = JSON.parse(raw ?? "null");
    if (v?.version !== 1) return p;
    for (const key of ["played", "correct", "wrong", "raceTime"] as const)
      if (finite(v[key])) p[key] = v[key];
    for (const g of games)
      if (finite(v.best?.[g.id])) p.best[g.id] = v.best[g.id];
    for (const key of ["effects", "ui", "intensity", "level"] as const)
      if (finite(v.prefs?.[key]))
        p.prefs[key] =
          key === "level"
            ? Math.min(5, Math.floor(v.prefs[key]))
            : Math.min(1, v.prefs[key]);
    for (const key of ["motion", "mute", "light"] as const)
      if (typeof v.prefs?.[key] === "boolean") p.prefs[key] = v.prefs[key];
    if (Array.isArray(v.achievements))
      p.achievements = v.achievements.filter(
        (a: unknown) => typeof a === "string",
      );
    if (Array.isArray(v.recent))
      p.recent = v.recent
        .filter(
          (r: Result) =>
            r &&
            games.some((g) => g.id === r.game) &&
            [
              "score",
              "correct",
              "wrong",
              "clears",
              "seconds",
              "maxCombo",
              "reaction",
              "date",
              "place",
            ].every((k) => finite(r[k as keyof Result])),
        )
        .slice(0, 30);
  } catch {}
  return p;
}
export function read() {
  try {
    return decode(localStorage.getItem(storageKey));
  } catch {
    return blank();
  }
}
export function save(p: Profile) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
export function preference<K extends keyof Prefs>(key: K, value: Prefs[K]) {
  const p = read();
  p.prefs[key] = value;
  save(p);
  window.dispatchEvent(new Event("preferences"));
}
export function record(p: Profile, r: Result) {
  p.played++;
  p.correct += r.correct;
  p.wrong += r.wrong;
  p.recent = [r, ...p.recent].slice(0, 30);
  p.best[r.game] = Math.max(p.best[r.game] ?? 0, r.score);
  if (r.game === "number-rush" && r.place)
    p.raceTime = p.raceTime ? Math.min(r.seconds, p.raceTime) : r.seconds;
  for (const [name, earned] of [
    ["First round", true],
    ["Clean sweep", r.correct >= 10 && !r.wrong],
    ["Chain reaction", r.maxCombo >= 10],
    ["Arcade explorer", Object.keys(p.best).length === 3],
  ] as const)
    if (earned && !p.achievements.includes(name)) p.achievements.push(name);
  return p;
}
