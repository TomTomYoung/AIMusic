"""Render the skill cue from the included VCSL tubular bell, with the standard library."""
from array import array
from math import exp, pi, sin
from pathlib import Path
import struct
import wave

ROOT = Path(__file__).resolve().parents[1]
RATE = 32000


def smooth(x):
    x = min(1, max(0, x))
    return x * x * (3 - 2 * x)


def source_samples():
    with wave.open(str(ROOT / 'assets/bells/tubular-bell.wav'), 'rb') as source:
        assert source.getparams()[:3] == (1, 2, RATE)
        raw = source.readframes(source.getnframes())
    # Band-limit the source before raising its pitch. Skip the mallet transient.
    samples = array('d')
    low = low2 = 0.0
    alpha = 1 - exp(-2 * pi * 4800 / RATE)
    for (x,) in struct.iter_unpack('<h', raw):
        low += alpha * (x / 32768 - low)
        low2 += alpha * (low - low2)
        samples.append(low2)
    return samples


def render():
    bell = source_samples()
    dry = array('d', [0]) * round(1.48 * RATE)
    # Two articulations: a short high pip, then a higher, sustained metallic vowel.
    for start, duration, low, high, glide, attack, release, gain in [
        (0, .076, 876, 988, .028, .010, .022, .64),
        (.094, .92, 1200, 1580, .105, .017, .205, 1.0),
    ]:
        phase = 0.0
        position = .082 * RATE
        offset = round(start * RATE)
        for i in range(round(duration * RATE)):
            t = i / RATE
            hz = low * (high / low) ** smooth(t / glide)
            phase += 2 * pi * hz / RATE
            position += hz / 775   # strongest sustained partial of the recorded tube
            j = int(position)
            recording = bell[j] + (position - j) * (bell[j+1] - bell[j])
            mod = .52 * exp(-t / .21) * sin(phase * 1.42)
            core = .34 * sin(phase + mod) + .077 * sin(phase * 2.41) * exp(-t / .29)
            env = smooth(t / attack) * smooth((duration - t) / release)
            dry[offset+i] += gain * env * (core * exp(-t / .39) + 2.25 * recording * exp(-t / .68))

    # Diffuse reflections continue after the upper note. The dry signal stays central.
    lines = [[0.] * n for n in (1013, 1283, 1559, 1831)]
    damping = [0.] * 4
    output = array('d')
    for i, direct in enumerate(dry):
        for k, line in enumerate(lines):
            damping[k] += .52 * (line[i % len(line)] - damping[k])
        total = sum(damping) / 2
        for k, line in enumerate(lines):
            line[i % len(line)] = direct * (.42, -.30, .35, .27)[k] + .64 * (total - damping[k])
        wet = sum(damping) * .46
        output.append((direct + wet) * smooth((len(dry)-1-i) / (.055 * RATE)))
    scale = .78 * 32767 / max(map(abs, output))
    return struct.pack('<' + 'h' * len(output), *(round(x * scale) for x in output))


if __name__ == '__main__':
    with wave.open(str(ROOT / 'examples/se/metal-pikoon.wav'), 'wb') as target:
        target.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
        target.writeframes(render())
