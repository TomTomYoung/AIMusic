import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { encodeWAV } from '../src/audio.mjs';
import { renderRise, riseHz, RISE_MODEL, RISE_PRESETS, RISE_SAMPLE_RATE } from '../src/rise-sources.mjs';

test('each published source and recipe regenerates exactly', async () => {
  const waves = [];
  for (const preset of RISE_PRESETS) {
    const dir = new URL('../assets/rise/', import.meta.url);
    const { model, ...recipe } = JSON.parse(await fs.readFile(new URL(preset.id + '.json', dir), 'utf8'));
    assert.equal(model, RISE_MODEL);
    assert.deepEqual(recipe, preset);
    const wave = Buffer.from(encodeWAV(renderRise(recipe), 1));
    assert.deepEqual(wave, await fs.readFile(new URL(preset.id + '.wav', dir)));
    assert.equal(wave.readUInt16LE(22), 1);
    assert.equal(wave.readUInt32LE(24), 32000);
    waves.push(wave);
  }
  for (let i = 0; i < waves.length; i++) for (let j = 0; j < i; j++) assert.notDeepEqual(waves[i], waves[j]);
});

test('sources rise continuously, with matched levels and no abrupt start or cutoff', () => {
  for (const preset of RISE_PRESETS) {
    let last = riseHz(preset, 0);
    assert.equal(last, 440);
    for (let ms = 1; ms <= preset.riseMs; ms++) {
      const next = riseHz(preset, ms);
      assert.ok(next > last);
      last = next;
    }
    assert.equal(riseHz(preset, 870), 1320);
    const { left } = renderRise(preset);
    assert.equal(left.length, 39040);
    assert.equal(Math.abs(left[0]), 0);
    assert.equal(Math.abs(left.at(-1)), 0);
    assert.ok(Math.max(...left.slice(0, 320).map(Math.abs)) < .015);
    const rms = (start, end) => Math.sqrt(left.slice(start, end).reduce((a, b) => a + b ** 2, 0) / (end - start));
    assert.ok(Math.abs(rms(0, left.length) - .125) < .000001);
    assert.ok(rms(900 * RISE_SAMPLE_RATE / 1000, 1000 * RISE_SAMPLE_RATE / 1000) > .07);
    assert.ok(Math.max(...left.map(Math.abs)) < .88);
  }
  const sine = renderRise(RISE_PRESETS[0]).left;
  const count = (start, end) => {
    let rising = 0;
    for (let i = start + 1; i < end; i++) if (sine[i - 1] < 0 && sine[i] >= 0) rising++;
    return rising;
  };
  assert.ok(count(6400, 9600) < count(14400, 17600));
  assert.equal(count(24000, 27200), 132);
});

test('reject impossible, non-finite or uncontrolled recipes', () => {
  for (const change of [{fromHz: 1400}, {holdMs: Infinity}, {attackMs: 0}, {rms: .5}, {voice: 'unknown'}]) {
    assert.throws(() => renderRise({...RISE_PRESETS[0], ...change}), RangeError);
  }
});
