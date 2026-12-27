import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { encodeWAV } from '../src/audio.mjs';
import { renderEffect } from '../src/effect-sources.mjs';
import { renderGesture } from '../src/gesture-sources.mjs';

const folder = fileURLToPath(new URL('../assets/effects/', import.meta.url));
const out = process.argv[2] ?? folder;
await mkdir(out, {recursive:true});
const seen = new Set();
for (const name of ['motion', 'elements', 'signals']) {
  const bank = JSON.parse(await readFile(join(folder, name + '.json'), 'utf8'));
  if (bank.model !== (name === 'signals' ? 'aimusic-gesture/1' : 'aimusic-effect/1') ||
      bank.sampleRate !== 32000) throw Error('Unknown effect bank');
  for (const preset of bank.presets) {
    if (!/^[a-z][a-z0-9-]+$/.test(preset.id) || seen.has(preset.id)) throw Error('Invalid effect ID');
    seen.add(preset.id);
    const pcm = name === 'signals' ? renderGesture(bank, preset) : renderEffect(preset);
    await writeFile(join(out, preset.id + '.wav'), encodeWAV(pcm, 1));
  }
}
