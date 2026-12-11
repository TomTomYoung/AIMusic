"""Render credited public percussion samples with matching onset peak, not total RMS."""
import argparse
import array
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import sys
from urllib.request import urlopen
import wave

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / 'assets/percussion'
RATE = 32000


def sha(data):
    return hashlib.sha256(data).hexdigest()


def load(source, cache):
    suffix = Path(source['url']).suffix
    path = cache / (source['id'] + suffix)
    if not path.exists():
        with urlopen(source['url'], timeout=30) as stream:
            data = stream.read(20_000_001)
        if len(data) > 20_000_000 or sha(data) != source['inputSha256']:
            raise ValueError(f'Unexpected source data for {source["id"]}')
        path.write_bytes(data)
    if sha(path.read_bytes()) != source['inputSha256']:
        raise ValueError(f'Unexpected source hash for {path}')
    data = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(path),
                                    '-ac', '1', '-ar', str(RATE),
                                    '-c:a', 'pcm_s16le', '-f', 's16le', 'pipe:1'])
    samples = array.array('h', data)
    if sys.byteorder != 'little':
        samples.byteswap()
    return samples


def render(source, samples, target):
    start = source['startFrame']
    end = source['endFrame'] if source['endFrame'] is not None else len(samples)
    onset = source['onsetFrame']
    window = source['onsetWindowFrames']
    fade = source['fadeOutFrames']
    if not 0 <= start <= onset < onset + window <= end - fade <= end <= len(samples) or fade == 1:
        raise ValueError('Invalid source windows')
    onset_peak = max(map(abs, samples[onset:onset + window]))
    if not onset_peak:
        raise ValueError('Onset window is silent')
    gain = target / onset_peak
    out = array.array('h')
    for i in range(start, end):
        weight = (.5 - .5 * math.cos(math.pi * (end - 1 - i) / (fade - 1))
                  if fade and i >= end - fade else 1)
        value = round(samples[i] * gain * weight)
        if not -32768 <= value <= 32767:
            raise ValueError('Clipping after onset gain')
        out.append(value)
    return out, onset_peak, gain


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, required=True)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    bank = json.loads((DIR / 'sources.json').read_text())
    if bank['model'] != 'aimusic-percussion/1':
        raise ValueError('Unknown percussion model')
    outputs = {}
    for source in bank['sources']:
        key = source['id']
        if not re.fullmatch(r'[a-z][a-z0-9-]+', key) or key in outputs:
            raise ValueError('Invalid or repeated source ID')
        samples = load(source, args.cache)
        out, onset_peak, gain = render(source, samples, bank['targetOnsetPeak'])
        path = DIR / f'{key}.wav'
        if sys.byteorder != 'little':
            out.byteswap()
        with wave.open(str(path), 'wb') as wav:
            wav.setparams((1, 2, RATE, len(out), 'NONE', 'not compressed'))
            wav.writeframes(out.tobytes())
        outputs[key] = {'frames': len(out), 'onsetPeakBefore': onset_peak,
                        'gain': gain, 'wavSha256': sha(path.read_bytes())}
    (DIR / 'rendered.json').write_text(json.dumps(
        {'sampleRate': RATE, 'files': outputs}, indent=2) + '\n')


if __name__ == '__main__':
    main()
