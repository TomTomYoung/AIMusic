// Deterministic, stereo, non-destructive audio operations for the node graph.
import { renderPCM, frequency } from './audio.mjs';
import { validateProject, newTrack, PPQ, INSTRUMENTS } from './core.mjs';
import { renderInstrument } from './se-instruments.mjs';

export const RATE = 48000;
const tau = 2 * Math.PI;
const frames = (s) => Math.round(RATE * s);
const sat = (x) => Math.min(1, Math.max(0, x));
const channels = ['left', 'right'];
export function engine(graph) {
  const { tempo, bars, beats, loop } = graph;
  const duration = (bars * beats * 60) / tempo,
    period = frames(duration);
  let space = 0,
    work = 0;
  function spend(count) {
    work += count;
    if (work > 145000000) throw Error('処理が多すぎます。発音数や長さを減らしてください。');
  }
  function buffer(size, ...sources) {
    spend(size);
    space += size;
    if (size < 1 || size > RATE * 60 || space > 24000000)
      throw Error('音声が長すぎます。小節数や余韻を減らしてください。');
    const tracks = new Map();
    for (const src of sources) for (const [id, t] of src.tracks) tracks.set(id, t);
    return { left: new Float32Array(size), right: new Float32Array(size), sampleRate: RATE, tracks };
  }
  function project(tracks) {
    if (!tracks.size) return null;
    return validateProject({
      format: 'aimusic-project',
      version: 1,
      id: 'node-score',
      title: graph.title,
      tempo,
      bars,
      beatsPerBar: beats,
      master: 0.88,
      tracks: [...tracks.values()],
    });
  }
  function track(n, notes, instrument, volume, pan) {
    const t = newTrack(n.id, n.title || INSTRUMENTS[instrument].name, instrument);
    const drum = INSTRUMENTS[instrument].drum;
    const ends = new Map();
    t.volume = volume;
    t.pan = pan;
    for (const note of [...notes].sort((a, b) => a.start - b.start)) {
      const pitch = drum || note.pitch;
      const prev = ends.get(pitch);
      if (prev && prev.start === note.start) {
        prev.velocity = Math.max(prev.velocity, note.velocity);
        continue;
      }
      if (prev) prev.duration = Math.min(prev.duration, note.start - prev.start);
      const event = { ...note, pitch, id: n.id + '-' + t.notes.length };
      ends.set(pitch, event);
      t.notes.push(event);
    }
    return new Map([[n.id, t]]);
  }
  function instrument(p, n) {
    const tracks = track(n, p.notes, p.instrument, p.volume, p.pan);
    const proj = project(tracks);
    spend(
      period +
        Math.ceil(((p.notes.reduce((s, v) => s + v.duration, 0) * 60) / tempo / PPQ) * RATE) +
        p.notes.length * RATE * 0.46,
    );
    const audio = renderPCM(proj, { sampleRate: RATE, mode: loop ? 'loop' : 'tail' });
    space += audio.left.length;
    if (space > 24000000 || audio.left.length > RATE * 60)
      throw Error('音声が長すぎます。小節数を減らしてください。');
    return { ...audio, tracks };
  }
  // Average sample intervals when pitching up, interpolate when pitching down.
  function place(out, input, start, step, limit, gain, pan = 0, release = 0) {
    const len = Math.min(limit, Math.ceil(input.left.length / step), out.left.length - start);
    spend(len * Math.max(1, step));
    for (const ch of channels) {
      const src = input[ch],
        dst = out[ch];
      const amount = gain * Math.sqrt(1 + (ch === 'left' ? -pan : pan));
      for (let j = 0; j < len; j++) {
        const x = j * step,
          k = Math.floor(x);
        let v = 0;
        if (step <= 1) v = src[k] + ((src[k + 1] ?? src[k]) - src[k]) * (x - k);
        else {
          const end = Math.min(src.length, x + step);
          for (let t = k; t < end; t++) v += (src[t] * (Math.min(end, t + 1) - Math.max(x, t))) / step;
        }
        dst[start + j] += amount * v * (release ? sat((len - j - 1) / release) : 1);
      }
    }
  }
  function sampler(p, n) {
    const out = buffer(period + frames(Math.min(4, p.tail)));
    out.tracks = track(n, p.notes, 'bell', p.volume, p.pan);
    const tick = 60 / tempo / PPQ;
    for (const v of p.notes)
      place(
        out,
        p.sound,
        frames(v.start * tick),
        2 ** ((v.pitch - p.root) / 12),
        frames(v.duration * tick + p.tail),
        (p.volume * v.velocity) / 127,
        p.pan,
        frames(0.014),
      );
    return out;
  }
  function weapon(p) {
    const src = renderInstrument(p);
    const out = buffer(Math.ceil((src.left.length * RATE) / src.sampleRate));
    place(out, src, 0, src.sampleRate / RATE, out.left.length, p.gain);
    return out;
  }
  function oscillator(p, rand) {
    const out = buffer(frames(p.seconds)),
      len = out.left.length;
    let phase = 0,
      low = 0,
      high = 0;
    const noise = p.wave === 'noise';
    const coeff = (hz) => 1 - Math.exp((-tau * hz) / RATE);
    for (let j = 0; j < len; j++) {
      const t = j / (len - 1),
        s = j / RATE;
      const hz = p.start * (p.end / p.start) ** (t ** p.curve);
      const env =
        sat(s / Math.max(0.0003, p.attack)) *
        sat((len - 1 - j) / RATE / Math.max(0.002, p.release)) *
        Math.exp(-p.decay * s);
      let v;
      if (noise) {
        const raw = rand() * 2 - 1;
        low += coeff(hz) * (raw - low);
        high += coeff(hz * 0.18) * (raw - high);
        v = (low - high) * 1.9;
      } else {
        phase += (tau * hz) / RATE;
        if (p.wave === 'sine') v = Math.sin(phase);
        else if (p.wave === 'metal') v = Math.sin(phase + Math.sin(phase * 2.73) * 2.1 * Math.exp(-6 * s));
        else {
          v = 0;
          for (let k = 1; k <= 14 && hz * k < RATE * 0.45; k += p.wave === 'saw' ? 1 : 2)
            v += Math.sin(k * phase) * (p.wave === 'triangle' ? (k % 4 === 1 ? 1 : -1) / (k * k) : 0.75 / k);
        }
      }
      out.left[j] = out.right[j] = v * env * p.gain;
    }
    return out;
  }
  function fx(p, type) {
    const input = p.sound,
      len = input.left.length;
    const shift = type === 'offset' ? frames(p.ms / 1000) : 0;
    const delay = type === 'delay' ? frames(p.ms / 1000) : 0;
    const reverb = type === 'room' ? frames(p.tail) : 0;
    const size = len + shift + reverb + (delay ? delay * p.repeats : 0);
    const out = buffer(size, input);
    for (const ch of channels) {
      const src = input[ch],
        dst = out[ch],
        right = ch === 'right';
      switch (type) {
        case 'room': {
          spend(4 * size);
          for (let i = 0; i < len; i++) dst[i] = src[i] * (1 - p.wet * 0.35);
          // Four parallel damped combs per channel, T60 measured in seconds.
          for (const ms of right ? [31.7, 37.1, 41.3, 47.9] : [29.7, 34.3, 39.1, 43.7]) {
            const d = frames((ms / 1000) * p.size),
              ring = new Float32Array(d);
            const feed = 0.001 ** (d / RATE / p.tail);
            let prev = 0;
            for (let i = 0; i < size; i++) {
              const k = i % d;
              prev += 0.63 * (ring[k] - prev);
              ring[k] = (src[i] || 0) + prev * feed;
              dst[i] += prev * p.wet * 0.39;
            }
          }
          break;
        }
        case 'delay':
          dst.set(src);
          spend(len * p.repeats);
          for (let k = 1; k <= p.repeats; k++) {
            const echo = p.ping === 'yes' && k % 2 ? input[right ? 'left' : 'right'] : src;
            const g = p.feedback ** k;
            for (let i = 0; i < len; i++) dst[i + k * delay] += echo[i] * g;
          }
          break;
        case 'offset':
          dst.set(src, shift);
          break;
        case 'reverse':
          dst.set(src);
          dst.reverse();
          break;
        case 'gain': {
          const level = p.gain * Math.sqrt(1 + (right ? p.pan : -p.pan));
          for (let i = 0; i < len; i++) dst[i] = src[i] * level;
          break;
        }
        case 'drive':
          for (let i = 0; i < len; i++) dst[i] = Math.tanh(p.drive * src[i]) * p.gain;
          break;
        case 'filter': {
          let state = 0;
          for (let i = 0; i < len; i++) {
            const hz = p.start * (p.end / p.start) ** (i / len);
            state += (src[i] - state) * (1 - Math.exp((-tau * hz) / RATE));
            dst[i] = p.mode === 'low' ? state : src[i] - state;
          }
          break;
        }
        case 'envelope':
          for (let i = 0; i < len; i++)
            dst[i] =
              src[i] *
              sat(i / Math.max(1, frames(p.attack))) *
              sat((len - 1 - i) / Math.max(1, frames(p.release))) *
              Math.exp((-p.decay * i) / RATE);
          break;
        case 'modulate':
          for (let i = 0; i < len; i++) {
            const pos = (i / (len - 1)) * p.cycles * p.values.length,
              k = Math.floor(pos),
              a = p.values;
            const v = a[k % a.length] + (a[(k + 1) % a.length] - a[k % a.length]) * (pos - k);
            dst[i] = src[i] * (1 - p.depth + p.depth * sat(v));
          }
          break;
      }
    }
    return out;
  }
  function mix(p) {
    const inputs = ['a', 'b', 'c', 'd'].filter((k) => p[k]);
    const out = buffer(Math.max(...inputs.map((k) => p[k].left.length)), ...inputs.map((k) => p[k]));
    for (const k of inputs)
      for (const ch of channels) {
        const src = p[k][ch],
          dst = out[ch];
        for (let j = 0; j < src.length; j++) dst[j] += src[j] * p[k + 'Gain'];
      }
    return out;
  }
  function finish(input, level) {
    const out = buffer(loop ? period : input.left.length, input);
    let peak = 0,
      energy = 0;
    for (const ch of channels) {
      const src = input[ch],
        dst = out[ch];
      for (let i = 0; i < src.length; i++) dst[i % dst.length] += src[i] * level;
      for (let i = 0; i < dst.length; i++) {
        if (!loop) dst[i] *= Math.min(1, i / 24, (dst.length - i - 1) / 240);
        peak = Math.max(peak, Math.abs(dst[i]));
      }
    }
    if (!Number.isFinite(peak)) throw Error('音声レベルが範囲外です。');
    const trim = peak > 0.93 ? 0.93 / peak : 1;
    for (const ch of channels)
      for (let i = 0; i < out[ch].length; i++) {
        out[ch][i] *= trim;
        energy += out[ch][i] ** 2;
      }
    out.report = {
      peak: peak * trim,
      rms: Math.sqrt(energy / (2 * out.left.length)),
      trim,
      seconds: out.left.length / RATE,
    };
    return out;
  }
  return { instrument, sampler, weapon, oscillator, fx, mix, finish, project };
}
