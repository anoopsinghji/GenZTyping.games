import { expect, test } from "vitest";
import {
  chartCeiling,
  keyAccuracy,
  progressPoints,
  statsSnapshot,
} from "../src/stats/model";
import type { Result } from "../src/shared/session";

const result: Result = {
  game: "digit-strike",
  mode: "arcade",
  score: 0,
  correct: 0,
  wrong: 5,
  clears: 0,
  seconds: 12,
  maxCombo: 0,
  reaction: 0,
  date: 1720000000000,
  place: 0,
};

test("keeps a true zero and distinguishes it from missing legacy fields", () => {
  const data = statsSnapshot(
    JSON.stringify({
      version: 1,
      best: { "digit-strike": 0, "number-rush": 700 },
      recent: [result],
      played: 45,
      correct: 9,
      wrong: 3,
    }),
  );
  expect(data.status).toBe("ready");
  expect(data.rounds).toBe(45);
  expect(data.accuracy).toBe(75);
  expect(data.profile.best["digit-strike"]).toBe(0);
  expect(data.profile.best["digit-drop"]).toBeUndefined();
  expect(
    progressPoints(data, "digit-strike", "score").map((p) => p.value),
  ).toEqual([0]);
  expect(
    progressPoints(data, "digit-strike", "accuracy").map((p) => p.value),
  ).toEqual([0]);
  expect(progressPoints(data, "number-rush", "score")).toEqual([]);
  const older = statsSnapshot(
    JSON.stringify({ version: 1, best: { "digit-strike": 0 } }),
  );
  expect(older.status).toBe("partial");
  expect(older.knownHistory).toBe(false);
  expect(older.rounds).toBeUndefined();
  expect(older.profile.best["digit-strike"]).toBe(0);
});

test("orders recorded rounds and excludes unknown dates and unmeasured accuracies", () => {
  const recent = [
    { ...result, date: result.date + 100, correct: 0, wrong: 0, score: 100 },
    { ...result, date: 9e18, score: 800 },
    { ...result, date: result.date - 100, correct: 4, wrong: 1, score: 400 },
    { ...result, game: "digit-drop", score: 200 },
  ];
  const data = statsSnapshot(
    JSON.stringify({ version: 1, played: 4, correct: 4, wrong: 1, recent }),
  );
  expect(data.knownHistory).toBe(false);
  expect(
    progressPoints(data, "digit-strike", "score").map((p) => p.value),
  ).toEqual([400, 100]);
  expect(
    progressPoints(data, "digit-strike", "accuracy").map((p) => p.value),
  ).toEqual([80]);
  expect(keyAccuracy(0, 0)).toBeUndefined();
  expect(chartCeiling(0, "score")).toBe(4);
  expect(chartCeiling(789, "score")).toBe(800);
  expect(chartCeiling(88, "accuracy")).toBe(100);
});

test("separates new, corrupted, unsupported and inaccessible profiles", () => {
  expect(statsSnapshot(null).status).toBe("fresh");
  expect(statsSnapshot(null).rounds).toBe(0);
  expect(statsSnapshot("not JSON").status).toBe("unreadable");
  expect(statsSnapshot('{"version":2}').status).toBe("unreadable");
  expect(statsSnapshot(null, true).status).toBe("blocked");
});
