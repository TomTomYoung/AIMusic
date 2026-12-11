import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';

const folder = new URL('../examples/se/cue-collection/', import.meta.url);
function samples(wav) {
  assert.equal(wav.toString('ascii',0,4),'RIFF');
  assert.equal(wav.readUInt32LE(24),32000);
  const start=wav.indexOf('data')+8;
  return wav.subarray(start,start+wav.readUInt32LE(start-4));
}

for (const [prefix, reel] of [['m','metal-10.wav'], ['e','tv-10.wav']]) {
  test(reel+' contains ten distinct downloadable cues in audition order',async()=>{
    const names=(await readdir(folder)).filter(name=>new RegExp('^'+prefix+'[0-9]{2}-').test(name)).sort();
    const html=await readFile(new URL('../cue-collection.html',import.meta.url),'utf8');
    assert.equal(names.length,10);
    const sections=[], hashes=new Set();
    for (const [i,name] of names.entries()) {
      const file=await readFile(new URL(name,folder));
      const audio=samples(file);
      assert.ok(audio.some(sample=>sample!==0));
      assert.ok(html.includes(name+'" download'));
      if(prefix==='m') assert.ok(file.includes(Buffer.from('creativecommons.org/')));
      hashes.add(createHash('sha256').update(audio).digest('hex'));
      if (i) sections.push(Buffer.alloc(32000*.42*2));
      sections.push(audio);
    }
    assert.equal(hashes.size,10);
    assert.deepEqual(samples(await readFile(new URL(reel,folder))),Buffer.concat(sections));
  });
}
