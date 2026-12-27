import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORCHESTRA } from '../src/orchestra.mjs';
import { selectTake, loadRecordedSamples } from '../src/recorded-samples.mjs';
import { blankProject, newTrack, INSTRUMENTS } from '../src/core.mjs';
import { encodeMIDI } from '../src/audio.mjs';
import { renderEffect } from '../src/effect-sources.mjs';

const read = path => fs.readFile(new URL('../assets/' + path, import.meta.url));
const json = async path => JSON.parse(await read(path));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function checkWav(wav) {
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt32LE(24), 32000);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.length, 44 + wav.readUInt32LE(40));
  assert.equal(wav.readInt16LE(44), 0);
  assert.equal(wav.readInt16LE(wav.length - 2), 0);
  let peak = 0;
  for (let i = 44; i < wav.length; i += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
  assert(peak > 320 && peak < 32767, 'silent or clipped output');
}

test('83 distinct recordings match their sources, playable keys and PCM hashes', async () => {
  const {sounds} = await json('orchestra/sources.json');
  const output = await json('orchestra/rendered.json');
  assert.equal(Object.keys(ORCHESTRA).length, 73);
  const takes = Object.values(ORCHESTRA).flatMap(p => p.takes);
  assert.deepEqual(takes.map(t => t.id), sounds.map(s => s.id));
  assert.equal(new Set(sounds.map(s => s.inputSha256)).size, 83);
  assert.equal(new Set(sounds.map(s => output[s.id].wavSha256)).size, 83);
  const known = new Set((await json('instruments/sources.json')).sounds.map(s => s.inputSha256));
  for (const [i, take] of takes.entries()) {
    const source = sounds[i];
    assert(!known.has(source.inputSha256));
    assert.equal(source.license, 'CC0-1.0');
    assert.match(source.source, /\/blob\/[0-9a-f]{40}\//);
    const wav = await read(take.path);
    checkWav(wav);
    assert.equal(wav.length, 44 + 2 * source.lengthFrames);
    assert.equal(hash(wav), output[take.id].wavSha256);
  }
});

test('string articulations share sounding roots and all woodwinds select the nearest recording', async () => {
  for (const [id, root] of Object.entries({violin:60, viola:62, cello:50, contrabass:36})) {
    for (const type of ['Sustain','Spiccato','Tremolo','Pizzicato']) {
      assert.equal(ORCHESTRA[id + type].takes[0].root, root);
    }
  }
  for (const id of ['flute','piccolo','clarinet','oboe','bassoon']) {
    for (const mode of ['Sustain','Short']) {
      const instrument = id + mode;
      const [low, high] = ORCHESTRA[instrument].takes;
      const mid = Math.floor((low.root + high.root) / 2);
      for (const [pitch, take] of [[21,low],[mid,low],[mid+1,high],[108,high]]) {
        const note = {pitch, velocity:127};
        assert.equal(selectTake(instrument, note).id, take.id);
        assert.deepEqual(Object.keys(await loadRecordedSamples([{instrument,notes:[note]}])), [take.id]);
      }
    }
  }
});

test('each new instrument exports a program or the exact channel ten percussion key', () => {
  for (const [id, {drum, midi, takes}] of Object.entries(ORCHESTRA)) {
    const score = blankProject('orchestra');
    const track = newTrack('voice', '楽器', id);
    track.notes = [{id:'tap', start:0, duration:480, pitch:takes[0].root, velocity:99}];
    score.tracks = [track];
    assert.equal(INSTRUMENTS[id].name, ORCHESTRA[id].name);
    if (drum) assert.equal(takes[0].root, drum);
    assert(Buffer.from(encodeMIDI(score)).includes(Buffer.from(drum ? [0x99, drum] : [0xc0, midi])), id);
  }
});

test('13 motion, 22 element and 43 game cues rebuild byte for byte without duplicate audio', async t => {
  const temp = await fs.mkdtemp(join(tmpdir(), 'aimusic-effects-'));
  t.after(() => fs.rm(temp, {recursive:true,force:true}));
  const script = fileURLToPath(new URL('../scripts/render-effects.mjs', import.meta.url));
  const result = spawnSync(process.execPath, [script,temp], {encoding:'utf8'});
  assert.equal(result.status, 0, result.stderr);
  const fingerprints = new Set();
  for (const [name, count] of Object.entries({motion:13, elements:22, signals:43})) {
    const bank = await json('effects/' + name + '.json');
    assert.equal(bank.presets.length, count);
    for (const {id} of bank.presets) {
      const wav = await read('effects/' + id + '.wav');
      checkWav(wav);
      assert.deepEqual(await fs.readFile(join(temp,id + '.wav')), wav);
      assert(!fingerprints.has(hash(wav)), id);
      fingerprints.add(hash(wav));
    }
  }
});

test('measured pitch moves, holds or varies independently of the harmonic envelope', async () => {
  const {presets} = await json('effects/motion.json');
  function pitch(id, at) {
    const {left} = renderEffect(presets.find(p => p.id === id));
    const edges = [];
    for (let i = (at-25)*32; i < (at+25)*32; i++) {
      if (left[i] <= 0 && left[i+1] > 0) edges.push(i);
    }
    return 32000 * (edges.length - 1) / (edges.at(-1) - edges[0]);
  }
  assert(pitch('fall', 70) > 840 && pitch('fall', 810) < 460);
  assert(pitch('rise-hold', 60) < 470);
  for (const ms of [510, 770]) assert(Math.abs(pitch('rise-hold', ms)-880) < 2);
  assert(pitch('bounce', 390) < 265 && pitch('bounce', 570) > 550);
  assert(Math.abs(pitch('two-step', 380)-622) < 2);
  for (const ms of [90, 790]) assert(Math.abs(pitch('colour-open', ms)-660) < 2);
});

test('malformed or unbounded layers are rejected before producing a WAV', async () => {
  const preset = (await json('effects/motion.json')).presets[0];
  for (const change of [{pitch:[[0,440],[0,880],[900,440]]}, {durationMs:Infinity},
      {type:'noise',seed:0}, {type:'ring',ratio:NaN}, {level:[[0,.2],[900,0]]},
      {vibrato:{fromHz:2,toHz:14,cents:900}}]) {
    assert.throws(() => renderEffect({...preset, voices:[{...preset.voices[0], ...change}]}), RangeError);
  }
});
