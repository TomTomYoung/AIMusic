"""Audition edits of L05, the high brass bell from the light set."""
from html import escape
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import wave

import numpy as np

from cue_audio import ROOT, RATE, clock, ease, fade_end, light_room, master, put, wav_bytes


def mix_room(room, *events):
    end = max(round(start * RATE) + len(note) for start, note in events)
    dry = np.zeros(end + round(.30 * RATE))
    for start, note in events:
        put(dry, start, note)
    return master(fade_end(light_room(dry, room), .025))


def variations(lead, body, slow_body, room, rising_room):
    # Apply the room to the edited stems, so deleting a note deletes its echo too.
    short_lead = fade_end(lead[:round(.025 * RATE)].copy(), .010)
    yield '短いピ', '最初の「ピ」を25ミリ秒に縮め、すぐ「コーン」へ。', mix_room(
        room, (0, short_lead), (.055, body))
    yield '小さなピ', '最初の「ピ」だけを12 dB下げ、元の間で高音へ。', mix_room(
        room, (0, lead * 10**(-12/20)), (.111, body))

    body_only = mix_room(room, (0, body))
    yield 'ピを全カット', '二音目の「コーン」から始まる。元のせり上がりを残した版。', body_only
    stable = body[round(.115 * RATE):].copy()
    stable *= ease(np.arange(len(stable)) / (.012 * RATE))
    yield '高音からすぐ鳴る', '「ピ」と二音目の上りを切り、高くなったところから鳴らす。', mix_room(room, (0, stable))
    bloom = stable * ease(np.arange(len(stable)) / (.145 * RATE))
    yield '高音がふわっと入る', '高くなったところから、145ミリ秒かけて音がふくらむ。', mix_room(room, (0, bloom))
    yield 'ひと息でキュイーン↑', '「ピ」を抜き、低い入りから245ミリ秒かけて一息でせり上がる。', mix_room(room, (0, slow_body))

    clipped = fade_end(body[:round(.215 * RATE)].copy(), .075)
    yield '短くキュイン', '「ピ」を抜き、二音目も215ミリ秒に。短い反射を残す。', mix_room(.20, (0, clipped))
    # Reverse only the reflected signal from the held bell, for a soft intake
    # without a reversed strike. Fade each edge before overlapping the main note.
    exciter = np.pad(stable[:round(.160 * RATE)], (0, round(.28 * RATE)))
    reflections = light_room(exciter, 1.0) - exciter
    pre = reflections[round(.08 * RATE):round(.28 * RATE)][::-1].copy()
    pre *= ease(clock(.2) / .18) * ease((.20 - clock(.2)) / .028)
    pre *= .31 * np.max(np.abs(body)) / np.max(np.abs(pre))
    yield '余韻を吸い込む', '逆再生した鈴の反射音が先にふくらみ、本体の「コーン」へつながる。', mix_room(
        room, (0, pre), (.17, body))
    repeat = fade_end(stable[:round(.285 * RATE)].copy(), .100)
    yield '高音が二度光る', '短い一鳴りのあと、少し離れて同じ高さの鈴がもう一度返る。', mix_room(
        room, (0, clipped), (.295, repeat * .65))
    yield '余韻だけ昇る', '「ピ」を抜いた「コーン」の後ろで、残響だけがさらに7半音昇る。', rising_room(body_only)


def audition_page(rows, source, offline):
    folder = '' if offline else './examples/se/brass-l05/'
    original = 'L05.wav' if offline else './examples/se/brass-light/L05.wav'
    css = (ROOT / 'src/bells.css').read_text()
    playback = (ROOT / 'src/bells-preview.js').read_text()
    nav = '' if offline else '<nav><a href="./brass-light.html">軽く高い10種へ</a></nav>'
    def player(title, description, href):
        label = escape(title)
        return (f'<article><div><h2>{label}</h2><p>{escape(description)}</p></div>'
                f'<audio controls preload="none" aria-label="{label}" src="{href}"></audio>'
                f'<a href="{href}" download aria-label="{label}を保存">WAVを保存</a></article>')
    content = [
        '<!doctype html><html lang="ja"><meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width,initial-scale=1">',
        '<title>L05 高く抜ける・アレンジ10種 | AIMusic</title><style>' + css + '</style>',
        '<header><strong>AIMusic</strong>' + nav + '</header><main><h1>L05 高く抜ける・アレンジ10種</h1>',
        player('原音 → 01〜10', '各音の間に0.42秒の間を置いて再生します。', folder + 'L05-compare.wav'),
        player('L05 原音', '「軽く高い10種」の5番。', original),
    ]
    for filename, title, detail in rows:
        status = '暫定採用' if filename == 'L05-02.wav' else '候補として保存'
        content.append(player(f'{title}（{status}）', detail, folder + filename))
    if not offline:
        content.append('<p><a href="./examples/brass-l05.zip" download>個別WAVと試聴ページを一括保存（ZIP）</a></p>')
    content.append('<p class="fine">元録音 <a href="' + source['source'] + '">bell.wav · UncleSigmund</a> / '
                   '<a href="' + source['license'] + '">CC BY 4.0</a>。音高・立ち上がり・余韻を編集。</p>'
                   '</main><script>' + playback + '</script></html>')
    return '\n'.join(content) + '\n'


def write_l05_edits(lead, body, slow_body, room, rising_room, credit, source):
    out = ROOT / 'examples/se/brass-l05'
    out.mkdir(parents=True, exist_ok=True)
    original = ROOT / 'examples/se/brass-light/L05.wav'
    with wave.open(str(original), 'rb') as wav:
        reference = np.frombuffer(wav.readframes(wav.getnframes()), '<i2')
    gap = np.zeros(round(.42 * RATE), dtype='<i2')
    sequence = [reference]
    rows = []
    for i, (name, detail, pcm) in enumerate(variations(lead, body, slow_body, room, rising_room), 1):
        filename = f'L05-{i:02d}.wav'
        title = f'{i:02d} {name}'
        (out / filename).write_bytes(wav_bytes(pcm, title, credit))
        rows.append((filename, title, detail))
        sequence.extend([gap, pcm])
    reel = out / 'L05-compare.wav'
    reel.write_bytes(wav_bytes(np.concatenate(sequence), 'L05 原音 → 01〜10', credit))
    (ROOT / 'brass-l05.html').write_text(audition_page(rows, source, False), encoding='utf-8')
    with ZipFile(ROOT / 'examples/brass-l05.zip', 'w') as archive:
        archive.writestr(ZipInfo('index.html'), audition_page(rows, source, True).encode(), compress_type=ZIP_DEFLATED)
        for path in [original, *(out / filename for filename, _, _ in rows), reel]:
            archive.writestr(ZipInfo(path.name), path.read_bytes(), compress_type=ZIP_DEFLATED)
