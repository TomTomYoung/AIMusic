import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../assets/tubularlayers/', import.meta.url);
const read = name => readFile(new URL(name, root));
test('tubularlayers recordings preserve independent source and playback boundaries', async () => {
  const sources = JSON.parse(await read('sources.json')).sounds;
  const r = JSON.parse(await read('rendered.json'));
  assert.deepEqual(sources.map(s => [s.id,s.mode]), [
    ['d4-soft','once'],['d4-hard','once'],['f4-soft','once'],['f4-hard','once']
  ]);
  assert.equal(new Set(sources.map(s => s.inputSha256)).size, 4);
  const pcmPeak = wav => { let p=0; for(let i=44;i<wav.length;i+=2) p=Math.max(p,Math.abs(wav.readInt16LE(i))); return p; };
  for (const set of ['d4','f4']) {
    const [a,b] = await Promise.all(['soft','hard'].map(k => read(set+'-'+k+'.wav').then(pcmPeak)));
    assert.ok(a < b);
  }
  for (const s of sources) {
    const wav = await read(s.id + '.wav');
    assert.equal(s.license, 'CC0-1.0');
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 32000);
    assert.equal(wav.length, 44 + s.lengthFrames*2);
    assert.equal(createHash('sha256').update(wav).digest('hex'), r[s.id].wavSha256);
    assert.deepEqual([wav.readInt16LE(wav.length-2),wav.readInt16LE(44)], s.mode === 'loop' ? r[s.id].sourceBoundary : [0,0]);
    assert.ok(r[s.id].inputPeak > .001 && r[s.id].inputPeak < 1);
  }
});
