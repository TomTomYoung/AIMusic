import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../assets/claves/', import.meta.url);
const read = name => readFile(new URL(name, root));
test('claves recordings preserve independent source and playback boundaries', async () => {
  const sources = JSON.parse(await read('sources.json')).sounds;
  const r = JSON.parse(await read('rendered.json'));
  assert.deepEqual(sources.map(s => [s.id,s.mode]), [
    ['claves-1-soft','once'],['claves-1-medium','once'],['claves-1-hard','once'],['claves-2-soft','once'],['claves-2-medium','once'],['claves-2-hard','once']
  ]);
  assert.equal(new Set(sources.map(s => s.inputSha256)).size, 6);
  const pcmPeak = wav => Math.max(...Array.from({length: (wav.length-44)/2}, (_, i) => Math.abs(wav.readInt16LE(44+2*i))));
  for (const set of [1,2]) {
    const [a,b,c] = await Promise.all(['soft','medium','hard'].map(k => read('claves-'+set+'-'+k+'.wav').then(pcmPeak)));
    assert.ok(a < b && b < c);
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
