import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gearPCM,mixGear} from '../src/gear-mix.mjs';
import {encodeWAV} from '../src/audio.mjs';

const root = new URL('../',import.meta.url);
const read = name => fs.readFile(new URL(name,root));
const data = async name=>JSON.parse(await read('assets/gear/'+name+'.json'));
const bank = await data('sources'), hash = await data('rendered'), spec = await data('scenes');
const digest = b=>createHash('sha256').update(b).digest('hex');
const samples = new Map();
async function load(key,folder) {
  const b = await read('assets/'+folder+'/'+key+'.wav');
  samples.set(key,gearPCM(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)));
  return b;
}
for (const s of bank.sounds) await load(s.id,'gear');
for (const [id,[dir]] of Object.entries(spec.extras)) await load(id,dir);
const render = id=>mixGear(spec.scenes.find(x=>x.id===id).layers,samples).left;

test('52 unique CC0 gear sources match release, extracted audio, length and output metadata', async ()=>{
  assert.equal(bank.sounds.length,52);
  assert.equal(samples.size,60);
  assert.equal(new Set(bank.sounds.map(x=>x.inputSha256)).size,52);
  assert.equal(new Set(Object.values(hash)).size,52);
  for (const s of bank.sounds) {
    const pack = bank.packages[s.package];
    assert.equal(pack.license,'CC0-1.0');
    assert.match(pack.source,/^https:\/\/opengameart.org\/content\//);
    assert.ok(pack.download.endsWith('/'+s.package));
    assert.match(pack.downloadSha256,/^[0-9a-f]{64}$/);
    assert.match(s.inputSha256,/^[0-9a-f]{64}$/);
    const x=samples.get(s.id);
    assert.equal(x.length,s.lengthFrames);
    assert.equal(x[0],0);
    assert.equal(x.at(-1),0);
    assert.ok(x.some(n=>Math.abs(n)>.06));
    assert.ok(x.every(n=>Math.abs(n)<.7));
    assert.equal(digest(await read('assets/gear/'+s.id+'.wav')),hash[s.id]);
  }
});

test('all 21 exploration presets produce distinct one-shots with headroom and silent edges',()=>{
  const ids=new Set(), fingerprints=new Set();
  for (const s of spec.scenes) {
    const x=render(s.id);
    ids.add(s.id);
    fingerprints.add(digest(x));
    assert.ok(x.some(n=>Math.abs(n)>.15));
    assert.ok(x.every(n=>Math.abs(n)<.90));
    assert.equal(x[0],0);
    assert.equal(x.at(-1),0);
  }
  assert.equal(ids.size,21);
  assert.equal(fingerprints.size,21);
});

test('wet and exhausted torch events share an opening and return to just the cave recording',()=>{
  const wet=render('torch-wet'),dry=render('torch-dry');
  const background=mixGear([spec.scenes.find(s=>s.id==='torch-wet').layers[0]],samples).left;
  // The slow fade starts at 2860 - 1730 = 1130 ms, before the splash at 1300 ms.
  const firstChange=1130*32;
  assert.equal(digest(wet.slice(0,firstChange)),digest(dry.slice(0,firstChange)));
  assert.notEqual(digest(wet.slice(firstChange,1300*32)),digest(dry.slice(firstChange,1300*32)));
  assert.notEqual(digest(wet.slice(1300*32,2860*32)),digest(dry.slice(1300*32,2860*32)));
  for (const event of [wet,dry]) assert.equal(digest(event.slice(2860*32)),digest(background.slice(2860*32)));
  assert.ok(background.slice(2860*32).some(s=>Math.abs(s)>.02));
});

test('gain, exact delay and clip bounds are respected, including invalid edits',()=>{
  const a={source:'door-lock',gain:1,delayMs:0};
  const b={...a,delayMs:200,gain:.5};
  const x=mixGear([b],samples).left;
  assert.ok(x.slice(0,6400).every(n=>n===0));
  assert.deepEqual(x.slice(6400),samples.get(a.source).map(n=>n*.5));
  for (const edit of [{gain:0},{gain:NaN},{gain:1.2},{delayMs:-5},{source:'missing'},
                      {durationMs:1000},{startMs:500},{fadeOutMs:5000}]) {
    assert.throws(()=>mixGear([{...a,...edit}],samples));
  }
  assert.throws(()=>gearPCM(new ArrayBuffer(44)));
});

test('a saved edit is reproducible through the CLI and ignores custom source paths',async t=>{
  const out=await fs.mkdtemp(join(tmpdir(),'aimusic-gear-'));
  t.after(()=>fs.rm(out,{recursive:true,force:true}));
  const s=structuredClone(spec.scenes[0]);
  s.layers.splice(2,1);
  s.layers[1].delayMs=123;
  const file=join(out,'edit.json');
  await fs.writeFile(file,JSON.stringify({...spec,extras:{},scenes:[s]}));
  execFileSync(process.execPath,['scripts/render-gear-scenes.mjs',out,file],{cwd:root});
  const result=await fs.readFile(join(out,s.id+'.wav'));
  assert.equal(digest(result),digest(encodeWAV(mixGear(s.layers,samples),1)));
});

test('exploration room remains reachable under the project URL and all local links resolve',async()=>{
  assert.ok((await read('props.html')).includes('href="./gear.html"'));
  const html=(await read('gear.html')).toString();
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for (const m of html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)) await fs.access(new URL(m[1],root));
});
