"""Build the dry string and material libraries from pinned source files."""
import argparse
import array
import json
from pathlib import Path
import re
import runpy
import sys
import wave

# Share the existing preview downloader, input hash checks and cosine loop editor.
common = runpy.run_path(str(Path(__file__).with_name('render-ambience.py')))
RATE = common['RATE']


def render(sound, cache, folder):
    key = sound['id']
    end = sound['startFrame'] + sound['lengthFrames'] + sound['edgeFrames']
    samples = common['read_input'](sound, cache, stop_after=end / RATE + .03)
    # Float decoding can exceed unity for transient peaks. Keep headroom until
    # final gain and quantize only once. Do not clip or limit individual attacks.
    data = array.array('f', (x * .5 for x in samples))
    clip, seam, peak = common['mix_clip'](data, sound['mode'], sound['startFrame'],
                                          sound['lengthFrames'], sound['edgeFrames'],
                                          sound.get('fadeOutFrames'))
    db = sound['gainDb']
    if not -36 <= db <= 42:
        raise ValueError('Invalid gain for ' + key)
    gain = 2 * 10 ** (db / 20)
    if not .015 <= max(map(abs, clip)) * gain <= .94:
        raise ValueError('Output level out of range for ' + key)
    def pcm(sample):
        return round(sample * gain * 32767)
    payload = array.array('h', map(pcm, clip))
    first, last = payload[0], payload[-1]
    boundary = list(map(pcm, seam))
    if (boundary and boundary != [last, first]) or (not boundary and (first or last)):
        raise ValueError('Invalid endpoints for ' + key)
    if sys.byteorder != 'little':
        payload.byteswap()
    path = folder / (key + '.wav')
    with wave.open(str(path), 'wb') as output:
        output.setparams((1, 2, RATE, len(clip), 'NONE', 'not compressed'))
        output.writeframes(payload.tobytes())
    return dict(frames=len(clip), inputPeak=round(peak * 2, 6), sourceBoundary=boundary,
                wavSha256=common['digest'](path.read_bytes()))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bank', choices=('strings', 'materials'), required=True)
    parser.add_argument('--cache', required=True, type=Path)
    parser.add_argument('--output', type=Path, help='Optional separate verification directory')
    args = parser.parse_args()
    source = common['ROOT'] / 'assets' / args.bank
    bank = json.loads((source / 'sources.json').read_text(encoding='utf-8'))
    if bank['model'] != 'aimusic-recording/1' or bank['sampleRate'] != RATE:
        raise ValueError('Unsupported recording bank')
    folder = args.output or source
    folder.mkdir(exist_ok=True, parents=True)
    args.cache.mkdir(exist_ok=True, parents=True)
    results = {}
    for sound in bank['sounds']:
        key = sound['id']
        if not re.fullmatch(r'[a-z][a-z0-9-]+', key) or key in results:
            raise ValueError('Invalid or duplicate source ID')
        results[key] = render(sound, args.cache, folder)
    (folder / 'rendered.json').write_text(json.dumps(results, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
