import fs from 'node:fs/promises';
import { encodeWAV } from '../src/audio.mjs';
import { MODEL, RATE, renderPrimitive } from '../src/primitive-sources.mjs';
const root = new URL('../assets/primitives/', import.meta.url);
const bank = JSON.parse(await fs.readFile(new URL('recipes.json',root),'utf8'));
if (bank.model !== MODEL || bank.sampleRate !== RATE) throw new RangeError('Unexpected primitive model');
const seen = new Set();
for (const r of bank.recipes) {
  if (!/^[a-z][a-z0-9-]+$/.test(r.id) || seen.has(r.id)) throw new RangeError('Invalid or duplicate asset ID');
  seen.add(r.id);
  await fs.writeFile(new URL(r.id + '.wav',root),encodeWAV(renderPrimitive(r),1));
}
