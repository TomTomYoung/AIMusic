"""Render credited, locally downloaded inputs. Never downloads or changes sources."""
from array import array
from hashlib import sha256
import json
import math
from pathlib import Path
import subprocess
import sys
import wave

root = Path(__file__).resolve().parents[1] / 'assets' / 'friction'
spec = json.loads((root / 'sources.json').read_text())
rate = spec['sampleRate']
count = spec['durationMs'] * rate // 1000
if len(sys.argv) != 2:
    raise SystemExit('usage: python scripts/render-friction-sources.py <source-directory>')
staged = []
for source in spec['sources']:
    path = Path(sys.argv[1]) / source['sourceFile']
    if sha256(path.read_bytes()).hexdigest() != source['sourceSha256']:
        raise ValueError(f'Input digest changed: {path}')
    decoded = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path),
                                       '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'])
    data = array('f')
    data.frombytes(decoded)
    if sys.byteorder != 'little':
        data.byteswap()
    start = source['startMs'] * rate // 1000
    data = data[start:start + count]
    if len(data) != count or not all(math.isfinite(x) for x in data):
        raise ValueError(f'Invalid excerpt: {path}')

    def fade(i, duration_ms):
        return (1 - math.cos(math.pi * min(1, i / (duration_ms * rate / 1000)))) / 2

    values = [x * fade(i, spec['fadeInMs']) * fade(count - i - 1, spec['fadeOutMs'])
              for i, x in enumerate(data)]
    rms = math.sqrt(sum(x*x for x in values) / count)
    peak = max(map(abs, values))
    if peak < 1e-5:
        raise ValueError(f'Silent excerpt: {path}')
    gain = min(spec['targetRms'] / rms, spec['peakLimit'] / peak)
    pcm = array('h', (round(x * gain * 32767) for x in values))
    if sys.byteorder != 'little':
        pcm.byteswap()
    staged.append((source['id'], pcm))
    print(source['id'], 'rms', round(rms*gain, 4), 'peak', round(peak*gain, 4))
for sample_id, pcm in staged:
    with wave.open(str(root / (sample_id + '.wav')), 'wb') as out:
        out.setparams((1, 2, rate, 0, 'NONE', 'not compressed'))
        out.writeframes(pcm.tobytes())
