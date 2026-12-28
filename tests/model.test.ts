import { expect, it } from "vitest";
import {
  accuracy,
  difficulty,
  kph,
  multiplier,
  points,
  seeded,
} from "../src/shared/session";
import {Round} from "../src/categories/numpad/round";
import {keyValue, sequence} from "../src/categories/numpad/typing";
import { blank, decode, record } from "../src/storage";
it("replays all six levels from a seed and introduces symbols gradually", () => {
  const a = seeded(42),
    b = seeded(42);
  for (let i = 0; i < 60; i++) {
    const level = i % 6;
    const value = sequence(level, a);
    expect(value).toBe(sequence(level, b));
    expect(value).toMatch(
      [
        /^\d$/,
        /^\d{2}$/,
        /^\d{3}$/,
        /^\d{4,5}$/,
        /^\d\d\.\d\d$/,
        /^\d\d[.*/+-]\d{3}$/,
      ][level],
    );
  }
});
it("calculates pace, accuracy, combo and difficulty boundaries", () => {
  expect(accuracy(3, 1)).toBe(75);
  expect(accuracy(0, 0)).toBe(0);
  expect(kph(10, 5)).toBe(7200);
  expect(points(3, 5, true)).toBe(1200);
  expect(multiplier(100)).toBe(5);
  expect(difficulty(0, 7)).toBe(0);
  expect(difficulty(0, 8)).toBe(1);
  expect(difficulty(4, 16)).toBe(5);
});
it("maps only physical keypad inputs", () => {
  expect(keyValue("Numpad0")).toBe("0");
  expect(keyValue("Digit1")).toBeUndefined();
  expect(keyValue("NumpadDecimal")).toBe(".");
  expect(keyValue("NumpadDivide")).toBe("/");
});
it("locks the lowest matching target and keeps partial progress on a miss", () => {
  const r = new Round("digit-strike", "arcade", 1, 1);
  r.spawn();
  const [a, b] = r.targets;
  a.code = "12";
  b.code = "13";
  b.y = 0.5;
  r.input("1");
  expect(r.locked).toBe(b.id);
  r.input("2");
  expect(b.index).toBe(1);
  r.input("3");
  expect(r.targets).toEqual([a]);
  expect(r.correct).toBe(2);
  expect(r.wrong).toBe(1);
  expect(r.score).toBe(200);
});
it("settled blocks above a clear descend one row", () => {
  const r = new Round("digit-drop", "arcade", 0, 1);
  r.spawn();
  const [a, b] = r.targets;
  Object.assign(a, { lane: 0, landed: true, y: 1, code: "0" });
  Object.assign(b, { lane: 0, landed: true, y: 5 / 6, code: "1" });
  r.stacks[0] = 2;
  r.input("0");
  expect(b.y).toBeCloseTo(1);
  expect(r.stacks[0]).toBe(1);
});
it("finishes all games through normal elapsed time", () => {
  for (const game of ["digit-strike", "digit-drop", "number-rush"] as const) {
    const r = new Round(game, "arcade", 0, 88);
    for (let f = 0; f < 18000 && !r.done; f++) r.tick(1 / 60);
    expect(r.done).toBe(true);
    expect(r.elapsed).toBeGreaterThan(10);
  }
});
it("handles corrupt data, scores of zero, achievements and history", () => {
  expect(decode("{")).toEqual(blank());
  expect(
    decode('{"version":1,"recent":[null],"prefs":{"level":99}}').prefs.level,
  ).toBe(5);
  const r = new Round("number-rush", "arcade", 0, 1).result();
  const p = record(blank(), { ...r, seconds: 32, place: 1 });
  expect(p.best["number-rush"]).toBe(0);
  expect(p.raceTime).toBe(32);
  expect(p.achievements).toContain("First round");
  expect(decode(JSON.stringify(p))).toEqual(p);
});
