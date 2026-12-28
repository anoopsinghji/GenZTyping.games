import type { Cue } from "./model";
type Sound = Cue | "hover" | "click";
type Layer = [
  start: number,
  length: number,
  from: number,
  to: number,
  level: number,
  grain: number,
];
// Transient, pitched body and filtered noise tail are rendered once per variation.
const recipes: Record<Sound, Layer[]> = {
  key: [
    [0, 0.028, 900, 360, 0.17, 0.6],
    [0.012, 0.065, 1450, 1200, 0.045, 0.12],
  ],
  wrong: [
    [0, 0.08, 210, 98, 0.22, 0.42],
    [0.028, 0.06, 310, 140, 0.08, 0.3],
  ],
  throw: [
    [0, 0.05, 340, 680, 0.22, 0.15],
    [0.015, 0.22, 650, 2400, 0.33, 0.95],
  ],
  impact: [
    [0, 0.1, 250, 65, 0.58, 0.62],
    [0.012, 0.14, 2500, 580, 0.32, 0.94],
    [0.035, 0.17, 1600, 1250, 0.1, 0.1],
  ],
  splash: [
    [0, 0.17, 1700, 390, 0.3, 0.95],
    [0.03, 0.1, 640, 970, 0.18, 0.17],
    [0.09, 0.09, 430, 730, 0.16, 0.18],
    [0.15, 0.07, 950, 1540, 0.1, 0.12],
  ],
  combo: [
    [0, 0.13, 588, 589, 0.2, 0.06],
    [0.07, 0.17, 784, 786, 0.18, 0.08],
    [0.14, 0.22, 988, 990, 0.16, 0.09],
  ],
  hurt: [
    [0, 0.21, 170, 55, 0.52, 0.3],
    [0.055, 0.05, 3000, 580, 0.28, 0.92],
    [0.12, 0.07, 2100, 460, 0.2, 0.9],
  ],
  wave: [
    [0, 0.18, 523, 523, 0.21, 0.07],
    [0.1, 0.21, 659, 659, 0.19, 0.07],
    [0.2, 0.3, 880, 880, 0.18, 0.07],
  ],
  over: [
    [0, 0.22, 494, 490, 0.21, 0.09],
    [0.17, 0.26, 392, 390, 0.19, 0.1],
    [0.36, 0.4, 294, 290, 0.18, 0.12],
  ],
  hover: [[0, 0.035, 670, 780, 0.075, 0.38]],
  click: [
    [0, 0.045, 490, 280, 0.16, 0.55],
    [0.016, 0.065, 880, 940, 0.065, 0.15],
  ],
};
function sample(context: AudioContext, layers: Layer[], pitch: number) {
  const rate = 24000,
    duration = Math.max(...layers.map(([start, len]) => start + len));
  const buffer = context.createBuffer(1, Math.ceil(duration * rate), rate),
    data = buffer.getChannelData(0);
  for (const [start, len, from, to, level, grain] of layers) {
    let phase = 0,
      noise = 0;
    const offset = Math.round(start * rate),
      count = Math.floor(len * rate);
    for (let i = 0; i < count && offset + i < data.length; i++) {
      const p = i / count,
        freq = from * Math.pow(to / from, p) * pitch;
      phase += (2 * Math.PI * freq) / rate;
      noise +=
        (Math.random() * 2 - 1 - noise) * Math.min(0.85, (freq * 3) / rate);
      const body =
        Math.sin(phase) +
        0.28 * Math.sin(phase * 2.01) +
        0.1 * Math.sin(phase * 3.97);
      data[offset + i] +=
        level *
        Math.min(1, i / 55) *
        Math.pow(1 - p, 2.4) *
        (grain * noise * 2 + (1 - grain) * body);
    }
  }
  return buffer;
}
export class RescueAudio {
  private ctx?: AudioContext;
  private fx?: GainNode;
  private bed?: GainNode;
  private buffers = new Map<Sound | "fallCry", AudioBuffer[]>();
  private voices = 0;
  private track?: AudioBuffer;
  private loading?: Promise<void>;
  private player?: AudioBufferSourceNode;
  private wantsMusic = false;
  volume = 0.45;
  muted = false;
  music = false;
  setEffects(enabled: boolean, volume: number) {
    this.muted = !enabled;
    this.volume = volume;
    if (this.ctx && this.fx)
      this.fx.gain.setTargetAtTime(
        enabled ? volume : 0,
        this.ctx.currentTime,
        0.004,
      );
  }
  async unlock() {
    try {
      if (!this.ctx) {
        const c = (this.ctx = new AudioContext({ latencyHint: "interactive" })),
          limiter = c.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.ratio.value = 6;
        limiter.connect(c.destination);
        this.fx = c.createGain();
        this.bed = c.createGain();
        this.fx.connect(limiter);
        this.bed.connect(limiter);
        // Decode on first interaction so there is no network wait during the fall.
        void fetch("/art/rescue/fall-cry.ogg")
          .then(response => {
            if (!response.ok) throw Error("Fall cue unavailable");
            return response.arrayBuffer();
          })
          .then(bytes => c.decodeAudioData(bytes))
          .then(buffer => this.buffers.set("fallCry", [buffer]))
          .catch(() => {});
        for (const [name, layers] of Object.entries(recipes))
          this.buffers.set(
            name as Sound,
            [0.95, 1, 1.055].map((p) => sample(c, layers, p)),
          );
      }
      if (this.ctx.state === "suspended")
        await this.ctx.resume().catch(() => {});
    } catch {
      /* Silent play remains available. */
    }
  }
  play(name: Sound | "fallCry", multiplier = 1) {
    const c = this.ctx,
      list = this.buffers.get(name);
    if (
      !c ||
      !list ||
      !this.fx ||
      this.muted ||
      c.state !== "running" ||
      this.voices >= 16
    )
      return;
    this.fx.gain.setTargetAtTime(this.volume, c.currentTime, 0.004);
    const s = c.createBufferSource();
    s.buffer = list[Math.floor(Math.random() * list.length)];
    if (name === "combo") s.playbackRate.value = 1 + 0.075 * (multiplier - 1);
    if (name === "impact") s.playbackRate.value = 1 - 0.035 * (multiplier - 1);
    s.connect(this.fx);
    this.voices++;
    s.onended = () => {
      this.voices--;
      s.disconnect();
    };
    s.start();
  }
  background(active: boolean) {
    this.wantsMusic = active;
    if (!active || !this.music) {
      this.player?.stop();
      this.player = undefined;
      return;
    }
    const c = this.ctx;
    if (!c || !this.bed || this.player) return;
    if (!this.track) {
      if (!this.loading)
        this.loading = fetch("/art/rescue/floe-loop.ogg")
          .then((r) => {
            if (!r.ok) throw Error();
            return r.arrayBuffer();
          })
          .then((b) => c.decodeAudioData(b))
          .then((b) => {
            this.track = b;
            this.background(this.wantsMusic);
          })
          .catch(() => {
            this.loading = undefined;
          });
      return;
    }
    const s = c.createBufferSource();
    s.buffer = this.track;
    s.loop = true;
    s.connect(this.bed);
    this.bed.gain.value = 0.09;
    s.onended = () => s.disconnect();
    s.start();
    this.player = s;
  }
  close() {
    this.background(false);
    void this.ctx?.close();
  }
}
