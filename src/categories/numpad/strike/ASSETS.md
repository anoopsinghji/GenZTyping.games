# Digit Strike pack inventory

Paths in the table are relative to `game-exports/production-source-assets/Digit Strike Asset pack/`. `assets.ts` maps runtime textures and recordings to `public/art/strike/`. The shipped cues are lossless FLAC copies of the source WAVs. The supplied Ogg loop is unchanged.

| Exact file | Source format / dimensions | Transparency or layout | Role and optimization |
| --- | --- | --- | --- |
| Digit Strike background.png | PNG 1920 × 1080 | Opaque | Arena perspective and distant lights. arena.webp, 1440 px wide. |
| Digit Strike cover art.png | PNG 1920 × 1080 | Opaque | Welcome screen. cover.webp, 1440 px wide. |
| Digit Strike thumbnail.png | PNG 1200 × 675 | Opaque | Archived preview. The catalog, menu, and related links use the library WebPs. |
| Digit Strike target.png | PNG 1024 × 1024 | Alpha | Cyan target with an empty core for live digits. target.webp, 256 px. |
| Digit Strike locked-on target.png | PNG 1024 × 1024 | Alpha | Amber lock ring. lock.webp, 256 px. |
| Digit Strike projectile.png | PNG 512 × 512 | Alpha; right-facing | bolt.webp, 128 px. Rotate along the flight path. |
| Digit Strike explosion sprite sheet.png | PNG 2048 × 1024 | Alpha; 4 × 2, eight 512 px square cells | explosion.webp, 768 × 384. All eight frames have visible pixels. Read row-major from initial spark through the faint tail. |
| Digit Strike explosion preview.gif | GIF 512 × 512 | Opaque, eight frames | Animation reference. Gameplay uses the transparent sheet. |
| Digit Strike explosion VFX.png | PNG 1024 × 1024 | Alpha | Single-frame reduced-motion impact. flash.webp, 144 px. |
| Digit Strike combo burst.png | PNG 1024 × 1024 | Alpha | Amber ring for every fifth clear. combo.webp, 240 px. |
| Digit Strike HUD panel.png | PNG 1400 × 320 | Alpha | Score panel trim. hud.webp, 800 px wide. |
| Audio/Keypress preview.wav | PCM16 WAV, mono, 48 kHz, 2.2 s | Multiple individual taps | One decoded buffer. Short slices drive keys, locks, buttons and a lower-pitched miss. |
| Audio/Target hit preview.wav | PCM16 WAV, stereo, 48 kHz, 1.9 s | Three distinct hits | Launch uses a short, pitched slice; arrival plays one of the three impacts. |
| Audio/Combo preview.wav | PCM16 WAV, stereo, 48 kHz, 2.6 s | Three distinct accents | Milestones at 5, 10 and 15+ streak use progressively later accents; a slowed accent closes the run. |
| Audio/Digit Strike BGM loop OGG.ogg | Vorbis, stereo, 48 kHz, 56 s | Music loop | Stream supplied OGG and fade its gain separately from effects. |
| Audio/Digit Strike BGM loop WAV.wav | PCM16 WAV, stereo, 48 kHz, 56 s | Music master | Reference copy. Endpoint sample differences are about 0.010 and 0.002 of full scale. |
| graphrag-guide.pdf | PDF | Document | Unrelated to gameplay; no runtime reference. |

The pack contains no dedicated miss, menu or game-over recordings. Those cues use short sections of the supplied recordings with different gains, rates and envelopes. No additional sound library or generated artwork is used.

## Fighter Jet All asset

The supplied fighter expansion provides a dedicated plasma recording, which replaces the earlier launch cue. All names below are relative to `Fighter Jet All asset/` in the archived pack.

| Source | Use |
| --- | --- |
| Digit Strike fighter jet.png, Digit Strike fighter banking left.png, Digit Strike fighter banking right.png | Transparent 1024 px square poses. Three 320 px WebP derivatives for idle and banking. |
| Digit Strike fighter firing sprite sheet.png | Transparent 2048 × 1024 atlas, four columns and two rows. All eight frames contain visible artwork. The runtime WebP uses 192 px cells. |
| Digit Strike fighter firing preview.gif | Eight-frame reference. The transparent atlas supplies runtime frames. |
| Digit Strike engine exhaust.png, Digit Strike entrance trail.png | Transparent 512 and 1024 px source art, reduced to 192 and 256 px for twin thrusters and the countdown entrance. |
| Digit Strike shield impact.png | Transparent 1024 px source, reduced to 192 px for shield-loss feedback. |
| Plasma cannon preview.wav | 1.8 s stereo audition reel at 48 kHz. Six short slices supply wing-weapon launch variations. |
| Digit Strike engine loop.wav | 4 s stereo loop at 48 kHz, decoded once and looped in Web Audio on a dedicated gain. |
| Digit Strike engine loop preview.wav | 12 s loop preview used as a reference. |
