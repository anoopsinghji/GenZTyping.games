import type Phaser from "phaser";

const size = 76;
export class Fighter {
  private body: Phaser.GameObjects.Image;
  private exhaust: Phaser.GameObjects.Image[];
  private trail: Phaser.GameObjects.Image;
  private time = 0;
  private shot = 0;
  private bank = 0;
  private aim = 0;
  private wing = 1;
  constructor(scene: Phaser.Scene) {
    this.trail = scene.add.image(450, 450, "jetTrail").setDepth(1);
    this.exhaust = [-1, 1].map(() =>
      scene.add.image(450, 450, "exhaust").setDepth(2),
    );
    this.body = scene.add.image(450, 395, "jet").setDepth(3);
  }
  reset() {
    this.time = this.shot = this.aim = this.bank = 0;
    this.wing = 1;
  }
  muzzle(targetX: number) {
    this.shot = 0.27;
    this.aim = clampBank((targetX - 450) / 360);
    this.wing *= -1;
    // Wing emitters in the supplied firing sheet sit beside the fuselage.
    const dx = this.wing * 23,
      dy = 3;
    const angle = this.body.rotation;
    return {
      x: this.body.x + dx * Math.cos(angle) - dy * Math.sin(angle),
      y: this.body.y + dx * Math.sin(angle) + dy * Math.cos(angle),
    };
  }
  draw(dt: number, motion: boolean) {
    this.time += dt;
    this.shot = Math.max(0, this.shot - dt);
    this.bank += (this.aim - this.bank) * Math.min(1, dt * 9);
    this.aim *= Math.max(0, 1 - dt * 2);
    const entry = motion ? Math.max(0, 1 - this.time / 0.85) : 0;
    const recoil = motion ? Math.sin((this.shot / 0.27) * Math.PI) * 3 : 0;
    const x = 450 + (motion ? this.bank * 8 + Math.sin(this.time * 2) * 2 : 0);
    const y =
      395 +
      entry ** 2 * 96 +
      recoil +
      (motion ? Math.sin(this.time * 5) * 1.2 : 0);
    const texture = this.shot
      ? "jetFire"
      : motion && Math.abs(this.bank) > 0.22
        ? this.bank < 0
          ? "jetLeft"
          : "jetRight"
        : "jet";
    this.body.setTexture(
      texture,
      texture === "jetFire"
        ? motion
          ? Math.min(7, Math.floor((0.27 - this.shot) * 30))
          : 3
        : undefined,
    );
    this.body
      .setPosition(x, y)
      .setDisplaySize(size, size)
      .setRotation(motion ? this.bank * 0.08 : 0);
    this.trail
      .setPosition(x, y + 61)
      .setDisplaySize(104, 104)
      .setAlpha(entry * 0.82)
      .setVisible(entry > 0);
    for (let i = 0; i < this.exhaust.length; i++) {
      const length =
        19 + (motion ? Math.sin(this.time * 34 + i) * 2 : 0) + this.shot * 14;
      this.exhaust[i]
        .setPosition(x + (i ? 9 : -9), y + 31 + length / 2)
        .setDisplaySize(length, length)
        .setAlpha(0.62 + this.shot);
    }
  }
}
const clampBank = (value: number) => Math.min(1, Math.max(-1, value));
