import fs from 'node:fs/promises';
import {resolve} from 'node:path';
import {gearPCM,mixGear} from '../src/gear-mix.mjs';
import {encodeWAV} from '../src/audio.mjs';

const [out, custom] = process.argv.slice(2);
if (!out) throw Error('Usage: node scripts/render-gear-scenes.mjs OUT [edit.json]');
const root = new URL('../assets/',import.meta.url);
const load = async name => JSON.parse(await fs.readFile(new URL('gear/'+name+'.json',root),'utf8'));
const {sounds} = await load('sources');
const base = await load('scenes');
const bank = custom ? JSON.parse(await fs.readFile(custom,'utf8')) : base;
if (bank.model!==base.model || bank.sampleRate!==32000 || !Array.isArray(bank.scenes) ||
    !bank.scenes.length || bank.scenes.length>100) throw Error('Unknown scene bank');
const folders = new Map(sounds.map(x=>[x.id,'gear']));
for (const [id,[folder]] of Object.entries(base.extras)) folders.set(id,folder);
const sources = new Map(), names = new Set();
await fs.mkdir(out,{recursive:true});
for (const {id,layers} of bank.scenes) {
  if (!/^[a-z][a-z0-9-]+$/.test(id) || typeof id!=='string' || names.has(id) ||
      !Array.isArray(layers) || layers.length>16) throw Error('Invalid scene');
  names.add(id);
  for (const {source} of layers) {
    if (!folders.has(source)) throw Error('Unknown source');
    if (sources.has(source)) continue;
    const b = await fs.readFile(new URL(folders.get(source)+'/'+source+'.wav',root));
    sources.set(source,gearPCM(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)));
  }
  const wav = encodeWAV(mixGear(layers,sources),1);
  await fs.writeFile(resolve(out,id+'.wav'),wav);
}
