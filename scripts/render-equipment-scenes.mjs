import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const folder = new URL('../assets/equipment/', import.meta.url);
const rate = 32000;
const frames = ms => ms * 32;
const digest = b => createHash('sha256').update(b).digest('hex');
const id = /^[a-z][a-z0-9-]+$/;

export function renderEquipmentScenes() {
  return renderTimedComparison(folder, 'equipment-scenes.json', 'aimusic-equipment-scene/1');
}

export async function renderTimedComparison(folder, recipe, model) {
  const r = JSON.parse(await readFile(new URL(recipe, folder), 'utf8'));
  if (r.model !== model || r.sampleRate !== rate ||
      !Number.isInteger(r.durationMs) || r.durationMs < 1 || r.durationMs > 10000 ||
      !Array.isArray(r.background) || r.background.length !== 2 ||
      Object.keys(r.variants).length !== 2) throw Error('Invalid timed comparison');
  const input = new Map();
  for (const [key, hash] of Object.entries(r.sources)) {
    if (!id.test(key)) throw Error('Invalid source name');
    const wav = await readFile(new URL(key + '.wav', folder));
    if (digest(wav) !== hash || wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF' ||
        wav.toString('ascii', 36, 40) !== 'data' || wav.readUInt16LE(20) !== 1 ||
        wav.readUInt16LE(22) !== 1 || wav.readUInt32LE(24) !== rate ||
        wav.readUInt16LE(34) !== 16 || wav.readUInt32LE(40) !== wav.length - 44) {
      throw Error('Input audio bytes or format changed: ' + key);
    }
    input.set(key, wav);
  }
  const base = new Float64Array(frames(r.durationMs));
  function add(dst, {source, atMs, lengthMs, gain, fadeInMs, fadeOutMs}) {
    const wav = input.get(source);
    if (!wav || ![atMs, lengthMs, fadeInMs, fadeOutMs].every(x => Number.isInteger(x) && x >= 0) ||
        lengthMs <= 0 || atMs + lengthMs > r.durationMs || frames(lengthMs)*2 > wav.length - 44 ||
        fadeInMs + fadeOutMs > lengthMs ||
        !Number.isFinite(gain) || gain < 0 || gain > 1) throw Error('Invalid layer: ' + source);
    const offset = frames(atMs), n = frames(lengthMs);
    for (let i = 0; i < n; i++) {
      const fadeIn = fadeInMs ? Math.min(1, i / frames(fadeInMs)) : 1;
      const fadeOut = fadeOutMs ? Math.min(1, (n-1-i) / frames(fadeOutMs)) : 1;
      dst[offset + i] += wav.readInt16LE(44 + i*2) * gain * fadeIn * fadeOut;
    }
  }
  for (const layer of r.background) add(base, layer);
  const output = {};
  const manifest = {};
  for (const [name, atMs] of Object.entries(r.variants)) {
    if (!id.test(name) || input.has(name)) throw Error('Invalid comparison name');
    const mix = base.slice();
    add(mix, {...r.accent, atMs});
    const wav = Buffer.alloc(44 + mix.length * 2);
    input.values().next().value.copy(wav, 0, 0, 44);
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.writeUInt32LE(mix.length * 2, 40);
    let peak = 0;
    for (let i = 0; i < mix.length; i++) {
      peak = Math.max(peak, Math.abs(mix[i]));
      if (peak > 0.94 * 32767) throw Error('Timed mix exceeds peak limit');
      wav.writeInt16LE(Math.round(mix[i]), 44 + i*2);
    }
    output[name] = wav;
    manifest[name] = {frames: mix.length, peakPcm: Math.round(peak), wavSha256: digest(wav)};
  }
  return {output, manifest};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const {output, manifest} = await renderEquipmentScenes();
  for (const [name, wav] of Object.entries(output)) await writeFile(new URL(name + '.wav', folder), wav);
  await writeFile(new URL('equipment-scenes-rendered.json', folder), JSON.stringify(manifest, null, 2) + '\n');
}
