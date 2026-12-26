import { PPQ } from './core.mjs';

// Charts are written at concert pitch for the C4 setting. The master root
// transposes the chord symbols and every part together.
const intervals = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  m6: [0, 3, 7, 9],
  6: [0, 4, 7, 9],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  7: [0, 4, 7, 10],
  m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  9: [0, 4, 7, 10, 14],
  add9: [0, 4, 7, 14],
  dim7: [0, 3, 6, 9],
  m7b5: [0, 3, 6, 10],
  sus4: [0, 5, 7],
  '7sus4': [0, 5, 7, 10],
  '7b9': [0, 4, 7, 10, 13],
};
const pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function readChart(text) {
  const tokens = text.trim().split(/\s+/);
  if (tokens.length > 32) throw Error('コードは32個までです。');
  return tokens.map((token) => {
    const m = /^([A-G])([#b]?)(.*)$/.exec(token);
    if (!m || !Object.hasOwn(intervals, m[3])) throw Error('コード記号を確認してください　' + token);
    return intervals[m[3]].map((n) => pc[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + n);
  });
}
export function makeChart(p, { g }) {
  const steps = readChart(p.chart),
    duration = (PPQ * g.beats) / p.changes,
    notes = [];
  for (let i = 0; i < g.bars * p.changes; i++) {
    for (const offset of steps[i % steps.length])
      notes.push({ start: i * duration, duration, pitch: g.root + offset, velocity: 75 });
  }
  return notes;
}
export function readBars(text) {
  const bars = text.trim().split(/\s+/);
  if (bars.length > 16 || bars.some((s) => !/^[-.0-9abcxXou]+$/.test(s) || s.length > 32))
    throw Error('1小節1～32文字、16小節まで。数字、a～c、x X o u、休符 . と伸ばす - が使えます。');
  return bars;
}
const wrap = (pitch, base) => base + ((((pitch - base) % 12) + 12) % 12);
function voicing(chord, low) {
  // Invert to keep inner parts within one octave. Carry the ninth, drop the fifth when crowded.
  return [...new Set(chord.filter((_, i) => chord.length < 5 || i !== 2).map((v) => wrap(v, low)))].sort(
    (a, b) => a - b,
  );
}
export function playPart(p, { g, random }, degree) {
  const patterns = readBars(p.pattern),
    notes = [],
    barLength = g.beats * PPQ;
  const byStart = new Map();
  for (const n of p.notes) {
    if (!byStart.has(n.start)) byStart.set(n.start, []);
    byStart.get(n.start).push(n.pitch);
  }
  const chords = Array.from(byStart, ([at, tones]) => ({ at, tones: tones.sort((a, b) => a - b) })).sort(
    (a, b) => a.at - b.at,
  );
  if (!chords.length) throw Error('和音を接続してください。');
  let index = 0;
  for (let bar = 0; bar < g.bars; bar++) {
    const s = patterns[bar % patterns.length],
      steps = s.length;
    // Delay offbeats, including the eighth in a 16th-note pattern. Preserve bar boundaries.
    function at(i) {
      const beat = (i * g.beats) / steps,
        j = Math.floor(beat),
        f = beat - j;
      return Math.round(bar * barLength + (j + f + p.swing * Math.min(f, 1 - f)) * PPQ);
    }
    for (let i = 0; i < steps; i++) {
      const ch = s[i];
      if (ch === '.' || ch === '-') continue;
      const t = at(i);
      while (index + 1 < chords.length && chords[index + 1].at <= t) index++;
      const chord = chords[index].tones,
        next = chords[(index + 1) % chords.length].tones;
      const d = '0123456789abc'.indexOf(ch);
      let end = i + 1;
      while (s[end] === '-') end++;
      const length = at(end) - t;
      const emph = ch === 'X' ? 1.16 : ch === 'o' ? 0.56 : i === 0 ? 1 : 0.93;
      const velocity = Math.round(p.velocity * emph * (1 + (random() - 0.5) * 0.13));
      const start = Math.max(0, t + Math.round(((random() - 0.5) * p.loose * PPQ * g.tempo) / 30000));
      let tones;
      switch (p.part) {
        case 'melody':
          tones = [degree(g, Math.max(0, d))];
          break;
        case 'comp':
          tones = voicing(chord, 54 + g.root - 60);
          break;
        case 'arp': {
          const v = voicing(chord, 59 + g.root - 60);
          const k = Math.max(0, d);
          tones = [v[k % v.length] + 12 * Math.floor(k / v.length)];
          break;
        }
        case 'bass': {
          const root = chord[0] - 24;
          if (ch === 'u') tones = [next[0] - 25];
          else if (d === 7) tones = [root + 12];
          else if (d === 3) tones = [root + 5];
          else if (d === 5) tones = [root + 9];
          else if (d === 1) tones = [root + 2];
          else tones = [root + chord[Math.min(Math.max(0, Math.floor(d / 2)), chord.length - 1)] - chord[0]];
          break;
        }
        default:
          tones = [60];
      }
      for (const [k, pitch] of tones.entries()) {
        const strum = p.part === 'comp' ? Math.round((k * p.strum * g.tempo * PPQ) / 60000) : 0;
        notes.push({
          pitch: pitch + p.octave * 12,
          velocity,
          start: start + strum,
          duration: Math.max(1, Math.round(p.gate * length) - strum),
        });
        if (notes.length > 4096) throw Error('音符が多すぎます。');
      }
    }
  }
  return notes;
}
