import { read } from "./storage";
const voices = {
  ui: [320, 440, 0.045],
  hit: [710, 930, 0.05],
  wrong: [145, 75, 0.12],
  clear: [520, 1150, 0.14],
  shoot: [1050, 90, 0.09],
  boom: [120, 30, 0.19],
  combo: [750, 1650, 0.18],
  boost: [95, 590, 0.25],
  finish: [380, 860, 0.35],
  over: [240, 62, 0.4],
} as const;
let context: AudioContext | undefined;
let prefs = typeof window === "undefined" ? undefined : read().prefs;
if (typeof window !== "undefined")
  window.addEventListener("preferences", () => (prefs = read().prefs));
export function unlock() {
  try {
    context ??= new AudioContext({ latencyHint: "interactive" });
    if (context.state === "suspended") void context.resume().catch(() => {});
  } catch {}
}
export function sound(name: keyof typeof voices) {
  if (!context || !prefs || prefs.mute || context.state !== "running") return;
  const [from, to, duration] = voices[name],
    now = context.currentTime,
    osc = context.createOscillator(),
    gain = context.createGain();
  osc.type =
    name === "boom" || name === "boost"
      ? "sawtooth"
      : name === "wrong"
        ? "triangle"
        : "sine";
  osc.frequency.setValueAtTime(from, now);
  osc.frequency.exponentialRampToValueAtTime(to, now + duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.0001, (name === "ui" ? prefs.ui : prefs.effects) * 0.14),
    now + 0.006,
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain).connect(context.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
}
window.addEventListener("pagehide", () => {
  void context?.close();
  context = undefined;
});
