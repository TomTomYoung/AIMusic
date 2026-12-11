"""Rebuild the audition WAVs, HTML and offline ZIP. Requires NumPy and SciPy."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import base64
import html
import io
import json
import struct
import wave

import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/metal-sources'
OUT = ROOT / 'examples/se/cue-collection'
RATE = 32000
TAU = 2*np.pi
TV = [
    ('correct', '正解のピンポーン', '短いピンから、一段高いポーンへ。'),
    ('buzzer', '不正解のブブー', '低いブザーが短く、長く、二度うなる。'),
    ('doorbell', '呼び鈴のピンポーン', '間を置いて低いポーンに着地する二音。'),
    ('lock-in', '早押しのピンッ', '押した瞬間に立つ、短く鋭い電子音。'),
    ('clock', '残り時間のピッ・ピッ・ピー', '等間隔の刻みから、最後の長音へ。'),
    ('time-up', '時間切れのワワワーン', '二つの音程が揺れながら下がる終了音。'),
    ('reveal', '答えオープンのパララン', '明るい細かな粒が上がって答えが開く。'),
    ('roulette', '抽選のルーレット', '回転の刻みがだんだん遅くなり、ひとつで止まる。'),
    ('result', '結果発表のジャジャン', '短い予告の和音から、厚い決めの和音へ。'),
    ('caption', 'テロップのポヨン', '音程が行き過ぎて戻る、弾む字幕の合図。'),
]


def clock(seconds):
    return np.arange(round(seconds*RATE)) / RATE


def ease(value):
    x=np.clip(value,0,1)
    return x*x*(3-2*x)


def put(mix, when, note):
    start=round(when*RATE)
    assert start+len(note)<=len(mix)
    mix[start:start+len(note)]+=note


def fade_end(x, seconds):
    n=min(len(x), round(seconds*RATE))
    x[-n:]*=ease(np.linspace(1,0,n))
    return x


def light_room(dry, depth):
    # Short, irregular early reflections, followed by a damped, diffuse tail.
    late=signal.sosfilt(signal.butter(2,4200,fs=RATE,output='sos'),dry)
    out=dry.copy()
    for ms,weight in ((29,.47),(43,.38),(61,-.33),(83,.24),(108,.18),(139,-.13),(177,.10),(223,.07),(281,-.05)):
        shift=round(RATE*ms/1000)
        out[shift:]+=depth*weight*late[:-shift]
    return out


def metal(m):
    with wave.open(str(SOURCE/(m['key']+'.wav')),'rb') as w:
        assert w.getparams()[:3]==(1,2,RATE)
        sample=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768
    anchor=m['anchorHz']
    sample=signal.sosfilt(signal.butter(2,100,fs=RATE,btype='highpass',output='sos'),sample)
    # Antialias the recording for the highest playback rate used in this cue.
    max_step=max(1,m['upperHz']/anchor)
    sample=signal.sosfilt(signal.butter(6,14200/max_step,fs=RATE,output='sos'),sample)
    sample/=max(1e-9,np.max(np.abs(sample)))

    # Extend the actual resonances once the short recording runs out. Preserve their
    # relative frequencies and strengths, including close beating pairs when resolved.
    nfft=16384
    window=sample[round(.009*RATE):round(.113*RATE)]
    spectrum=abs(np.fft.rfft(window*np.hanning(len(window)),nfft))
    bins,_=signal.find_peaks(spectrum,distance=7)
    bins=bins[(bins*RATE/nfft>max(105,anchor*.16))&(bins*RATE/nfft<13900)]
    bins=sorted(bins,key=lambda i:-spectrum[i])[:12]
    modes=[(i*RATE/nfft/anchor,spectrum[i]/spectrum[bins[0]]) for i in bins]
    decay=m['decay']
    dry=clock(1.0+decay*.86)*0
    for when,length,target,short in [(0,.090,m['upperHz']*.64,True),(.111,.53+decay*.52,m['upperHz'],False)]:
        t=clock(length)
        freq=target*(.93 if short else .78)**(1-ease(t/(.025 if short else .102)))
        cycles=np.cumsum(freq)/RATE
        pos=round(.006*RATE)+cycles/anchor*RATE
        recorded=np.interp(pos,np.arange(len(sample)),sample,right=0)
        recorded*=ease((len(sample)-pos)/(.014*RATE))
        ringing=np.zeros_like(t)
        for j,(ratio,weight) in enumerate(modes):
            if target*ratio >= RATE*.45: continue
            tau=decay/(.77+.22*ratio)
            ringing+=weight*np.sin(TAU*cycles*ratio+.72*j)*np.exp(-t/tau)
        ringing/=np.sqrt(sum(w*w for _,w in modes))
        guide=.17*np.sin(TAU*cycles)*np.exp(-t/.46)
        note=.83*recorded+ringing*(.47+.40*ease(t/.115))+guide
        env=ease(t/(.009 if short else .016))*ease((length-t)/(.025 if short else .135))
        put(dry,when,note*env*(.62 if short else 1.0))
    return fade_end(light_room(dry,.35),.048)


def tone(length,freq,shape='round',end=None,attack=.005,release=.035,decay=None):
    t=clock(length)
    f=np.full(len(t),freq) if end is None else freq*(end/freq)**ease(t/length)
    p=TAU*np.cumsum(f)/RATE
    if shape=='round': x=np.sin(p)+.12*np.sin(2*p)
    elif shape=='chime': x=np.sin(p+.58*np.exp(-t/.09)*np.sin(2.38*p))+.25*np.sin(2.72*p)*np.exp(-t/.19)
    elif shape=='reed': x=np.sin(p)+.40*np.sin(3*p)+.24*np.sin(5*p)+.12*np.sin(7*p)
    elif shape=='buzz': x=np.tanh(2.3*(np.sin(p)+.45*np.sin(2*p)+.25*np.sin(3*p)))*(.81+.19*np.cos(TAU*32*t))
    elif shape=='hollow': x=np.sin(p)+.34*np.sin(2*p)+.09*np.sin(4*p)
    elif shape=='pluck': x=np.sin(p)+.4*np.sin(2*p)*np.exp(-t/.06)+.2*np.sin(4*p)*np.exp(-t/.04)
    else: raise ValueError(shape)
    env=ease(t/attack)*ease((length-t)/release)
    if decay: env*=np.exp(-t/decay)
    return x*env


def television(key):
    mix=clock(2.55)*0
    def add(at,dur,freq,shape='round',gain=1.,**opts):
        put(mix,at,gain*tone(dur,freq,shape,**opts))
    if key=='correct':
        add(0,.185,831,'chime',decay=.21);add(.175,.62,1245,'chime',decay=.37)
    elif key=='buzzer':
        add(0,.16,155,'buzz',end=140);add(.227,.51,143,'buzz',end=119,release=.08)
    elif key=='doorbell':
        add(0,.57,740,'hollow',decay=.27);add(.395,.76,587,'hollow',decay=.40)
    elif key=='lock-in':
        add(0,.053,1050,'reed',.64,end=1710);add(.030,.19,1760,'round',decay=.071)
    elif key=='clock':
        for i in range(3): add(i*.43,.082,820,'round',.79,release=.012)
        add(1.29,.49,1230,'round',release=.045)
    elif key=='time-up':
        t=clock(.96);f=(580-245*ease(t/.86))*(1+.075*np.sin(TAU*5.5*t))
        p=TAU*np.cumsum(f)/RATE
        put(mix,0,(np.sin(p)+.38*np.sin(p*1.46)+.24*np.sin(3*p))*ease(t/.022)*ease((.96-t)/.15))
    elif key=='reveal':
        for i,f in enumerate([587,740,880,1109,1397]):
            add(i*.052,.20 if i<4 else .41,f,'pluck',.8,decay=.17)
    elif key=='roulette':
        at=0.
        for i in range(12):
            add(at,.044,[659,880,784,988][i%4],'pluck',.68,decay=.032,release=.012)
            at+=.036+.0014*i*i
        add(at,.47,1047,'chime',decay=.26)
    elif key=='result':
        for f in [294,440,554]: add(0,.138,f,'reed',.35)
        for f in [392,494,587,784]: add(.199,.51,f,'reed',.35,release=.15,decay=.55)
    elif key=='caption':
        t=clock(.55);freq=515+510*np.exp(-t/.115)*np.cos(TAU*6.3*t)
        p=TAU*np.cumsum(freq)/RATE
        put(mix,0,(np.sin(p)+.26*np.sin(2*p))*np.exp(-t/.15)*ease(t/.008)*ease((.55-t)/.065))
    else: raise ValueError(key)
    last=np.flatnonzero(abs(mix)>1e-8)[-1]
    return fade_end(light_room(mix,.12)[:last+round(.18*RATE)],.037)


def master(x):
    # Match an active 100 ms window across the set; preserve the relative note levels.
    energy=signal.fftconvolve(x*x,np.ones(round(.1*RATE))/round(.1*RATE),mode='valid')
    gain=min(.215/np.sqrt(max(energy)),.82/np.max(abs(x)))
    return np.asarray(np.rint(np.clip(x*gain,-1,1)*32767),dtype='<i2')


def riff_chunk(tag, payload):
    return tag+struct.pack('<I',len(payload))+payload+(b'\0' if len(payload)%2 else b'')


def wav_bytes(pcm, title, credit):
    body=io.BytesIO()
    with wave.open(body,'wb') as w:
        w.setparams((1,2,RATE,0,'NONE','not compressed'));w.writeframes(pcm.tobytes())
    data=body.getvalue()
    info=b'INFO'+riff_chunk(b'INAM',title.encode()+b'\0')+riff_chunk(b'ICMT',credit.encode()+b'\0')
    data=data[8:]+riff_chunk(b'LIST',info)
    return b'RIFF'+struct.pack('<I',len(data))+data


def render_all():
    OUT.mkdir(parents=True,exist_ok=True)
    materials=json.loads((SOURCE/'sources.json').read_text())
    groups=[]
    credits=['# 金属のピコーンとテレビ風電子音の出典','',
             '金属編はFreesoundの各録音の高品質プレビューから一度の発音を切り出し、音高と輪郭を編集。実録の成分を伸ばし、短い電子音と残響を加えました。秒は取得したプレビュー内での位置です。電子音編は10本ともAIMusicで新規に合成しました。','']
    for prefix,group_name,records in [('M','金属のピコーン↑',materials),('E','テレビ風の電子音',TV)]:
        rows=[];samples=[];at=0;attributions=[]
        for idx,record in enumerate(records,1):
            code=f'{prefix}{idx:02d}'
            if prefix=='M':
                key=record['key'];name=record['name']
                audio=metal(record)
                license=record['license']
                label='CC0 1.0' if 'publicdomain' in license else 'CC BY '+license.rstrip('/').split('/')[-1]
                note=f'{record["author"]} · {label}'
                credit=(f'{record["title"]} by {record["author"]}, {record["source"]} · {license}. '
                        'Modified: excerpt of HQ preview, pitch shift, modal sustain, synthesis and room reflections.')
                credits.extend([f'## {code} {name}', '',
                                f'[{record["title"]}]({record["source"]}) — {record["author"]} · [{label}]({license})。'
                                f'[配布元のプレビュー]({record["preview"]})の{record["start"]:.3f}秒から{record["seconds"]:.3f}秒を使用。',''])
                attributions.append(credit)
            else:
                key,name,note=record
                audio=television(key)
                credit='Original electronic cue synthesized for AIMusic.'
            pcm=master(audio)
            file=f'{code.lower()}-{key}.wav'
            (OUT/file).write_bytes(wav_bytes(pcm,code+' '+name,credit))
            rows.append((code,name,note,file,at/RATE))
            samples.append(pcm);at+=len(pcm)
            if idx<len(records):
                gap=np.zeros(round(.42*RATE),dtype='<i2');samples.append(gap);at+=len(gap)
        reel='metal-10.wav' if prefix=='M' else 'tv-10.wav'
        (OUT/reel).write_bytes(wav_bytes(np.concatenate(samples),group_name, '\n'.join(attributions) or 'Ten original electronic cues synthesized for AIMusic.'))
        groups.append((group_name,reel,rows))
    (OUT/'CREDITS.md').write_text('\n'.join(credits),encoding='utf-8')

    path='./examples/se/cue-collection/'
    nav='<nav><a href="./se-lab.html">効果音工房</a></nav>'
    page=['<!doctype html><html lang="ja"><head><meta charset="utf-8">',
          '<meta name="viewport" content="width=device-width,initial-scale=1">',
          '<title>金属のピコーンとテレビ風電子音 | AIMusic</title>',
          '<link rel="stylesheet" href="./src/bells.css"></head><body>',
          '<header><strong>AIMusic</strong>'+nav+'</header><main>',
          '<h1>金属のピコーンとテレビ風電子音</h1>',
          '<p>金属10種は実録から作った上昇二音。電子音10種はクイズ・呼び鈴・テロップなどの合図です。</p>',
          '<p><a href="#metal">金属10種</a>　<a href="#tv">電子音10種</a></p>']
    for group_name,reel,rows in groups:
        section='metal' if reel.startswith('metal') else 'tv'
        page.extend([f'<section id="{section}"><h2>{group_name}</h2>',
          '<div class="sequence"><div>10種を順に試聴</div>',
          f'<audio controls preload="none" src="{path}{reel}" aria-label="{group_name}の連続試聴"></audio>',
          f'<a href="{path}{reel}" download>連続WAVを保存</a></div>'])
        for code,name,note,file,at in rows:
            caption=html.escape(code+' '+name)
            page.extend([f'<article><div><strong>{caption}</strong><p>{html.escape(note)}</p><p class="fine">連続WAV {at:.1f}秒から</p></div>',
                f'<audio controls preload="none" src="{path}{file}" aria-label="{caption}"></audio>',
                f'<a href="{path}{file}" download aria-label="{caption}を保存">WAVを保存</a></article>'])
        page.append('</section>')
    page+=['<p class="fine"><a href="'+path+'CREDITS.md">元録音・利用条件・編集内容</a></p>',
           '</main><script defer src="./src/bells-preview.js"></script></body></html>']
    site='\n'.join(page)+'\n'
    (ROOT/'cue-collection.html').write_text(site,encoding='utf-8')
    # Preserve the same relative layout so the audition opens directly after extraction.
    offline=site.replace(nav,'')
    members=[ROOT/'src/bells.css',ROOT/'src/bells-preview.js',OUT/'CREDITS.md']
    for _,reel,rows in groups:
        members.append(OUT/reel)
        members.extend(OUT/r[3] for r in rows)
    files={}
    for f in members:
        name=f.relative_to(ROOT).as_posix()
        data=f.read_bytes()
        files[name]=data
        if f.suffix=='.wav':
            # Local file links can navigate instead of downloading in Chromium.
            # A data URL plus an explicit filename works without a local web server.
            href='href="./'+name+'" download'
            encoded=base64.b64encode(data).decode('ascii')
            offline=offline.replace(href,'href="data:audio/wav;base64,'+encoded+'" download="'+f.name+'"')
    files['cue-collection.html']=offline.encode('utf-8')
    with ZipFile(ROOT/'examples/metal-tv-20.zip','w') as archive:
        for name,data in files.items():
            archive.writestr(ZipInfo(name),data,compress_type=ZIP_DEFLATED)


if __name__=='__main__':
    render_all()
