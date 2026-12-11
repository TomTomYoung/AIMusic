import fs from 'node:fs/promises';
import { encodeWAV } from '../src/audio.mjs';
import { renderGesture } from '../src/gesture-sources.mjs';

const dir = new URL('../assets/gestures/', import.meta.url);
const bank = JSON.parse(await fs.readFile(new URL('recipes.json', dir), 'utf8'));
const seen = new Set();
for (const preset of bank.presets) {
  if (!/^[a-z][a-z0-9-]*$/.test(preset.id) || seen.has(preset.id)) throw new RangeError('Invalid preset ID');
  seen.add(preset.id);
  await fs.writeFile(new URL(preset.id + '.wav', dir), encodeWAV(renderGesture(bank, preset), 1));
}
