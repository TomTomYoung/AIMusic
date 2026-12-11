import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { encodeWAV } from '../src/audio.mjs';
import { renderRise, RISE_MODEL, RISE_PRESETS } from '../src/rise-sources.mjs';

const dir = new URL('../assets/rise/', import.meta.url);
await fs.mkdir(dir, { recursive: true });
for (const recipe of RISE_PRESETS) {
  await fs.writeFile(new URL(recipe.id + '.wav', dir), encodeWAV(renderRise(recipe), 1));
  await fs.writeFile(new URL(recipe.id + '.json', dir), JSON.stringify({ model: RISE_MODEL, ...recipe }, null, 2) + '\n');
}
console.log('Rendered ' + RISE_PRESETS.length + ' sources in ' + fileURLToPath(dir));
