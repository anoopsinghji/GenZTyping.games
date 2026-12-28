import type { CabinetId } from "../../config";
import {
  accuracy,
  kph,
  levels,
  multiplier,
  type Mode,
} from "../../shared/session";
import { Round } from "./round";
import { numpadInput } from "./typing";
import { preference, read, record, save } from "../../storage";
import { RushAudio } from "./rush/audio";
import { StrikeAudio } from "./strike/audio";
import { DropAudio } from "./drop/audio";
import { dropDangerHeight } from "./drop/assets";
import type { mount } from "./games/engine";
const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const btn = (id: string) => el<HTMLButtonElement>(id);
const game = el("cabinet").dataset.id as CabinetId,
  arena = el("arena"),
  mode = el<HTMLSelectElement>("mode"),
  level = el<HTMLSelectElement>("level");
let round: Round,
  engine: Awaited<ReturnType<typeof mount>> | undefined,
  prefs = read().prefs;
const strikeAudio = game === "digit-strike" ? new StrikeAudio() : undefined;
const rushAudio = game === "number-rush" ? new RushAudio() : undefined;
const dropAudio = game === "digit-drop" ? new DropAudio() : undefined;
const cabinetAudio = rushAudio ?? dropAudio;
const audioPrefix = rushAudio ? "rush" : dropAudio ? "drop" : "strike";
const mixerId = audioPrefix + "-mixer";
const cue = (name: "wrong" | "over" | "ui") =>
  strikeAudio
    ? strikeAudio.play(name)
    : rushAudio
      ? rushAudio.play(name === "wrong" ? "wrong" : "keypress")
      : dropAudio?.play(name === "wrong" ? "miss" : name);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let state:
    "ready" | "loading" | "countdown" | "active" | "paused" | "finished" =
    "ready",
  beforePause: "countdown" | "active" = "active",
  count = 3,
  lastHud = -1;
level.value = String(prefs.level);
el("difficulty").textContent = levels[prefs.level];
level.onchange = () => {
  preference("level", Number(level.value));
  el("difficulty").textContent = levels[Number(level.value)];
};
mode.onchange = () => {
  level.disabled = mode.value === "daily";
  level.value = level.disabled ? "1" : String(prefs.level);
  el("difficulty").textContent = levels[Number(level.value)];
};
window.addEventListener("preferences", () => (prefs = read().prefs));
const setText = (id: string, value: string) => {
  const n = el(id);
  const output = n.dataset.prefix ? n.lastElementChild! : n;
  const display = n.dataset.prefix
    ? value.slice(n.dataset.prefix.length)
    : value;
  if (output.textContent !== display) output.textContent = display;
};
const time = (sec: number) =>
  Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0");
function panel(title: string, sub = "", action = "") {
  el("overlay").hidden = false;
  if (strikeAudio) el("strike-exit").hidden = !action;
  setText("message", title);
  setText("submessage", sub);
  btn("continue").hidden = !action;
  setText("continue", action);
}
function hud() {
  if (dropAudio) {
    setText(
      "drop-accuracy",
      "Accuracy " +
        (round.correct + round.wrong
          ? accuracy(round.correct, round.wrong) + "%"
          : "--"),
    );
    el("cabinet").toggleAttribute(
      "data-drop-danger",
      Math.max(...round.stacks) >= dropDangerHeight,
    );
  }
  if (rushAudio) {
    const speed = round.speed + (round.boost ? 12 : 0);
    rushAudio.pace(speed);
    setText(
      "rush-accuracy",
      "Accuracy " +
        (round.correct + round.wrong
          ? accuracy(round.correct, round.wrong) + "%"
          : "--"),
    );
  }
  if (strikeAudio) {
    setText(
      "strike-accuracy",
      "Accuracy " +
        (round.correct + round.wrong
          ? accuracy(round.correct, round.wrong) + "%"
          : "\u2014"),
    );
  }
  setText("score", "Score " + round.score.toLocaleString());
  setText("combo", "Combo " + round.combo + " · ×" + multiplier(round.combo));
  setText(
    "difficulty",
    levels[round.level] +
      (game === "digit-strike" ? " · Wave " + Math.ceil(round.serial / 6) : ""),
  );
  setText("timer", time(round.elapsed));
  setText(
    "resource",
    game === "number-rush"
      ? Math.round((round.speed + (round.boost ? 12 : 0)) * 3.6) +
          " km/h · " +
          Math.floor(100 * Math.min(1, round.distance / 1200)) +
          "%"
      : game === "digit-drop"
        ? "Stack " + Math.max(...round.stacks) + "/6"
        : "Shields " + Math.max(0, round.shields) + "/3",
  );
}
function finish() {
  state = "finished";
  strikeAudio?.active(false);
  arena.classList.remove("strike-active");
  engine?.sleep();
  const r = round.result(),
    p = read(),
    best = p.best[game],
    oldTime = p.raceTime;
  const stored = save(record(p, r));
  hud();
  if (dropAudio)
    setText("drop-best", "Best " + (p.best[game] ?? 0).toLocaleString());
  if (strikeAudio)
    setText("strike-best", "Best " + (p.best[game] ?? 0).toLocaleString());
  if (rushAudio) {
    rushAudio.active(false);
    rushAudio.play("finish");
    arena.dataset.raceFinished = "true";
  } else {
    if (dropAudio) {
      dropAudio.active(false);
      arena.dataset.dropFinished = "true";
    }
    cue("over");
  }
  panel(
    game === "number-rush" ? "Finish line!" : "Round complete",
    best === undefined || r.score > best ? "New personal best!" : "",
    "Play again",
  );
  const rows = [
    ["Game score", r.score],
    ["Personal best", p.best[game]],
    ["Highest combo", r.maxCombo],
    ["Accuracy", accuracy(r.correct, r.wrong) + "%"],
    ["Correct keys", r.correct],
    ["Incorrect keys", r.wrong],
    ["Sequences", r.clears],
    ["Keys / hour", kph(r.correct, r.seconds)],
    ["Active time", r.seconds.toFixed(1) + " s"],
    ["First key", r.reaction + " ms"],
  ];
  if (game === "number-rush")
    rows.push(
      ["Place", r.place + "/3"],
      ["Best time", p.raceTime.toFixed(1) + " s"],
    );
  el("results").replaceChildren(
    ...rows.map(([label, value]) => {
      const d = document.createElement("div"),
        b = document.createElement("b");
      b.textContent = String(value);
      d.append(String(label), b);
      return d;
    }),
  );
  setText(
    "notice",
    !stored
      ? "Browser storage is unavailable. This result could not be saved."
      : game === "number-rush" && (!oldTime || r.seconds < oldTime)
        ? "New fastest race!"
        : "",
  );
  btn("pause").disabled = true;
  mode.disabled = false;
  level.disabled = mode.value === "daily";
  btn("continue").focus({ preventScroll: true });
}
function tick(dt: number) {
  if (state === "countdown") {
    count -= dt;
    if (count > 0) {
      const remaining = String(Math.ceil(count));
      if (remaining !== el("message").textContent) rushAudio?.play("countdown");
      setText("message", remaining);
      return;
    }
    state = "active";
    rushAudio?.active(true);
    dropAudio?.active(true);
    rushAudio?.play("start");
    strikeAudio?.active(true);
    el("overlay").hidden = true;
    if (strikeAudio) arena.classList.add("strike-active");
    setText("notice", "Type a visible code to begin your combo.");
  }
  if (state !== "active") return;
  const shields = round.shields;
  const wasDanger = dropAudio && Math.max(...round.stacks) >= dropDangerHeight;
  round.tick(dt);
  if (
    dropAudio &&
    !round.done &&
    !wasDanger &&
    Math.max(...round.stacks) >= dropDangerHeight
  ) {
    dropAudio.play("danger");
    setText("notice", "Stack warning ? clear a high column");
  }
  if (round.shields < shields) {
    engine?.shieldHit();
    setText("notice", "Shield hit!");
    cue("wrong");
  }
  if (Math.floor(round.elapsed * 5) !== lastHud) {
    hud();
    lastHud = Math.floor(round.elapsed * 5);
  }
  if (round.done) finish();
}
async function start() {
  if (state === "loading") return;
  if (!document.fullscreenElement && scrollY)
    window.scrollTo({ top: 0, behavior: "instant" });
  el<HTMLDetailsElement>(mixerId).open = false;
  if (strikeAudio) {
    strikeAudio.unlock();
    strikeAudio.active(false);
  } else if (rushAudio) {
    rushAudio.unlock();
    rushAudio.reset();
    delete arena.dataset.raceFinished;
  } else if (dropAudio) {
    dropAudio.unlock();
    dropAudio.reset();
    delete arena.dataset.dropFinished;
  }
  cue("ui");
  state = "loading";
  btn("start").disabled = true;
  mode.disabled = true;
  level.disabled = true;
  el("cover").hidden = true;
  el("results").replaceChildren();
  panel("Loading cabinet…");
  setText("notice", "");
  const date = new Date();
  const seed =
    mode.value === "daily"
      ? Number(date.toISOString().slice(0, 10).replaceAll("-", ""))
      : Number(new URLSearchParams(location.search).get("seed") ?? Date.now());
  round = new Round(
    game,
    mode.value as Mode,
    mode.value === "daily" ? 1 : Number(level.value),
    seed,
  );
  try {
    if (!engine) {
      const { mount } = await import("./games/engine");
      engine = await mount(el("surface"), game, {
        tick,
        impact: (combo) => {
          strikeAudio?.play("impact");
          if (combo % 5 === 0) strikeAudio?.play("combo", combo);
        },
        round: () => round,
        effects: () => ({
          motion: !prefs.motion && !reducedMotion.matches,
          intensity: prefs.intensity,
        }),
      });
    }
    engine.reset();
    engine.wake();
    state = "countdown";
    count = 3;
    lastHud = -1;
    hud();
    panel("3", "Get ready");
    if (!document.hidden) rushAudio?.play("countdown");
    btn("pause").disabled = false;
    btn("pause").textContent = "Pause";
    btn("restart").disabled = false;
    arena.focus({ preventScroll: true });
    if (document.hidden) pause();
  } catch (e) {
    console.error(e);
    state = "ready";
    el("cover").hidden = false;
    el("overlay").hidden = true;
    btn("start").disabled = false;
    mode.disabled = false;
    level.disabled = mode.value === "daily";
    setText("notice", "The game could not load. Refresh or try again.");
  }
}
function pause() {
  if (state !== "active" && state !== "countdown") return;
  beforePause = state;
  state = "paused";
  rushAudio?.active(false);
  dropAudio?.active(false);
  strikeAudio?.active(false);
  arena.classList.remove("strike-active");
  engine?.sleep();
  panel("Paused", "Your timer is stopped.", "Resume");
  btn("pause").textContent = "Resume";
}
function resume() {
  if (state !== "paused") return;
  el<HTMLDetailsElement>(mixerId).open = false;
  arena.focus({ preventScroll: true });
  state = beforePause;
  strikeAudio?.active(state === "active");
  rushAudio?.active(state === "active");
  dropAudio?.active(state === "active");
  if (strikeAudio) arena.classList.toggle("strike-active", state === "active");
  engine?.wake();
  btn("pause").textContent = "Pause";
  if (state === "active") el("overlay").hidden = true;
  else panel(String(Math.ceil(count)), "Get ready");
}
btn("start").onclick = start;
btn("restart").onclick = start;
btn("pause").onclick = () => (state === "paused" ? resume() : pause());
btn("continue").onclick = () => (state === "finished" ? start() : resume());
btn("full").hidden = !document.fullscreenEnabled;
btn("full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await arena.parentElement!.requestFullscreen();
    arena.focus({ preventScroll: true });
  } catch {
    setText("notice", "Fullscreen is unavailable in this window.");
  }
};
arena.addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === "Escape") {
    if (state === "paused") resume();
    else pause();
    return;
  }
  if (
    e.code === "NumpadEnter" &&
    (state === "paused" || state === "finished")
  ) {
    e.preventDefault();
    if (state === "paused") resume();
    else void start();
    return;
  }
  if (state !== "active") return;
  const { value, warning, consume } = numpadInput.decode(e);
  if (consume) e.preventDefault();
  if (warning) setText("notice", warning);
  if (!value) return;
  const previousScore = round.score;
  const event = round.input(value);
  if (!event) return;
  engine?.feedback(event.kind === "wrong");
  if (event.kind === "wrong") {
    cue("wrong");
    setText("notice", "Miss · combo reset");
  } else if (event.kind === "hit") {
    if (strikeAudio)
      strikeAudio.play(event.target.index === 1 ? "lock" : "key");
    else if (rushAudio) {
      rushAudio.play("keypress");
      rushAudio.play("accelerate");
    } else {
      dropAudio?.play("key");
      dropAudio?.play("hit");
    }
    setText("notice", rushAudio ? "Accelerating" : "Target locked");
  } else {
    engine?.burst(event.target, round.score - previousScore);
    if (game === "digit-strike") {
      strikeAudio?.play("key");
      strikeAudio?.play("launch");
      if (!prefs.motion && !reducedMotion.matches) {
        el("score").animate([{ color: "#ffffff" }, { color: "#66f4ff" }], 260);
        if (round.combo % 5 === 0)
          el("combo").animate(
            [{ transform: "scale(1.1)" }, { transform: "scale(1)" }],
            230,
          );
      }
    } else if (rushAudio) {
      rushAudio.play("keypress");
      rushAudio.play("boost");
    } else if (dropAudio) {
      dropAudio.play("key");
      dropAudio.play("clear");
      if (round.combo % 5 === 0) dropAudio.play("combo", round.combo);
    }
    setText(
      "notice",
      event.target.bonus
        ? "Bonus clear!"
        : game === "number-rush"
          ? "Boost!"
          : "Sequence cleared",
    );
  }
  hud();
});
arena.addEventListener("focusout", (e) => {
  if (
    !arena.contains(e.relatedTarget as Node) &&
    e.relatedTarget !== btn("pause") &&
    e.relatedTarget !== btn("full")
  )
    pause();
});
window.addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
window.addEventListener("pagehide", (e) => {
  pause();
  if (!e.persisted) {
    engine?.destroy();
    strikeAudio?.close();
    rushAudio?.close();
    dropAudio?.close();
  }
});

if (strikeAudio) {
  const music = el<HTMLInputElement>("strike-music"),
    effects = el<HTMLInputElement>("strike-effects"),
    engineVolume = el<HTMLInputElement>("strike-engine");
  engineVolume.value = String(Math.round(strikeAudio.engineVolume * 100));
  engineVolume.oninput = () =>
    strikeAudio.setEngineVolume(Number(engineVolume.value) / 100);
  function syncMix() {
    const { prefs } = read();
    setText("strike-mute", prefs.mute ? "Sound off" : "Sound on");
    btn("strike-mute").setAttribute("aria-pressed", String(!prefs.mute));
    effects.value = String(Math.round(prefs.effects * 100));
    music.value = String(Math.round(strikeAudio!.volume * 100));
    strikeAudio!.sync();
  }
  syncMix();
  setText("strike-best", "Best " + (read().best[game] ?? 0).toLocaleString());
  window.addEventListener("preferences", syncMix);
  btn("strike-mute").onclick = () => {
    strikeAudio.unlock();
    preference("mute", !read().prefs.mute);
    strikeAudio.play("ui");
  };
  effects.oninput = () => preference("effects", Number(effects.value) / 100);
  music.oninput = () => strikeAudio.setVolume(Number(music.value) / 100);
  el<HTMLDetailsElement>("strike-mixer").ontoggle = () => {
    if (el<HTMLDetailsElement>("strike-mixer").open) {
      strikeAudio.unlock();
      pause();
    }
  };
  document.addEventListener("fullscreenchange", () =>
    setText(
      "full",
      document.fullscreenElement ? "Exit fullscreen" : "Fullscreen",
    ),
  );
}

if (cabinetAudio) {
  const audio = cabinetAudio;
  const music = el<HTMLInputElement>(audioPrefix + "-music");
  const effects = el<HTMLInputElement>(audioPrefix + "-effects");
  const mixer = el<HTMLDetailsElement>(mixerId);
  const mute = btn(audioPrefix + "-mute");
  function syncMix() {
    setText(mute.id, prefs.mute ? "Sound off" : "Sound on");
    mute.setAttribute("aria-pressed", String(!prefs.mute));
    effects.value = String(Math.round(prefs.effects * 100));
    music.value = String(Math.round(audio.musicVolume * 100));
    audio.settings(prefs.mute, prefs.effects);
  }
  syncMix();
  if (dropAudio)
    setText("drop-best", "Best " + (read().best[game] ?? 0).toLocaleString());
  window.addEventListener("preferences", syncMix);
  mute.onclick = () => {
    audio.unlock();
    preference("mute", !prefs.mute);
  };
  effects.oninput = () => preference("effects", Number(effects.value) / 100);
  music.oninput = () => audio.setMusic(Number(music.value) / 100);
  mixer.ontoggle = () => {
    if (mixer.open) pause();
  };
  document.addEventListener("fullscreenchange", () =>
    setText(
      "full",
      document.fullscreenElement ? "Exit fullscreen" : "Fullscreen",
    ),
  );
}
