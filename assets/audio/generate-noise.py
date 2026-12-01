"""Rebuild original noise loops with Python 3 and an FFmpeg executable.

Usage: python assets/audio/generate-noise.py /path/to/ffmpeg
Only Python's standard library is needed. No external recordings or samples.
"""

import math
from pathlib import Path
import random
import struct
import subprocess
import sys
import tempfile
import wave


ROOT = Path(__file__).resolve().parent
RATE = 22050
SECONDS = 16
OVERLAP = RATE // 2


def generate(kind, seed):
    rng = random.Random(seed)
    count = RATE * SECONDS
    samples = []
    state = 0.0
    for _ in range(count + OVERLAP):
        sample = rng.uniform(-1, 1)
        if kind == "brown":
            # Leaky integration emphasizes low frequencies without DC drift.
            state = 0.995 * state + 0.05 * sample
            sample = state
        samples.append(sample)
    # Equal-power circular overlap: at the wrap, sample count-1 is followed
    # by the original sample count; the overlap joins back into the head.
    result = samples[:count]
    for i in range(OVERLAP):
        angle = (i / (OVERLAP - 1)) * math.pi / 2
        result[i] = samples[count + i] * math.cos(angle) + samples[i] * math.sin(angle)
    average = sum(result) / count
    result = [x - average for x in result]
    rms = math.sqrt(sum(x * x for x in result) / count)
    gain = min(0.12 / rms, 0.8 / max(abs(x) for x in result))
    with tempfile.TemporaryDirectory() as directory:
        wav_path = Path(directory) / "noise.wav"
        with wave.open(str(wav_path), "wb") as output:
            output.setparams((1, 2, RATE, count, "NONE", "not compressed"))
            output.writeframes(b"".join(struct.pack("<h", round(x * gain * 32767)) for x in result))
        subprocess.run([
            sys.argv[1], "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav_path),
            "-codec:a", "libmp3lame", "-b:a", "64k", "-write_xing", "1",
            "-map_metadata", "-1", str(ROOT / f"{kind}-noise.mp3"),
        ], check=True)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    generate("white", 20261201)
    generate("brown", 20261202)
