import type { CabinetId } from "../../config";
import {
  accuracy,
  difficulty,
  points,
  seeded,
  type Mode,
  type Result,
} from "../../shared/session";
import { numpadSequences } from "./typing";
export interface Target {
  id: number;
  lane: number;
  y: number;
  code: string;
  index: number;
  bonus: boolean;
  fast: boolean;
  born: number;
  landed: boolean;
}
export class Round {
  targets: Target[] = [];
  elapsed = 0;
  score = 0;
  correct = 0;
  wrong = 0;
  clears = 0;
  combo = 0;
  maxCombo = 0;
  shields = 3;
  speed = 16;
  distance = 0;
  place = 0;
  done = false;
  locked = 0;
  reactionTotal = 0;
  reactions = 0;
  lastSpawn = 0;
  serial = 0;
  boost = 0;
  weak: Record<string, number> = {};
  stacks = [0, 0, 0, 0, 0];
  random: () => number;
  constructor(
    readonly game: CabinetId,
    readonly mode: Mode,
    readonly start: number,
    seed: number,
  ) {
    this.random = seeded(seed);
    this.spawn();
  }
  get level() {
    const base = difficulty(this.start, this.clears);
    return this.mode === "practice" &&
      this.wrong > 2 &&
      accuracy(this.correct, this.wrong) < 78
      ? Math.max(0, base - 1)
      : base;
  }
  spawn() {
    const id = ++this.serial;
    const lane = Math.floor(this.random() * 5);
    this.targets.push({
      id,
      lane,
      y: 0,
      code: numpadSequences.generate(
        this.level,
        this.random,
        this.mode === "practice" ? this.weak : {},
      ),
      index: 0,
      bonus: this.game !== "number-rush" && id % 9 === 0,
      fast: this.game === "digit-strike" && id % 3 === 0,
      born: this.elapsed,
      landed: false,
    });
  }
  tick(dt: number) {
    if (this.done) return;
    this.elapsed += dt;
    if (this.game === "number-rush") {
      this.boost = Math.max(0, this.boost - dt);
      this.speed = Math.max(16, this.speed - dt * 2.1);
      this.distance += dt * (this.speed + (this.boost ? 12 : 0));
      if (this.distance >= 1200) {
        this.done = true;
        this.place =
          1 +
          Number(this.elapsed > 1200 / 25) +
          Number(this.elapsed > 1200 / 31);
        this.score += Math.round(1000 / this.place);
      }
      return;
    }
    this.lastSpawn += dt;
    const wave = this.game === "digit-strike" ? Math.floor(this.serial / 6) : 0;
    const intermission = this.game === "digit-strike" && this.serial % 6 === 0;
    const interval = intermission
      ? 4.2
      : Math.max(1.3, 3.3 - this.level * 0.26 - Math.min(wave, 6) * 0.13);
    if (this.lastSpawn >= interval) {
      this.lastSpawn -= interval;
      this.spawn();
    }
    for (const t of [...this.targets]) {
      if (t.landed) continue;
      t.y += dt * (0.083 + this.level * 0.012) * (t.fast ? 1.32 : 1);
      if (this.game === "digit-drop") {
        const stop = 1 - this.stacks[t.lane] / 6;
        if (t.y >= stop) {
          t.y = stop;
          t.landed = true;
          this.stacks[t.lane]++;
          if (this.stacks[t.lane] >= 6) this.done = true;
        }
      } else if (t.y >= 1) {
        this.remove(t);
        this.combo = 0;
        if (--this.shields <= 0) {
          this.done = true;
          break;
        }
      }
    }
  }
  remove(t: Target) {
    this.targets.splice(this.targets.indexOf(t), 1);
    if (this.locked === t.id) this.locked = 0;
  }
  input(value: string) {
    if (this.done) return;
    let target = this.targets.find((t) => t.id === this.locked);
    if (!target)
      target = this.targets
        .filter((t) => t.code[0] === value)
        .sort((a, b) => b.y - a.y || a.id - b.id)[0];
    if (!target || target.code[target.index] !== value) {
      this.wrong++;
      this.combo = 0;
      this.speed = Math.max(16, this.speed - 6);
      this.boost = 0;
      const expected = target?.code[target.index] ?? this.targets[0]?.code[0];
      if (expected) this.weak[expected] = (this.weak[expected] ?? 0) + 1;
      return { kind: "wrong" as const };
    }
    if (target.index === 0) {
      this.reactions++;
      this.reactionTotal += this.elapsed - target.born;
    }
    this.locked = target.id;
    target.index++;
    this.correct++;
    this.speed = Math.min(58, this.speed + 2);
    if (target.index < target.code.length)
      return { kind: "hit" as const, target };
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.clears++;
    this.score += points(target.code.length, this.combo, target.bonus);
    this.remove(target);
    if (target.landed) {
      this.stacks[target.lane]--;
      for (const other of this.targets)
        if (other.landed && other.lane === target.lane && other.y < target.y)
          other.y += 1 / 6;
    }
    if (this.game === "digit-strike" && target.bonus)
      this.shields = Math.min(3, this.shields + 1);
    if (this.game === "number-rush") {
      this.boost = 1.4;
      this.speed = Math.min(58, this.speed + 4);
    }
    if (this.targets.length === 0) {
      this.lastSpawn = 0;
      this.spawn();
    }
    return { kind: "clear" as const, target };
  }
  result(): Result {
    return {
      game: this.game,
      mode: this.mode,
      score: this.score,
      correct: this.correct,
      wrong: this.wrong,
      clears: this.clears,
      seconds: this.elapsed,
      maxCombo: this.maxCombo,
      reaction: this.reactions
        ? Math.round((1000 * this.reactionTotal) / this.reactions)
        : 0,
      date: Date.now(),
      place: this.place,
    };
  }
}
