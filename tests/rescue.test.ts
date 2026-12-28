import { expect, test } from "vitest";
import {
  RescueRound,
  tuning,
  difficulty,
  type Cue,
} from "../src/categories/numpad/rescue/model";
test("earliest arrival locks, wrong keys keep progress, and flying targets survive until impact", () => {
  const events: Cue[] = [];
  const r = new RescueRound(
    () => 0.1,
    (c) => events.push(c),
  );
  r.tick(0.01);
  r.untilSpawn = 0;
  r.tick(0.01);
  r.sharks[1].speed *= 2;
  const target = r.sharks[1];
  r.type("1");
  expect(r.locked).toBe(target.id);
  r.type("9");
  expect(target.progress).toBe(1);
  expect(r.lives).toBe(3);
  r.type("1");
  expect(target.phase).toBe("flight");
  expect(r.score).toBe(0);
  r.tick(tuning.launch);
  expect(target.phase).toBe("sink");
  expect(r.score).toBeGreaterThan(100);
  r.tick(tuning.sink);
  expect(r.sharks).not.toContain(target);
  expect(events).toEqual(["key", "wrong", "key", "throw", "impact", "splash"]);
});
test("waves grow from two to six digits, escapes exhaust lives, combos cap", () => {
  const r = new RescueRound(() => 0.99);
  for (let wave = 1; wave <= 8; wave++) {
    while (!r.waveDone) {
      r.tick(0.04);
      for (const s of r.sharks.filter((s) => s.phase === "swim"))
        for (const digit of s.code) r.type(digit);
    }
    expect(r.lives).toBe(3);
    expect(r.spawned).toBe(difficulty(wave).quota);
    r.nextWave();
  }
  expect(r.multiplier).toBe(5);
  r.tick(0.01);
  expect(r.sharks[0].code.length).toBe(6);
  while (r.lives) r.tick(0.05);
  const end = r.elapsed;
  r.tick(1);
  expect(r.elapsed).toBe(end);
});
