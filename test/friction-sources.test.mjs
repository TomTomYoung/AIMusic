import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
const dir = new URL('../assets/friction/', import.meta.url);
const hashes = {
  'bowed-cylinder': 'e874f36a341eea3a731e004f210f291e8c7beedec3c42d79605d8176cbaaab35',
  'bowed-cymbal': '9e8ca2776a22e7fadf78a5a07ee69830b5a1a87561af0a101e67d1cbbc794af3',
  'wine-glass-rim': 'bf156700f7452450d6460e491ee4a07dec974d31278d08594ccb2d608aeca5de',
};
test('credited friction recordings are unchanged, bounded and level-matched PCM', async () => {
  const { sampleRate, durationMs, sources } = JSON.parse(await fs.readFile(new URL('sources.json', dir)));
  assert.deepEqual(sources.map(s => s.id), Object.keys(hashes));
  for (const { id, license, page, sourceSha256 } of sources) {
    const wave = await fs.readFile(new URL(id + '.wav', dir));
    assert.equal(createHash('sha256').update(wave).digest('hex'), hashes[id]);
    assert.equal(license, 'CC0-1.0');
    assert.match(page, /^https:/);
    assert.match(sourceSha256, /^[0-9a-f]{64}$/);
    assert.equal(wave.toString('ascii', 0, 4), 'RIFF');
    assert.equal(wave.readUInt16LE(20), 1);
    assert.equal(wave.readUInt16LE(22), 1);
    assert.equal(wave.readUInt32LE(24), sampleRate);
    assert.equal(wave.readUInt16LE(34), 16);
    const frames = durationMs * sampleRate / 1000;
    assert.equal(wave.length, 44 + 2 * frames);
    let energy = 0, peak = 0;
    for (let i = 0; i < frames; i++) {
      const x = wave.readInt16LE(44+2*i) / 32768;
      energy += x*x;
      peak = Math.max(peak, Math.abs(x));
    }
    assert.equal(wave.readInt16LE(44), 0);
    assert.equal(wave.readInt16LE(wave.length-2), 0);
    assert.ok(Math.abs(Math.sqrt(energy/frames)-.065) < .0002);
    assert.ok(peak < .82);
  }
});
