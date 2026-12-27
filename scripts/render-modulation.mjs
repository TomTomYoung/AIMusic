import fs from 'node:fs/promises';
import { encodeWAV } from '../src/audio.mjs';
import { MODEL, RATE, renderModulation } from '../src/modulation-sources.mjs';
const root = new URL('../assets/modulation/',import.meta.url);
const b = JSON.parse(await fs.readFile(new URL('recipes.json',root),'utf8'));
if (b.model!==MODEL || b.sampleRate!==RATE) throw new RangeError('Unexpected model');
const ids=new Set();
for(const c of b.clips){
  if(typeof c.id !== 'string' || !/^[a-z][a-z0-9-]+$/.test(c.id) || ids.has(c.id)) throw new RangeError('Invalid clip ID');
  ids.add(c.id);
  await fs.writeFile(new URL(c.id+'.wav',root),encodeWAV(renderModulation({carrier:b.carrier,modulator:b.modulator,seconds:b.seconds,rms:b.rms,type:c.type,depth:c.depth}),1));
}
