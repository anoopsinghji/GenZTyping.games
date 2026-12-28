import type Phaser from "phaser";
import type { Round, Target } from "../round";
import { dropDangerHeight, dropTextures } from "../drop/assets";

const floor = 422;
const laneX = (lane: number) => 186 + lane * 132;
const yAt = (target: Target) => 35 + target.y * 361;

type Crystal = {
  group: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  code: Phaser.GameObjects.Text;
  entered: Phaser.GameObjects.Text;
  bonus: Phaser.GameObjects.Text;
  texture: string;
  index: number;
};
type Burst = {
  age: number;
  image: Phaser.GameObjects.Image;
  combo?: Phaser.GameObjects.Image;
  score: Phaser.GameObjects.Text;
  animated: boolean;
};

export function preload(scene: Phaser.Scene) {
  for (const [name, url] of Object.entries(dropTextures)) {
    if (name === "clear")
      scene.load.spritesheet(name, url, { frameWidth: 192, frameHeight: 192 });
    else scene.load.image(name, url);
  }
}

export class DropView {
  private blocks = new Map<number, Crystal>();
  private bursts: Burst[] = [];
  private floorMarks: Phaser.GameObjects.Graphics;
  private brackets: Phaser.GameObjects.Graphics;
  private miss = 0;

  constructor(private scene: Phaser.Scene) {
    scene.add
      .image(450, floor - 5, "platform")
      .setOrigin(0.5, 0)
      .setDisplaySize(688, 115.4);
    this.floorMarks = scene.add.graphics().setDepth(1);
    this.brackets = scene.add.graphics().setDepth(4);
  }
  private text(x: number, y: number, size: number, color: string, value = "") {
    return this.scene.add.text(x, y, value, {
      color,
      fontFamily: "'IBM Plex Mono', monospace",
      fontSize: size + "px",
      fontStyle: "bold",
      resolution: 2,
    });
  }
  private crystal(t: Target) {
    const size = t.code.length > 5 ? 19 : t.code.length > 3 ? 22 : 26;
    const sprite = this.scene.add
      .image(0, 0, "block")
      .setDisplaySize(110, 56.57);
    const code = this.text(0, 0, size, "#f0fff9", t.code).setOrigin(0.5);
    const entered = this.text(-code.width / 2, 0, size, "#91eac7").setOrigin(
      0,
      0.5,
    );
    const bonus = this.text(36, -17, 10, "#ffdb92", "?2")
      .setOrigin(0.5)
      .setVisible(t.bonus);
    const group = this.scene.add
      .container(laneX(t.lane), yAt(t), [sprite, code, entered, bonus])
      .setDepth(3);
    const block = {
      group,
      sprite,
      code,
      entered,
      bonus,
      index: -1,
      texture: "block",
    };
    this.blocks.set(t.id, block);
    return block;
  }
  feedback(wrong: boolean) {
    this.miss = wrong ? 0.22 : 0;
  }
  clear(t: Target, award: number, streak: number, motion: boolean) {
    if (this.bursts.length >= 10) this.destroyBurst(this.bursts.shift()!);
    const x = laneX(t.lane),
      y = yAt(t);
    const image = this.scene.add
      .image(x, y, motion ? "clear" : "flash", motion ? 0 : undefined)
      .setDepth(5);
    const combo =
      streak % 5 === 0 && motion
        ? this.scene.add
            .image(x, y, "combo")
            .setDepth(5)
            .setDisplaySize(122, 122)
        : undefined;
    const score = this.text(
      x + 55,
      Math.max(15, y - 18),
      16,
      "#bafadd",
      "+" + award,
    ).setDepth(6);
    this.bursts.push({ age: 0, image, combo, score, animated: motion });
  }
  private destroyBurst(b: Burst) {
    b.image.destroy();
    b.combo?.destroy();
    b.score.destroy();
  }
  reset() {
    for (const block of this.blocks.values()) block.group.destroy(true);
    this.blocks.clear();
    for (const burst of this.bursts) this.destroyBurst(burst);
    this.bursts = [];
    this.miss = 0;
  }
  draw(r: Round, dt: number, fx: { motion: boolean; intensity: number }) {
    this.miss = Math.max(0, this.miss - dt);
    const floorMarks = this.floorMarks.clear(),
      brackets = this.brackets.clear();
    for (let i = 0; i < 5; i++) {
      const x = laneX(i),
        dangerous = r.stacks[i] >= dropDangerHeight;
      floorMarks
        .fillStyle(dangerous ? 0x5e3a1c : 0x031925, dangerous ? 0.4 : 0.5)
        .fillRoundedRect(x - 60, 7, 120, floor - 7, 8);
      floorMarks
        .lineStyle(1, dangerous ? 0xffc279 : 0x419f9b, dangerous ? 0.68 : 0.32)
        .strokeRoundedRect(x - 60, 7, 120, floor - 7, 8);
      if (dangerous)
        floorMarks.fillStyle(0xffc279).fillRoundedRect(x - 16, 13, 32, 3, 1);
      for (let cell = 0; cell < 6; cell++) {
        floorMarks
          .fillStyle(
            cell >= r.stacks[i] ? 0x183c49 : dangerous ? 0xf6bb73 : 0x70e1c1,
          )
          .fillRoundedRect(x - 41 + 14 * cell, 432, 11, 4, 2);
      }
    }
    for (const [id, visual] of this.blocks)
      if (!r.targets.some((t) => t.id === id)) {
        visual.group.destroy(true);
        this.blocks.delete(id);
      }
    for (const t of r.targets) {
      const v = this.blocks.get(t.id) ?? this.crystal(t);
      const lock = r.locked === t.id,
        warning = r.stacks[t.lane] >= dropDangerHeight;
      const texture = lock
        ? "locked"
        : warning || t.bonus
          ? "warning"
          : "block";
      const x = laneX(t.lane),
        y = yAt(t);
      if (texture !== v.texture) {
        v.sprite.setTexture(texture).setDisplaySize(110, 56.57);
        v.texture = texture;
      }
      v.group.y = y;
      v.group.setDepth(lock ? 4 : 3);
      if (v.index !== t.index) {
        v.index = t.index;
        v.entered.setText(t.code.slice(0, t.index));
      }
      if (lock) {
        const color = this.miss ? 0xff9c9a : 0xb9ffe5;
        brackets.lineStyle(2, color, 1);
        for (const side of [-1, 1]) {
          const edge = x + side * 55;
          brackets.lineBetween(edge, y - 10, edge, y + 10);
          brackets.lineBetween(edge, y - 10, edge - side * 5, y - 10);
          brackets.lineBetween(edge, y + 10, edge - side * 5, y + 10);
        }
      }
    }
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const burst = this.bursts[i];
      burst.age += dt;
      if (burst.age >= 0.39) {
        this.destroyBurst(burst);
        this.bursts.splice(i, 1);
        continue;
      }
      const animated = burst.animated && fx.motion && fx.intensity > 0;
      if (animated)
        burst.image.setFrame(Math.min(6, Math.floor(burst.age / 0.05)));
      else if (burst.image.texture.key !== "flash")
        burst.image.setTexture("flash");
      const width = animated ? 126 : 72;
      const fade = 1 - burst.age / 0.39;
      burst.image.setDisplaySize(width, width).setAlpha(fade);
      burst.combo?.setVisible(animated).setAlpha(fade * 0.8);
      burst.score.setAlpha(fade);
      if (animated) burst.score.y -= dt * 22;
    }
  }
}
