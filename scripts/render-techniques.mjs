import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {encodeWAV} from '../src/audio.mjs';
import {playTechnique,readStringPCM} from '../src/string-techniques.mjs';

const folder = fileURLToPath(new URL('../assets/strings/',import.meta.url));
const out = process.argv[2] ?? folder;
await mkdir(out,{recursive:true});
const json = async name => JSON.parse(await readFile(join(folder,name+'.json'),'utf8'));
const recipes = process.argv[3] ? JSON.parse(await readFile(process.argv[3],'utf8')) : await json('techniques');
const originals = new Set((await json('sources')).sounds.map(s=>s.id));
const used = new Set(originals);
const samples = Object.create(null);
if (recipes.model!=='aimusic-techniques/1' || recipes.sampleRate!==32000) throw Error('Invalid bank');
for (const recipe of recipes.presets) {
  if (!/^[a-z][a-z0-9-]+$/.test(recipe.id) || used.has(recipe.id)) throw Error('Invalid technique ID');
  used.add(recipe.id);
  for (const id of recipe.sources ?? (recipe.source ? [recipe.source] : [])) {
    if (!originals.has(id)) throw Error('Unknown recording');
    if (!samples[id]) {
      const wav = await readFile(join(folder,id+'.wav'));
      samples[id] = readStringPCM(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.byteLength));
    }
  }
  await writeFile(join(out,recipe.id+'.wav'),encodeWAV(playTechnique(recipe,samples),1));
}
