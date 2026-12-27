import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../assets/framedrum/', import.meta.url);
const read = name => readFile(new URL(name, root));
test('framedrum clips preserve their individual recordings and playback boundaries', async () => {
  const sources = JSON.parse(await read('sources.json')).sounds;
  const r = JSON.parse(await read('rendered.json'));
  assert.deepEqual(sources.map(s => [s.id,s.mode]), [
    ['framedrum-large-open','once'],['framedrum-large-muted','once'],['framedrum-large-contact','once'],['framedrum-small-open','once'],['framedrum-small-muted','once'],['framedrum-small-contact','once']
  ]);
  assert.equal(new Set(sources.map(s => s.inputSha256)).size, 6);
  for (const s of sources) {
    const wav = await read(s.id + '.wav');
    assert.equal(s.license, 'CC0-1.0');
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 32000);
    assert.equal(wav.length, 44 + s.lengthFrames*2);
    assert.equal(createHash('sha256').update(wav).digest('hex'), r[s.id].wavSha256);
    assert.deepEqual([wav.readInt16LE(wav.length-2),wav.readInt16LE(44)], s.mode === 'loop' ? r[s.id].sourceBoundary : [0,0]);
    const contact = s.id.endsWith('-contact');
    assert.ok(r[s.id].inputPeak > (contact ? .0005 : .003) && r[s.id].inputPeak < 1);
    let peak = 0;
    for (let i = 44; i < wav.length; i += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
    assert.ok(peak > (contact ? 350 : 2800) && peak < 0.94 * 32767);
    if (contact) assert.ok(peak < 1000, 'preserve the naturally quiet contact');
  }
  for (const size of ['large', 'small']) {
    const open = sources.find(s => s.id === `framedrum-${size}-open`);
    const muted = sources.find(s => s.id === `framedrum-${size}-muted`);
    assert.equal(open.gainDb, muted.gainDb);
    assert.ok(open.lengthFrames > 2 * muted.lengthFrames);
  }
});
