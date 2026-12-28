import { Scene, loadArt, ending } from "./scene";
import { RescueRound, type Cue, type Shark } from "./model";
import { RescueAudio } from "./audio";
import { read, record, save, preference } from "../../../storage";
import { accuracy } from "../../../shared/session";
import { numpadInput } from "../typing";

type State =
  | "loading"
  | "ready"
  | "countdown"
  | "playing"
  | "paused"
  | "transition"
  | "sinking"
  | "over"
  | "restarting"
  | "error";
const root = document.querySelector<HTMLElement>(".rescue")!;
const stage = root.querySelector<HTMLElement>(".rescue-stage")!,
  canvas = stage.querySelector("canvas")!;
const panel = root.querySelector<HTMLElement>(".rescue-panel")!;
const el = (key: string) => document.getElementById("res-" + key)!;
const button = (key: string) => el(key) as HTMLButtonElement;
function text(key: string, value: string) {
  const node = el(key);
  if (node.textContent !== value) node.textContent = value;
}
function stored(key: string, fallback: boolean) {
  try {
    return (
      JSON.parse(localStorage.getItem("rescue." + key) ?? String(fallback)) ===
      true
    );
  } catch {
    return fallback;
  }
}
function persist(key: string, on: boolean) {
  try {
    localStorage.setItem("rescue." + key, String(on));
  } catch {}
}
let state: State = "loading",
  beforePause: State = "playing",
  scene: Scene,
  round = new RescueRound(Math.random, onCue);
const audio = new RescueAudio(),
  motion = matchMedia("(prefers-reduced-motion: reduce)");
let fxEnabled = stored("effects", true),
  best = read().best["save-the-penguin"] ?? 0;
audio.music = stored("music", false);
let timer = 0,
  raf = 0,
  previous = 0,
  hintTime = 0;
function syncPrefs() {
  const { prefs } = read();
  const enabled = !prefs.mute && fxEnabled;
  audio.setEffects(enabled, prefs.effects);
  audio.background(enabled && audio.music && state === "playing");
  button("sound").setAttribute("aria-pressed", String(enabled));
  text("sound-label", enabled ? "Sound on" : "Sound off");
  button("sound").title = prefs.mute
    ? "Turn site and game sound on"
    : "Toggle all game audio";
  button("music").disabled = !enabled;
  button("music").setAttribute("aria-pressed", String(enabled && audio.music));
  text("music", enabled && audio.music ? "Music on" : "Music off");
  button("music").title = enabled
    ? "Toggle background music"
    : "Turn sound on to enable music";
  if (scene) scene.reduced = motion.matches || prefs.motion;
}
function setState(next: State, heading = "", copy = "", action = "") {
  if (panel.contains(document.activeElement) && !action)
    stage.focus({ preventScroll: true });
  state = next;
  root.dataset.state = next;
  panel.hidden = next === "playing" || next === "sinking";
  text("heading", heading);
  text("copy", copy);
  text("start", action);
  button("start").hidden = !action;
  el("results").hidden = next !== "over";
  button("restart").hidden = next !== "paused";
  button("pause").disabled = ![
    "playing",
    "countdown",
    "transition",
    "paused",
  ].includes(next);
  text("pause", next === "paused" ? "Resume" : "Pause");
  syncPrefs();
  if (action && next !== "ready")
    button("start").focus({ preventScroll: true });
}
function hud() {
  text("score", String(round.score));
  text("lives", round.lives + " / 3");
  text("wave", String(round.wave).padStart(2, "0"));
  text("combo", "×" + round.multiplier);
  text("best", String(best));
  const targets = round.sharks.filter((s) => s.phase === "swim");
  const locked = targets.find((s) => s.id === round.locked);
  text(
    "targets",
    locked
      ? "Locked · " +
          locked.code.slice(0, locked.progress) +
          " | " +
          locked.code.slice(locked.progress)
      : targets.map((s) => s.code).join("  ·  "),
  );
}
function hint(msg: string) {
  text("feedback", msg);
  hintTime = 2.2;
}
function onCue(cue: Cue, s?: Shark) {
  if (cue !== "over") audio.play(cue, round.multiplier);
  if (cue === "throw") scene.kick = 0.36;
  if (cue === "wrong") {
    scene.miss = 0.22;
    hint("Miss · try the next digit again");
  }
  if (cue === "key" && s)
    hint("On target · " + s.progress + " of " + s.code.length);
  if (cue === "hurt") {
    scene.hurt = 0.6;
    if (s) scene.splash(s);
    hint("Ice hit · " + round.lives + " lives left");
  }
  if (cue === "impact" && s) hint("Direct hit · +" + s.award);
  if (cue === "splash" && s) scene.splash(s);
  if (cue === "combo") hint("Combo ×" + round.multiplier);
}
function recordResult() {
  const p = record(read(), {
    game: "save-the-penguin",
    mode: "arcade",
    score: round.score,
    correct: round.correct,
    wrong: round.wrong,
    clears: round.defeated,
    seconds: round.elapsed,
    maxCombo: round.maxCombo,
    reaction: 0,
    date: Date.now(),
    place: 0,
  });
  save(p);
  best = p.best["save-the-penguin"] ?? round.score;
  const stats = [
    ["Score", round.score],
    ["Best", best],
    ["Defeated", round.defeated],
    ["Accuracy", accuracy(round.correct, round.wrong) + "%"],
    ["Best streak", round.maxCombo],
    ["Survived", Math.floor(round.elapsed) + " s"],
  ];
  el("results").replaceChildren(
    ...stats.map(([label, value]) => {
      const box = document.createElement("div"),
        dt = document.createElement("dt"),
        dd = document.createElement("dd");
      dt.textContent = String(label);
      dd.textContent = String(value);
      box.append(dt, dd);
      return box;
    }),
  );
}
function finish() {
  audio.play("over");
  setState(
    "over",
    "Run complete",
    "You held the floe through wave " + round.wave + ".",
    "Play again",
  );
  hud();
}
function start() {
  setState("restarting");
  scene.reset();
  round = new RescueRound(Math.random, onCue);
  timer = 3;
  hintTime = 0;
  setState("countdown", "3", "Get your fingers on 4, 5 and 6.");
  text("feedback", "Num Lock on · Escape pauses");
  hud();
  stage.focus({ preventScroll: true });
  wake();
}
function pause() {
  if (!["playing", "countdown", "transition"].includes(state)) return;
  beforePause = state;
  setState("paused", "On thin ice", "Your run is paused.", "Resume");
  sleep();
}
function resume() {
  if (state !== "paused") return;
  setState(
    beforePause,
    beforePause === "countdown"
      ? String(Math.ceil(timer))
      : "Wave " + (round.wave + 1),
    beforePause === "transition" ? "Incoming sharks" : "Get ready",
  );
  stage.focus({ preventScroll: true });
  wake();
}
function frame(now: number) {
  raf = 0;
  const dt = previous ? Math.min(0.08, (now - previous) / 1000) : 0;
  previous = now;
  if (state === "countdown" || state === "transition") {
    timer -= dt;
    if (timer <= 0) {
      if (state === "transition") round.nextWave();
      setState("playing");
      hint("Type a shark’s code · Escape pauses");
    } else if (state === "countdown") text("heading", String(Math.ceil(timer)));
  }
  if (state === "playing") {
    round.tick(dt);
    if (!round.lives) {
      recordResult();
      setState("sinking");
      hint("The floe broke!");
    } else if (round.waveDone) {
      timer = 1.8;
      setState(
        "transition",
        "Wave " + (round.wave + 1),
        "Floe secured · next school incoming",
      );
    }
    hintTime -= dt;
    if (hintTime <= 0) text("feedback", "Type a shark’s code · Escape pauses");
    hud();
  }
  if (state === "sinking") {
    const age = scene.sinking;
    scene.sinking += dt;
    if (age < ending.fall && scene.sinking >= ending.fall)
      audio.play("fallCry");
    if (age < ending.splash && scene.sinking >= ending.splash)
      audio.play("splash");
    if (scene.sinking >= ending.duration) finish();
  }
  scene.draw(round, dt);
  if (
    !document.hidden &&
    (["countdown", "playing", "transition", "sinking"].includes(state) ||
      (state === "ready" && !scene.reduced))
  )
    raf = requestAnimationFrame(frame);
}
function wake() {
  if (!raf && !document.hidden && scene) {
    previous = 0;
    raf = requestAnimationFrame(frame);
  }
}
function sleep() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  previous = 0;
}
const resize = new ResizeObserver(() => {
  if (scene) {
    scene.resize();
    scene.draw(round, 0);
  }
});
resize.observe(stage);
async function load() {
  setState("loading", "Preparing the floe…", "Loading the arctic scene.");
  try {
    scene = new Scene(canvas, await loadArt());
    scene.resize();
    setState(
      "ready",
      "Defend the floe",
      "Type each shark’s code on your physical numpad to launch a snowball. Three sharks reaching the floe end the run.",
      "Start game",
    );
    hud();
    wake();
  } catch {
    setState(
      "error",
      "The ice field couldn’t load",
      "Check your connection, then try again.",
      "Retry",
    );
  }
}
function action() {
  audio.unlock();
  audio.play("click");
  if (state === "error") {
    void load();
    return;
  }
  if (state === "paused") resume();
  else if (state === "ready" || state === "over") start();
}
button("start").onclick = action;
const consoleElement = root.querySelector<HTMLElement>(".rescue-console")!;
const fullscreen = button("fullscreen");
fullscreen.hidden = !document.fullscreenEnabled;
document.addEventListener("fullscreenchange", () => {
  const active = document.fullscreenElement === consoleElement;
  fullscreen.setAttribute("aria-pressed", String(active));
  text("fullscreen", active ? "Exit fullscreen" : "Fullscreen");
  if (state === "playing" || state === "countdown" || state === "transition")
    stage.focus({ preventScroll: true });
});
fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement === consoleElement) await document.exitFullscreen();
    else await consoleElement.requestFullscreen();
  } catch {
    hint("Fullscreen is unavailable in this window.");
  }
};
button("restart").onclick = () => {
  audio.unlock();
  audio.play("click");
  start();
};
button("pause").onclick = () => {
  audio.unlock();
  audio.play("click");
  if (state === "paused") resume();
  else pause();
};
for (const key of ["music", "sound"])
  button(key).onclick = async () => {
    const unlocked = audio.unlock();
    if (key === "music") {
      audio.music = !audio.music;
      persist("music", audio.music);
    } else {
      fxEnabled = button("sound").getAttribute("aria-pressed") !== "true";
      if (fxEnabled && read().prefs.mute) preference("mute", false);
      persist("effects", fxEnabled);
    }
    syncPrefs();
    await unlocked;
    audio.play("click");
    if (state === "playing") stage.focus({ preventScroll: true });
  };
root.addEventListener("pointerover", (event) => {
  if (event.target instanceof HTMLButtonElement && !event.target.disabled)
    audio.play("hover");
});
stage.addEventListener("keydown", (event) => {
  if (event.target !== stage || event.ctrlKey || event.altKey || event.metaKey)
    return;
  if (event.code === "Escape" && !event.repeat) {
    event.preventDefault();
    pause();
    return;
  }
  if (state !== "playing" || event.repeat) return;
  const input = numpadInput.decode(event);
  if (input.consume) event.preventDefault();
  if (input.warning) {
    hint(input.warning);
    return;
  }
  if (input.value && /^\d$/.test(input.value)) {
    round.type(input.value);
    hud();
  }
});
panel.addEventListener("keydown", (e) => {
  if (e.code === "Escape" && state === "paused" && !e.repeat) {
    e.preventDefault();
    resume();
  }
});
stage.addEventListener("focusout", (event) => {
  if (
    event.relatedTarget instanceof Node &&
    !root.contains(event.relatedTarget)
  )
    pause();
});
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    pause();
    sleep();
  } else wake();
});
window.addEventListener("preferences", syncPrefs);
motion.addEventListener("change", () => {
  syncPrefs();
  wake();
});
window.addEventListener("pagehide", (e) => {
  pause();
  sleep();
  if (!e.persisted) {
    resize.disconnect();
    audio.close();
  }
});
window.addEventListener("pageshow", wake);
void load();
