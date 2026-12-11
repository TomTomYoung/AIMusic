import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';

const dir = new URL('../assets/percussion/', import.meta.url);
const read = name => fs.readFile(new URL(name, dir));
const bank = JSON.parse(await read('sources.json'));
const rendered = JSON.parse(await read('rendered.json'));
const load = async id => {
  const wav = await read(id + '.wav');
  const pcm = Array.from({length:(wav.length - 44) / 2}, (_, i) => wav.readInt16LE(44 + 2 * i));
  return {wav, pcm};
};
const rms = (pcm, a, b) => Math.sqrt(pcm.slice(a,b).reduce((s,x) => s + x*x,0) / (b-a));

test('real percussion WAVs match source provenance, pinned bytes and onset levels', async () => {
  assert.deepEqual(bank.sources.map(x => x.id), ['triangle-open', 'triangle-muted', 'finger-cymbal', 'glockenspiel-c7', 'wood-block-tap', 'stone-on-stone', 'metal-bar-hit', 'leather-jacket-pat', 'bone-rattle-short']);
  for (const source of bank.sources) {
    const meta = rendered.files[source.id];
    const {wav, pcm} = await load(source.id);
    assert.equal(source.license, 'CC0-1.0');
    assert.match(source.inputSha256, /^[0-9a-f]{64}$/);
    assert.equal(wav.toString('ascii',0,4), 'RIFF');
    assert.equal(wav.toString('ascii',36,40), 'data');
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 32000);
    assert.equal(wav.readUInt16LE(34), 16);
    assert.equal(wav.readUInt32LE(40), meta.frames * 2);
    assert.equal(pcm.length, meta.frames);
    assert.equal(createHash('sha256').update(wav).digest('hex'), meta.wavSha256);
    const onset = source.onsetFrame - source.startFrame;
    const peak = Math.max(...pcm.slice(onset, onset + source.onsetWindowFrames).map(Math.abs));
    assert.equal(peak, bank.targetOnsetPeak);
    assert.ok(pcm.every(x => Math.abs(x) <= 32766));
  }
});

test('same-instrument triangle comparison preserves the muted and free decay', async () => {
  const a = (await load('triangle-open')).pcm, b = (await load('triangle-muted')).pcm;
  assert.ok(a.length > 128000);
  assert.ok(b.length > 40000);
  assert.ok(rms(a, 19200, 28800) > 5 * rms(b, 19200, 28800));
  assert.ok(rms(a, 19200, 28800) > 30);
  assert.match(bank.sources[2].inputFormat, /MP3/);
});

test('reverse glockenspiel is the exact PCM reverse of the dry one-shot', async () => {
  const {pcm: one} = await load('glockenspiel-c7');
  const {wav, pcm: reversed} = await load('glockenspiel-reverse');
  const meta = rendered.files['glockenspiel-reverse'];
  assert.equal(meta.reverseOf, 'glockenspiel-c7');
  assert.equal(one.length, 48000);
  assert.equal(meta.frames, reversed.length);
  assert.equal(createHash('sha256').update(wav).digest('hex'), meta.wavSha256);
  assert.ok(Math.abs(one[0]) < 32 && Math.abs(one.at(-1)) < 32);
  assert.deepEqual(reversed, one.slice().reverse());
  assert.ok(rms(reversed, 36000, 48000) > 5 * rms(reversed, 0, 12000));
});
