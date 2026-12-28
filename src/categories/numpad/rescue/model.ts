export const tuning = {
  lives: 3,
  firstQuota: 4,
  launch: 0.43,
  sink: 0.55,
  shore: 245,
  entry: 912,
};
export function difficulty(wave: number) {
  return {
    quota: Math.min(12, tuning.firstQuota + wave - 1),
    interval: Math.max(1.65, 3.7 - (wave - 1) * 0.23),
    speed: Math.min(102, 43 + 5 * (wave - 1)),
    lanes: Math.min(3, 1 + wave),
    digits: Math.min(
      5,
      wave === 1 ? 2 : wave === 2 ? 3 : 3 + Math.floor((wave - 3) / 2),
    ),
  };
}
export interface Shark {
  id: number;
  code: string;
  progress: number;
  x: number;
  lane: number;
  speed: number;
  age: number;
  phase: "swim" | "flight" | "sink";
  clock: number;
  award: number;
}
export type Cue =
  | "key"
  | "wrong"
  | "throw"
  | "impact"
  | "splash"
  | "combo"
  | "hurt"
  | "wave"
  | "over";
export class RescueRound {
  sharks: Shark[] = [];
  lives = tuning.lives;
  score = 0;
  wave = 1;
  correct = 0;
  wrong = 0;
  defeated = 0;
  combo = 0;
  maxCombo = 0;
  elapsed = 0;
  spawned = 0;
  serial = 0;
  untilSpawn = 0;
  locked?: number;
  waveDone = false;
  constructor(
    private random = Math.random,
    private cue: (name: Cue, shark?: Shark) => void = () => {},
  ) {}
  get multiplier() {
    return Math.min(5, 1 + Math.floor(this.combo / 3));
  }
  nextWave() {
    this.wave++;
    this.spawned = 0;
    this.untilSpawn = 0;
    this.waveDone = false;
  }
  tick(dt: number) {
    if (!this.lives || this.waveDone) return;
    const level = difficulty(this.wave);
    this.elapsed += dt;
    this.untilSpawn -= dt;
    if (
      this.spawned < level.quota &&
      this.untilSpawn <= 0 &&
      this.sharks.length < level.lanes
    ) {
      const lane = [0, 1, 2].find(
        (i) => !this.sharks.some((s) => s.lane === i),
      )!;
      const length =
        level.digits + Number(this.wave >= 3 && this.random() > 0.5);
      const code = Array.from({ length }, () =>
        Math.floor(this.random() * 10),
      ).join("");
      this.sharks.push({
        id: ++this.serial,
        lane,
        code,
        x: tuning.entry,
        speed: level.speed * (0.9 + 0.2 * this.random()),
        age: 0,
        progress: 0,
        phase: "swim",
        clock: 0,
        award: 0,
      });
      this.spawned++;
      this.untilSpawn = level.interval;
    }
    for (const s of [...this.sharks]) {
      s.age += dt;
      s.clock += dt;
      if (s.phase === "swim") {
        s.x -= s.speed * dt;
        if (s.x <= tuning.shore) {
          this.remove(s);
          this.combo = 0;
          this.lives--;
          this.cue("hurt", s);
          if (!this.lives) {
            this.cue("over");
            break;
          }
        }
      } else if (s.phase === "flight" && s.clock >= tuning.launch) {
        this.score += s.award;
        this.defeated++;
        s.phase = "sink";
        s.clock = 0;
        this.cue("impact", s);
      } else if (s.phase === "sink" && s.clock >= tuning.sink) {
        this.cue("splash", s);
        this.remove(s);
      }
    }
    if (this.lives && this.spawned === level.quota && !this.sharks.length) {
      this.waveDone = true;
      this.cue("wave");
    }
  }
  private remove(s: Shark) {
    this.sharks.splice(this.sharks.indexOf(s), 1);
    if (this.locked === s.id) this.locked = undefined;
  }
  type(digit: string) {
    if (
      !this.lives ||
      this.waveDone ||
      !this.sharks.some((s) => s.phase === "swim")
    )
      return;
    const target =
      this.sharks.find((s) => s.id === this.locked) ??
      this.sharks
        .filter((s) => s.phase === "swim" && s.code[0] === digit)
        .sort(
          (a, b) =>
            (a.x - tuning.shore) / a.speed - (b.x - tuning.shore) / b.speed ||
            a.id - b.id,
        )[0];
    if (!target || target.code[target.progress] !== digit) {
      this.wrong++;
      this.combo = 0;
      this.cue("wrong");
      return;
    }
    this.correct++;
    target.progress++;
    this.locked = target.id;
    this.cue("key", target);
    if (target.progress === target.code.length) {
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      target.award =
        (100 +
          Math.round(
            50 *
              Math.max(
                0,
                1 - (target.age * target.speed) / (tuning.entry - tuning.shore),
              ),
          )) *
        this.multiplier;
      target.phase = "flight";
      target.clock = 0;
      this.locked = undefined;
      this.cue("throw", target);
      if (this.combo % 3 === 0) this.cue("combo", target);
    }
  }
}
