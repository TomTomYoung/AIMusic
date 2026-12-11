import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { blankProject, newTrack } from '../src/core.mjs';
import { selectTake, loadRecordedSamples } from '../src/recorded-samples.mjs';
import { renderProjectPCM, encodeMIDI } from '../src/audio.mjs';

const assets = new URL('../assets/', import.meta.url);
const read = file => fs.readFile(new URL(file, assets));
const json = async file => JSON.parse(await read(file));

test('all 18 instrument recordings match the credited cuts and distributed PCM', async () => {
  const {sounds} = await json('instruments/sources.json');
  const output = await json('instruments/rendered.json');
  assert.equal(sounds.length, 18);
  assert.equal(new Set(sounds.map(s => s.inputSha256)).size, 18);
  for (const s of sounds) {
    const wav = await read('instruments/' + s.id + '.wav');
    assert.equal(s.license, 'CC0-1.0');
    assert.equal(wav.length, 44 + 2 * s.lengthFrames);
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 32000);
    assert.equal(wav.readInt16LE(44), 0);
    assert.equal(wav.readInt16LE(wav.length - 2), 0);
    assert.equal(createHash('sha256').update(wav).digest('hex'), output[s.id].wavSha256);
  }
});

test('piano selects the nearest root and the requested strike at the key and velocity boundaries', async () => {
  const track = newTrack('keys', 'ピアノ', 'grandPiano');
  track.volume = 1;
  track.pan = -1;
  const score = blankProject('takes');
  score.master = 1;
  score.tracks = [track];
  for (const [pitch, region] of [[21,'low'],[48,'low'],[49,'mid'],[72,'mid'],[73,'high'],[108,'high']]) {
    for (const [velocity, layer] of [[79,'soft'],[80,'strong']]) {
      assert.equal(selectTake('grandPiano', {pitch,velocity}).id, 'piano-' + region + '-' + layer);
    }
  }
  for (const pitch of [36,60,84]) for (const velocity of [79,80]) {
    track.notes = [{id:'note', start:0, duration:480, pitch, velocity}];
    const id = selectTake('grandPiano', track.notes[0]).id;
    const bank = await loadRecordedSamples([track]);
    assert.deepEqual(Object.keys(bank), [id]);
    const original = await read('instruments/' + id + '.wav');
    const result = await renderProjectPCM(score, {sampleRate:48000});
    const gain = .26 * velocity / 127;
    for (let n = 100; n < 4800; n += 13) {
      const sample = original.readInt16LE(44 + 4 * n) / 32768;
      assert.ok(Math.abs(result.left[3*n] - gain*sample) < 1e-7);
    }
  }
});

test('recorded drums use distinct WAV takes and export correct GM percussion notes on channel ten', async () => {
  for (const [id, pitch, takeId] of [['recordedHatClosed',42,'hat-closed'],['recordedHatOpen',46,'hat-open'],['recordedKick',36,'acoustic-kick'],['recordedSnare',38,'acoustic-snare']]) {
    const score = blankProject('hats');
    const track = newTrack('hat', 'Hat', id);
    track.notes = [{id:'tap', start:0, duration:240, pitch, velocity:100}];
    score.tracks = [track];
    assert.ok(Buffer.from(encodeMIDI(score)).includes(Buffer.from([0x99,pitch])));
    assert.deepEqual(Object.keys(await loadRecordedSamples([track])), [takeId]);
    const pcm = await renderProjectPCM(score, {sampleRate:48000});
    assert.ok(pcm.left.some(x => Math.abs(x) > 1e-5), id);
  }
});

test('8 components, 9 interface sounds and both example mixes regenerate byte for byte', async t => {
  const temp = await fs.mkdtemp(join(tmpdir(), 'aimusic-game-sounds-'));
  t.after(() => fs.rm(temp, {recursive:true,force:true}));
  const render = new URL('../scripts/render-game-sounds.mjs', import.meta.url);
  const {fileURLToPath} = await import('node:url');
  const proc = spawnSync(process.execPath, [fileURLToPath(render),temp], {encoding:'utf8'});
  assert.equal(proc.status, 0, proc.stderr);
  const impact = await json('game-sounds/impacts.json');
  const ui = await json('game-sounds/interface.json');
  assert.deepEqual([impact.parts.length, ui.presets.length, impact.examples.length], [8,9,2]);
  const entries = [...impact.parts,...ui.presets,...impact.examples];
  const all = new Map();
  for (const e of entries) {
    const wav = await fs.readFile(join(temp, e.id + '.wav'));
    assert.deepEqual(wav, await read('game-sounds/' + e.id + '.wav'));
    assert.equal(wav.readInt16LE(44), 0);
    assert.equal(wav.readInt16LE(wav.length - 2), 0);
    all.set(e.id, wav.subarray(44));
  }
  assert.equal(new Set([...all.values()].map(pcm => createHash('sha256').update(pcm).digest('hex'))).size, 19);
  const small = all.get('small-burst'), large = all.get('collapse');
  assert.deepEqual(small.subarray(0, 3200), large.subarray(0, 3200));
  assert.ok(large.length > small.length * 3);
  for (const example of impact.examples) {
    const out = all.get(example.id);
    for (let i = 0; i < out.length / 2; i++) {
      let sum = 0;
      for (const [id, ms, gain] of example.layers) {
        const pos = 2 * (i - 32 * ms), part = all.get(id);
        if (pos >= 0 && pos < part.length) sum += part.readInt16LE(pos) * gain;
      }
      assert.ok(Math.abs(out.readInt16LE(i*2) - sum) <= 3);
    }
  }
});
