import { analyzeDigitHealth } from './codeGenerator';
import { DIFFICULTIES, getComboTier, NUMPAD_LAYOUT } from './config';
import { AltitudeRushGame, type HudSnapshot } from './game';
import type { DifficultyKey, DigitStatsMap, FlightResult, GamePhase, PersistedStats, SessionStats } from './types';
import { preference, read, record, save } from '../../../storage';
import { flightLogKey } from './storage';

function init(host: HTMLElement, root: ShadowRoot): void {
  function qs<T extends HTMLElement>(selector: string): T {
    const element = root.querySelector<T>(selector);
    if (!element) throw new Error(`Missing Altitude Rush element: ${selector}`);
    return element;
  }
  const canvas = qs<HTMLCanvasElement>('#arena-canvas');
  const arenaStage = qs<HTMLElement>('#arena-stage');

  // Top HUD pills
  const hudScore = qs<HTMLElement>('#hud-score');
  const hudMult = qs<HTMLElement>('#hud-mult');
  const hudCombo = qs<HTMLElement>('#hud-combo');
  const hudComboPill = qs<HTMLElement>('#hud-combo-pill');
  const hudComboBadge = qs<HTMLElement>('#hud-combo-badge');
  const hudAcc = qs<HTMLElement>('#hud-acc');
  const hudBest = qs<HTMLElement>('#hud-best');

  // Center arena live displays
  const centerMultWrap = qs<HTMLElement>('#center-mult-wrap');
  const centerMultVal = qs<HTMLElement>('#center-mult-val');
  const unbankedVal = qs<HTMLElement>('#unbanked-val');
  const stormPill = qs<HTMLElement>('#storm-warning-pill');
  const countdownOverlay = qs<HTMLElement>('#countdown-overlay');
  const countdownNum = qs<HTMLElement>('#countdown-num');

  // Flight code pill & bank button
  const flightControls = qs<HTMLElement>('#flight-controls');
  const codePill = qs<HTMLElement>('#flight-code-pill');
  const codeDigitsEl = qs<HTMLElement>('#code-digits');
  const bankBtn = qs<HTMLButtonElement>('#bank-btn');
  const bankBtnVal = qs<HTMLElement>('#bank-btn-val');

  // Overlays
  const menuOverlay = qs<HTMLElement>('#menu-overlay');
  const menuBestScore = qs<HTMLElement>('#menu-best-score');
  const startBtn = qs<HTMLButtonElement>('#start-btn');

  const resultsOverlay = qs<HTMLElement>('#results-overlay');
  const resultsIcon = qs<HTMLElement>('#results-icon');
  const resultsTitle = qs<HTMLElement>('#results-title');
  const resultsSubtitle = qs<HTMLElement>('#results-subtitle');
  const resultsPrimaryLabel = qs<HTMLElement>('#results-primary-label');
  const resultsPrimaryValue = qs<HTMLElement>('#results-primary-value');
  const resultsMult = qs<HTMLElement>('#res-mult');
  const resultsCodes = qs<HTMLElement>('#res-codes');
  const resultsDigits = qs<HTMLElement>('#res-digits');
  const resultsAcc = qs<HTMLElement>('#res-acc');
  const resultsDpm = qs<HTMLElement>('#res-dpm');
  const resultsCombo = qs<HTMLElement>('#res-combo');
  const resultsTip = qs<HTMLElement>('#res-tip');
  const resultsHeatmap = qs<HTMLElement>('#res-heatmap');
  const flyAgainBtn = qs<HTMLButtonElement>('#fly-again-btn');

  // Header & side/bottom controls
  const muteBtn = qs<HTMLButtonElement>('#mute-btn');
  const muteIcon = qs<HTMLElement>('#mute-icon');
  const muteLabel = qs<HTMLElement>('#mute-label');
  const sessionTotalEl = qs<HTMLElement>('#stat-session-total');
  const sessionFlightsEl = qs<HTMLElement>('#stat-session-flights');
  const sessionLandingsEl = qs<HTMLElement>('#stat-session-landings');
  const sessionBestMultEl = qs<HTMLElement>('#stat-session-mult');
  const lifetimeBestScoreEl = qs<HTMLElement>('#stat-best-score');
  const lifetimeBestDpmEl = qs<HTMLElement>('#stat-best-dpm');
  const lifetimeBestAccEl = qs<HTMLElement>('#stat-best-acc');
  const sideHeatmap = qs<HTMLElement>('#side-heatmap');

  // Build both desktop visual numpad & mobile tappable numpad
  const keypadContainers = Array.from(root.querySelectorAll<HTMLElement>('.numpad-grid'));
  const keypadButtonMap = new Map<string, HTMLButtonElement[]>();

  function buildKeypads(onDigit: (d: string) => void, onBank: () => void): void {
    keypadButtonMap.clear();
    for (const container of keypadContainers) {
      container.innerHTML = '';
      for (const item of NUMPAD_LAYOUT) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = item.kind === 'enter' ? 'numpad-key numpad-key--enter' : 'numpad-key';
        btn.dataset.key = item.key;
        btn.textContent = item.label;
        btn.setAttribute('aria-label', item.kind === 'enter' ? 'Bank and Land' : `Digit ${item.label}`);

        btn.addEventListener('click', () => {
          if (item.kind === 'enter') {
            onBank();
          } else {
            onDigit(item.key);
          }
        });

        container.appendChild(btn);
        const list = keypadButtonMap.get(item.key) ?? [];
        list.push(btn);
        keypadButtonMap.set(item.key, list);
      }
    }
  }

  function renderHeatmap(container: HTMLElement, digitStats: DigitStatsMap): void {
    const health = analyzeDigitHealth(digitStats);
    container.innerHTML = '';
    for (const item of health) {
      const cell = document.createElement('div');
      cell.className = `heat-cell heat-cell--${item.status}`;
      const detail =
        item.attempts === 0
          ? 'No data yet'
          : `${item.avgMs}ms avg · ${Math.round(item.errorRate * 100)}% err`;
      cell.title = `Digit ${item.digit}: ${detail}`;
      cell.innerHTML = `<span class="heat-digit">${item.digit}</span>`;
      container.appendChild(cell);
    }
  }

  function renderDifficultyButtons(selected: DifficultyKey): void {
    root.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach((btn) => {
      const isSelected = btn.dataset.difficulty === selected;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });
  }

  let wrongFlashTimer: number | null = null;
  let lastRenderedCode = '';
  let lastRenderedIdx = -1;

  function renderCodePill(code: string, idx: number, wrongFlash: boolean): void {
    if (code !== lastRenderedCode || idx !== lastRenderedIdx) {
      lastRenderedCode = code;
      lastRenderedIdx = idx;
      codeDigitsEl.innerHTML = '';
      for (let i = 0; i < code.length; i++) {
        const span = document.createElement('span');
        span.className = 'code-digit';
        if (i < idx) {
          span.classList.add('is-done');
        } else if (i === idx) {
          span.classList.add('is-current');
        }
        span.textContent = code[i];
        codeDigitsEl.appendChild(span);
      }
    }

    if (wrongFlash) {
      const currentSpan = codeDigitsEl.children[idx] as HTMLElement | undefined;
      if (currentSpan) {
        currentSpan.classList.remove('is-wrong');
        // trigger reflow for animation replay
        void currentSpan.offsetWidth;
        currentSpan.classList.add('is-wrong');
      }
      codePill.classList.remove('is-shake');
      void codePill.offsetWidth;
      codePill.classList.add('is-shake');
      if (wrongFlashTimer !== null) clearTimeout(wrongFlashTimer);
      wrongFlashTimer = window.setTimeout(() => {
        codePill.classList.remove('is-shake');
      }, 320);
    }
  }

  const keyFlashTimers = new Map<string, number>();
  function flashKeypadKey(key: string, kind: 'correct' | 'wrong' | 'bank'): void {
    const btns = keypadButtonMap.get(key);
    if (!btns) return;
    const cls = kind === 'wrong' ? 'is-flash-wrong' : kind === 'bank' ? 'is-flash-bank' : 'is-flash-ok';
    for (const b of btns) {
      b.classList.remove('is-flash-ok', 'is-flash-wrong', 'is-flash-bank');
      void b.offsetWidth;
      b.classList.add(cls);
    }
    const prev = keyFlashTimers.get(key);
    if (prev) clearTimeout(prev);
    const t = window.setTimeout(() => {
      for (const b of btns) {
        b.classList.remove('is-flash-ok', 'is-flash-wrong', 'is-flash-bank');
      }
    }, 180);
    keyFlashTimers.set(key, t);
  }

  const game = new AltitudeRushGame(canvas, {
    onPhaseChange(phase: GamePhase) {
      arenaStage.dataset.phase = phase;
      menuOverlay.hidden = phase !== 'menu';
      countdownOverlay.hidden = phase !== 'countdown';
      resultsOverlay.hidden = phase !== 'results';

      const inFlight = phase === 'flying' || phase === 'storm-warning';
      flightControls.hidden = !inFlight;
      centerMultWrap.hidden = !(inFlight || phase === 'banking' || phase === 'storm-loss');
      stormPill.hidden = phase !== 'storm-warning';
      bankBtn.disabled = !inFlight;

      if (phase === 'flying') {
        lastRenderedCode = '';
        lastRenderedIdx = -1;
      }
    },

    onCountdownTick(val: string) {
      countdownNum.textContent = val;
      countdownNum.classList.remove('pop-in');
      void countdownNum.offsetWidth;
      countdownNum.classList.add('pop-in');
    },

    onHudUpdate(snap: HudSnapshot) {
      hudScore.textContent = snap.sessionScore.toLocaleString();
      hudMult.textContent = `${snap.multiplier.toFixed(2)}x`;
      hudCombo.textContent = String(snap.combo);
      hudAcc.textContent = `${snap.accuracy}%`;
      hudBest.textContent = snap.bestScore.toLocaleString();

      const tier = getComboTier(snap.combo);
      hudComboPill.dataset.tier = String(tier.level);
      hudComboBadge.textContent = tier.label;
      hudComboBadge.hidden = tier.level === 0;

      centerMultVal.textContent = `${snap.multiplier.toFixed(2)}x`;
      unbankedVal.textContent = `${snap.unbankedPoints.toLocaleString()} pts`;
      bankBtnVal.textContent = `+${snap.potentialBank.toLocaleString()}`;
    },

    onCodeUpdate(code: string, index: number, wrongFlash: boolean) {
      renderCodePill(code, index, wrongFlash);
    },

    onKeyVisualFlash(key: string, kind: 'correct' | 'wrong' | 'bank') {
      flashKeypadKey(key, kind);
    },

    onResultsReady(res: FlightResult) {
      save(record(read(), {
        game: 'altitude-rush',
        mode: 'arcade',
        score: res.bankedPoints,
        correct: res.correctDigits,
        wrong: res.wrongDigits,
        clears: res.codesCompleted,
        seconds: res.flightSeconds,
        maxCombo: res.bestCombo,
        reaction: res.reaction,
        date: Date.now(),
        place: 0,
      }));
      const isBanked = res.outcome === 'banked';
      resultsOverlay.dataset.outcome = res.outcome;
      resultsIcon.textContent = isBanked ? '✈️' : '🌩️';
      resultsTitle.textContent = isBanked ? 'Smooth Landing!' : 'Storm got you!';
      resultsSubtitle.textContent = isBanked
        ? res.isNewBestScore
          ? 'New Personal Best Banked Score!'
          : 'Points safely banked to your flight log.'
        : 'Dark clouds rolled in — you still sharpened your numpad speed!';

      resultsPrimaryLabel.textContent = isBanked ? 'POINTS BANKED' : 'UNBANKED POINTS LOST';
      resultsPrimaryValue.textContent = isBanked
        ? `+${res.bankedPoints.toLocaleString()}`
        : `-${res.lostPoints.toLocaleString()}`;

      resultsMult.textContent = `${res.finalMultiplier.toFixed(2)}x`;
      resultsCodes.textContent = String(res.codesCompleted);
      resultsDigits.textContent = String(res.digitsTyped);
      resultsAcc.textContent = `${res.accuracy}%`;
      resultsDpm.textContent = String(res.dpm);
      resultsCombo.textContent = String(res.bestCombo);
      resultsTip.textContent = res.coachingTip;
      flyAgainBtn.textContent = isBanked ? 'Fly Again ↵' : 'Try Again ↵';

      renderHeatmap(resultsHeatmap, res.flightDigitStats);
    },

    onSessionUpdate(session: SessionStats, persisted: PersistedStats) {
      menuBestScore.textContent = persisted.bestBankedScore.toLocaleString();
      sessionTotalEl.textContent = session.totalBankedScore.toLocaleString();
      sessionFlightsEl.textContent = String(session.flightsPlayed);
      sessionLandingsEl.textContent = String(session.successfulLandings);
      sessionBestMultEl.textContent = `${session.bestMultiplier.toFixed(2)}x`;
      lifetimeBestScoreEl.textContent = persisted.bestBankedScore.toLocaleString();
      lifetimeBestDpmEl.textContent = String(persisted.bestDpm);
      lifetimeBestAccEl.textContent = `${persisted.bestAccuracy}%`;
      renderHeatmap(sideHeatmap, persisted.digitStats);
    },

    onDifficultyChange(diff: DifficultyKey) {
      renderDifficultyButtons(diff);
      const diffBadge = root.querySelector<HTMLElement>('#active-diff-note');
      if (diffBadge) {
        diffBadge.textContent = `${DIFFICULTIES[diff].label} · ${DIFFICULTIES[diff].tagline}`;
      }
    },

    onMuteChange(muted: boolean) {
      muteBtn.setAttribute('aria-pressed', String(muted));
      muteIcon.textContent = muted ? '🔇' : '🔊';
      muteLabel.textContent = muted ? 'Muted' : 'Sound On';
    },
  });

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function syncPreferences() {
    const { prefs } = read();
    const reduceMotion = motion.matches || prefs.motion;
    host.toggleAttribute('data-reduce-motion', reduceMotion);
    game.setReducedMotion(reduceMotion);
    game.setSound(prefs.mute, document.hidden ? 0 : prefs.effects);
  }
  window.addEventListener('preferences', syncPreferences);
  window.addEventListener('storage', (event) => {
    syncPreferences();
    if (event.key === flightLogKey || event.key === null) game.refreshFlightLog();
  });
  window.addEventListener('pageshow', (event) => {
    syncPreferences();
    if (event.persisted) game.refreshFlightLog();
  });
  document.addEventListener('visibilitychange', syncPreferences);
  motion.addEventListener('change', syncPreferences);
  syncPreferences();

  buildKeypads(
    (digit) => game.handleDigitInput(digit),
    () => game.handleConfirmKey()
  );

  // Wire buttons
  startBtn.addEventListener('click', () => {
    game.startFlight();
    arenaStage.focus({ preventScroll: true });
  });

  flyAgainBtn.addEventListener('click', () => {
    game.startFlight();
    arenaStage.focus({ preventScroll: true });
  });

  bankBtn.addEventListener('click', () => {
    game.bankAndLand();
    arenaStage.focus({ preventScroll: true });
  });

  muteBtn.addEventListener('click', () => {
    preference('mute', !read().prefs.mute);
    game.unlockAudio();
  });

  root.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const diff = btn.dataset.difficulty as DifficultyKey;
      if (diff === 'rookie' || diff === 'pilot' || diff === 'captain') {
        game.setDifficulty(diff);
      }
    });
  });

  // Clicking anywhere in arena restores keyboard focus
  canvas.addEventListener('pointerdown', () => {
    game.unlockAudio();
    arenaStage.focus({ preventScroll: true });
  });

  arenaStage.addEventListener('keydown', (e) => {
    if (e.target !== arenaStage || e.repeat) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const phase = game.getPhase();
    const inFlight = phase === 'flying' || phase === 'storm-warning';

    // Map Numpad0-Numpad9 and Digit0-Digit9
    let digit: string | null = null;
    if (e.code.startsWith('Numpad') && e.code.length === 7 && e.code[6] >= '0' && e.code[6] <= '9') {
      digit = e.code[6];
    } else if (e.code.startsWith('Digit') && e.code.length === 6 && e.code[5] >= '0' && e.code[5] <= '9') {
      digit = e.code[5];
    } else if (/^[0-9]$/.test(e.key)) {
      digit = e.key;
    }

    if (digit !== null) {
      if (inFlight) {
        e.preventDefault();
        game.handleDigitInput(digit);
      }
      return;
    }

    if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Enter') {
      if (inFlight || phase === 'menu' || phase === 'results') {
        e.preventDefault();
        game.handleConfirmKey();
      }
      return;
    }

    if (e.code === 'Space' || e.key === ' ') {
      if (phase === 'menu' || phase === 'results') {
        e.preventDefault();
        game.startFlight();
      } else if (inFlight || phase === 'countdown') {
        // Prevent page scrolling while playing
        e.preventDefault();
      }
      return;
    }

    // Ignore Backspace (must not delete progress) & prevent arrow/Page scrolling while flying
    if (
      inFlight &&
      (e.key === 'Backspace' ||
        e.key === 'ArrowUp' ||
        e.key === 'ArrowDown' ||
        e.key === 'ArrowLeft' ||
        e.key === 'ArrowRight' ||
        e.key === 'PageUp' ||
        e.key === 'PageDown')
    ) {
      e.preventDefault();
    }
  });

  const resize = new ResizeObserver(() => game.resize());
  resize.observe(arenaStage);
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      resize.disconnect();
      game.dispose();
    }
  });

  // Wait for offline fonts so canvas popups render in Lilita One / Varela Round
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => game.resize()).catch(() => {});
  }

}

const host = document.querySelector<HTMLElement>('altitude-rush-game');
if (host) {
  // Fall back to attaching the same scoped markup in older browsers.
  if (!host.shadowRoot) {
    const template = host.querySelector('template');
    if (template) host.attachShadow({ mode: 'open' }).append(template.content);
  }
  if (host.shadowRoot) init(host, host.shadowRoot);
}
