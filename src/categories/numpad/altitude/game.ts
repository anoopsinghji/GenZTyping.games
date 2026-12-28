import { SoundEngine } from './audio';
import { FlightCodeGenerator, generateCoachingTip } from './codeGenerator';
import { DIFFICULTIES } from './config';
import { ArenaRenderer, type RenderState } from './renderer';
import { createEmptyDigitStats, loadPersistedStats, savePersistedStats } from './storage';
import type {
  DifficultyKey,
  DigitStatsMap,
  FlightResult,
  FloatingPopup,
  GamePhase,
  PersistedStats,
  SessionStats,
} from './types';

export interface GameUIHooks {
  onPhaseChange(phase: GamePhase): void;
  onCountdownTick(value: string): void;
  onHudUpdate(snapshot: HudSnapshot): void;
  onCodeUpdate(code: string, index: number, wrongFlash: boolean): void;
  onKeyVisualFlash(key: string, kind: 'correct' | 'wrong' | 'bank'): void;
  onResultsReady(result: FlightResult): void;
  onSessionUpdate(session: SessionStats, persisted: PersistedStats): void;
  onDifficultyChange(diff: DifficultyKey): void;
  onMuteChange(muted: boolean): void;
}

export interface HudSnapshot {
  phase: GamePhase;
  sessionScore: number;
  unbankedPoints: number;
  potentialBank: number;
  multiplier: number;
  combo: number;
  accuracy: number;
  bestScore: number;
  stormDanger: number;
  codesCompleted: number;
}

export class AltitudeRushGame {
  private renderer: ArenaRenderer;
  private sound: SoundEngine;
  private codeGen = new FlightCodeGenerator();
  private hooks: GameUIHooks;

  private persisted: PersistedStats;
  private session: SessionStats = {
    totalBankedScore: 0,
    flightsPlayed: 0,
    successfulLandings: 0,
    stormLosses: 0,
    bestMultiplier: 1.0,
  };

  private phase: GamePhase = 'menu';
  private activeDifficulty: DifficultyKey;
  private nextDifficulty: DifficultyKey;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsed = 0;

  // Flight state
  private countdownTimer = 0;
  private lastCountdownStep = 4;
  private flightTime = 0;
  private altitude = 0;
  private multiplier = 1.0;
  private unbankedPoints = 0;
  private combo = 0;
  private bestCombo = 0;
  private codesCompleted = 0;
  private correctDigits = 0;
  private wrongDigits = 0;
  private firstKeyTime = 0;
  private firstKeys = 0;

  private currentCode = '';
  private codeIndex = 0;
  private codeStartTime = 0;
  private digitPromptTime = 0;
  private flightDigitStats: DigitStatsMap = createEmptyDigitStats();

  // Timers & effects
  private boostTimer = 0;
  private turbulenceTimer = 0;
  private multPenaltyTimer = 0;
  private stormTargetSec = 36;
  private stormWarningStartSec = 27;
  private stormDanger = 0;
  private bankTimer = 0;
  private stormLossTimer = 0;
  private popupSeq = 1;
  private popups: FloatingPopup[] = [];
  private reducedMotion = false;
  private lastHudBroadcast = 0;

  constructor(canvas: HTMLCanvasElement, hooks: GameUIHooks) {
    this.hooks = hooks;
    this.persisted = loadPersistedStats();
    this.activeDifficulty = this.persisted.preferredDifficulty;
    this.nextDifficulty = this.persisted.preferredDifficulty;

    this.renderer = new ArenaRenderer(canvas);
    this.sound = new SoundEngine(this.persisted.muted);

    this.hooks.onDifficultyChange(this.nextDifficulty);
    this.hooks.onMuteChange(this.persisted.muted);
    this.hooks.onSessionUpdate(this.session, this.persisted);
    this.hooks.onPhaseChange('menu');
    this.broadcastHud(true);

    this.startLoop();
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public resize(): void {
    this.renderer.resize();
  }

  public unlockAudio(): void {
    this.sound.unlock();
  }

  public setSound(muted: boolean, volume: number): void {
    this.sound.setPreferences(muted, volume);
    this.hooks.onMuteChange(muted);
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  public refreshFlightLog(): void {
    this.persisted = loadPersistedStats();
    this.hooks.onSessionUpdate(this.session, this.persisted);
    this.broadcastHud(true);
  }

  public setDifficulty(diff: DifficultyKey): void {
    this.nextDifficulty = diff;
    this.persisted.preferredDifficulty = diff;
    savePersistedStats(this.persisted);
    this.hooks.onDifficultyChange(diff);
    // Do not disrupt active session score or active flight; applies on next flight.
  }

  public startFlight(): void {
    this.sound.unlock();
    if (this.phase === 'countdown' || this.phase === 'flying' || this.phase === 'storm-warning') {
      return;
    }

    this.activeDifficulty = this.nextDifficulty;
    const diff = DIFFICULTIES[this.activeDifficulty];

    this.codeGen.resetForFlight();
    this.renderer.resetForNewFlight();

    this.flightTime = 0;
    this.altitude = 0;
    this.multiplier = 1.0;
    this.unbankedPoints = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.codesCompleted = 0;
    this.correctDigits = 0;
    this.wrongDigits = 0;
    this.firstKeyTime = 0;
    this.firstKeys = 0;
    this.boostTimer = 0;
    this.turbulenceTimer = 0;
    this.multPenaltyTimer = 0;
    this.stormDanger = 0;
    this.bankTimer = 0;
    this.stormLossTimer = 0;
    this.popups = [];
    this.flightDigitStats = createEmptyDigitStats();

    // Randomize hidden storm arrival within difficulty range
    const u1 = Math.random();
    const u2 = Math.random();
    // Triangular-ish distribution centered slightly above midpoint for fun tension
    const stormSpan = diff.stormMaxSec - diff.stormMinSec;
    this.stormTargetSec = diff.stormMinSec + ((u1 + u2) * 0.5) * stormSpan;

    const leadSpan = diff.warningLeadMaxSec - diff.warningLeadMinSec;
    const warningLead = diff.warningLeadMinSec + Math.random() * leadSpan;
    this.stormWarningStartSec = Math.max(8, this.stormTargetSec - warningLead);

    this.countdownTimer = 2.1; // 3 -> 2 -> 1 -> TAKEOFF
    this.lastCountdownStep = 4;
    this.setPhase('countdown');
    this.hooks.onCountdownTick('3');
    this.sound.playCountdownTick(false);
    this.broadcastHud(true);
  }

  public handleDigitInput(digit: string): void {
    if (!/^[0-9]$/.test(digit)) return;
    this.sound.unlock();

    if (this.phase !== 'flying' && this.phase !== 'storm-warning') {
      return;
    }
    if (!this.currentCode || this.codeIndex >= this.currentCode.length) {
      return;
    }

    const expected = this.currentCode[this.codeIndex];
    const nowMs = performance.now();
    const deltaMs = Math.min(2500, Math.max(40, nowMs - this.digitPromptTime));
    const diff = DIFFICULTIES[this.activeDifficulty];

    if (digit === expected) {
      if (this.codeIndex === 0) {
        this.firstKeyTime += deltaMs;
        this.firstKeys++;
      }
      this.correctDigits++;
      this.combo++;
      if (this.combo > this.bestCombo) {
        this.bestCombo = this.combo;
      }

      // Record speed for expected digit
      this.recordDigitAttempt(expected, deltaMs, false);

      const comboExtra = Math.min(24, Math.floor(this.combo / 3) * 2);
      this.unbankedPoints += diff.pointsPerDigit + comboExtra;
      this.codeIndex++;
      this.digitPromptTime = nowMs;

      this.sound.playKeyClick(this.combo);
      this.hooks.onKeyVisualFlash(digit, 'correct');

      // Subtle haptic tick on mobile
      try {
        navigator.vibrate?.(8);
      } catch {
        // ignore
      }

      if (this.codeIndex >= this.currentCode.length) {
        this.completeCurrentCode(nowMs);
      } else {
        this.hooks.onCodeUpdate(this.currentCode, this.codeIndex, false);
      }
    } else {
      // Wrong digit: turbulence, combo reset, penalty, do NOT skip digit
      this.wrongDigits++;
      this.combo = 0;
      this.recordDigitAttempt(expected, deltaMs, true);

      this.unbankedPoints = Math.max(0, this.unbankedPoints - diff.wrongPenalty);
      this.turbulenceTimer = 0.4;
      this.multPenaltyTimer = 1.05;

      this.sound.playWrongThud();
      this.hooks.onKeyVisualFlash(digit, 'wrong');
      this.hooks.onCodeUpdate(this.currentCode, this.codeIndex, true);

      const pos = this.renderer.getPlanePosition();
      this.spawnPopup(`-${diff.wrongPenalty}`, 'TURBULENCE', pos.x, pos.y - 26, '#FF6B7A', 0.92);

      try {
        navigator.vibrate?.([22, 18, 22]);
      } catch {
        // ignore
      }
    }

    this.broadcastHud(true);
  }

  public bankAndLand(): void {
    this.sound.unlock();
    if (this.phase !== 'flying' && this.phase !== 'storm-warning') {
      return;
    }

    this.hooks.onKeyVisualFlash('Enter', 'bank');
    this.bankTimer = 0;
    this.setPhase('banking');
    this.sound.updateFlightLoops(this.altitude, false, 0);
    this.sound.playBankChime();
    this.renderer.spawnLandingCelebration();

    const banked = this.getPotentialBank();
    const pos = this.renderer.getPlanePosition();
    this.spawnPopup(`+${banked.toLocaleString()} BANKED!`, `${this.multiplier.toFixed(2)}x SAFE LANDING`, pos.x, pos.y - 34, '#84E116', 1.18);
    this.broadcastHud(true);
  }

  public handleConfirmKey(): void {
    this.sound.unlock();
    if (this.phase === 'menu' || this.phase === 'results') {
      this.startFlight();
    } else if (this.phase === 'flying' || this.phase === 'storm-warning') {
      this.bankAndLand();
    }
  }

  private completeCurrentCode(nowMs: number): void {
    const diff = DIFFICULTIES[this.activeDifficulty];
    const codeLen = this.currentCode.length;
    const elapsedMs = Math.max(120, nowMs - this.codeStartTime);
    const msPerDigit = elapsedMs / codeLen;

    this.codesCompleted++;
    this.boostTimer = 2.2;
    this.altitude += 0.085;

    const baseCodeBonus = Math.round(codeLen * 18 * diff.codeBonusFactor);
    const isFast = msPerDigit <= 460;
    const speedBonus = isFast
      ? Math.round(Math.min(260, (520 - msPerDigit) * 0.45 * diff.codeBonusFactor) + codeLen * 14)
      : 0;

    this.unbankedPoints += baseCodeBonus + speedBonus;
    this.renderer.spawnBoostBurst(this.combo);
    this.sound.playCodeComplete(speedBonus > 0);

    const pos = this.renderer.getPlanePosition();
    if (speedBonus > 0) {
      this.spawnPopup(`+${speedBonus} Speed Bonus!`, `CODE CLEAR +${baseCodeBonus}`, pos.x + 8, pos.y - 32, '#FFD93D', 1.1);
    } else {
      this.spawnPopup(`+${baseCodeBonus} BOOST!`, undefined, pos.x + 8, pos.y - 26, '#84E116', 1.0);
    }

    // Immediate next code with zero delay
    this.spawnNextCode(nowMs);
  }

  private spawnNextCode(nowMs: number): void {
    const diff = DIFFICULTIES[this.activeDifficulty];
    const combined = this.mergeDigitStats(this.persisted.digitStats, this.flightDigitStats);
    this.currentCode = this.codeGen.nextCode(this.codesCompleted, diff, combined);
    this.codeIndex = 0;
    this.codeStartTime = nowMs;
    this.digitPromptTime = nowMs;
    this.hooks.onCodeUpdate(this.currentCode, 0, false);
  }

  private recordDigitAttempt(digit: string, deltaMs: number, isError: boolean): void {
    const f = this.flightDigitStats[digit] ?? { attempts: 0, errors: 0, totalMs: 0 };
    const p = this.persisted.digitStats[digit] ?? { attempts: 0, errors: 0, totalMs: 0 };
    if (isError) {
      f.errors++;
      p.errors++;
    } else {
      f.attempts++;
      f.totalMs += deltaMs;
      p.attempts++;
      p.totalMs += deltaMs;
    }
    this.flightDigitStats[digit] = f;
    this.persisted.digitStats[digit] = p;
  }

  private mergeDigitStats(a: DigitStatsMap, b: DigitStatsMap): DigitStatsMap {
    const out = createEmptyDigitStats();
    for (let i = 0; i <= 9; i++) {
      const k = String(i);
      const sa = a[k] ?? { attempts: 0, errors: 0, totalMs: 0 };
      const sb = b[k] ?? { attempts: 0, errors: 0, totalMs: 0 };
      out[k] = {
        attempts: sa.attempts + sb.attempts,
        errors: sa.errors + sb.errors,
        totalMs: sa.totalMs + sb.totalMs,
      };
    }
    return out;
  }

  private enterStormLoss(): void {
    this.stormLossTimer = 0;
    this.stormDanger = 1;
    this.setPhase('storm-loss');
    this.sound.updateFlightLoops(this.altitude, false, 0);
    this.sound.playStormThunder();
    this.renderer.triggerLightningFlash();

    const pos = this.renderer.getPlanePosition();
    this.spawnPopup('STORM HIT!', 'WHOA!', pos.x, pos.y - 30, '#FFB74D', 1.15);
    this.broadcastHud(true);
  }

  private finalizeFlight(outcome: 'banked' | 'storm'): void {
    const totalAttempts = this.correctDigits + this.wrongDigits;
    const accuracy = totalAttempts > 0 ? Math.round((this.correctDigits / totalAttempts) * 100) : 100;
    const minutes = Math.max(0.05, this.flightTime / 60);
    const dpm = Math.round(this.correctDigits / minutes);

    const finalMult = Number(this.multiplier.toFixed(2));
    const bankedPoints = outcome === 'banked' ? Math.round(this.unbankedPoints * finalMult) : 0;
    const lostPoints = outcome === 'storm' ? Math.round(this.unbankedPoints * finalMult) : 0;

    // Update session stats
    this.session.flightsPlayed++;
    if (outcome === 'banked') {
      this.session.successfulLandings++;
      this.session.totalBankedScore += bankedPoints;
    } else {
      this.session.stormLosses++;
    }
    if (finalMult > this.session.bestMultiplier) {
      this.session.bestMultiplier = finalMult;
    }

    // Update persisted lifetime stats
    const isNewBestScore = outcome === 'banked' && bankedPoints > this.persisted.bestBankedScore;
    const isNewBestMultiplier = finalMult > this.persisted.bestMultiplier;

    this.persisted.totalFlights++;
    if (outcome === 'banked') {
      this.persisted.successfulLandings++;
      if (bankedPoints > this.persisted.bestBankedScore) {
        this.persisted.bestBankedScore = bankedPoints;
      }
      if (finalMult < 1.5) {
        this.persisted.earlyBankStreak++;
      } else {
        this.persisted.earlyBankStreak = 0;
      }
    } else {
      this.persisted.stormLosses++;
      this.persisted.earlyBankStreak = 0;
    }

    if (finalMult > this.persisted.bestMultiplier) {
      this.persisted.bestMultiplier = finalMult;
    }
    if (totalAttempts >= 5 && accuracy > this.persisted.bestAccuracy) {
      this.persisted.bestAccuracy = accuracy;
    }
    if (this.correctDigits >= 5 && dpm > this.persisted.bestDpm) {
      this.persisted.bestDpm = dpm;
    }

    savePersistedStats(this.persisted);

    const partialResult: Omit<FlightResult, 'coachingTip'> = {
      outcome,
      bankedPoints,
      lostPoints,
      unbankedPoints: this.unbankedPoints,
      finalMultiplier: finalMult,
      codesCompleted: this.codesCompleted,
      digitsTyped: totalAttempts,
      correctDigits: this.correctDigits,
      wrongDigits: this.wrongDigits,
      accuracy,
      dpm,
      bestCombo: this.bestCombo,
      flightSeconds: this.flightTime,
      reaction: this.firstKeys ? Math.round(this.firstKeyTime / this.firstKeys) : 0,
      isNewBestScore,
      isNewBestMultiplier,
      flightDigitStats: this.flightDigitStats,
    };

    const result: FlightResult = {
      ...partialResult,
      coachingTip: generateCoachingTip(partialResult, this.persisted),
    };

    this.setPhase('results');
    this.hooks.onSessionUpdate(this.session, this.persisted);
    this.hooks.onResultsReady(result);
    this.broadcastHud(true);
  }

  private getPotentialBank(): number {
    return Math.round(this.unbankedPoints * this.multiplier);
  }

  private getAccuracy(): number {
    const total = this.correctDigits + this.wrongDigits;
    if (total === 0) return 100;
    return Math.round((this.correctDigits / total) * 100);
  }

  private spawnPopup(
    text: string,
    subtext: string | undefined,
    x: number,
    y: number,
    color: string,
    scale = 1
  ): void {
    let adjustedY = y;
    for (const existing of this.popups) {
      if (Math.abs(existing.x - x) < 110 && Math.abs(existing.y - adjustedY) < 34) {
        adjustedY = Math.min(adjustedY, existing.y - 36);
      }
    }
    this.popups.push({
      id: this.popupSeq++,
      text,
      subtext,
      x,
      y: Math.max(76, adjustedY),
      vy: -42,
      life: 1.05,
      maxLife: 1.05,
      color,
      scale,
    });
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    this.hooks.onPhaseChange(phase);
  }

  private startLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      this.step(dt);

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private step(dt: number): void {
    this.elapsed += dt;
    const diff = DIFFICULTIES[this.activeDifficulty];

    // Update popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }

    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.turbulenceTimer > 0) this.turbulenceTimer = Math.max(0, this.turbulenceTimer - dt);
    if (this.multPenaltyTimer > 0) this.multPenaltyTimer = Math.max(0, this.multPenaltyTimer - dt);

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const stepNum = Math.ceil(this.countdownTimer / 0.7);
      if (stepNum < this.lastCountdownStep && stepNum >= 1 && stepNum <= 3) {
        this.lastCountdownStep = stepNum;
        this.hooks.onCountdownTick(String(stepNum));
        if (stepNum < 3) this.sound.playCountdownTick(false);
      }
      if (this.countdownTimer <= 0) {
        this.sound.playCountdownTick(true);
        this.setPhase('flying');
        this.spawnNextCode(performance.now());
      }
    } else if (this.phase === 'flying' || this.phase === 'storm-warning') {
      this.flightTime += dt;
      const boostFactor = this.boostTimer > 0 ? diff.boostRateFactor : 1.0;
      const penaltyFactor = this.multPenaltyTimer > 0 ? 0.25 : 1.0;

      // Altitude & multiplier climb continuously
      this.altitude += (0.022 + (this.boostTimer > 0 ? 0.028 : 0)) * dt;
      const multRate = (diff.multBaseRate + diff.multAccelRate * this.flightTime) * boostFactor * penaltyFactor;
      this.multiplier += multRate * dt;

      // Check storm warning onset & arrival
      if (this.flightTime >= this.stormTargetSec) {
        this.enterStormLoss();
      } else if (this.flightTime >= this.stormWarningStartSec) {
        const span = Math.max(1, this.stormTargetSec - this.stormWarningStartSec);
        this.stormDanger = Math.min(1, (this.flightTime - this.stormWarningStartSec) / span);
        if (this.phase !== 'storm-warning') {
          this.setPhase('storm-warning');
        }
      }

      this.sound.updateFlightLoops(this.altitude, true, this.stormDanger);
    } else if (this.phase === 'banking') {
      this.bankTimer += dt;
      if (this.bankTimer >= 1.15) {
        this.finalizeFlight('banked');
      }
    } else if (this.phase === 'storm-loss') {
      this.stormLossTimer += dt;
      if (this.stormLossTimer >= 1.2) {
        this.finalizeFlight('storm');
      }
    }

    const renderState: RenderState = {
      phase: this.phase,
      altitude: this.altitude,
      elapsed: this.elapsed,
      flightTime: this.flightTime,
      multiplier: this.multiplier,
      combo: this.combo,
      boostTimer: this.boostTimer,
      turbulenceTimer: this.turbulenceTimer,
      stormDanger: this.stormDanger,
      stormWarningStrength: diff.warningStrength,
      bankProgress: Math.min(1, this.bankTimer / 1.15),
      stormLossProgress: Math.min(1, this.stormLossTimer / 1.2),
      reducedMotion: this.reducedMotion,
      popups: this.popups,
    };

    this.renderer.update(dt, renderState);
    this.renderer.render(renderState);

    if (this.elapsed - this.lastHudBroadcast >= 0.06) {
      this.broadcastHud(false);
    }
  }

  private broadcastHud(force: boolean): void {
    if (!force && this.phase === 'menu') return;
    this.lastHudBroadcast = this.elapsed;
    this.hooks.onHudUpdate({
      phase: this.phase,
      sessionScore: this.session.totalBankedScore,
      unbankedPoints: this.unbankedPoints,
      potentialBank: this.getPotentialBank(),
      multiplier: this.multiplier,
      combo: this.combo,
      accuracy: this.getAccuracy(),
      bestScore: this.persisted.bestBankedScore,
      stormDanger: this.stormDanger,
      codesCompleted: this.codesCompleted,
    });
  }

  public dispose(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.sound.dispose();
  }
}
