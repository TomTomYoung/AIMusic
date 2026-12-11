"""Shared acoustic rendering and PCM encoding for the AIMusic cue auditions."""
from pathlib import Path
import io
import struct
import wave

import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'assets/metal-sources'
RATE = 32000
TAU = 2*np.pi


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


def metal_source(m, highest_hz):
    with wave.open(str(SOURCE/(m['key']+'.wav')),'rb') as w:
        assert w.getparams()[:3]==(1,2,RATE)
        sample=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768
    anchor=m['anchorHz']
    sample=signal.sosfilt(signal.butter(2,100,fs=RATE,btype='highpass',output='sos'),sample)
    # Antialias the recording for the highest playback rate used in this cue.
    max_step=max(1,highest_hz/anchor)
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
    return sample,modes


def metal_note(source, anchor, decay, length, target, short, *, attack=None,
              start_ratio=None, glide=None, hold=0., source_offset=.006):
    sample,modes=source
    t=clock(length)
    if start_ratio is None: start_ratio=.93 if short else .78
    if glide is None: glide=.025 if short else .102
    if attack is None: attack=.009 if short else .016
    freq=target*start_ratio**(1-ease((t-hold)/glide))
    cycles=np.cumsum(freq)/RATE
    pos=round(source_offset*RATE)+cycles/anchor*RATE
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
    env=ease(t/attack)*ease((length-t)/(.025 if short else .135))
    return note*env*(.62 if short else 1.0)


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
