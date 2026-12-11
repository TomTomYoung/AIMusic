import fs from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { encodeWAV } from '../src/audio.mjs';
import { renderGesture } from '../src/gesture-sources.mjs';

const folder = new URL('../assets/game-sounds/', import.meta.url);
// An alternate output directory lets CI verify published bytes in isolation.
const out = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + '/') : folder;
const read = async name => JSON.parse(await fs.readFile(new URL(name, folder), 'utf8'));
const frames = (ms, rate) => Math.round(ms * rate / 1000);

function renderImpact(part, rate, peak) {
  let state = part.seed;
  const length = Math.max(...part.events.map(e => frames(e.offsetMs, rate) + frames(e.durationMs, rate)));
  const pcm = new Float32Array(length);
  for (const e of part.events) {
    const count = frames(e.durationMs, rate);
    const start = frames(e.offsetMs, rate);
    // Subtract two low passes on the same white noise to isolate a band.
    const pole = hz => -Math.expm1(-2 * Math.PI * hz / rate);
    const low = pole(e.lowHz), high = pole(e.highHz);
    let slow = 0, fast = 0, phase = 0;
    for (let i = 0; i < count; i++) {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      const noise = (state >>> 0) / 2147483648 - 1;
      slow += low * (noise - slow);
      fast += high * (noise - fast);
      const ms = i * 1000 / rate;
      const attack = Math.min(ms / e.attackMs, 1);
      const release = Math.min((count - 1 - i) / Math.min(count / 4, rate * .008), 1);
      const envelope = attack * Math.exp(-Math.max(0, ms - e.attackMs) / e.decayMs) * release;
      pcm[start + i] += envelope * (e.tone * Math.sin(phase) + e.noise * (fast - slow));
      const glide = e.fromHz * (e.toHz / e.fromHz) ** (i / (count - 1));
      phase += 2 * Math.PI * glide / rate;
    }
  }
  const max = pcm.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  return pcm.map(value => value * peak / max);
}

const impact = await read('impacts.json');
if (impact.model !== 'aimusic-impact/1' || impact.sampleRate !== 32000) throw Error('Unknown impact bank');
const rate = impact.sampleRate;
const parts = new Map();
async function write(id, pcm) {
  if (!/^[a-z][a-z0-9-]+$/.test(id) || pcm.some(x => !Number.isFinite(x) || Math.abs(x) >= 1)) {
    throw Error('Invalid sound: ' + id);
  }
  const wav = encodeWAV({sampleRate: rate, left: pcm, right: pcm}, 1);
  await fs.writeFile(new URL(id + '.wav', out), wav);
}
for (const part of impact.parts) {
  const pcm = renderImpact(part, rate, impact.peak);
  parts.set(part.id, pcm);
  await write(part.id, pcm);
}
for (const example of impact.examples) {
  const layers = example.layers.map(([id, ms, gain]) => ({pcm: parts.get(id), start: frames(ms, rate), gain}));
  const length = Math.max(...layers.map(l => l.start + l.pcm.length));
  const mix = new Float32Array(length);
  for (const {pcm, start, gain} of layers) {
    for (let i = 0; i < pcm.length; i++) mix[start + i] += gain * pcm[i];
  }
  await write(example.id, mix);
}
const ui = await read('interface.json');
for (const preset of ui.presets) await write(preset.id, renderGesture(ui, preset).left);
