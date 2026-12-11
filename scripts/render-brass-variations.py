"""Render ten versions of M01 and package the audition. Requires NumPy and SciPy."""
from dataclasses import dataclass, replace
from html import escape
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import json
import wave

import numpy as np
from scipy import signal

from brass_l05_edits import write_l05_edits
from cue_audio import ROOT, SOURCE, RATE, clock, ease, put, fade_end, light_room, metal_source, metal_note, master, wav_bytes

OUT = ROOT / 'examples/se/brass-variations'
ORIGINAL = ROOT / 'examples/se/cue-collection/m01-brass.wav'
SOURCE_RECORD = next(r for r in json.loads((SOURCE/'sources.json').read_text()) if r['key']=='brass')


@dataclass(frozen=True)
class Variation:
    name: str
    detail: str
    lead_length: float = .090
    start: float = .111
    lead_hz: float = 1480*.64
    top_hz: float = 1480
    length: float = .53+.54*.52
    start_ratio: float = .78
    glide: float = .102
    hold: float = 0
    attack: float = .016
    offset: float = .006
    colour_hz: float = 0
    interval_cents: float = 0
    room: float = .35
    hall: bool = False


VERSIONS = [
    Variation('すぐ跳ねる', '「ピ」を45 msに詰め、55 msでもう「コーン」に入る。',lead_length=.045,start=.055),
    Variation('間を置く', '最初の「ピ」の後を130 ms空け、高音を独立させる。',start=.220),
    Variation('ひと息でせり上がる', '「ピ」の高さから220 msかけて切れ目なく上がる。',lead_length=.115,start=.085,start_ratio=.64,glide=.220),
    Variation('一拍ためて跳ねる', '二音目の低い入りを90 ms保ち、次の27 msで上に跳ねる。',start_ratio=.69,hold=.090,glide=.027),
    Variation('高く抜ける', '最初の高さは原音どおり。後ろだけ約5半音上げて1,976 Hzに抜ける。',top_hz=1976),
    Variation('低く丸く響く', '二音をまとめて約4半音下げ、高い倍音を和らげる。',lead_hz=751,top_hz=1175,colour_hz=2400),
    Variation('柔らかく立つ', '鈴を叩いた直後を飛ばし、二音目を68 msでふくらませる。',offset=.054,attack=.068),
    Variation('うなりが残る', '同じ鈴の高音を7セントずらして重ね、余韻を細かく揺らす。',interval_cents=7,length=1.02),
    Variation('短く止める', '二音目を260 msで収め、部屋の反射を足さずに止める。',length=.26,room=0),
    Variation('遠くまで響く', '二音の音程と間は原音どおり。高音が消えた後に長い反射が残る。',hall=True),
]


def hall_return(dry):
    time=clock(1.45)
    noise=np.random.default_rng(417).standard_normal(len(time))
    field=signal.sosfilt(signal.butter(2,3300,fs=RATE,output='sos'),noise)
    field*=ease((time-.032)/.070)*np.exp(-np.maximum(0,time-.032)/.25)
    field=fade_end(field,.09)
    field/=np.linalg.norm(field)
    wet=signal.fftconvolve(dry,field)
    wet[:len(dry)]+=light_room(dry,.30)
    return fade_end(wet,.12)


UP_TWO = 2**(2/12)


def lighter_attack(note):
    # A first-order shelf attenuates the thick lower modes more during the attack.
    # Apply to each note separately so gaps, glides and subsequent room tails survive.
    t=np.arange(len(note))/RATE
    alpha=1-np.exp(-2*np.pi*1450/RATE)
    low=signal.lfilter([alpha],[1,alpha-1],note)
    cut_db=2.8+2.4*np.exp(-t/.09)
    return (note+(10**(-cut_db/20)-1)*low)*(1-.14*np.exp(-t/.045))


def note_parts(version, *, light=False):
    if light:
        version=replace(version,lead_hz=version.lead_hz*UP_TWO,top_hz=version.top_hz*UP_TWO)

    m=SOURCE_RECORD
    pitch_ratio=2**(version.interval_cents/1200)
    source=metal_source(m,version.top_hz*pitch_ratio)
    def voice(length,hz,short,**kwargs):
        return metal_note(source,m['anchorHz'],m['decay'],length,hz,short,**kwargs)
    lead=voice(version.lead_length,version.lead_hz,True,source_offset=version.offset)
    def upper(hz):
        return voice(version.length,hz,False,attack=version.attack,source_offset=version.offset,
                     start_ratio=version.start_ratio,glide=version.glide,hold=version.hold)
    body=upper(version.top_hz)
    if version.interval_cents:
        body=.57*body+.43*upper(version.top_hz*pitch_ratio)
    if light:
        lead=lighter_attack(lead)
        body=lighter_attack(body)
    return lead,body


def render(version, *, light=False):
    lead,body=note_parts(version,light=light)
    dry=clock(version.start+version.length+(.30 if version.room else .015))*0
    put(dry,0,lead)
    put(dry,version.start,body)
    if version.colour_hz:
        dry=signal.sosfilt(signal.butter(2,version.colour_hz,fs=RATE,output='sos'),dry)
    if version.hall:
        return master(hall_return(dry))
    return master(fade_end(light_room(dry,version.room),.025))


def read_pcm(path):
    with wave.open(str(path),'rb') as w:
        assert w.getparams()[:3]==(1,2,RATE)
        return np.frombuffer(w.readframes(w.getnframes()),'<i2')


def make_page(rows, reel, offline=False):
    folder='' if offline else './examples/se/brass-variations/'
    original='M01.wav' if offline else './examples/se/cue-collection/m01-brass.wav'
    css=(ROOT/'src/bells.css').read_text()
    js=(ROOT/'src/bells-preview.js').read_text()
    nav='' if offline else '<nav><a href="./brass-light.html">軽く高い版</a>　<a href="./cue-collection.html">金属・テレビ音の試聴室</a></nav>'
    def player(label,filename):
        audio=f'<audio controls preload="none" aria-label="{escape(label)}" src="{filename}"></audio>'
        if offline: return audio
        return audio+f'<a download href="{filename}" aria-label="{escape(label)}を保存">WAVを保存</a>'
    blocks=['<!doctype html><html lang="ja"><head><meta charset="utf-8">',
            '<meta name="viewport" content="width=device-width,initial-scale=1">',
            '<title>M01 真鍮の鈴のピコーン↑ | AIMusic</title>',f'<style>{css}</style></head><body>',
            '<header><strong>AIMusic</strong>'+nav+'</header><main><h1>真鍮の鈴のピコーン↑</h1>',
            '<section class="sequence"><div><h2>原音 → B01〜B10</h2></div>'+player('原音と10種の連続試聴',folder+reel)+'</section>',
            '<article><div><h2>M01 原音</h2><p>真鍮の鈴。比較の基準。</p></div>'+player('M01 原音',original)+'</article>']
    for code,v,file,at in rows:
        label=code+' '+v.name
        blocks.append('<article><div><h2>'+escape(label)+'</h2><p>'+escape(v.detail)+f'</p><p class="fine">連続WAV {at:.1f}秒から</p></div>'+player(label,folder+file)+'</article>')
    if offline: blocks.append('<p>原音と各案のWAVは、このHTMLと同じフォルダーにあります。</p>')
    blocks.extend(['<p class="fine">元録音 <a href="'+SOURCE_RECORD['source']+'">bell.wav · UncleSigmund</a> / <a href="'+SOURCE_RECORD['license']+'">CC BY 4.0</a>。音程・音の立ち上がり・余韻を編集。</p>',
                   '</main><script>'+js+'</script></body></html>'])
    return '\n'.join(blocks)+'\n'


def rising_room(reference):
    # Feed only the sustained high bell to the late field. Keep the original track
    # at unity, including its attack, pitch curve and early reflections.
    base=reference.astype(np.float64)/32768
    send=base[round(.225*RATE):round(.625*RATE)].copy()
    t=np.arange(len(send))/RATE
    send*=ease(t/.055)*ease((.4-t)/.14)
    send=signal.sosfilt(signal.butter(3,[880,6400],fs=RATE,btype='bandpass',output='sos'),send)

    ir_time=clock(2.15)
    noise=np.random.default_rng(831).standard_normal(len(ir_time))
    impulse=signal.sosfilt(signal.butter(2,5200,fs=RATE,output='sos'),noise)
    impulse*=ease(ir_time/.044)*np.exp(-ir_time/.64)
    field=signal.fftconvolve(send,impulse/np.linalg.norm(impulse))

    # Sweep the read speed continuously up a perfect fifth on the wet return only.
    t=clock(1.37)
    semitones=7*ease((t-.10)/.92)
    position=np.cumsum(2**(semitones/12))-1
    wet=np.interp(position,np.arange(len(field)),field,right=0)
    # Smooth local energy variation in the diffuse field while leaving its fine
    # metallic beating intact. Give the echo a single bloom and a fading endpoint.
    energy=signal.fftconvolve(wet**2,np.ones(round(.085*RATE))/round(.085*RATE),mode='same')
    texture=wet/np.sqrt(np.maximum(energy,.000035))
    wet=texture*.109*ease(t/.205)*np.exp(-np.maximum(t-.205,0)/.48)*ease((1.37-t)/.22)
    start=round(.43*RATE)
    result=np.zeros(max(len(base),start+len(wet)))
    result[:len(base)]=base
    result[start:start+len(wet)]+=wet
    if np.max(np.abs(result))>=1:
        raise ValueError('Rising reverb exceeds PCM headroom')
    return np.rint(result*32768).astype('<i2')


def light_edition(credit):
    out=ROOT/'examples/se/brass-light'
    out.mkdir(parents=True,exist_ok=True)
    original=read_pcm(ORIGINAL)
    reference=render(Variation('基本',''),light=True)
    # The published M01 includes additional trailing silence. Match it in the A/B.
    reference=np.pad(reference,(0,len(original)-len(reference)))
    gap=np.zeros(round(.38*RATE),dtype='<i2')
    assets={}
    def add(filename,pcm,title):
        data=wav_bytes(pcm,title,credit)
        (out/filename).write_bytes(data)
        assets[filename]=data

    add('M01-light.wav',reference,'M01 真鍮の鈴・軽く高い版')
    add('M01-before-after.wav',np.concatenate([original,gap,reference]),'M01 変更前 → 変更後')
    rising=rising_room(reference)
    add('M01-rising-room.wav',rising,'M01 軽い真鍮・上昇する残響')
    add('M01-room-compare.wav',np.concatenate([reference,gap,rising]),'M01 軽い真鍮 → 上昇する残響')
    sections=[]
    rows=[]
    for i,version in enumerate(VERSIONS,1):
        code=f'L{i:02d}'
        pcm=render(version,light=True)
        filename=code+'.wav'
        add(filename,pcm,code+' '+version.name)
        if sections: sections.append(gap)
        sections.append(pcm)
        rows.append((code+' '+version.name,filename))
    add('L01-L10.wav',np.concatenate(sections),'真鍮の鈴・軽く高い10種')
    players=[('M01 残響が昇る版','M01-rising-room.wav'),('残響の比較　前回 → 今回','M01-room-compare.wav'),
             ('M01 軽く高い版','M01-light.wav'),('M01 変更前 → 変更後','M01-before-after.wav'),
             ('L01〜L10 連続試聴','L01-L10.wav'),*rows]
    def page(offline):
        folder='' if offline else './examples/se/brass-light/'
        nav='' if offline else '<nav><a href="./brass-l05.html">L05のアレンジ10種</a>　<a href="./brass-pikoon.html">元の10種</a></nav>'
        css=(ROOT/'src/bells.css').read_text()
        js=(ROOT/'src/bells-preview.js').read_text()
        lines=['<!doctype html><html lang="ja"><head><meta charset="utf-8">',
               '<meta name="viewport" content="width=device-width,initial-scale=1">',
               '<title>軽く高い真鍮のピコーン↑ | AIMusic</title><style>'+css+'</style></head>',
               '<body><header><strong>AIMusic</strong>'+nav+'</header><main><h1>軽く高い真鍮のピコーン↑</h1>',
               '<p>M01と前回のB01〜B10をそれぞれ2半音高くし、鳴り始めの低い成分を抑えました。L番号は前回のB番号に対応します。</p>']
        for label,filename in players:
            url=folder+filename
            link='' if offline else '<a download href="'+url+'" aria-label="'+escape(label)+'を保存">WAVを保存</a>'
            lines.append('<article><h2>'+escape(label)+'</h2><audio controls preload="none" src="'+url+'" aria-label="'+escape(label)+'"></audio>'+link+'</article>')
        if offline: lines.append('<p>各WAVはこのHTMLと同じフォルダーにあります。</p>')
        lines.append('<p class="fine">元録音 <a href="'+SOURCE_RECORD['source']+'">bell.wav · UncleSigmund</a> / <a href="'+SOURCE_RECORD['license']+'">CC BY 4.0</a>。音高・音の立ち上がり・余韻を編集。</p>')
        return '\n'.join([*lines,'</main><script>'+js+'</script></body></html>'])+'\n'
    (ROOT/'brass-light.html').write_text(page(False),encoding='utf-8')
    with ZipFile(ROOT/'examples/brass-light.zip','w') as archive:
        for name,data in {'index.html':page(True).encode(),**assets}.items():
            archive.writestr(ZipInfo(name),data,compress_type=ZIP_DEFLATED)


def main():
    OUT.mkdir(parents=True,exist_ok=True)
    credit='Derived from '+SOURCE_RECORD['title']+' by '+SOURCE_RECORD['author']+' · '+SOURCE_RECORD['source']+' · '+SOURCE_RECORD['license']+'. Excerpt, pitch contour, envelope, modal sustain and reflections edited.'
    light_edition(credit)
    l05=VERSIONS[4]
    lead,body=note_parts(l05,light=True)
    _,slow_body=note_parts(replace(l05,start_ratio=.59,glide=.245,attack=.032),light=True)
    write_l05_edits(lead,body,slow_body,l05.room,rising_room,credit,SOURCE_RECORD)
    rows=[]
    sequence=[read_pcm(ORIGINAL)]
    gap=np.zeros(round(.38*RATE),dtype='<i2')
    position=len(sequence[0])
    for index,version in enumerate(VERSIONS,1):
        code=f'B{index:02d}'
        pcm=render(version)
        file=f'{code}.wav'
        (OUT/file).write_bytes(wav_bytes(pcm,code+' '+version.name,credit))
        rows.append((code,version,file,(position+len(gap))/RATE))
        sequence.extend((gap,pcm))
        position+=len(gap)+len(pcm)
    reel='M01-B01-B10.wav'
    (OUT/reel).write_bytes(wav_bytes(np.concatenate(sequence),'M01 + B01–B10',credit))
    (ROOT/'brass-pikoon.html').write_text(make_page(rows,reel),encoding='utf-8')
    members={'index.html':make_page(rows,reel,True).encode(),'M01.wav':ORIGINAL.read_bytes()}
    for file in [r[2] for r in rows]+[reel]:
        members[file]=(OUT/file).read_bytes()
    with ZipFile(ROOT/'examples/brass-pikoon-10.zip','w') as archive:
        for file,data in members.items():
            archive.writestr(ZipInfo(file),data,compress_type=ZIP_DEFLATED)


if __name__=='__main__':
    main()
