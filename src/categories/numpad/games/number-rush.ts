import type Phaser from "phaser";
import type { Round } from "../round";
import { rushTextures } from "../rush/assets";

const horizon = 181;
const finishDistance = 1200;
const rivalSpeeds = [25, 31];

export function preload(scene: Phaser.Scene) {
  for (const [key, url] of Object.entries(rushTextures))
    scene.load.image(key, url);
}

export class RushView {
  private rival: Phaser.GameObjects.Image[];
  private player: Phaser.GameObjects.Image;
  private boost: Phaser.GameObjects.Image;
  private arch: Phaser.GameObjects.Image;
  private roadMarks: Phaser.GameObjects.Graphics;
  private dashboard: Phaser.GameObjects.Image;
  private ink: Phaser.GameObjects.Graphics;
  private tokens: Phaser.GameObjects.Text[];
  private code = "";
  private mistake = 0;

  constructor(scene: Phaser.Scene) {
    scene.add
      .image(450, -56, "sunset")
      .setOrigin(0.5, 0)
      .setDisplaySize(900, 506.25);
    scene.add
      .image(450, horizon, "road")
      .setOrigin(0.5, 0)
      .setDisplaySize(760, (760 * 512) / 1050);
    this.roadMarks = scene.add.graphics();
    this.arch = scene.add.image(450, horizon, "arch").setOrigin(0.5, 1);
    this.rival = rivalSpeeds.map(() =>
      scene.add.image(450, horizon, "rival").setOrigin(0.5, 1),
    );
    this.boost = scene.add.image(450, 325, "boost").setOrigin(0.5, 0);
    this.player = scene.add
      .image(450, 338, "car")
      .setOrigin(0.5, 1)
      .setDisplaySize(146, (146 * 192) / 360);
    this.dashboard = scene.add
      .image(450, 385, "dash")
      .setDisplaySize(328, (328 * 125) / 680);
    this.ink = scene.add.graphics();
    this.tokens = Array.from({ length: 6 }, () =>
      scene.add
        .text(0, 0, "", {
          fontFamily: "'IBM Plex Mono',monospace",
          fontStyle: "bold",
          fontSize: "30px",
          resolution: 2,
        })
        .setOrigin(0.5),
    );
  }

  private tireShadow(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    width: number,
  ) {
    g.fillStyle(0x0b0721, 0.25).fillEllipse(x, y - 2, width, 0.13 * width);
    g.fillStyle(0x0b0721, 0.46).fillEllipse(
      x,
      y - 3,
      0.82 * width,
      0.07 * width,
    );
  }

  reset() {
    this.code = "";
    this.mistake = 0;
  }
  feedback(wrong: boolean) {
    this.mistake = wrong ? 0.22 : 0;
  }

  draw(r: Round, dt: number, fx: { motion: boolean; intensity: number }) {
    const animate = fx.motion && fx.intensity > 0;
    this.mistake = Math.max(0, this.mistake - dt);
    const bump = animate ? Math.sin(r.distance * 0.2) * 1.3 : 0;
    this.player.y = 338 + bump;
    this.boost
      .setVisible(r.boost > 0 && !r.done)
      .setPosition(450, 329 + bump)
      .setDisplaySize(69, 71)
      .setAlpha(animate ? 0.72 + Math.sin(r.elapsed * 24) * 0.13 : 0.7);
    const g = this.roadMarks.clear();
    this.tireShadow(g, 450, this.player.y, 146);
    // Lane reflections move with distance while the supplied road stays anchored.
    for (let i = 0; i < 12; i++) {
      const depth = ((i / 12 + (animate ? r.distance / 93 : 0)) % 1) ** 2;
      const y = horizon + depth * 250;
      const x = depth * 111;
      g.lineStyle(1 + depth, 0xa8b8ff, 0.08 + 0.27 * depth);
      for (const side of [-1, 1])
        g.lineBetween(
          450 + side * x,
          y,
          450 + side * (x + depth * 3),
          y + 2 + depth * 14,
        );
    }

    const approach = Math.max(0, 1 - (finishDistance - r.distance) / 280);
    const archWidth = 26 + approach ** 2 * 213;
    this.arch
      .setVisible(approach > 0)
      .setPosition(450, horizon + approach ** 2 * 131)
      .setDisplaySize(archWidth, (archWidth * 267) / 620);
    for (const [i, car] of this.rival.entries()) {
      const delta = r.elapsed * rivalSpeeds[i] - r.distance;
      const depth = Math.max(0.12, Math.min(1.3, 0.6 - delta / 280));
      const width = 16 + depth * 82;
      const x = 450 + (i === 0 ? -1 : 1) * (5 + depth * 102);
      const y = horizon + depth * 124;
      if (delta > -190) this.tireShadow(g, x, y, width);
      car
        .setVisible(delta > -190)
        .setPosition(x, y)
        .setDisplaySize(width, (width * 153) / 300);
    }

    const target = r.targets[0];
    const code = target?.code ?? "",
      entered = target?.index ?? 0;
    const changed = code !== this.code;
    this.code = code;
    this.dashboard.setAlpha(this.mistake ? 0.86 : 1);
    for (const [index, label] of this.tokens.entries()) {
      label.setVisible(index < code.length);
      if (index >= code.length) continue;
      const x = 450 + (index - (code.length - 1) / 2) * 33;
      if (changed) label.setText(code[index]).setPosition(x, 383);
      const color =
        index < entered
          ? "#ffc189"
          : index === entered && this.mistake
            ? "#ff917a"
            : "#f7f5ff";
      if (label.style.color !== color) label.setColor(color);
    }
    const ink = this.ink.clear();
    if (code.length && entered < code.length) {
      const x = 450 + (entered - (code.length - 1) / 2) * 33;
      ink
        .fillStyle(this.mistake ? 0xff917a : 0x72e5ff)
        .fillRoundedRect(x - 9, 401, 18, 2, 1);
    }
    const progress = Math.min(1, r.distance / finishDistance);
    ink.fillStyle(0x10142b, 0.96).fillRect(0, 424, 900, 26);
    ink.fillStyle(0x373554).fillRoundedRect(28, 434, 844, 5, 2);
    if (progress > 0)
      ink.fillStyle(0xffaa78).fillRoundedRect(28, 434, 844 * progress, 5, 2);
    for (const speed of rivalSpeeds)
      ink
        .fillStyle(0x8bdbf6, 0.9)
        .fillCircle(
          28 + 844 * Math.min(1, (r.elapsed * speed) / finishDistance),
          436.5,
          3,
        );
  }
}
