import type { GameId } from "../config";
import { accuracy } from "../shared/session";
import { blank, decode } from "../storage";

export type Metric = "score" | "accuracy";
const count = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : undefined;
export function keyAccuracy(correct: number, wrong: number) {
  const scale = Math.max(correct, wrong);
  return scale ? accuracy(correct / scale, wrong / scale) : undefined;
}

export function statsSnapshot(raw: string | null, blocked = false) {
  const empty = {
    profile: blank(),
    history: [] as ReturnType<typeof blank>["recent"],
    rounds: undefined,
    correct: undefined,
    accuracy: undefined,
    knownHistory: false,
  };
  if (blocked) return { ...empty, status: "blocked" as const };
  if (raw === null)
    return {
      ...empty,
      status: "fresh" as const,
      rounds: 0,
      correct: 0,
      knownHistory: true,
    };
  try {
    const saved = JSON.parse(raw);
    if (saved?.version !== 1)
      return { ...empty, status: "unreadable" as const };

    const profile = decode(raw);
    const history = profile.recent
      .filter((round) => Number.isFinite(new Date(round.date).getTime()))
      .sort((a, b) => b.date - a.date);
    const rounds = count(saved.played),
      correct = count(saved.correct),
      wrong = count(saved.wrong);
    const knownHistory =
      Array.isArray(saved.recent) &&
      history.length === Math.min(30, saved.recent.length);
    const partial =
      rounds === undefined ||
      correct === undefined ||
      wrong === undefined ||
      !knownHistory;
    return {
      profile,
      history,
      rounds,
      correct,
      knownHistory,
      accuracy:
        correct === undefined || wrong === undefined
          ? undefined
          : keyAccuracy(correct, wrong),
      status: partial ? ("partial" as const) : ("ready" as const),
    };
  } catch {
    return { ...empty, status: "unreadable" as const };
  }
}

export function progressPoints(
  snapshot: ReturnType<typeof statsSnapshot>,
  game: GameId,
  metric: Metric,
) {
  return snapshot.history
    .filter((round) => round.game === game)
    .reverse()
    .flatMap((round) => {
      const value =
        metric === "score"
          ? round.score
          : keyAccuracy(round.correct, round.wrong);
      return value === undefined ? [] : [{ round, value }];
    });
}

export function chartCeiling(max: number, metric: Metric) {
  if (metric === "accuracy") return 100;
  if (max <= 4) return 4;
  const step = max / 4,
    magnitude = 10 ** Math.floor(Math.log10(step));
  const nice =
    [1, 2, 2.5, 5, 10].find((candidate) => step <= candidate * magnitude) ?? 10;
  return Math.min(Number.MAX_VALUE, nice * magnitude * 4);
}
