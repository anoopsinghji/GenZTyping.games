import { dropRecordings } from "./assets";

type Bank = keyof typeof dropRecordings;
type Cue = Exclude<Bank, "music">;
const levels: Record<Cue, number> = {
  key: 0.36,
  hit: 0.18,
  miss: 0.34,
  clear: 0.61,
  combo: 0.43,
  danger: 0.31,
  ui: 0.28,
  over: 0.58,
};
const intervals: Partial<Record<Cue, number>> = {
  key: 0.035,
  hit: 0.07,
  miss: 0.11,
  clear: 0.065,
  combo: 0.22,
  danger: 0.9,
};

export class DropAudio {
  private context?: AudioContext;
  private effects?: GainNode;
  private bed?: GainNode;
  private music?: AudioBufferSourceNode;
  private started = 0;
  private offset = 0;
  private activePlay = false;
  private muted = false;
  private effectsVolume = 0.45;
  private voices = 0;
  private buffers = new Map<Bank, AudioBuffer[]>();
  private variants = new Map<Cue, number>();
  private latest = new Map<Cue, number>();
  musicVolume = 0.22;

  constructor() {
    try {
      const saved = localStorage.getItem("digit-drop.music-volume");
      const volume = Number(saved);
      if (saved !== null && Number.isFinite(volume))
        this.musicVolume = Math.max(0, Math.min(1, volume));
    } catch {}
  }
  settings(muted: boolean, effects: number) {
    this.muted = muted;
    this.effectsVolume = effects;
    this.mix();
  }
  setMusic(volume: number) {
    this.musicVolume = volume;
    try {
      localStorage.setItem("digit-drop.music-volume", String(volume));
    } catch {}
    this.mix();
  }
  active(on: boolean) {
    this.activePlay = on;
    this.mix();
  }
  reset() {
    this.active(false);
    this.offset = 0;
    this.latest.clear();
  }

  unlock() {
    try {
      if (!this.context) {
        const c = (this.context = new AudioContext({
          latencyHint: "interactive",
        }));
        const compressor = c.createDynamicsCompressor();
        compressor.threshold.value = -9;
        compressor.ratio.value = 4;
        compressor.connect(c.destination);
        this.effects = c.createGain();
        this.effects.connect(compressor);
        this.bed = c.createGain();
        this.bed.gain.value = 0;
        this.bed.connect(compressor);
        for (const [name, paths] of Object.entries(dropRecordings)) {
          void Promise.all(
            paths.map(async (path) => {
              try {
                const response = await fetch(path);
                return response.ok
                  ? await c.decodeAudioData(await response.arrayBuffer())
                  : undefined;
              } catch {
                return undefined;
              }
            }),
          ).then((samples) => {
            if (c.state === "closed") return;
            this.buffers.set(
              name as Bank,
              samples.filter((sample): sample is AudioBuffer => !!sample),
            );
            if (name === "music") this.mix();
          });
        }
      }
      if (this.context.state === "suspended")
        void this.context.resume().catch(() => {});
      this.mix();
    } catch {
      /* Gameplay remains available without Web Audio. */
    }
  }
  private mix() {
    const c = this.context;
    if (!c || !this.bed || !this.effects || c.state === "closed") return;
    const now = c.currentTime;
    this.effects.gain.setTargetAtTime(
      this.muted ? 0 : this.effectsVolume,
      now,
      0.012,
    );
    const amount = this.activePlay && !this.muted ? this.musicVolume * 0.36 : 0;
    const track = this.buffers.get("music")?.[0];
    if (!track) return;
    this.bed.gain.setTargetAtTime(amount, now, 0.026);
    if (amount > 0 && !this.music) {
      const voice = c.createBufferSource();
      voice.buffer = track;
      voice.loop = true;
      voice.connect(this.bed);
      this.music = voice;
      this.started = now;
      voice.start(now, this.offset);
    } else if (amount === 0 && this.music) {
      const voice = this.music;
      this.offset = (this.offset + now - this.started) % track.duration;
      this.music = undefined;
      const tail = c.createGain();
      voice.disconnect();
      voice.connect(tail).connect(this.bed);
      tail.gain.linearRampToValueAtTime(0, now + 0.075);
      voice.onended = () => {
        voice.disconnect();
        tail.disconnect();
      };
      voice.stop(now + 0.08);
    }
  }
  play(cue: Cue, streak = 0) {
    const c = this.context,
      bank = this.buffers.get(cue);
    if (
      !bank?.length ||
      !c ||
      c.state !== "running" ||
      this.muted ||
      !this.effects ||
      this.voices >= 10
    )
      return;
    const now = c.currentTime;
    if (now - (this.latest.get(cue) ?? -Infinity) < (intervals[cue] ?? 0))
      return;
    this.latest.set(cue, now);
    const index = this.variants.get(cue) ?? 0;
    this.variants.set(cue, index + 1);
    const voice = c.createBufferSource(),
      gain = c.createGain();
    const tier = Math.max(
      0,
      Math.min(bank.length - 1, Math.floor(streak / 5) - 1),
    );
    voice.buffer = bank[cue === "combo" ? tier : index % bank.length];
    gain.gain.value = levels[cue];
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
