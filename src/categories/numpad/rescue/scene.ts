import { RescueRound, tuning, type Shark } from "./model";
const names = [
  "sky",
  "water",
  "ice",
  "hero",
  "shark",
  "splash",
  "burst",
] as const;
type Texture = (typeof names)[number];
type Atlas = Record<Texture, HTMLImageElement>;
export async function loadArt(): Promise<Atlas> {
  const pairs = await Promise.all(
    names.map(async (name) => {
      const img = new Image();
      img.src = "/art/rescue/" + name + ".webp";
      await img.decode();
      return [name, img];
    }),
  );
  return Object.fromEntries(pairs);
}
const laneY = [265, 324, 387];
export const ending = { fall: 0.29, splash: 0.85, duration: 2.1 };
export class Scene {
  sinking = 0;
  private drawBreakup(bob: number, t: number) {
    const c = this.ctx,
      age = this.sinking;
    const split = Math.min(1, age / 0.85);
    const slide = 1 - (1 - split) ** 2;
    const seam = [
      [143, 196],
      [137, 221],
      [151, 232],
      [135, 248],
      [145, 264],
      [130, 286],
      [144, 305],
      [126, 355],
    ];
    for (const side of [-1, 1]) {
      c.save();
      c.translate(
        142 + side * slide * (this.reduced ? 10 : 31),
        245 + bob + slide * 9,
      );
      c.rotate(side * slide * (this.reduced ? 0 : 0.19));
      c.translate(-142, -245);
      c.beginPath();
      const edge = side < 0 ? 16 : 288;
      c.moveTo(edge, 196);
      for (const [x, y] of seam) c.lineTo(x, y);
      c.lineTo(edge, 355);
      c.closePath();
      c.clip();
      c.drawImage(this.art.ice, 20, 201, 263, 150);
      c.restore();
    }
    const fall = Math.min(1, Math.max(0, (age - ending.fall) / 1.08));
    const x = 141 + (this.reduced ? 0 : 9 * fall);
    c.save();
    c.beginPath();
    c.rect(65, 65, 180, 193 + bob);
    c.clip();
    c.translate(x, 223 + bob + (this.reduced ? 0 : 152 * fall * fall));
    c.rotate(this.reduced ? 0 : 0.24 * fall);
    c.globalAlpha = this.reduced ? 1 - fall : 1;
    this.sprite("hero", Math.floor(t * 7) % 8, -49, -114, 98, 126);
    c.restore();
    const waterTime = age - ending.splash;
    if (waterTime >= 0 && waterTime < 1.25) {
      c.save();
      const p = waterTime / 1.25;
      c.strokeStyle = "rgba(217,250,255," + (1 - p) * 0.8 + ")";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(150, 258 + bob, 12 + 42 * p, 3 + 5 * p, 0, 0, Math.PI * 2);
      c.stroke();
      if (waterTime < 0.65)
        this.sprite(
          "splash",
          Math.min(7, Math.floor(waterTime * 12)),
          85,
          194 + bob,
          130,
          72,
        );
      c.restore();
    }
  }
  private ctx: CanvasRenderingContext2D;
  private time = 0;
  kick = 0;
  hurt = 0;
  miss = 0;
  reduced = false;
  private splashes: { x: number; y: number; age: number }[] = [];
  constructor(
    private canvas: HTMLCanvasElement,
    private art: Atlas,
  ) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }
  resize() {
    const { width, height } = this.canvas.getBoundingClientRect(),
      dpr = Math.min(2, devicePixelRatio);
    this.canvas.width = Math.max(1, Math.round(width * dpr));
    this.canvas.height = Math.max(1, Math.round(height * dpr));
  }
  splash(s: Shark) {
    this.splashes.push({ x: s.x, y: laneY[s.lane], age: 0 });
  }
  reset() {
    this.sinking = 0;
    this.splashes = [];
    this.kick = this.hurt = this.miss = 0;
  }
  draw(round: RescueRound, dt: number) {
    const c = this.ctx,
      a = this.art;
    this.time += dt;
    const t = this.reduced ? 0 : this.time;
    this.kick = Math.max(0, this.kick - dt);
    this.hurt = Math.max(0, this.hurt - dt);
    this.miss = Math.max(0, this.miss - dt);
    const w = this.canvas.width,
      h = this.canvas.height,
      scale = Math.min(w / 1000, h / 440);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "#0c344d";
    c.fillRect(0, 0, w, h);
    c.setTransform(
      scale,
      0,
      0,
      scale,
      (w - scale * 1000) / 2,
      (h - scale * 440) / 2,
    );
    c.save();
    c.beginPath();
    c.rect(0, 0, 1000, 440);
    c.clip();
    if (this.hurt && !this.reduced)
      c.translate(3 * Math.sin(t * 56) * this.hurt, 0);
    c.drawImage(a.sky, 0, 0, a.sky.width, a.sky.width * 0.44, -4, 0, 1008, 443);
    c.drawImage(
      a.water,
      -10 + Math.sin(t * 0.45) * 6,
      155 + Math.sin(t) * 2,
      1020,
      319,
    );
    const bob = Math.sin(t * 1.45) * 2.5;
    const heroY = 115 + bob;
    if (!round.lives) {
      this.drawBreakup(bob, t);
    } else {
      c.drawImage(a.ice, 20, 201 + bob, 263, 150);
      c.save();
      c.translate(141, heroY + 108);
      c.rotate(
        this.reduced
          ? 0
          : -Math.sin((Math.PI * this.kick) / 0.36) * 0.18 + this.hurt * 0.11,
      );
      this.sprite("hero", Math.floor(t * 7) % 8, -49, -114, 98, 126);
      c.restore();
      if (round.lives < 3) {
        c.strokeStyle = "#30718c";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(194, 230 + bob);
        c.lineTo(182, 242 + bob);
        c.lineTo(190, 249 + bob);
        c.lineTo(178, 265 + bob);
        if (round.lives === 1) {
          c.moveTo(84, 238 + bob);
          c.lineTo(95, 249 + bob);
          c.lineTo(90, 258 + bob);
        }
        c.stroke();
      }
    }
    for (const s of round.sharks) {
      const y = laneY[s.lane] + Math.sin(t * 3 + s.id) * 2,
        locked = s.id === round.locked;
      c.save();
      c.translate(s.x, y);
      if (s.phase === "sink") {
        const p = s.clock / tuning.sink;
        c.globalAlpha = 1 - p;
        c.translate(0, p * 28);
        c.rotate(-p * 0.35);
      }
      this.sprite("shark", Math.floor(t * 9 + s.id) % 8, -66, -38, 132, 77);
      c.restore();
      if (!round.lives) continue;
      if (s.phase === "swim") {
        c.font = "bold 23px 'IBM Plex Mono', monospace";
        const labelW = s.code.length * 15 + 26;
        c.fillStyle = locked ? "#092f36" : "#11283b";
        c.strokeStyle =
          this.miss && locked ? "#ff976f" : locked ? "#c6f85c" : "#b9e7f7";
        c.lineWidth = locked ? 3 : 1.5;
        c.beginPath();
        c.roundRect(s.x - labelW / 2, y - 61, labelW, 32, 9);
        c.fill();
        c.stroke();
        c.textAlign = "left";
        c.textBaseline = "middle";
        for (let i = 0; i < s.code.length; i++) {
          c.fillStyle = i < s.progress ? "#c6f85c" : "#ffffff";
          c.fillText(s.code[i], s.x - labelW / 2 + 13 + i * 15, y - 44);
        }
      } else if (s.phase === "flight") {
        const p = Math.min(1, s.clock / tuning.launch),
          px = 177 + (s.x - 177) * p,
          py = heroY + 53 + (y - heroY - 53) * p - 230 * p * (1 - p);
        c.fillStyle = "#b7eef9";
        c.beginPath();
        c.arc(px, py, 8, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "white";
        c.beginPath();
        c.arc(px - 2, py - 2, 5, 0, Math.PI * 2);
        c.fill();
      } else {
        const p = s.clock / tuning.sink,
          size = 35 + 66 * p;
        c.save();
        c.globalAlpha = 1 - p;
        c.drawImage(a.burst, s.x - size / 2, y - size / 2, size, size);
        c.restore();
        c.font = "bold 21px system-ui";
        c.textAlign = "center";
        c.fillStyle = "#11283b";
        c.lineWidth = 3;
        c.strokeStyle = "#11283b";
        const label = "+" + s.award;
        c.strokeText(label, s.x, y - 38 - p * 16);
        c.fillStyle = "#e8ffab";
        c.fillText(label, s.x, y - 38 - p * 16);
      }
    }
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const v = this.splashes[i];
      v.age += dt;
      if (v.age > 0.48) {
        this.splashes.splice(i, 1);
        continue;
      }
      this.sprite(
        "splash",
        Math.min(7, Math.floor(v.age * 16)),
        v.x - 60,
        v.y - 46,
        120,
        60,
      );
    }
    if (!this.reduced) {
      c.fillStyle = "#ffffff9c";
      for (let i = 0; i < 22; i++) {
        const x = (i * 167 + t * (8 + (i % 5))) % 1000,
          y = (i * 73 + t * (9 + (i % 8))) % 440;
        c.fillRect(x, y, 1.8, 1.8);
      }
    }
    c.restore();
  }
  private sprite(
    name: "hero" | "shark" | "splash",
    frame: number,
    x: number,
    y: number,
    w: number,
    h: number,
  ) {
    const img = this.art[name],
      sw = img.width / 4,
      sh = img.height / 2;
    this.ctx.drawImage(
      img,
      (frame % 4) * sw,
      Math.floor(frame / 4) * sh,
      sw,
      sh,
      x,
      y,
      w,
      h,
    );
  }
}
