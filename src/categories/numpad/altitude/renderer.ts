import { getComboTier } from './config';
import type { FloatingPopup, GamePhase } from './types';

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
  layer: 0 | 1; // 0 = far, 1 = near
  puffs: number;
}

interface Sparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface SpeedLine {
  x: number;
  y: number;
  length: number;
  speed: number;
  alpha: number;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  life: number;
  maxLife: number;
}

interface WindStreak {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

export interface RenderState {
  phase: GamePhase;
  altitude: number; // 0..1+ continuous altitude
  elapsed: number; // total clock seconds
  flightTime: number;
  multiplier: number;
  combo: number;
  boostTimer: number; // >0 right after code complete
  turbulenceTimer: number; // >0 right after wrong digit
  stormDanger: number; // 0..1 during storm-warning
  stormWarningStrength: number;
  bankProgress: number; // 0..1 during banking landing
  stormLossProgress: number; // 0..1 during storm-loss
  reducedMotion: boolean;
  popups: FloatingPopup[];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpColor(c1: [number, number, number], c2: [number, number, number], t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(lerp(c1[0], c2[0], k));
  const g = Math.round(lerp(c1[1], c2[1], k));
  const b = Math.round(lerp(c1[2], c2[2], k));
  return `rgb(${r}, ${g}, ${b})`;
}

export class ArenaRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 800;
  private height = 460;
  private dpr = 1;

  private clouds: Cloud[] = [];
  private sparkles: Sparkle[] = [];
  private speedLines: SpeedLine[] = [];
  private confetti: ConfettiPiece[] = [];
  private windStreaks: WindStreak[] = [];
  private trailPoints: Array<{ x: number; y: number }> = [];

  private mountainOffset = 0;
  private runwayOffset = 0;
  private lightningFlash = 0;
  private planePos = { x: 140, y: 340 };
  private planeAngle = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.resize();
    this.initClouds();
  }

  public resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(300, Math.round(rect.width || 800));
    this.height = Math.max(240, Math.round(rect.height || 460));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  public getPlanePosition(): { x: number; y: number } {
    return { x: this.planePos.x, y: this.planePos.y };
  }

  public resetForNewFlight(): void {
    this.trailPoints = [];
    this.sparkles = [];
    this.speedLines = [];
    this.confetti = [];
    this.windStreaks = [];
    this.runwayOffset = 0;
    this.lightningFlash = 0;
  }

  public spawnBoostBurst(combo: number): void {
    const tier = getComboTier(combo);
    const colors = tier.level >= 2 ? ['#84E116', '#FFD93D', '#FF8A2B', '#FFFFFF'] : ['#84E116', '#FFF3B0', '#7AE582', '#FFFFFF'];
    for (let i = 0; i < 14; i++) {
      const angle = Math.PI + (Math.random() - 0.5) * 1.3;
      const speed = 70 + Math.random() * 140;
      this.sparkles.push({
        x: this.planePos.x - 18,
        y: this.planePos.y + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 3 + Math.random() * 4.5,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: colors[i % colors.length],
      });
    }
    for (let i = 0; i < 6; i++) {
      this.speedLines.push({
        x: this.width + Math.random() * 120,
        y: 50 + Math.random() * (this.height - 130),
        length: 55 + Math.random() * 70,
        speed: 520 + Math.random() * 280,
        alpha: 0.55 + Math.random() * 0.3,
      });
    }
  }

  public spawnLandingCelebration(): void {
    const colors = ['#84E116', '#FFD93D', '#7C5CFF', '#38BDF8', '#FF6B9D', '#FFFFFF'];
    for (let i = 0; i < 42; i++) {
      const angle = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const speed = 110 + Math.random() * 220;
      this.confetti.push({
        x: this.planePos.x + (Math.random() - 0.5) * 40,
        y: this.planePos.y - 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        size: 5 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
        color: colors[i % colors.length],
        life: 1.5 + Math.random() * 0.9,
        maxLife: 2.4,
      });
    }
  }

  public triggerLightningFlash(): void {
    this.lightningFlash = 1.0;
  }

  private initClouds(): void {
    this.clouds = [];
    for (let i = 0; i < 11; i++) {
      const layer: 0 | 1 = i < 6 ? 0 : 1;
      this.clouds.push({
        x: Math.random() * (this.width + 200) - 100,
        y: 36 + Math.random() * (this.height * 0.62),
        scale: layer === 0 ? 0.55 + Math.random() * 0.35 : 0.85 + Math.random() * 0.5,
        speed: layer === 0 ? 22 + Math.random() * 18 : 52 + Math.random() * 32,
        layer,
        puffs: 3 + Math.floor(Math.random() * 2),
      });
    }
  }

  public update(dt: number, state: RenderState): void {
    const isAirborne = state.phase === 'flying' || state.phase === 'storm-warning';
    const speedFactor = isAirborne
      ? 1.0 + Math.min(1.4, state.altitude * 0.9) + (state.boostTimer > 0 ? 0.85 : 0)
      : state.phase === 'banking'
        ? 0.7
        : state.phase === 'storm-loss'
          ? 1.6
          : 0.25;

    // Clouds parallax
    for (const c of this.clouds) {
      c.x -= c.speed * speedFactor * dt;
      if (isAirborne) {
        c.y += (c.layer === 0 ? 5 : 11) * dt;
      }
      if (c.x < -160) {
        c.x = this.width + 110 + Math.random() * 90;
        c.y = 30 + Math.random() * (this.height * 0.58);
      }
      if (c.y > this.height + 60) {
        c.y = -40;
      }
    }

    // Mountains & runway scrolling
    this.mountainOffset = (this.mountainOffset + 26 * speedFactor * dt) % 320;
    if (isAirborne) {
      this.runwayOffset += 155 * speedFactor * dt;
    } else if (state.phase === 'menu' || state.phase === 'countdown') {
      this.runwayOffset = 0;
    }

    // Compute plane target position
    const groundY = this.height - 54;
    const startX = Math.max(92, this.width * 0.16);
    const maxFlightX = this.width * 0.68;
    const minFlightY = Math.max(88, this.height * 0.21);

    if (state.phase === 'menu' || state.phase === 'countdown') {
      const idleBob = state.reducedMotion ? 0 : Math.sin(state.elapsed * 3.5) * 1.4;
      this.planePos.x = startX;
      this.planePos.y = groundY - 14 + idleBob;
      this.planeAngle = -0.04;
    } else if (isAirborne) {
      const climbT = 1 - Math.exp(-state.altitude * 1.55);
      const targetX = lerp(startX + 34, maxFlightX, Math.min(1, climbT * 0.95));
      const targetY = lerp(groundY - 62, minFlightY, Math.min(1, climbT));
      const bob = state.reducedMotion ? 0 : Math.sin(state.elapsed * 4.4) * 5;
      const wobble =
        state.stormDanger > 0 && !state.reducedMotion
          ? Math.sin(state.elapsed * 16) * (3.5 * state.stormDanger * state.stormWarningStrength)
          : 0;
      const turbShake =
        state.turbulenceTimer > 0 && !state.reducedMotion
          ? Math.sin(state.elapsed * 48) * 6 * (state.turbulenceTimer / 0.4)
          : 0;

      this.planePos.x = lerp(this.planePos.x, targetX, Math.min(1, dt * 4.5));
      this.planePos.y = lerp(this.planePos.y, targetY + bob + wobble + turbShake, Math.min(1, dt * 6));

      const boostTilt = state.boostTimer > 0 ? -0.18 : 0;
      const climbPitch = -0.12 - (1 - climbT) * 0.14;
      const wobbleAngle =
        state.stormDanger > 0 && !state.reducedMotion
          ? Math.sin(state.elapsed * 13) * 0.1 * state.stormDanger * state.stormWarningStrength
          : 0;
      this.planeAngle = lerp(this.planeAngle, climbPitch + boostTilt + wobbleAngle, Math.min(1, dt * 8));

      // Record glowing curve trail from rear fuselage tailcone
      const tailDist = this.width < 460 ? 28 : 34;
      const tailX = this.planePos.x - Math.cos(this.planeAngle) * tailDist;
      const tailY = this.planePos.y - Math.sin(this.planeAngle) * tailDist + 2;
      this.trailPoints.push({ x: tailX, y: tailY });
      for (let i = 0; i < this.trailPoints.length; i++) {
        this.trailPoints[i].x -= 115 * speedFactor * dt;
        this.trailPoints[i].y += 28 * dt;
      }
      while (this.trailPoints.length > 90 || (this.trailPoints.length > 0 && this.trailPoints[0].x < -60)) {
        this.trailPoints.shift();
      }
    } else if (state.phase === 'banking') {
      const t = Math.min(1, state.bankProgress);
      const ease = 1 - Math.pow(1 - t, 3);
      const landX = Math.min(this.width * 0.72, startX + 260);
      this.planePos.x = lerp(this.planePos.x, landX, Math.min(1, dt * 3.5));
      this.planePos.y = lerp(this.planePos.y, groundY - 14, Math.min(1, dt * 4.2 + ease * 0.12));
      this.planeAngle = lerp(this.planeAngle, t < 0.7 ? 0.18 : 0.0, Math.min(1, dt * 6));
    } else if (state.phase === 'storm-loss') {
      const t = Math.min(1, state.stormLossProgress);
      this.planePos.x += 170 * dt;
      this.planePos.y -= (80 - t * 140) * dt;
      this.planeAngle += (state.reducedMotion ? 1.2 : 7.5) * dt;
    }

    // Wind streaks during storm warning / loss
    if ((state.stormDanger > 0.12 || state.phase === 'storm-loss') && Math.random() < dt * (8 + state.stormDanger * 16)) {
      this.windStreaks.push({
        x: this.width + 60,
        y: 30 + Math.random() * (this.height - 90),
        len: 50 + Math.random() * 90,
        speed: 440 + Math.random() * 320,
        alpha: 0.25 + state.stormDanger * 0.45,
      });
    }
    for (let i = this.windStreaks.length - 1; i >= 0; i--) {
      const w = this.windStreaks[i];
      w.x -= w.speed * dt;
      w.y += 38 * dt;
      if (w.x + w.len < -40) this.windStreaks.splice(i, 1);
    }

    // Sparkles
    if (isAirborne && (state.boostTimer > 0 || state.combo >= 10) && Math.random() < dt * (state.boostTimer > 0 ? 34 : 14)) {
      const tier = getComboTier(state.combo);
      this.sparkles.push({
        x: this.planePos.x - 20,
        y: this.planePos.y + (Math.random() - 0.5) * 10,
        vx: -80 - Math.random() * 70,
        vy: (Math.random() - 0.5) * 35,
        size: 2.5 + Math.random() * 3,
        life: 0.45,
        maxLife: 0.45,
        color: tier.level > 0 ? tier.color : '#FFF3B0',
      });
    }
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) this.sparkles.splice(i, 1);
    }

    // Speed lines
    for (let i = this.speedLines.length - 1; i >= 0; i--) {
      const l = this.speedLines[i];
      l.x -= l.speed * dt;
      if (l.x + l.length < -20) this.speedLines.splice(i, 1);
    }

    // Confetti
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const p = this.confetti[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.rotation += p.vRot * dt;
      p.life -= dt;
      if (p.life <= 0) this.confetti.splice(i, 1);
    }

    // Lightning flash decay
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.4);
    }
  }

  public render(state: RenderState): void {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();

    // Subtle camera shake on turbulence (suppressed when reducedMotion is enabled)
    if (state.turbulenceTimer > 0 && !state.reducedMotion) {
      const mag = 4.5 * (state.turbulenceTimer / 0.4);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    this.drawSky(ctx, w, h, state);
    this.drawFarClouds(ctx, state);
    this.drawMountains(ctx, w, h, state);
    this.drawRunwayIsland(ctx, w, h, state);
    this.drawNearClouds(ctx, state);
    this.drawSpeedLines(ctx);
    this.drawFlightTrail(ctx, state);
    this.drawSparkles(ctx);
    this.drawPlane(ctx, state);
    this.drawWindStreaks(ctx);
    this.drawStormOverlay(ctx, w, h, state);
    this.drawConfetti(ctx);
    this.drawPopups(ctx, state.popups);

    ctx.restore();
  }

  private drawSky(ctx: CanvasRenderingContext2D, w: number, h: number, state: RenderState): void {
    const altT = Math.min(1, state.altitude / 1.15);
    const stormT = state.phase === 'storm-loss' ? 0.92 : state.stormDanger * 0.65 * state.stormWarningStrength;

    // Morning blue -> sunset purple/orange
    const morningTop: [number, number, number] = [58, 166, 255];
    const sunsetTop: [number, number, number] = [92, 68, 178];
    const stormTop: [number, number, number] = [34, 41, 76];

    const morningMid: [number, number, number] = [132, 211, 255];
    const sunsetMid: [number, number, number] = [232, 118, 152];
    const stormMid: [number, number, number] = [61, 69, 108];

    const morningBot: [number, number, number] = [221, 245, 255];
    const sunsetBot: [number, number, number] = [255, 190, 128];
    const stormBot: [number, number, number] = [104, 112, 146];

    const topRgb: [number, number, number] = [
      lerp(morningTop[0], sunsetTop[0], altT),
      lerp(morningTop[1], sunsetTop[1], altT),
      lerp(morningTop[2], sunsetTop[2], altT),
    ];
    const midRgb: [number, number, number] = [
      lerp(morningMid[0], sunsetMid[0], altT),
      lerp(morningMid[1], sunsetMid[1], altT),
      lerp(morningMid[2], sunsetMid[2], altT),
    ];
    const botRgb: [number, number, number] = [
      lerp(morningBot[0], sunsetBot[0], altT),
      lerp(morningBot[1], sunsetBot[1], altT),
      lerp(morningBot[2], sunsetBot[2], altT),
    ];

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, lerpColor(topRgb, stormTop, stormT));
    grad.addColorStop(0.58, lerpColor(midRgb, stormMid, stormT));
    grad.addColorStop(1, lerpColor(botRgb, stormBot, stormT));
    ctx.fillStyle = grad;
    ctx.fillRect(-10, -10, w + 20, h + 20);

    // Warm sun / sunset glow orb
    const sunAlpha = Math.max(0, 0.45 - stormT * 0.45);
    if (sunAlpha > 0.02) {
      const sunX = w * 0.82;
      const sunY = lerp(h * 0.24, h * 0.56, altT);
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 115);
      sunGrad.addColorStop(0, `rgba(255, 248, 200, ${sunAlpha})`);
      sunGrad.addColorStop(0.45, `rgba(255, 205, 130, ${sunAlpha * 0.5})`);
      sunGrad.addColorStop(1, 'rgba(255, 205, 130, 0)');
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 115, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawCloud(ctx: CanvasRenderingContext2D, c: Cloud, darkFactor: number, sunsetFactor: number): void {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale);

    const lightBase: [number, number, number] = [255, 255, 255];
    const sunsetBase: [number, number, number] = [255, 224, 210];
    const stormBase: [number, number, number] = [110, 120, 152];

    const tinted: [number, number, number] = [
      lerp(lightBase[0], sunsetBase[0], sunsetFactor * 0.7),
      lerp(lightBase[1], sunsetBase[1], sunsetFactor * 0.7),
      lerp(lightBase[2], sunsetBase[2], sunsetFactor * 0.7),
    ];

    ctx.fillStyle = lerpColor(tinted, stormBase, darkFactor);
    ctx.globalAlpha = c.layer === 0 ? 0.72 : 0.92;

    ctx.beginPath();
    ctx.arc(-28, 6, 22, 0, Math.PI * 2);
    ctx.arc(0, -6, 30, 0, Math.PI * 2);
    ctx.arc(30, 4, 24, 0, Math.PI * 2);
    if (c.puffs > 3) {
      ctx.arc(52, 10, 16, 0, Math.PI * 2);
    }
    ctx.roundRect(-42, 6, c.puffs > 3 ? 104 : 84, 22, 11);
    ctx.fill();

    ctx.restore();
  }

  private drawFarClouds(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const dark = state.phase === 'storm-loss' ? 0.85 : state.stormDanger * 0.55;
    const sunset = Math.min(1, state.altitude / 1.1);
    for (const c of this.clouds) {
      if (c.layer === 0) this.drawCloud(ctx, c, dark, sunset);
    }
  }

  private drawNearClouds(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const dark = state.phase === 'storm-loss' ? 0.9 : state.stormDanger * 0.65;
    const sunset = Math.min(1, state.altitude / 1.1);
    for (const c of this.clouds) {
      if (c.layer === 1) this.drawCloud(ctx, c, dark, sunset);
    }
  }

  private drawMountains(ctx: CanvasRenderingContext2D, w: number, h: number, state: RenderState): void {
    // Distant purple mountain range lowers as altitude climbs
    const drop = Math.min(95, state.altitude * 70);
    const baseY = h + 12 + drop;

    ctx.save();
    ctx.fillStyle = state.phase === 'storm-loss' ? '#3B3664' : '#7C68B8';
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(-20, baseY);
    for (let x = -320; x <= w + 320; x += 160) {
      const px = x - this.mountainOffset * 0.5;
      ctx.lineTo(px + 80, baseY - 120);
      ctx.lineTo(px + 160, baseY - 35);
    }
    ctx.lineTo(w + 40, baseY + 60);
    ctx.closePath();
    ctx.fill();

    // Closer soft lavender hills
    ctx.fillStyle = state.phase === 'storm-loss' ? '#2E2B52' : '#6552A6';
    ctx.globalAlpha = 0.65;
    ctx.beginPath();
    ctx.moveTo(-20, baseY);
    for (let x = -320; x <= w + 320; x += 140) {
      const px = x - this.mountainOffset;
      ctx.quadraticCurveTo(px + 70, baseY - 90, px + 140, baseY - 22);
    }
    ctx.lineTo(w + 40, baseY + 60);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawRunwayIsland(ctx: CanvasRenderingContext2D, w: number, h: number, state: RenderState): void {
    const showRunway =
      state.phase === 'menu' ||
      state.phase === 'countdown' ||
      state.phase === 'banking' ||
      state.phase === 'results' ||
      this.runwayOffset < w + 360;

    if (!showRunway) return;

    const offsetX =
      state.phase === 'banking' || state.phase === 'results'
        ? 0
        : -this.runwayOffset;

    const islandY = h - 48;
    const islandW = Math.min(w * 0.9, 520);
    const islandX = Math.max(24, w * 0.08) + offsetX;

    ctx.save();

    // Soft floating island underside
    ctx.fillStyle = '#53418B';
    ctx.beginPath();
    ctx.roundRect(islandX + 12, islandY + 14, islandW - 24, 34, 18);
    ctx.fill();

    // Lush lime-green grass top
    ctx.fillStyle = '#6BD425';
    ctx.beginPath();
    ctx.roundRect(islandX, islandY - 2, islandW, 28, 14);
    ctx.fill();

    // Paved runway strip
    ctx.fillStyle = '#33415C';
    ctx.beginPath();
    ctx.roundRect(islandX + 24, islandY + 2, islandW - 48, 16, 8);
    ctx.fill();

    // Dashed runway centerline
    ctx.strokeStyle = '#FFF8EC';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.moveTo(islandX + 42, islandY + 10);
    ctx.lineTo(islandX + islandW - 42, islandY + 10);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cute mini control tower on the left of the island
    const towerX = islandX + 34;
    const towerY = islandY - 2;
    ctx.fillStyle = '#FFF8EC';
    ctx.fillRect(towerX, towerY - 28, 14, 28);
    ctx.fillStyle = '#7C5CFF';
    ctx.beginPath();
    ctx.roundRect(towerX - 5, towerY - 40, 24, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#7AE7FF';
    ctx.fillRect(towerX - 2, towerY - 37, 18, 7);

    ctx.restore();
  }

  private drawFlightTrail(ctx: CanvasRenderingContext2D, state: RenderState): void {
    if (this.trailPoints.length < 3) return;
    const tier = getComboTier(state.combo);
    const outerColor =
      tier.level >= 3
        ? 'rgba(255, 79, 139, 0.48)'
        : tier.level === 2
          ? 'rgba(255, 152, 46, 0.45)'
          : tier.level === 1
            ? 'rgba(132, 225, 22, 0.48)'
            : 'rgba(122, 232, 255, 0.42)';

    const innerColor =
      tier.level >= 2 ? '#FFF3B0' : '#FFFFFF';

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Outer glow ribbon
    ctx.beginPath();
    ctx.moveTo(this.trailPoints[0].x, this.trailPoints[0].y);
    for (let i = 1; i < this.trailPoints.length - 1; i++) {
      const xc = (this.trailPoints[i].x + this.trailPoints[i + 1].x) * 0.5;
      const yc = (this.trailPoints[i].y + this.trailPoints[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(this.trailPoints[i].x, this.trailPoints[i].y, xc, yc);
    }
    const last = this.trailPoints[this.trailPoints.length - 1];
    ctx.lineTo(last.x, last.y);

    ctx.strokeStyle = outerColor;
    ctx.lineWidth = state.boostTimer > 0 ? 18 : 13;
    ctx.stroke();

    // Inner bright core
    ctx.strokeStyle = innerColor;
    ctx.lineWidth = state.boostTimer > 0 ? 6 : 4.5;
    ctx.stroke();

    ctx.restore();
  }

  private drawPlane(ctx: CanvasRenderingContext2D, state: RenderState): void {
    ctx.save();
    ctx.translate(this.planePos.x, this.planePos.y);
    ctx.rotate(this.planeAngle);

    const scale = this.width < 460 ? 0.92 : 1.12;
    ctx.scale(scale, scale);

    const isAirborne = state.phase === 'flying' || state.phase === 'storm-warning';
    const outlineColor = '#141E3A';

    // 1. Subtle wingtip vapor wisps when airborne
    if (isAirborne) {
      const vaporAlpha = state.boostTimer > 0 ? 0.42 : 0.2;
      const vaporLen = state.boostTimer > 0 ? 34 : 20;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineWidth = 2;
      const vaporGrad = ctx.createLinearGradient(-14, 0, -14 - vaporLen, 0);
      vaporGrad.addColorStop(0, `rgba(255, 255, 255, ${vaporAlpha})`);
      vaporGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = vaporGrad;
      ctx.beginPath();
      ctx.moveTo(-13, -24);
      ctx.lineTo(-13 - vaporLen, -24.5);
      ctx.moveTo(-7, 20.5);
      ctx.lineTo(-7 - vaporLen, 21);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Exhaust / boost afterburner plume from rear tailpipe
    if (isAirborne) {
      const tier = getComboTier(state.combo);
      const flicker = state.reducedMotion ? 0 : Math.sin(state.elapsed * 46) * 4.5;
      const flameLen =
        state.boostTimer > 0
          ? 28 + flicker
          : state.combo >= 10
            ? 17 + flicker * 0.7
            : 10 + flicker * 0.4;

      const outerColor = tier.level >= 2 ? 'rgba(255, 122, 43, 0.85)' : 'rgba(132, 225, 22, 0.82)';
      const flameGrad = ctx.createLinearGradient(-34, 3, -34 - flameLen, 3);
      flameGrad.addColorStop(0, '#FFFDF0');
      flameGrad.addColorStop(0.35, tier.level >= 2 ? '#FFD93D' : '#B8FF52');
      flameGrad.addColorStop(0.75, outerColor);
      flameGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = flameGrad;
      ctx.beginPath();
      ctx.moveTo(-34, 0.5);
      ctx.quadraticCurveTo(-34 - flameLen * 0.6, -2.5, -34 - flameLen, 3.2);
      ctx.quadraticCurveTo(-34 - flameLen * 0.6, 8.5, -34, 6);
      ctx.closePath();
      ctx.fill();
    }

    // 3. Far Wing (starboard wing visible behind fuselage in 3/4 view)
    const farWingGrad = ctx.createLinearGradient(-6, -26, 2, -3);
    farWingGrad.addColorStop(0, '#4E34B8');
    farWingGrad.addColorStop(1, '#36218A');
    ctx.fillStyle = farWingGrad;
    ctx.beginPath();
    ctx.moveTo(9, -4);
    ctx.lineTo(-6, -26);
    ctx.quadraticCurveTo(-13, -27, -17, -23.5);
    ctx.lineTo(-10, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Far wingtip accent & green starboard navigation light
    ctx.fillStyle = '#6BD425';
    ctx.beginPath();
    ctx.moveTo(-6, -26);
    ctx.quadraticCurveTo(-13, -27, -17, -23.5);
    ctx.lineTo(-15, -20);
    ctx.lineTo(-4.5, -22.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#4DFF88';
    ctx.beginPath();
    ctx.arc(-11.5, -24.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // 4. Vertical Tail Fin (swept aerodynamic empennage)
    const tailGrad = ctx.createLinearGradient(-42, -25, -22, -2);
    tailGrad.addColorStop(0, '#FFFFFF');
    tailGrad.addColorStop(0.65, '#E9F0FC');
    tailGrad.addColorStop(1, '#CBD8EC');
    ctx.fillStyle = tailGrad;
    ctx.beginPath();
    ctx.moveTo(-38, -1.5);
    ctx.quadraticCurveTo(-41, -13, -44, -22.5);
    ctx.quadraticCurveTo(-44.5, -25, -40, -25);
    ctx.lineTo(-32, -24);
    ctx.quadraticCurveTo(-24, -14, -18, -5.5);
    ctx.closePath();
    ctx.fill();

    // Tail fin lime top cap + purple speed accent (clipped to tail fin)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#84E116';
    ctx.fillRect(-46, -26, 20, 7.5);
    ctx.fillStyle = '#7C5CFF';
    ctx.beginPath();
    ctx.moveTo(-45, -18.5);
    ctx.lineTo(-27, -18.5);
    ctx.lineTo(-25, -15);
    ctx.lineTo(-45, -15);
    ctx.closePath();
    ctx.fill();
    // Rudder hinge seam line
    ctx.strokeStyle = 'rgba(20, 30, 58, 0.25)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-35, -24);
    ctx.lineTo(-32, -3);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(-38, -1.5);
    ctx.quadraticCurveTo(-41, -13, -44, -22.5);
    ctx.quadraticCurveTo(-44.5, -25, -40, -25);
    ctx.lineTo(-32, -24);
    ctx.quadraticCurveTo(-24, -14, -18, -5.5);
    ctx.closePath();
    ctx.stroke();

    // Tail anti-collision beacon light
    const beaconPulse = 0.5 + 0.5 * Math.sin(state.elapsed * 9);
    ctx.fillStyle = `rgba(255, 77, 94, ${0.55 + beaconPulse * 0.45})`;
    ctx.beginPath();
    ctx.arc(-38.5, -25.2, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // 5. Retractable Streamlined Landing Gear (visible on runway & low climb, tucks away cleanly in sky)
    const gearDeploy = isAirborne ? Math.max(0, 1 - Math.max(0, state.altitude - 0.03) / 0.14) : 1;
    if (gearDeploy > 0.06) {
      ctx.save();
      const gy = gearDeploy;
      // Main strut
      ctx.strokeStyle = '#33415C';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(9, 8);
      ctx.lineTo(13, 8 + 9 * gy);
      ctx.stroke();

      // Aerodynamic wheel pant fairing
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(14, 8 + 10.5 * gy, 7.5, 3.6, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tire peeking under wheel pant
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(14.5, 8 + 12.2 * gy, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.arc(14.5, 8 + 12.2 * gy, 1.0, 0, Math.PI * 2);
      ctx.fill();

      // Tailwheel
      ctx.strokeStyle = '#33415C';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-32, 3);
      ctx.lineTo(-34, 3 + 5.5 * gy);
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(-34.5, 3 + 6.5 * gy, 2.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Sleek Tapered Aerodynamic Fuselage
    const drawFuselagePath = () => {
      ctx.beginPath();
      ctx.moveTo(39.5, -2.5);
      ctx.quadraticCurveTo(36, -8.5, 23, -10.2);
      ctx.quadraticCurveTo(6, -11.5, -14, -7.2);
      ctx.quadraticCurveTo(-29, -4.5, -40.5, -1.5);
      ctx.quadraticCurveTo(-42, 1, -40, 3.2);
      ctx.quadraticCurveTo(-26, 7.2, -8, 10);
      ctx.quadraticCurveTo(14, 11.8, 33.5, 8.2);
      ctx.quadraticCurveTo(39, 6.2, 40.5, 1.5);
      ctx.quadraticCurveTo(41, -0.8, 39.5, -2.5);
      ctx.closePath();
    };

    const fuseGrad = ctx.createLinearGradient(0, -12, 0, 12);
    fuseGrad.addColorStop(0, '#FFFFFF');
    fuseGrad.addColorStop(0.48, '#F4F8FF');
    fuseGrad.addColorStop(0.78, '#DAE5F7');
    fuseGrad.addColorStop(1, '#B4C5E0');
    drawFuselagePath();
    ctx.fillStyle = fuseGrad;
    ctx.fill();

    // Clipped fuselage details: engine cowling, racing stripes, panel lines, air intake
    ctx.save();
    drawFuselagePath();
    ctx.clip();

    // Sculpted Coral-Orange Engine Cowling (nose section)
    const cowlGrad = ctx.createLinearGradient(25, -10, 25, 10);
    cowlGrad.addColorStop(0, '#FF9B54');
    cowlGrad.addColorStop(0.45, '#FF6B35');
    cowlGrad.addColorStop(1, '#C93E18');
    ctx.fillStyle = cowlGrad;
    ctx.beginPath();
    ctx.moveTo(25, -12);
    ctx.lineTo(44, -12);
    ctx.lineTo(44, 12);
    ctx.lineTo(22, 12);
    ctx.quadraticCurveTo(26.5, 0, 25, -12);
    ctx.closePath();
    ctx.fill();

    // Cowling glossy top highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.ellipse(32, -6.2, 7.5, 2.2, 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Cowling panel seam
    ctx.strokeStyle = 'rgba(20, 30, 58, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(25, -11);
    ctx.quadraticCurveTo(26.5, 0, 22.5, 11);
    ctx.stroke();

    // Engine air intake scoop under nose
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(30.5, 4.2, 8, 3.6, 1.8);
    ctx.fill();

    // Sweeping two-tone racing livery stripe (purple + electric lime)
    ctx.fillStyle = '#7C5CFF';
    ctx.beginPath();
    ctx.moveTo(24.5, -0.5);
    ctx.quadraticCurveTo(4, 1.5, -41, 0.2);
    ctx.lineTo(-41, 2.2);
    ctx.quadraticCurveTo(4, 5.2, 24, 3.2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#84E116';
    ctx.beginPath();
    ctx.moveTo(24, 3.2);
    ctx.quadraticCurveTo(4, 5.2, -41, 2.2);
    ctx.lineTo(-41, 3.4);
    ctx.quadraticCurveTo(4, 7.4, 23.2, 5.6);
    ctx.closePath();
    ctx.fill();

    // Subtle specular highlight along top spine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-6, -7.2, 18, 1.8, 0.08, 0, Math.PI * 2);
    ctx.fill();

    // Side exhaust manifold vent
    ctx.fillStyle = '#33415C';
    ctx.beginPath();
    ctx.roundRect(15, 6.2, 6, 2.2, 1);
    ctx.fill();

    ctx.restore();

    // Crisp fuselage outline
    drawFuselagePath();
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // 7. Detailed Teardrop Bubble Cockpit Canopy
    const drawCanopyPath = () => {
      ctx.beginPath();
      ctx.moveTo(-11, -7.4);
      ctx.quadraticCurveTo(-5, -18.5, 6.5, -19.2);
      ctx.quadraticCurveTo(16.5, -19.2, 21.5, -9.8);
      ctx.quadraticCurveTo(6, -10.8, -11, -7.4);
      ctx.closePath();
    };

    const canopyGrad = ctx.createLinearGradient(5, -20, 5, -7);
    canopyGrad.addColorStop(0, '#9AF0FF');
    canopyGrad.addColorStop(0.42, '#2EA4E0');
    canopyGrad.addColorStop(1, '#10345E');
    drawCanopyPath();
    ctx.fillStyle = canopyGrad;
    ctx.fill();

    // Inside canopy: pilot silhouette + tinted flight visor + glass reflections
    ctx.save();
    drawCanopyPath();
    ctx.clip();

    // Pilot shoulders & flight suit
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.ellipse(5, -7.5, 6.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pilot aviator helmet
    ctx.fillStyle = '#263554';
    ctx.beginPath();
    ctx.arc(6.5, -13.2, 4.1, 0, Math.PI * 2);
    ctx.fill();

    // Golden-amber aviator visor facing forward
    ctx.fillStyle = '#FFD93D';
    ctx.beginPath();
    ctx.ellipse(9.2, -13.4, 2.1, 1.5, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Canopy mullion / frame bow
    ctx.strokeStyle = 'rgba(20, 30, 58, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(12.5, -19);
    ctx.quadraticCurveTo(14, -14, 13.2, -9.2);
    ctx.stroke();

    // Bright curved specular glass reflection along upper canopy
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -13.5);
    ctx.quadraticCurveTo(4.5, -18.2, 13.5, -16.2);
    ctx.stroke();

    ctx.restore();

    // Canopy outer rim
    drawCanopyPath();
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 8. Near Horizontal Stabilizer (Tailplane)
    const stabGrad = ctx.createLinearGradient(-35, 0, -35, 8);
    stabGrad.addColorStop(0, '#F1F6FF');
    stabGrad.addColorStop(1, '#B8C7E2');
    ctx.fillStyle = stabGrad;
    ctx.beginPath();
    ctx.moveTo(-25, 1.2);
    ctx.lineTo(-42.5, 4.2);
    ctx.quadraticCurveTo(-44.5, 5.8, -41, 7.2);
    ctx.lineTo(-27, 6.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 9. Near Main Wing (Foreground swept airfoil with 3D shading & aileron detail)
    const wingGrad = ctx.createLinearGradient(6, 2, -6, 22);
    wingGrad.addColorStop(0, '#9174FF');
    wingGrad.addColorStop(0.5, '#7350F5');
    wingGrad.addColorStop(1, '#4E31BF');
    ctx.fillStyle = wingGrad;
    ctx.beginPath();
    ctx.moveTo(14.5, 3.2);
    ctx.lineTo(3.5, 21.5);
    ctx.quadraticCurveTo(-4, 23.2, -10.5, 20.5);
    ctx.lineTo(-5.5, 4.2);
    ctx.closePath();
    ctx.fill();

    // Wingtip lime accent & aileron seam (clipped to wing)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#84E116';
    ctx.beginPath();
    ctx.moveTo(4.5, 18.2);
    ctx.lineTo(-10.5, 16.5);
    ctx.lineTo(-12, 23);
    ctx.lineTo(4.5, 23);
    ctx.closePath();
    ctx.fill();

    // Leading-edge wing highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(13, 4.5);
    ctx.lineTo(3, 19.5);
    ctx.stroke();

    // Aileron control surface line
    ctx.strokeStyle = 'rgba(20, 30, 58, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-4.8, 7.5);
    ctx.lineTo(-8.2, 17.2);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(14.5, 3.2);
    ctx.lineTo(3.5, 21.5);
    ctx.quadraticCurveTo(-4, 23.2, -10.5, 20.5);
    ctx.lineTo(-5.5, 4.2);
    ctx.closePath();
    ctx.stroke();

    // Port red navigation light on near wingtip
    ctx.fillStyle = '#FF4D5E';
    ctx.beginPath();
    ctx.arc(-4.2, 21.2, 2.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 77, 94, 0.35)';
    ctx.beginPath();
    ctx.arc(-4.2, 21.2, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // 10. Realistic Spinning Propeller + Motion-Blur Disc + Conical Spinner
    const rpmSpeed = state.boostTimer > 0 ? 64 : isAirborne ? 48 : 26;
    const spinPhase = state.reducedMotion ? 0.6 : state.elapsed * rpmSpeed;

    // Motion-blur propeller disc
    const discGrad = ctx.createRadialGradient(41.5, 0, 2, 41.5, 0, 23);
    discGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    discGrad.addColorStop(0.7, 'rgba(226, 236, 255, 0.32)');
    discGrad.addColorStop(0.92, 'rgba(255, 217, 61, 0.28)');
    discGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.ellipse(41.5, 0, 4.8, 22.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated motion-blur arc streaks inside disc
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(41.5, 0, 3.6, 19.5, 0, spinPhase, spinPhase + 1.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(41.5, 0, 3.6, 19.5, 0, spinPhase + Math.PI, spinPhase + Math.PI + 1.2);
    ctx.stroke();

    // Fast-strobing tapered carbon blades with yellow safety tips
    const bladeA = Math.sin(spinPhase) * 21.5;
    const bladeB = Math.cos(spinPhase) * 15;
    const drawBlade = (tipY: number, alpha: number) => {
      if (Math.abs(tipY) < 3) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      const dir = tipY >= 0 ? 1 : -1;
      // Dark carbon blade body
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(40.2, 0);
      ctx.quadraticCurveTo(39.4, tipY * 0.55, 41.0, tipY);
      ctx.lineTo(42.6, tipY);
      ctx.quadraticCurveTo(43.4, tipY * 0.55, 42.6, 0);
      ctx.closePath();
      ctx.fill();
      // Yellow safety tip stripe
      ctx.fillStyle = '#FFD93D';
      ctx.fillRect(40.5, tipY - dir * 3.5, 2.3, dir * 3.0);
      ctx.restore();
    };
    drawBlade(bladeA, 0.88);
    drawBlade(-bladeA, 0.88);
    drawBlade(bladeB, 0.32);
    drawBlade(-bladeB, 0.32);

    // Sculpted conical nose spinner hub
    const spinGrad = ctx.createLinearGradient(39, -5.5, 39, 5.5);
    spinGrad.addColorStop(0, '#FFF28C');
    spinGrad.addColorStop(0.5, '#FFC926');
    spinGrad.addColorStop(1, '#E07B00');
    ctx.fillStyle = spinGrad;
    ctx.beginPath();
    ctx.moveTo(39, -5.2);
    ctx.quadraticCurveTo(45, -3.6, 47.2, 0);
    ctx.quadraticCurveTo(45, 3.6, 39, 5.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outlineColor;
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Spinner specular glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(42.5, -1.8, 2.5, 0.9, 0.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D): void {
    if (this.speedLines.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (const l of this.speedLines) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${l.alpha})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(l.x + l.length, l.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSparkles(ctx: CanvasRenderingContext2D): void {
    for (const s of this.sparkles) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.translate(s.x, s.y);
      ctx.beginPath();
      ctx.arc(0, 0, s.size * alpha, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawWindStreaks(ctx: CanvasRenderingContext2D): void {
    if (this.windStreaks.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (const w of this.windStreaks) {
      ctx.strokeStyle = `rgba(218, 228, 255, ${w.alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w.x, w.y);
      ctx.lineTo(w.x + w.len, w.y - 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawStormOverlay(ctx: CanvasRenderingContext2D, w: number, h: number, state: RenderState): void {
    // Darkened cloud vignette at edges during storm danger / loss
    const edgeIntensity =
      state.phase === 'storm-loss'
        ? 0.65
        : state.stormDanger * 0.45 * state.stormWarningStrength;

    if (edgeIntensity > 0.02) {
      const rad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      rad.addColorStop(0, 'rgba(20, 24, 52, 0)');
      rad.addColorStop(1, `rgba(18, 22, 48, ${Math.min(0.75, edgeIntensity)})`);
      ctx.fillStyle = rad;
      ctx.fillRect(0, 0, w, h);
    }

    // Soft red screen-edge flash on wrong digit turbulence
    if (state.turbulenceTimer > 0) {
      const redAlpha = (state.turbulenceTimer / 0.4) * (state.reducedMotion ? 0.14 : 0.32);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 72, 88, ${redAlpha})`;
      ctx.lineWidth = 18;
      ctx.strokeRect(0, 0, w, h);
      ctx.restore();
    }

    // Family-friendly lightning flash on storm loss
    if (this.lightningFlash > 0.01 && !state.reducedMotion) {
      ctx.fillStyle = `rgba(235, 244, 255, ${this.lightningFlash * 0.42})`;
      ctx.fillRect(0, 0, w, h);

      // Stylized cartoon bolt in upper right
      if (this.lightningFlash > 0.45) {
        ctx.save();
        ctx.strokeStyle = '#FFF59D';
        ctx.lineWidth = 5;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        const bx = w * 0.74;
        ctx.moveTo(bx, 18);
        ctx.lineTo(bx - 18, 68);
        ctx.lineTo(bx + 6, 74);
        ctx.lineTo(bx - 22, 134);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawConfetti(ctx: CanvasRenderingContext2D): void {
    for (const p of this.confetti) {
      const alpha = Math.max(0, Math.min(1, p.life / 0.6));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.5, -p.size * 0.3, p.size, p.size * 0.6);
      ctx.restore();
    }
  }

  private drawPopups(ctx: CanvasRenderingContext2D, popups: FloatingPopup[]): void {
    for (const p of popups) {
      const alpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.45)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(18 * p.scale)}px "Lilita One", "Varela Round", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(18, 25, 48, 0.82)';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);

      if (p.subtext) {
        ctx.font = `700 13px "Varela Round", sans-serif`;
        ctx.strokeText(p.subtext, p.x, p.y + 18);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(p.subtext, p.x, p.y + 18);
      }
      ctx.restore();
    }
  }
}
