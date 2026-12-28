import { rushRecordings } from "./assets";

type Bank = keyof typeof rushRecordings;
type Cue = Exclude<Bank, "engine" | "music">;
type Loop = {
  gain: GainNode;
  voice?: AudioBufferSourceNode;
  started: number;
  offset: number;
};
const level: Record<Cue, number> = {
  keypress: 0.39,
  accelerate: 0.18,
  wrong: 0.46,
  boost: 0.58,
  countdown: 0.45,
  start: 0.49,
  finish: 0.65,
};

export class RushAudio {
  private context?: AudioContext;
  private effects?: GainNode;
  private engine?: Loop;
  private music?: Loop;
  private banks = new Map<Bank, AudioBuffer[]>();
  private cursors = new Map<Cue, number>();
  private lastPlayed = new Map<Cue, number>();
  private voices = 0;
  private racing = false;
  private muted = false;
  private effectVolume = 0.45;
  musicVolume = 0.23;

  constructor() {
    try {
      const saved = localStorage.getItem("number-rush.music-volume");
      if (saved !== null && Number.isFinite(Number(saved)))
        this.musicVolume = Math.min(1, Math.max(0, Number(saved)));
    } catch {
      /* In-memory preferences are also supported. */
    }
  }

  setMusic(value: number) {
    this.musicVolume = value;
    try {
      localStorage.setItem("number-rush.music-volume", String(value));
    } catch {}
    this.mix();
  }
  settings(muted: boolean, volume: number) {
    this.muted = muted;
    this.effectVolume = volume;
    this.mix();
  }
  active(on: boolean) {
    this.racing = on;
    this.mix();
  }
  reset() {
    this.active(false);
    if (this.music) this.music.offset = 0;
    this.lastPlayed.clear();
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
        this.effects.connect(limiter);
        const makeLoop = (): Loop => {
          const gain = c.createGain();
          gain.gain.value = 0;
          gain.connect(limiter);
          return { gain, started: 0, offset: 0 };
        };
        this.engine = makeLoop();
        this.music = makeLoop();
        for (const [name, files] of Object.entries(rushRecordings)) {
          void Promise.all(
            files.map(async (file) => {
              try {
                const response = await fetch(file);
                if (!response.ok) return undefined;
                return await c.decodeAudioData(await response.arrayBuffer());
              } catch {
                return undefined;
              }
            }),
          ).then((buffers) => {
            if (c.state === "closed") return;
            this.banks.set(
              name as Bank,
              buffers.filter((b): b is AudioBuffer => !!b),
            );
            this.mix();
          });
        }
        this.mix();
      }
      if (this.context.state === "suspended")
        void this.context.resume().catch(() => {});
    } catch {
      /* Play silently if Web Audio is unavailable. */
    }
  }
  private mix() {
    const c = this.context;
    if (
      !c ||
      !this.effects ||
      !this.music ||
      !this.engine ||
      c.state === "closed"
    )
      return;
    this.effects.gain.setTargetAtTime(
      this.muted ? 0 : this.effectVolume,
      c.currentTime,
      0.01,
    );
    const live = this.racing && !this.muted;
    this.loop(this.engine, "engine", live ? this.effectVolume * 0.065 : 0);
    this.loop(this.music, "music", live ? this.musicVolume * 0.38 : 0);
  }
  private loop(loop: Loop, bank: "engine" | "music", gain: number) {
    const c = this.context!,
      buffer = this.banks.get(bank)?.[0];
    if (!buffer) return;
    const now = c.currentTime;
    loop.gain.gain.setTargetAtTime(gain, now, 0.035);
    if (gain > 0 && !loop.voice) {
      const voice = c.createBufferSource();
      voice.buffer = buffer;
      voice.loop = true;
      voice.connect(loop.gain);
      loop.voice = voice;
      loop.started = now;
      voice.start(now, loop.offset);
    } else if (gain === 0 && loop.voice) {
      const voice = loop.voice;
      loop.voice = undefined;
      loop.offset =
        bank === "music"
          ? (loop.offset + now - loop.started) % buffer.duration
          : 0;
      // Fade the departing voice independently so a quick resume can't unmute it.
      const tail = c.createGain();
      voice.disconnect();
      voice.connect(tail).connect(loop.gain);
      tail.gain.setValueAtTime(1, now);
      tail.gain.linearRampToValueAtTime(0, now + 0.075);
      voice.onended = () => {
        voice.disconnect();
        tail.disconnect();
      };
      voice.stop(now + 0.08);
    }
  }
  pace(speed: number) {
    const voice = this.engine?.voice;
    if (voice && this.context)
      voice.playbackRate.setTargetAtTime(
        0.88 + Math.min(1, Math.max(0, (speed - 16) / 54)) * 0.24,
        this.context.currentTime,
        0.12,
      );
  }
  play(cue: Cue) {
    const c = this.context,
      samples = this.banks.get(cue);
    if (
      this.muted ||
      !samples?.length ||
      c?.state !== "running" ||
      !this.effects ||
      this.voices >= 10
    )
      return;
    const now = c.currentTime;
    const cooldown =
      cue === "keypress"
        ? 0.042
        : cue === "boost"
          ? 0.15
          : cue === "accelerate"
            ? 0.18
            : cue === "wrong"
              ? 0.095
              : 0;
    if (now - (this.lastPlayed.get(cue) ?? -Infinity) < cooldown) return;
    this.lastPlayed.set(cue, now);
    const index = this.cursors.get(cue) ?? 0;
    this.cursors.set(cue, index + 1);
    const voice = c.createBufferSource(),
      gain = c.createGain();
    voice.buffer = samples[index % samples.length];
    gain.gain.value = level[cue];
    voice.connect(gain).connect(this.effects);
    this.voices++;
    voice.onended = () => {
      this.voices--;
      voice.disconnect();
      gain.disconnect();
    };
    voice.start(now);
  }
  close() {
    void this.context?.close().catch(() => {});
  }
}
