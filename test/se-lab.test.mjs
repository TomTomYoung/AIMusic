import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {encodeWAV} from '../src/audio.mjs';
import {renderInstrument} from '../src/se-instruments.mjs';
import {initialRecipe,readLabRecipe,decodeContact,renderContact,choices,contacts} from '../src/se-lab-model.mjs';

const load = name=>readFileSync(new URL('../examples/se/contacts/'+name,import.meta.url));
const digest = bytes=>createHash('sha256').update(new Uint8Array(bytes)).digest('hex');
const bytesOf = name=>new Uint8Array(load(name+'.wav')).buffer;
test('all 720 weapon performances are distinct and have audible, bounded signals',()=>{
  const seen = new Set();
  for(const weapon of Object.keys(choices.weapon)) for(const stroke of Object.keys(choices.stroke)) {
    for(const material of Object.keys(choices.material)) for(const pitch of Object.keys(choices.pitch)) {
      const recipe = readLabRecipe({...initialRecipe('instrument'),weapon,stroke,material,pitch});
      const pcm = renderInstrument(recipe);
      let peak = 0, sum = 0;
      const n = Math.min(pcm.left.length,Math.round(.38*pcm.sampleRate));
      for(let i=0;i<pcm.left.length;i++) {
        peak = Math.max(peak,Math.abs(pcm.left[i]));
        if(i<n) sum += pcm.left[i]**2;
      }
      assert.ok(peak<.91 && peak>.28);
      assert.ok(Math.sqrt(sum/n)>.065,JSON.stringify(recipe));
      assert.ok(pcm.left.at(-1)===0);
      seen.add(digest(encodeWAV(pcm,pcm.channels)));
    }
  }
  assert.equal(seen.size,720);
});
test('JSON round trip preserves the edited weapon samples and its pitch',()=>{
  const recipe = {...initialRecipe('instrument'),weapon:'bow',stroke:'pluck',pitch:'A4',material:'stone'};
  const a = renderInstrument(recipe), b = renderInstrument(readLabRecipe(JSON.parse(JSON.stringify(recipe))));
  assert.deepEqual(encodeWAV(a,1),encodeWAV(b,1));
  function energy(hz) {
    let sin=0,cos=0;
    for(let i=2400;i<9600;i++) {
      const phase=2*Math.PI*hz*i/a.sampleRate;
      sin+=a.left[i]*Math.sin(phase); cos+=a.left[i]*Math.cos(phase);
    }
    return sin*sin+cos*cos;
  }
  assert.ok(energy(440)>12*energy(392));
});
test('all seven ADV recordings retain their pinned PCM sample rate, channels and bytes',()=>{
  const manifest = JSON.parse(load('sources.json'));
  const ids = Object.keys(contacts).flatMap(id=>[id,...Object.keys(contacts[id].history)]);
  assert.deepEqual(new Set(Object.keys(manifest.recordings)),new Set(ids));
  for(const id of ids) {
    const bytes=bytesOf(id), ref=decodeContact(bytes);
    const pcm=Object.hasOwn(contacts,id) ? renderContact(ref,initialRecipe(id)) : ref;
    assert.equal(digest(bytes),manifest.recordings[id].wavSha256);
    assert.equal(digest(encodeWAV(pcm,pcm.channels)),digest(bytes));
  }
});
test('changing the onset preserves both sides of the cut and reconstructs an edited JSON',()=>{
  for(const [id,item] of Object.entries(contacts)) {
    const ref=decodeContact(bytesOf(id)), initial=initialRecipe(id);
    const start=Math.round(item.onset*ref.sampleRate/1000);
    const recipe={...initial,onsetMs:item.onset+50};
    const newStart=Math.round(recipe.onsetMs*ref.sampleRate/1000);
    const edited=renderContact(ref,recipe);
    assert.deepEqual(edited.left.slice(0,start),ref.left.slice(0,start));
    assert.ok(edited.left.subarray(start,newStart).every(x=>x===0));
    assert.deepEqual(edited.right.slice(newStart),ref.right.slice(start));
    const boosted={...recipe,bodyDb:4,edgeDb:-3};
    const wav=r=>encodeWAV(renderContact(ref,r),ref.channels);
    assert.notDeepEqual(wav(recipe),wav(boosted));
    assert.deepEqual(wav(boosted),wav(readLabRecipe(JSON.parse(JSON.stringify(boosted)))));
  }
});
test('unsupported recipes, materials, onsets and truncated audio are rejected',()=>{
  assert.throws(()=>readLabRecipe({...initialRecipe('instrument'),material:'constructor'}));
  assert.throws(()=>readLabRecipe({...initialRecipe('ice'),onsetMs:1}));
  assert.throws(()=>readLabRecipe({...initialRecipe('wall'),weapon:'staff'}));
  assert.throws(()=>readLabRecipe({...initialRecipe('shield'),version:2}));
  assert.throws(()=>decodeContact(bytesOf('shield').slice(0,900)));
});
