import type Phaser from "phaser";
import type { Round, Target } from "../round";
import { textures } from "../strike/assets";

import { Fighter } from "../strike/fighter";

export function preload(scene: Phaser.Scene) {
  for (const [key, url] of Object.entries(textures)) {
    if (key === "explosion" || key === "jetFire")
      scene.load.spritesheet(key, url, { frameWidth: 192, frameHeight: 192 });
    else scene.load.image(key, url);
  }
}

type Visual = {
  ring: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  typed: Phaser.GameObjects.Text;
  index: number;
  size: number;
};
type Strike = {
  from: { x: number; y: number };
  drift: number;
  x: number;
  y: number;
  age: number;
  travel: number;
  award: number;
  combo: number;
  hit: boolean;
  ring: Phaser.GameObjects.Image;
  bolt: Phaser.GameObjects.Image;
  burst: Phaser.GameObjects.Image;
  reward: Phaser.GameObjects.Text;
};
const position = (t: Target) => ({ x: 95 + t.lane * 177, y: 63 + t.y * 288 });
const diameter = (t: Target) =>
  Math.max(88, Math.min(154, 42 + 18 * t.code.length));

export class StrikeView {
  private live = new Map<number, Visual>();
  private shots: Strike[] = [];

  private fighter: Fighter;
  private shield: Phaser.GameObjects.Image;
  private shieldTime = 0;
  private ink: Phaser.GameObjects.Graphics;
  constructor(
    private scene: Phaser.Scene,
    private impact: (combo: number) => void,
  ) {
    this.ink = scene.add.graphics().setDepth(1);
    this.fighter = new Fighter(scene);
    this.shield = scene.add
      .image(450, 395, "shieldHit")
      .setDisplaySize(105, 105)
      .setDepth(4)
      .setVisible(false);
  }
  shieldHit() {
    this.shieldTime = 0.32;
  }
  private label(size: number, color: string) {
    return this.scene.add
      .text(0, 0, "", {
        fontFamily: "'IBM Plex Mono',monospace",
        fontStyle: "bold",
        fontSize: size + "px",
        color,
        resolution: 2,
      })
      .setOrigin(0, 0.5)
      .setDepth(6);
  }
  private makeTarget(t: Target): Visual {
    const size = t.code.length > 4 ? 17 : 23;
    return {
      ring: this.scene.add.image(0, 0, "target").setDepth(3),
      label: this.label(size, "#ffffff").setText(t.code),
      typed: this.label(size, "#ffce7a"),
      index: -1,
      size: diameter(t),
    };
  }
  launch(t: Target, award: number, combo: number) {
    const { x, y } = position(t);
    const from = this.fighter.muzzle(x);
    const ring = this.scene.add
      .image(x, y, "lock")
      .setDepth(3)
      .setDisplaySize(diameter(t), diameter(t));
    const bolt = this.scene.add
      .image(from.x, from.y, "bolt")
      .setDepth(7)
      .setDisplaySize(68, 68)
      .setRotation(Math.atan2(y - from.y, x - from.x));
    this.shots.push({
      x,
      y,
      from,
      drift: (t.fast ? 1.32 : 1) * 28,
      age: 0,
      hit: false,
      award,
      combo,
      ring,
      bolt,
      travel: Math.max(0.095, Math.hypot(x - from.x, y - from.y) / 2550),
      burst: this.scene.add
        .image(x, y, "explosion", 0)
        .setVisible(false)
        .setDepth(5),
      reward: this.label(17, "#ffe1a5")
        .setOrigin(0.5)
        .setVisible(false)
        .setDepth(8),
    });
  }
  private removeLive(v: Visual) {
    v.ring.destroy();
    v.typed.destroy();
    v.label.destroy();
  }
  private removeShot(s: Strike) {
    s.ring.destroy();
    s.bolt.destroy();
    s.burst.destroy();
    s.reward.destroy();
  }
  reset() {
    this.fighter.reset();
    this.shieldTime = 0;
    for (const v of this.live.values()) this.removeLive(v);
    this.live.clear();
    for (const s of this.shots) this.removeShot(s);
    this.shots = [];
  }
  draw(r: Round, dt: number, fx: { motion: boolean; intensity: number }) {
    const motion = fx.motion && fx.intensity > 0,
      t = motion ? r.elapsed : 0,
      g = this.ink;
    g.clear();
    this.fighter.draw(dt, motion);
    this.shieldTime = Math.max(0, this.shieldTime - dt);
    this.shield
      .setVisible(this.shieldTime > 0)
      .setAlpha(this.shieldTime / 0.32);

    for (let i = 0; i < 18; i++) {
      const y = (431 + i * 77 - t * (3 + (i % 4))) % 434;
      g.fillStyle(0x8adeff, 0.26).fillCircle(
        (i * 151) % 900,
        (y + 434) % 434,
        1,
      );
    }
    for (const [id, v] of this.live)
      if (!r.targets.some((s) => s.id === id)) {
        this.removeLive(v);
        this.live.delete(id);
      }
    for (const target of r.targets) {
      let v = this.live.get(target.id);
      if (!v) {
        v = this.makeTarget(target);
        this.live.set(target.id, v);
      }
      const { x, y } = position(target),
        locked = r.locked === target.id;
      const appear = motion ? Math.min(1, (r.elapsed - target.born) / 0.15) : 1;
      const size =
        v.size *
        (0.85 + 0.15 * appear) *
        (1 + 0.012 * Math.sin(t * 2 + target.id) * Number(motion));
      v.ring
        .setPosition(x, y)
        .setDisplaySize(size, size)
        .setAlpha(0.48 + 0.52 * appear);
      if (v.index !== target.index) {
        v.ring.setTexture(locked ? "lock" : "target");
        v.typed.setText(target.code.slice(0, target.index));
        v.index = target.index;
      }
      v.ring.rotation = motion ? 0.035 * Math.sin(t * 0.7 + target.id) : 0;
      const left = x - v.label.width / 2;
      v.label.setPosition(left, y);
      v.typed.setPosition(left, y);
      if (locked) {
        g.lineStyle(1, 0xffb547, 0.9).strokeCircle(x, y, size * 0.52);
      }
      if (target.bonus || target.fast) {
        g.fillStyle(target.bonus ? 0xffb547 : 0xb597ff, 1).fillTriangle(
          x - 5,
          y + size * 0.42,
          x + 5,
          y + size * 0.42,
          x,
          y + size * 0.42 + 5,
        );
      }
    }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.age += dt;
      const p = Math.min(1, s.age / s.travel);
      if (!s.hit) {
        const y = Math.min(353, s.y + s.drift * Math.min(s.age, s.travel));
        s.ring.y = y;
        s.bolt
          .setPosition(
            s.from.x + (s.x - s.from.x) * p,
            s.from.y + (y - s.from.y) * p,
          )
          .setRotation(Math.atan2(y - s.from.y, s.x - s.from.x));

        if (p === 1) {
          s.hit = true;
          s.y = y;
          s.burst.setPosition(s.x, y);
          s.bolt.setVisible(false);
          s.ring.setVisible(false);
          this.impact(s.combo);
          s.burst.setVisible(true);
          s.reward.setText("+" + s.award).setVisible(true);
          if (motion && s.combo % 5 === 0)
            this.scene.cameras.main.shake(65, 0.001 * fx.intensity);
        }
      }
      if (!s.hit) continue;
      const age = s.age - s.travel;
      if (age > 0.48) {
        this.removeShot(s);
        this.shots.splice(i, 1);
        continue;
      }
      if (motion)
        s.burst
          .setFrame(Math.min(7, Math.floor(age / 0.045)))
          .setDisplaySize(116, 116);
      else s.burst.setTexture("flash").setDisplaySize(72, 72);
      s.burst.setAlpha(Math.max(0, 1 - age / 0.39));
      s.reward
        .setPosition(s.x + 38, s.y - 27 - (motion ? age * 30 : 0))
        .setAlpha(Math.min(1, (0.48 - age) * 9));
      if (motion)
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3 + s.x;
          g.fillStyle(0xa8faff, Math.max(0, 0.8 - age * 2)).fillCircle(
            s.x + Math.cos(a) * (13 + age * 88),
            s.y + Math.sin(a) * (13 + age * 88),
            2,
          );
        }
      if (s.combo % 5 === 0 && age < 0.31) {
        // The pack's amber ring marks only milestone strikes.
        s.ring
          .setTexture("combo")
          .setVisible(true)
          .setDisplaySize(110, 110)
          .setAlpha(1 - age / 0.31);
      } else s.ring.setVisible(false);
    }
  }
}
