import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';

const dir = new URL('../assets/ambience/', import.meta.url);
const read = filename => fs.readFile(new URL(filename, dir));
const bank = JSON.parse(await read('sources.json'));
const rendered = JSON.parse(await read('rendered.json'));

test('ambience recordings have pinned provenance, valid audio and checked boundaries', async () => {
  const loops = [
    'wind-in-leaves', 'cave-drip-loop', 'wick-crackle-loop', 'brook-loop', 'tin-roof-rain-loop',
    'coastal-surf-loop', 'cabin-room-tone-loop', 'campfire-loop', 'wood-stove-loop',
    'light-rain-loop', 'leaf-rain-loop', 'heavy-rain-loop',
    'river-rocks-loop', 'storm-drain-loop', 'night-crickets-loop', 'marsh-frogs-loop'
  ];
  assert.deepEqual(bank.sounds.map(s => s.mode), [...loops.map(() => 'loop'), 'once', 'once']);
  assert.deepEqual(bank.sounds.map(s => s.id), [...loops, 'cave-drip-once', 'thunder-clap-once']);
  assert.equal(new Set(bank.sounds.slice(0, loops.length).map(s => s.inputSha256)).size, loops.length);
  assert.deepEqual(bank.sounds.filter(s => s.monoMix).map(s => [s.id, s.monoMix]), [['thunder-clap-once', 'stereo-average']]);
  assert.ok(bank.sounds.at(-1).fadeOutFrames > bank.sounds.at(-1).edgeFrames);
  for (const sound of bank.sounds) {
    const wave = await read(sound.id + '.wav');
    const meta = rendered[sound.id];
    assert.equal(sound.license, 'CC0-1.0');
    assert.match(sound.inputFormat, /HQ preview MP3/);
    assert.match(sound.inputSha256, /^[\da-f]{64}$/);
    assert.equal(wave.toString('ascii',0,4), 'RIFF');
    assert.equal(wave.toString('ascii',36,40), 'data');
    assert.equal(wave.readUInt16LE(22), 1);
    assert.equal(wave.readUInt32LE(24), 32000);
    assert.equal(wave.readUInt16LE(34), 16);
    assert.equal(wave.length, 44 + 2 * sound.lengthFrames);
    assert.equal(meta.frames, sound.lengthFrames);
    assert.equal(createHash('sha256').update(wave).digest('hex'), meta.wavSha256);
    const pcm = Array.from({length:meta.frames}, (_, i) => wave.readInt16LE(44 + 2*i));
    const first = pcm[0], last = pcm.at(-1);
    assert.equal(first, meta.firstSample);
    assert.equal(last, meta.lastSample);
    assert.ok(meta.inputPeak < 1);
    assert.ok(pcm.every(x => Math.abs(x) < 31000));
    assert.ok(pcm.some(x => Math.abs(x) > 1000));
    if (sound.mode === 'loop') {
      assert.equal(meta.sourceBoundary.length, 2);
      assert.deepEqual([last,first], meta.sourceBoundary);
      assert.ok(Math.abs(first-last) < 512, sound.id + ' large sample step at wrap');
    } else {
      assert.deepEqual(meta.sourceBoundary, []);
      assert.equal(first, 0);
      assert.equal(last, 0);
    }
  }
});
