import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {encodeWAV} from '../src/audio.mjs';
import {decodeReference, readRecipe, renderSE, sourceHash} from '../src/se.mjs';

const bytes = fs.readFileSync(new URL('../examples/se/critical-v4.wav',import.meta.url));
const base = JSON.parse(fs.readFileSync(new URL('../examples/se/critical-v4.json',import.meta.url)));
const ref = decodeReference(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const edit = changes => renderSE(ref, {...base,...changes});
const digest = value => createHash('sha256').update(value).digest('hex');
const at = ms => ms * 32;

test('unmodified reference reproduces the archived ADV WAV byte for byte',()=>{
  assert.equal(digest(bytes),sourceHash);
  assert.equal(digest(encodeWAV(edit({}))),sourceHash);
});
test('changing the wait shifts the entire impact without stretching it',()=>{
  const moved=edit({impactAtMs:323});
  for(const ch of ['left','right']){
    assert.deepEqual(moved[ch].slice(0,at(289)),ref[ch].slice(0,at(289)));
    assert.ok(moved[ch].slice(at(289),at(329)).every(x=>x===0));
    assert.deepEqual(moved[ch].slice(at(329)),ref[ch].slice(at(289)));
  }
});
test('shortening the fourth slash preserves the first three and the entire impact',()=>{
  const cut=edit({fourthDurationMs:18});
  for(const ch of ['left','right']){
    assert.deepEqual(cut[ch].slice(0,at(178)),ref[ch].slice(0,at(178)));
    assert.ok(cut[ch].slice(at(196),at(289)).every(x=>x===0));
    assert.deepEqual(cut[ch].slice(at(289)),ref[ch].slice(at(289)));
  }
});
test('two complementary impact bands offer distinct edits and leave all slashes untouched',()=>{
  const lo=edit({bodyDb:-12}),hi=edit({edgeDb:-12});
  for(const x of [lo,hi]) {
    assert.deepEqual(x.left.slice(0,at(289)),ref.left.slice(0,at(289)));
    assert.notDeepEqual(x.left.slice(at(289)),ref.left.slice(at(289)));
  }
  assert.notDeepEqual(lo.left,hi.left);
});
test('export and reopening the recipe render identically over the supported extremes',()=>{
  for(const impactAtMs of [195,600])for(const fourthDurationMs of [8,48]){
    const recipe={...base,impactAtMs,fourthDurationMs,edgeDb:9,bodyDb:9};
    const first=renderSE(ref,recipe),other=renderSE(ref,readRecipe(JSON.parse(JSON.stringify(recipe))));
    assert.ok(first.right.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
    assert.equal(digest(encodeWAV(first)),digest(encodeWAV(other)));
  }
  assert.equal(digest(encodeWAV(edit({}))),sourceHash);
});
test('rejects incompatible recipes and out-of-range values',()=>{
  for(const change of [{source:'new-source'},{version:2},{format:'aimusic-project'},{edgeDb:30},{impactAtMs:2.2},{bodyDb:null},{junk:1}]){
    assert.throws(()=>readRecipe({...base,...change}));
  }
});
