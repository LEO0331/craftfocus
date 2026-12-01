# CraftFocus audio credits

Audio is self-hosted with the application. It loads after the visitor chooses
Play. Playback begins silent, continues during internal navigation, and pauses
when the tab or app becomes inactive. Returning requires Play again.

## Lo-fi music

**Lofi Hip Hop Loop** by **omfgdude** (the original file's artist metadata is
Taylor Harris), offered under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/).

- [Creator's source and license page](https://opengameart.org/content/lofi-hip-hop-loop).
- [Original OGG download](https://opengameart.org/sites/default/files/LofiLoop_1.ogg).
- Downloaded and license declaration checked on **2026-12-01**.
- The creator cites level 3 of [5 Chiptunes (Action)](https://opengameart.org/content/5-chiptunes-action)
  by SubspaceAudio / Juhani Junkala as inspiration. That source also declares CC0;
  its declaration was checked on the same date.
- Adaptation: converted the complete original mono recording to 22050 Hz,
  64 kbps MP3, normalized toward -23 LUFS with a -3 dB true-peak target, and
  applied 25 ms edge fades to reduce clicks when looping. Duration: about 128 seconds.

CC0 does not require attribution; these credits preserve provenance and
acknowledge the creator. It is the creator's public license declaration, not a
guarantee that every possible third-party right has been independently audited.
The lo-fi file is separately licensed from the application's source code.

## White and brown noise

`white-noise.mp3` and `brown-noise.mp3` are original deterministic synthesized
noise, created for CraftFocus without third-party recordings or samples.
Each is a 16-second mono MP3 loop, with circular equal-power overlap before
encoding to reduce boundary artifacts. These generated project assets follow
the repository's license.

To rebuild them, install Python 3 and FFmpeg with the `libmp3lame` encoder, then run:

```text
python assets/audio/generate-noise.py /absolute/path/to/ffmpeg
```

The generator uses only Python's standard library. Re-encoding with a different
FFmpeg version can change output hashes without changing the source noise.
MP3 playback may introduce a short loop gap on some platform players; the files
include gapless metadata, but native-device listening remains part of QA.

## Asset records

Exact URLs, offered license declarations, original and shipped SHA-256 hashes,
and modifications are recorded in
[`assets/audio/license-evidence.json`](../assets/audio/license-evidence.json).
The three shipped MP3 files total **1,281,382 bytes** (about 1.22 MiB).

No external streaming service, user tracking, or paid music service is required.
