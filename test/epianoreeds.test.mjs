import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../assets/epianoreeds/', import.meta.url);
const read = name => readFile(new URL(name, root));
test('epianoreeds recordings preserve independent source and playback boundaries', async () => {
  const sources = JSON.parse(await read('sources.json')).sounds;
  const r = JSON.parse(await read('rendered.json'));
  assert.deepEqual(sources.map(s => [s.id,s.mode]), [
    ['wurlitzer-a1-soft','once'],['wurlitzer-a1-hard','once'],['pianet-a1-soft','once'],['pianet-a1-hard','once'],['pianet-a1-release','once'],['wurlitzer-cs4-soft','once'],['wurlitzer-cs4-hard','once'],['pianet-cs4-soft','once'],['pianet-cs4-hard','once'],['pianet-cs4-release','once']
  ]);
  assert.equal(new Set(sources.map(s => s.inputSha256)).size, 10);
  for (const s of sources) {
    const wav = await read(s.id + '.wav');
    assert.equal(s.license, 'CC-BY-3.0');
    assert.equal(s.inputGainDb, -3);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 32000);
    assert.equal(wav.length, 44 + s.lengthFrames*2);
    assert.equal(createHash('sha256').update(wav).digest('hex'), r[s.id].wavSha256);
    assert.deepEqual([wav.readInt16LE(wav.length-2),wav.readInt16LE(44)], s.mode === 'loop' ? r[s.id].sourceBoundary : [0,0]);
    assert.ok(r[s.id].inputPeak > .008 && r[s.id].inputPeak < 1);
  }
});
