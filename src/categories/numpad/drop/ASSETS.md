# Digit Drop asset inventory

The originals are in `game-exports/production-source-assets/Digit Drop Asset Pack/`. The game route is `/numpad/10-key-typing-games/digit-drop/`.

## Preserved mechanics

The shared round still spawns blocks in five lanes, generates codes from the selected difficulty and mode, and moves blocks using elapsed time. The lowest matching block locks when its first character is entered. Finishing its code clears it and awards points immediately. Landed blocks are playable and clearing one lowers the blocks above it. Bonus blocks still double sequence points, and any six-block stack ends the round. The original four-block danger threshold now uses the provided warning art and cue. Incorrect input keeps partial progress and resets the combo. The existing modes, Num Lock handling, physical numpad inputs, repeat filtering, pause, restart, stats, and local best scores are preserved.

## Images

Paths are relative to the source `images/` directory. Runtime derivatives are WebP in `public/art/drop/`.

| Source | Format, dimensions, transparency, size | Role |
| --- | --- | --- |
| digit-drop-background-1920x1080.png | PNG, 1920 × 1080, opaque, 2.14 MB | Continuous arena background, `arena.webp` |
| Digit Drop block.png | PNG, 1024 × 1024, alpha, 424 KB | Default crystal, `block.webp` |
| Digit Drop block(1).png | PNG, 1024 × 1024, alpha, 424 KB | Byte-identical duplicate, retained |
| Digit Drop active block.png | PNG, 1024 × 1024, alpha, 414 KB | Locked crystal, `locked.webp` |
| Digit Drop warning block.png | PNG, 1024 × 1024, alpha, 408 KB | Gold crystal in danger lanes and for bonus blocks, `warning.webp`. Bonus blocks also show ×2. |
| Digit Drop base platform.png | PNG, 1536 × 512, alpha, 452 KB | Platform aligned below the bottom row, `platform.webp` |
| Digit Drop clear sprite sheet.png | PNG, 2048 × 1024, alpha, 1.53 MB | Seven visible 512 px cells in a 4 × 2 layout. Cell eight is transparent. `clear.webp` preserves the grid at 192 px per cell. |
| Digit Drop clear preview.gif | GIF, 512 × 512, transparency, 9 frames, 576 KB | Animation reference retained |
| Digit Drop clear burst.png | PNG, 1024 × 1024, alpha, 575 KB | Static reduced-motion clear effect, `flash.webp` |
| Digit Drop combo burst.png | PNG, 1024 × 1024, alpha, 1.00 MB | Gold ring on existing five-clear milestones, `combo.webp` |

The three crystal WebPs retain the bevels and extend the center horizontally so longer codes fit in each row. The start screen also uses the previously optimized supplied `Digit Drop thumbnail.png` from the Game Library.

## Recordings

Paths are relative to the source `audio/` directory. The game decodes the lossless FLAC cues and supplied Ogg music under `public/art/drop/audio/` after a user interaction. All source WAVs are stereo PCM16 at 48 kHz.

| Source | Duration | Role |
| --- | --- | --- |
| digit-drop-keypress-01.wav through -03.wav | 0.078–0.106 s | Tactile accepted key variation |
| digit-drop-correct-01.wav through -03.wav | 0.095–0.135 s | Quiet correct-digit accent on partial codes |
| digit-drop-wrong-input-01.wav through -03.wav | 0.140–0.190 s | Incorrect input |
| digit-drop-block-clear-01.wav through -03.wav | 0.300–0.400 s | Impact at the cleared block |
| digit-drop-combo-tier1.wav, tier2.wav, tier3.wav | 0.440, 0.520, 0.600 s | Rewards at 5, 10, and 15+ consecutive clears |
| digit-drop-warning.wav | 0.330 s | First entry into four-block danger, rearmed when all lanes leave danger |
| digit-drop-ui-click.wav | 0.110 s | Menu click |
| Digit Drop game over.wav | 1.500 s | Six-block run ending |
| digit-drop-bgm-loop-112bpm.ogg | 51.429 s, stereo Vorbis at 48 kHz | Active-play music |
| Digit Drop BGM loop.wav | 51.429 s | WAV master retained, OGG used |
| Digit Drop UI click preview.wav, Digit Drop warning preview.wav | 1.6, 2.4 s | Audition previews retained, standalone cues used |

Music and effects use separate gains with voice limits and compressor headroom. The OGG decodes to a 51.429-second buffer and the end-to-start waveform step is at most 0.0043 of full scale before gain. Web Audio loops the decoded buffer without a playback gap. This checks continuity digitally; listening on speakers or headphones was unavailable.
