# Number Rush asset and behavior notes

The source directory is `game-exports/production-source-assets/Number Rush Asset Pack/`. The race uses the existing static route `/numpad/10-key-typing-games/number-rush/`.

## Race behavior

The shared cabinet still owns loading, the three-second countdown, active play, pause, replay, and result persistence. It accepts physical numpad keys with Num Lock, ignores repeats, and pauses on focus loss or a hidden tab. The deterministic round handles Arcade, Adaptive practice, Daily challenge and the selected starting difficulty.

The car starts at 16 m/s and gains 2 m/s per correct key. Each completed code adds 4 m/s and starts the existing 1.4-second boost, which adds 12 m/s of travel speed. A wrong key subtracts 6 m/s down to the speed floor, cancels boost, and resets the combo. The two rivals are visualized at their existing 25 and 31 m/s pace, and place is calculated with the existing elapsed-time thresholds at 1,200 m. Score, time, accuracy, combo, best time and score persistence still come from the existing round and profile. The speed display includes the boost component used in the distance calculation.

## Images

The files below are in the source `images/` directory. All derivatives are WebP files in `public/art/rush/`. The transparent sprites are cropped to their relevant alpha bounds before downscaling.

| Source PNG | Dimensions | Runtime role |
| --- | --- | --- |
| Number Rush background.png | 1920 × 1080, opaque | `sunset.webp`, scenic backdrop |
| Number Rush road layer.png | 1536 × 1024, alpha | `road.webp`, perspective road aligned with the sunset horizon |
| Number Rush player car.png | 1024 × 1024, alpha | `car.webp`, rear view of the player |
| Number Rush rival car.png | 1024 × 1024, alpha | `rival.webp`, two rivals using the existing relative progress |
| Number Rush boost effect.png | 1024 × 1024, alpha | `boost.webp`, exhaust shown during boost |
| Number Rush finish arch.png | 1536 × 1024, alpha | `arch.webp`, approaching finish gate driven by remaining distance |
| Number Rush HUD panel.png | 1400 × 320, alpha | `dash.webp`, number dashboard and speed readout frame |
| Number Rush victory burst.png | 1024 × 1024, alpha | `victory.webp`, finish overlay art |
| Number Rush car turning left.png, Number Rush car turning right.png | 1024 × 1024 each, alpha | Unused. Existing race rules have no steering. |

The ready screen uses the optimized library derivative of `Game Thumbnails/Number Rush thumbnail.png` from the local archive.

## Recordings

All WAVs below are 48 kHz stereo PCM16 and paths are relative to the source `audio/` directory. `assets.ts` references the lossless FLAC cues and supplied Ogg music in `public/art/rush/audio/`. The engine loop remains `public/art/rush/engine.ogg`.

| Source | Duration | Event |
| --- | --- | --- |
| number-rush-keypress-sfx/number-rush-keypress-01.wav through -03.wav | 0.088–0.104 s | Tactile variation on accepted numpad input |
| number-rush-accelerate-sfx/number-rush-accelerate-01.wav through -03.wav | 0.31–0.37 s | Subtle accent for correct partial codes |
| number-rush-wrong-input-sfx/number-rush-wrong-input-01.wav through -03.wav | 0.15–0.20 s | Mistyped digit |
| number-rush-boost-sfx/number-rush-boost-01.wav through -03.wav | 0.48–0.64 s | Completed code and existing boost |
| Number Rush countdown tick.wav | 0.16 s | Countdown tick |
| Number Rush race start.wav | 0.65 s | Countdown ending |
| Number Rush race finish.wav | 1.4 s | Finish crossing |
| Number Rush engine loop preview.wav | 18 s | Three repeated six-second cycles. One cycle is stored as the 42 KB mono `engine.ogg` derivative and its pitch follows actual speed. |
| Number Rush BGM loop OGG.ogg | 48 s, 48 kHz stereo Vorbis | Background music on a separate gain |
| number-rush-bgm-loop-120bpm.wav | 48 s | Source master retained; the lighter supplied OGG is used |
| Number Rush countdown tick preview.wav, Number Rush race start preview.wav | 2 s and 4.60 s | Audition previews retained; the standalone cues are used |

The supplied music and optimized engine decode to 48.0 and 6.0 seconds. Their decoded end-to-start waveform steps are at most 0.016 and 0.004 of full scale, respectively, before gain. Web Audio loops the decoded buffers with no playback gap. A single AudioContext starts on interaction. Web Audio routes music, engine, and sampled feedback through separate gains and a compressor, caps concurrent cues, and fades the loops on pause or mute. The in-game effects control uses the existing saved site preference, and the music level has a Number Rush setting.
