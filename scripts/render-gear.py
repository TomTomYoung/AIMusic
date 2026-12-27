"""Rebuild exploration sound sources from CC0 releases using FFmpeg and py7zr."""
import argparse
import array
import io
import json
from pathlib import Path
import re
import runpy
import subprocess
import sys
from urllib.request import urlopen
import wave
import zipfile

common = runpy.run_path(str(Path(__file__).with_name('render-ambience.py')))
digest = common['digest']
folder = common['ROOT'] / 'assets' / 'gear'
rate = common['RATE']


def inputs(filename, package, members, cache):
    if Path(filename).name != filename or not re.fullmatch(r'[\w.-]+', filename):
        raise ValueError('Bad package filename')
    path = cache / filename
    if not path.exists():
        with urlopen(package['download'], timeout=90) as stream:
            content = stream.read(6000001)
        if len(content) > 6000000 or digest(content) != package['downloadSha256']:
            raise ValueError('Unexpected download for ' + filename)
        path.write_bytes(content)
    if digest(path.read_bytes()) != package['downloadSha256']:
        raise ValueError('Unexpected file for ' + filename)
    if path.suffix == '.zip':
        with zipfile.ZipFile(path) as z:
            return {key: z.read(key) for key in members}
    if path.suffix == '.7z':
        from py7zr import SevenZipFile
        from py7zr.io import BytesIOFactory
        factory = BytesIOFactory(6000000)
        with SevenZipFile(path) as z:
            z.extract(targets=members, factory=factory)
        return {key: factory.get(key).read() for key in members}
    if members != [None]:
        raise ValueError('Unexpected input package')
    return {None: path.read_bytes()}


def render(sound, data):
    if digest(data) != sound['inputSha256']:
        raise ValueError('Wrong audio for ' + sound['id'])
    # Decoding Vorbis from a non-seekable pipe can change encoder padding.
    # Use a seekable temporary input even for individual archive members.
    from tempfile import TemporaryDirectory
    with TemporaryDirectory() as tmp:
        src = Path(tmp) / 'sound'
        src.write_bytes(data)
        raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(src), '-map', '0:a:0',
                                       '-ac', '1', '-ar', str(rate), '-f', 'f32le', 'pipe:1'])
    samples = array.array('f', raw)
    if sys.byteorder != 'little':
        samples.byteswap()
    # Keep floating-point headroom before applying the final gain.
    clip, _, _ = common['mix_clip']([x*.5 for x in samples], 'once', sound['startFrame'],
                                    sound['lengthFrames'], sound['edgeFrames'], sound['fadeOutFrames'])
    gain = 2 * 10**(sound['gainDb']/20)
    if not .03 < max(map(abs, clip))*gain < .90 or clip[0] or clip[-1]:
        raise ValueError('Bad level or edges for ' + sound['id'])
    pcm = array.array('h', (round(x*gain*32767) for x in clip))
    if sys.byteorder != 'little':
        pcm.byteswap()
    result = io.BytesIO()
    with wave.open(result, 'wb') as f:
        f.setparams((1, 2, rate, len(clip), 'NONE', 'not compressed'))
        f.writeframes(pcm.tobytes())
    return result.getvalue()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', required=True, type=Path)
    parser.add_argument('--output', default=folder, type=Path)
    args = parser.parse_args()
    args.cache.mkdir(exist_ok=True, parents=True)
    args.output.mkdir(exist_ok=True, parents=True)
    bank = json.loads((folder/'sources.json').read_text(encoding='utf-8'))
    if bank['model'] != 'aimusic-gear/1' or bank['sampleRate'] != rate:
        raise ValueError('Unknown gear bank')
    rendered = {}
    for filename, package in bank['packages'].items():
        sounds = [s for s in bank['sounds'] if s['package'] == filename]
        data = inputs(filename, package, [s['member'] for s in sounds], args.cache)
        for sound in sounds:
            key = sound['id']
            if not re.fullmatch('[a-z][a-z0-9-]+', key) or key in rendered:
                raise ValueError('Invalid or duplicate source')
            result = render(sound, data[sound['member']])
            rendered[key] = digest(result)
            (args.output/(key+'.wav')).write_bytes(result)
    if len(rendered) != len(bank['sounds']):
        raise ValueError('Missing source package')
    (args.output/'rendered.json').write_text(json.dumps(rendered, indent=2)+'\n', encoding='utf-8')


if __name__ == '__main__':
    main()
