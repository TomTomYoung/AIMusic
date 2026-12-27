import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir,mkdtemp,rm,writeFile,access} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {STRING_VOICES} from '../src/string-bank.mjs';
import {selectTake} from '../src/recorded-samples.mjs';
import {readStringPCM,playTechnique,CHORDS} from '../src/string-techniques.mjs';
import {encodeMIDI,encodeWAV} from '../src/audio.mjs';
import {newTrack,blankProject} from '../src/core.mjs';

const folder = fileURLToPath(new URL('../assets/',import.meta.url));
const read = name => readFile(join(folder,name));
const json = async name => JSON.parse(await read(name));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const pcm = bytes => readStringPCM(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const techniques = await json('strings/techniques.json');

test('all independent recordings and technique examples have distinct, finite mono PCM',async () => {
  const fingerprints=new Set();
  for (const [bank,count] of [['strings',111],['materials',18]]) {
    const {sounds}=await json(bank+'/sources.json'), report=await json(bank+'/rendered.json');
    assert.equal(sounds.length,count);
    const records=new Map(sounds.map(s=>[s.id,s]));
    const files=(await readdir(join(folder,bank))).filter(f=>f.endsWith('.wav'));
    assert.equal(files.length,count+(bank==='strings'?32:0));
    for (const file of files) {
      const wav=await read(bank+'/'+file), raw=pcm(wav);
      const id=file.slice(0,-4), source=records.get(id);
      const peak=raw.reduce((m,x)=>Math.max(m,Math.abs(x)),0);
      assert(peak>.015 && peak<.94,id);
      const fp=hash(wav.subarray(44));
      assert(!fingerprints.has(fp),id);
      fingerprints.add(fp);
      if (source) {
        assert.equal(source.license,'CC0-1.0');
        assert.match(source.inputSha256,/^[0-9a-f]{64}$/);
        assert.match(source.source,/^https:\/\//);
        assert.equal(hash(wav),report[id].wavSha256);
        assert.equal(raw.length,source.lengthFrames);
      } else assert(techniques.presets.some(r=>r.id===id));
      const seam=[wav.readInt16LE(wav.length-2),wav.readInt16LE(44)];
      if (source?.mode==='loop') {
        assert.equal(id,'torch-bed');
        assert.deepEqual(seam,report[id].sourceBoundary);
        assert(Math.abs(seam[0]-seam[1])<256);
      } else assert.deepEqual(seam,[0,0],id);
    }
  }
  assert.equal(fingerprints.size,161);
});

test('19 keyboard voices select their takes and reference valid GM programs',async () => {
  assert.equal(Object.keys(STRING_VOICES).length,19);
  for (const [id,voice] of Object.entries(STRING_VOICES)) {
    for (const take of voice.takes) {
      await access(join(folder,take.path));
      const note={id:'n',pitch:take.root,velocity:take.maxVelocity,start:0,duration:480};
      assert.equal(selectTake(id,note).id,take.id);
      const score=blankProject('strings'), track=newTrack('t','楽器',id);
      score.tracks=[track];
      track.notes=[note];
      assert(Buffer.from(encodeMIDI(score)).includes(Buffer.from([0xc0,voice.midi])));
    }
  }
  for (const [velocity,layer] of [[54,'soft'],[55,'medium'],[95,'medium'],[96,'strong']]) {
    assert.equal(selectTake('nylonGuitar',{pitch:52,velocity}).id,'nylon-52-'+layer);
  }
  assert.equal(selectTake('nylonFinger',{pitch:52,velocity:127}).id,'nylon-52-soft');
  assert.equal(selectTake('nylonPick',{pitch:52,velocity:1}).id,'nylon-52-medium');
  assert.equal(selectTake('bassFinger',{pitch:28,velocity:79}).id,'bass-finger-e2-soft');
  assert.equal(selectTake('bassPick',{pitch:28,velocity:80}).id,'bass-picked-e2-strong');
});

test('regenerate each preset and a custom strum exactly from the JSON',async t=>{
  const dest=await mkdtemp(join(tmpdir(),'aimusic-strings-'));
  t.after(()=>rm(dest,{recursive:true,force:true}));
  const script=fileURLToPath(new URL('../scripts/render-techniques.mjs',import.meta.url));
  const build=(...args)=>{
    const p=spawnSync(process.execPath,[script,dest,...args],{encoding:'utf8'});
    assert.equal(p.status,0,p.stderr);
  };
  build();
  for (const {id} of techniques.presets) {
    assert.deepEqual(await readFile(join(dest,id+'.wav')),await read('strings/'+id+'.wav'));
  }
  const r={...techniques.presets.find(r=>r.kind==='strum'),id:'custom',stepMs:120,direction:'up',chord:'Dm'};
  const path=join(dest,'custom.json');
  await writeFile(path,JSON.stringify({...techniques,presets:[r]}));
  build(path);
  const samples={};
  for (const id of r.sources) samples[id]=pcm(await read('strings/'+id+'.wav'));
  assert.deepEqual(await readFile(join(dest,'custom.wav')),Buffer.from(encodeWAV(playTechnique(r,samples),1)));
});

test('strumming order and spacing follow the selected chord, including silent strings',()=>{
  const r=techniques.presets.find(p=>p.kind==='strum');
  const samples={};
  r.sources.forEach((id,i)=>{
    const impulse=new Float32Array(16000);
    impulse[0]=i===0?-1:1;
    samples[id]=impulse;
  });
  const y=playTechnique({...r,stepMs:40},samples).left;
  assert(y[0]<0 && y[1280]>0 && y[2560]>0);
  assert(playTechnique({...r,direction:'up'},samples).left[0]>0);
  for (const [chord,notes] of Object.entries(CHORDS)) {
    const z=playTechnique({...r,chord,stepMs:40},samples).left;
    assert.equal(z.length,67200+(notes.filter(Boolean).length-1)*1280);
  }
});

test('bowed pitch travels by the requested interval with no phase restart',()=>{
  const x=Float32Array.from({length:105600},(_,i)=>Math.sin(2*Math.PI*220*i/32000));
  const recipe=techniques.presets.find(r=>r.kind==='slide');
  for (const semitones of [-12,-7,0,7,12]) {
    const {left}=playTechnique({...recipe,semitones,travelMs:1400},{[recipe.source]:x});
    function hz(ms) {
      const crossings=[];
      for(let i=ms*32;i<(ms+160)*32;i++) if(left[i]<=0 && left[i+1]>0) crossings.push(i);
      return 32000*(crossings.length-1)/(crossings.at(-1)-crossings[0]);
    }
    assert(Math.abs(hz(40)-220)<.4);
    assert(Math.abs(hz(1650)-220*2**(semitones/12))<.6);
    assert(left.every((v,i)=>!i || Math.abs(v-left[i-1])<.04));
  }
  assert.throws(()=>playTechnique({...recipe,semitones:13},{[recipe.source]:x}));
  assert.throws(()=>playTechnique({...recipe,travelMs:Infinity},{[recipe.source]:x}));
  assert.throws(()=>playTechnique({kind:'strum',chord:'__proto__'}));
  assert.throws(()=>readStringPCM(new ArrayBuffer(16)));
});

test('studio links and input identifiers resolve under a project subpath',async()=>{
  const html=(await read('../strings.html')).toString();
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const match of html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)) await access(join(folder,'..',match[1]));
});
