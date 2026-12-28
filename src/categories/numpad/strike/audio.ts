import { recordings } from "./assets";
import { read } from "../../../storage";

type Bank = "key" | "impact" | "combo" | "plasma" | "engine";
type Cue =
  "ui" | "key" | "lock" | "wrong" | "launch" | "impact" | "combo" | "over";
// Offsets isolate individual hits in the supplied audition reels.
const clicks = [0.05, 0.2, 0.35, 0.47, 0.63, 0.78, 0.93, 1.05],
  hits = [0.05, 0.62, 1.18],
  rewards = [0.08, 0.88, 1.68];
export class StrikeAudio {
  private engineGain?: GainNode;
  private engine?: AudioBufferSourceNode;
  private context?: AudioContext;
  private buffers = new Map<Bank, AudioBuffer>();
  private effects?: GainNode;
  private bed?: GainNode;
  private music?: HTMLAudioElement;
  private voices = 0;
  private keyVoices = 0;
  private lastWrong = -1;
  private playing = false;
  private fadeTimer?: ReturnType<typeof setTimeout>;
  private musicVolume = 0.21;
  engineVolume = 0.3;
  constructor() {
    try {
      const engine = localStorage.getItem("digit-strike.engine-volume");
      if (engine !== null && Number.isFinite(+engine))
        this.engineVolume = Math.min(1, Math.max(0, +engine));
      const v = localStorage.getItem("digit-strike.music-volume");
      if (v !== null && Number.isFinite(+v))
        this.musicVolume = Math.min(1, Math.max(0, +v));
    } catch {}
  }
  get volume() {
    return this.musicVolume;
  }
  setVolume(v: number) {
    this.musicVolume = v;
    try {
      localStorage.setItem("digit-strike.music-volume", String(v));
    } catch {}
    this.sync();
  }
  setEngineVolume(value: number) {
    this.engineVolume = value;
    try {
      localStorage.setItem("digit-strike.engine-volume", String(value));
    } catch {}
    this.syncEngine();
  }
  private syncEngine() {
    const c = this.context,
      gain = this.engineGain,
      buffer = this.buffers.get("engine");
    if (!c || !gain || !buffer || c.state === "closed") return;
    const active = this.playing && !this.muted && this.engineVolume > 0;
    gain.gain.setTargetAtTime(
      active ? this.engineVolume * 0.026 : 0,
      c.currentTime,
      0.022,
    );
    if (active && !this.engine) {
      this.engine = c.createBufferSource();
      this.engine.buffer = buffer;
      this.engine.loop = true;
      this.engine.connect(gain);
      this.engine.start();
    } else if (!active && this.engine) {
      const source = this.engine;
      this.engine = undefined;
      source.onended = () => source.disconnect();
      source.stop(c.currentTime + 0.08);
    }
  }
  unlock() {
    try {
      if (!this.context) {
        const c = (this.context = new AudioContext({
          latencyHint: "interactive",
        }));
        const limiter = c.createDynamicsCompressor();
        limiter.threshold.value = -9;
        limiter.ratio.value = 4;
        limiter.connect(c.destination);
        this.effects = c.createGain();
        this.bed = c.createGain();
        this.engineGain = c.createGain();
        this.engineGain.gain.value = 0;
        this.engineGain.connect(limiter);
        this.bed.gain.value = 0;
        this.effects.connect(limiter);
        this.bed.connect(limiter);
        const track = (this.music = new Audio(recordings.music));
        track.preload = "none";
        track.loop = true;
        c.createMediaElementSource(track).connect(this.bed);
        for (const bank of [
          "key",
          "impact",
          "combo",
          "plasma",
          "engine",
        ] as const) {
          void fetch(recordings[bank])
            .then((r) => {
              if (!r.ok) throw Error();
              return r.arrayBuffer();
            })
            .then((bytes) => c.decodeAudioData(bytes))
            .then((b) => {
              this.buffers.set(bank, b);
              if (bank === "engine") this.syncEngine();
            })
            .catch(() => {});
        }
        this.sync();
      }
      if (this.context.state === "suspended")
        void this.context.resume().catch(() => {});
    } catch {
      /* Play silently when audio is unavailable. */
    }
  }
  private muted = false;
  sync() {
    const { prefs } = read();
    this.muted = prefs.mute;
    this.syncEngine();
    const c = this.context;
    if (!c || !this.bed || !this.effects || !this.music) return;
    this.effects.gain.setTargetAtTime(
      prefs.mute ? 0 : prefs.effects,
      c.currentTime,
      0.012,
    );
    clearTimeout(this.fadeTimer);
    const audible = this.playing && !prefs.mute && this.musicVolume > 0;
    this.bed.gain.setTargetAtTime(
      audible ? this.musicVolume * 0.32 : 0,
      c.currentTime,
      prefs.mute ? 0.008 : 0.07,
    );
    if (audible) {
      if (this.music.paused) void this.music.play().catch(() => {});
    } else
      this.fadeTimer = setTimeout(
        () => this.music?.pause(),
        prefs.mute ? 35 : 280,
      );
  }
  active(on: boolean) {
    this.playing = on;
    this.sync();
  }
  play(cue: Cue, combo = 0) {
    const c = this.context;
    if (
      !c ||
      !this.effects ||
      this.muted ||
      c.state !== "running" ||
      this.voices >= 12
    )
      return;
    if (cue === "wrong") {
      if (c.currentTime - this.lastWrong < 0.09) return;
      this.lastWrong = c.currentTime;
    }
    let bank: Bank = "key",
      offset = clicks[Math.floor(Math.random() * clicks.length)],
      length = 0.085,
      volume = 0.37,
      rate = 1;
    if (cue === "lock") {
      rate = 1.16;
      volume = 0.48;
    }
    if (cue === "wrong") {
      rate = 0.54;
      volume = 0.55;
      length = 0.11;
    }
    if (cue === "ui") {
      volume = 0.26;
      rate = 0.86;
    }
    if (cue === "launch") {
      bank = "plasma";
      offset = [0.01, 0.33, 0.59, 0.82, 1.07, 1.29][
        Math.floor(Math.random() * 6)
      ];
      length = 0.145;
      volume = 0.54;
    }
    if (cue === "impact") {
      bank = "impact";
      offset = hits[Math.floor(Math.random() * hits.length)];
      length = 0.32;
      volume = 0.68;
    }
    if (cue === "combo" || cue === "over") {
      bank = "combo";
      offset =
        rewards[cue === "over" ? 0 : Math.min(2, Math.floor(combo / 5) - 1)];
      length = 0.54;
      rate = cue === "over" ? 0.72 : 1;
      volume = cue === "over" ? 0.46 : 0.5;
    }
    const buffer = this.buffers.get(bank);
    if (!buffer || (bank === "key" && this.keyVoices >= 4)) return;
    const voice = c.createBufferSource(),
      gain = c.createGain(),
      now = c.currentTime;
    voice.buffer = buffer;
    rate *= 0.97 + Math.random() * 0.06;
    voice.playbackRate.value = rate;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.003);
    gain.gain.setTargetAtTime(0, now + length / rate - 0.019, 0.005);
    voice.connect(gain).connect(this.effects);
    this.voices++;
    if (bank === "key") this.keyVoices++;
    voice.onended = () => {
      voice.disconnect();
      gain.disconnect();
      this.voices--;
      if (bank === "key") this.keyVoices--;
    };
    voice.start(now, offset, length);
  }
  close() {
    clearTimeout(this.fadeTimer);
    this.music?.pause();
    void this.context?.close();
  }
}
