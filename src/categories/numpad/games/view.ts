import Phaser from "phaser";
import type { Round, Target } from "../round";
export type Painter = {
  background: (
    g: Phaser.GameObjects.Graphics,
    r: Round,
    motion: boolean,
  ) => void;
  target: (
    g: Phaser.GameObjects.Graphics,
    t: Target,
    x: number,
    y: number,
    locked: boolean,
  ) => void;
};
export const pos = (r: Round, t: Target) =>
  r.game === "number-rush"
    ? { x: 450, y: 355 }
    : { x: 95 + t.lane * 177, y: 38 + t.y * 341 };
export function badge(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  color: number,
  locked: boolean,
) {
  g.fillStyle(0x101720, 0.98).fillRoundedRect(
    x - width / 2,
    y - 15,
    width,
    30,
    5,
  );
  g.lineStyle(locked ? 3 : 1, locked ? 0xffffff : color).strokeRoundedRect(
    x - width / 2,
    y - 15,
    width,
    30,
    5,
  );
}
export function pixel(
  g: Phaser.GameObjects.Graphics,
  map: string[],
  palette: number[],
  x: number,
  y: number,
  scale: number,
) {
  for (let row = 0; row < map.length; row++)
    for (let col = 0; col < map[row].length; col++) {
      const n = Number(map[row][col]);
      if (n)
        g.fillStyle(palette[n - 1]).fillRect(
          Math.round(x + (col - map[row].length / 2) * scale),
          Math.round(y + row * scale),
          scale,
          scale,
        );
    }
}
