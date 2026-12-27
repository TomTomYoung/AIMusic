"""Render short audition samples and continuous loops from pinned, credited recordings."""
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
RATE = 32000


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_input(source, cache, *, stop_after=None):
    explicit = source.get('inputExtension')
    if explicit not in (None, '.flac'):
        raise ValueError('Unsupported source extension')
    suffix = explicit or Path(source['download']).suffix
    path = cache / (source['id'] + suffix)
    allowed_hashes = {source['inputSha256'], *source.get('alternateInputSha256', [])}
    limit = 20_000_000 if suffix in ('.wav', '.flac') else 5_000_000
    if not path.exists():
        with urlopen(source['download'], timeout=30) as stream:
            data = stream.read(limit + 1)
        if len(data) > limit or digest(data) not in allowed_hashes:
            raise ValueError(f'Unexpected input: {source["id"]}')
        path.write_bytes(data)
    if digest(path.read_bytes()) not in allowed_hashes:
        raise ValueError(f'Wrong input hash: {path.name}')
    mix = source.get('monoMix', 'ffmpeg-default')
    if mix not in ('ffmpeg-default', 'stereo-average'):
        raise ValueError('Unknown mono mix')
    chain = ['pan=mono|c0=0.5*c0+0.5*c1'] if mix == 'stereo-average' else []
    input_gain = source.get('inputGainDb', 0)
    if type(input_gain) not in (int, float) or not -12 <= input_gain <= 0:
        raise ValueError('Input gain out of range')
    if input_gain:
        chain.append(f'volume={input_gain}dB:precision=float')
    filters = ['-af', ','.join(chain)] if chain else []
    duration = [] if stop_after is None else ['-t', str(stop_after)]
    samples = array.array('f', subprocess.check_output([
        'ffmpeg', '-v', 'error', '-i', str(path), '-map', '0:a:0', *duration, *filters, '-ac', '1',
        '-ar', str(RATE), '-c:a', 'pcm_f32le', '-f', 'f32le', 'pipe:1']))
    if sys.byteorder != 'little':
        samples.byteswap()
    return samples


def mix_clip(samples, mode, start, length, edge, fade_out=None):
    if type(start) is not int or type(length) is not int or type(edge) is not int or not (
        0 <= start and 1 < edge < length // 2 and length <= RATE * 12
    ):
        raise ValueError('Invalid clip window')
    stop = start + length + (edge if mode == 'loop' else 0)
    if stop > len(samples):
        raise ValueError('Clip exceeds recording')
    raw = samples[start:stop]
    peak = max(map(abs, raw))
    if peak >= 1:
        raise ValueError('Reject full-scale recording windows')
    if mode == 'loop':
        # Blend the recording tail into its head, then use the actual next sample
        # from the head at the wrap. For j=0 and j=edge-1 the weights hit 0 and 1.
        clip = list(raw[edge:length])
        for j in range(edge):
            w = .5 - .5 * math.cos(math.pi * j / (edge - 1))
            clip.append(raw[length+j] * (1-w) + raw[j] * w)
        return clip, raw[edge-1:edge+1], peak
    if mode != 'once':
        raise ValueError('Unknown playback mode')
    clip = list(raw)
    for j in range(edge):
        w = .5 - .5 * math.cos(math.pi * j / (edge - 1))
        clip[j] *= w
    end_edge = edge if fade_out is None else fade_out
    if type(end_edge) is not int or not 1 < end_edge <= length - edge:
        raise ValueError('Invalid fade-out')
    for j in range(end_edge):
        clip[-1-j] *= .5 - .5 * math.cos(math.pi * j / (end_edge - 1))
    return clip, [], peak


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bank', choices=('ambience', 'footsteps', 'props', 'impact', 'instruments', 'movement', 'equipment', 'birds', 'boats', 'kitchen', 'workshop', 'steelhall', 'stormdrain', 'cabinweather', 'tavern', 'taikoperformance', 'underwaterstones', 'tibetanchime', 'tubularlayers', 'bandage', 'woodpercussion', 'claves', 'balafon', 'rattlewaves', 'pipepedal', 'citharalyre', 'caveentrance', 'epianoreeds', 'organstops', 'groundhandling', 'pastabass', 'vegetation', 'electriccomparisons', 'steelstrings', 'mustel', 'feltupright', 'steelfolk', 'basspick', 'nylonguitar', 'harpcolor', 'lakeice', 'didgeridoo', 'tenorsax', 'scrapedperc', 'parkbirds', 'psaltery', 'harmonicareed', 'fieldmotors', 'surfacewaters', 'parkmammals', 'amphibians', 'wintergrounds', 'dantranh', 'whistlecalls', 'recorderfamily', 'ocarina', 'tambroll', 'framedrum', 'kalimba', 'vibraphone', 'harpsistops', 'upright', 'brushcymbals', 'hihats', 'brushes', 'whales', 'thermal', 'geology', 'parklands', 'musicbox', 'bubbles', 'elastic', 'industrial', 'masonry', 'citybeds', 'buckets', 'handtouch', 'wetland', 'roomtones', 'breathing', 'handperc', 'submerged', 'kit', 'fire-care', 'lifts', 'mechanisms', 'creatures', 'vehicles', 'insects', 'foley', 'fauna', 'wheels', 'orchestra'), default='ambience')
    parser.add_argument('--cache', type=Path, required=True)
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    folder = ROOT / 'assets' / args.bank
    bank = json.loads((folder / 'sources.json').read_text())
    if bank['model'] != 'aimusic-ambience/1' or bank['sampleRate'] != RATE:
        raise ValueError('Unknown ambience recipe')
    manifest = folder / 'rendered.json'
    rendered = {}
    for source in bank['sounds']:
        key = source['id']
        if not re.fullmatch(r'[a-z][a-z0-9-]+', key) or key in rendered:
            raise ValueError('Invalid or duplicate ID')
        samples = read_input(source, args.cache)
        clip, seam, input_peak = mix_clip(samples, source['mode'], source['startFrame'],
                                         source['lengthFrames'], source['edgeFrames'], source.get('fadeOutFrames'))
        db = source['gainDb']
        if not isinstance(db, (int, float)) or not -36 <= db <= (42 if args.bank == 'instruments' else 25):
            raise ValueError('Gain out of range')
        gain = 10 ** (db/20)
        if max(map(abs, clip)) * gain > .94:
            raise ValueError('Clipping margin exceeded')
        def pcm(x):
            return round(x * gain * 32767)
        payload = array.array('h', map(pcm, clip))
        if seam and (payload[-1] != pcm(seam[0]) or payload[0] != pcm(seam[1])):
            raise RuntimeError('Loop endpoints are not adjacent source samples')
        first, last = payload[0], payload[-1]
        if sys.byteorder != 'little':
            payload.byteswap()
        path = folder / (key + '.wav')
        with wave.open(str(path), 'wb') as f:
            f.setparams((1, 2, RATE, len(clip), 'NONE', 'not compressed'))
            f.writeframes(payload.tobytes())
        rendered[key] = {'frames': len(clip), 'inputPeak': round(input_peak, 6),
                         'firstSample': first, 'lastSample': last,
                         'sourceBoundary': list(map(pcm, seam)),
                         'wavSha256': digest(path.read_bytes())}
    manifest.write_text(json.dumps(rendered, indent=2) + '\n')


if __name__ == '__main__':
    main()
