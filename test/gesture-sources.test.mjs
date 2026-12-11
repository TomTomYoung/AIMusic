import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { encodeWAV } from '../src/audio.mjs';
import { renderGesture } from '../src/gesture-sources.mjs';

const asset = name => new URL('../assets/gestures/' + name, import.meta.url);
const bank = JSON.parse(await fs.readFile(asset('recipes.json'), 'utf8'));
const [intro, top, fixed, rising] = bank.presets;
const waveform = preset => renderGesture(bank, preset).left;

test('all four source WAVs exactly reproduce from the editable JSON', async () => {
  assert.deepEqual(bank.presets.map(x => x.id), ['soft-two-notes', 'top-short', 'tail-fixed', 'tail-rising']);
  for (const preset of bank.presets) {
    const data = renderGesture(bank, preset);
    const wave = Buffer.from(encodeWAV(data, 1));
    assert.deepEqual(wave, await fs.readFile(asset(preset.id + '.wav')));
    assert.equal(wave.readUInt16LE(22), 1);
    assert.equal(wave.readUInt32LE(24), 32000);
    assert.equal(data.left[0], 0);
    assert.equal(Math.abs(data.left.at(-1)), 0);
    assert.ok(data.left.some(x => Math.abs(x) > .08));
    assert.ok(data.left.every(x => Math.abs(x) < .4));
  }
});

test('intro has an actual gap and the top is short and independent', () => {
  const data = waveform(intro);
  assert.deepEqual(intro.notes.map(n => [n.fromHz, n.toHz]), [[495, 495], [660, 660]]);
  assert.equal(data.length, 6528);
  assert.ok(data.slice(2656, 3328).every(x => x === 0));
  assert.ok(data.slice(330, 2200).some(x => x !== 0));
  assert.ok(data.slice(3658).some(x => x !== 0));
  assert.equal(waveform(top).length, 3904);
});

test('tails vary only pitch; the rising version has increasing measured frequency', () => {
  const {toHz, ...rest} = rising.notes[0];
  assert.deepEqual({...rest, toHz: 1320}, fixed.notes[0]);
  assert.ok(toHz > 1320);
  const zeroCrossings = (data, from, to) => {
    let count = 0;
    for (let i = from + 1; i < to; i++) if (data[i-1] < 0 && data[i] >= 0) count++;
    return count;
  };
  const a = waveform(fixed), b = waveform(rising);
  assert.equal(a.length, b.length);
  assert.equal(a.length, 29824);
  const early = [3200, 6400], late = [19200, 22400];
  assert.equal(zeroCrossings(a, ...early), zeroCrossings(a, ...late));
  assert.ok(zeroCrossings(b, ...early) + 10 < zeroCrossings(b, ...late));
  assert.ok(zeroCrossings(a, ...late) + 15 < zeroCrossings(b, ...late));
});

test('unknown model and non-finite or out-of-range recipe fields are rejected', () => {
  assert.throws(() => renderGesture({...bank, model: 'future'}, intro), RangeError);
  for (const bad of [{offsetMs: -1}, {releaseMs: Infinity}, {toHz: 4000}, {level: .5}]) {
    assert.throws(() => renderGesture(bank, {notes: [{...intro.notes[0], ...bad}]}), RangeError);
  }
});
