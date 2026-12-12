import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../assets/equipment/', import.meta.url);
const read = name => readFile(new URL(name, root));

test('equipment sources preserve separate gestures and adjacent loop seams', async () => {
  const source = JSON.parse(await read('sources.json'));
  const rendered = JSON.parse(await read('rendered.json'));
  const expected = ['heater-start', 'heater-steady-loop', 'heating-room-pipes-loop', 'shower-valve-handle', 'equipment-air-release', 'drain-pump-click-off', 'air-compressor-stop'];
  assert.deepEqual(source.sounds.map(s => s.id), expected);
  assert.deepEqual(source.sounds.map(s => s.mode), ['once','loop','loop','once','once','once','once']);
  const [start, steady] = source.sounds;
  assert.equal(start.inputSha256, steady.inputSha256);
  assert.ok(start.startFrame + start.lengthFrames < steady.startFrame);
  assert.equal(new Set(Object.values(rendered).map(r => r.wavSha256)).size, expected.length);
  for (const s of source.sounds) {
    const w = await read(s.id + '.wav');
    const r = rendered[s.id];
    assert.equal(s.license, 'CC0-1.0');
    assert.match(s.inputSha256, /^[a-f0-9]{64}$/);
    assert.equal(w.readUInt16LE(22), 1);
    assert.equal(w.readUInt32LE(24), 32000);
    assert.equal(w.length, 44 + s.lengthFrames * 2);
    assert.equal(createHash('sha256').update(w).digest('hex'), r.wavSha256);
    assert.ok(r.inputPeak > 0.02 && r.inputPeak < 1);
    const endpoints = [w.readInt16LE(w.length-2), w.readInt16LE(44)];
    assert.deepEqual(endpoints, s.mode === 'loop' ? r.sourceBoundary : [0,0]);
    let peak = 0;
    for (let i = 44; i < w.length; i += 2) peak = Math.max(peak, Math.abs(w.readInt16LE(i)));
    assert.ok(peak > 5000 && peak < 31000);
  }
});

test('the paired machinery examples reproduce and differ only at the two air placements', async () => {
  const { renderEquipmentScenes } = await import('../scripts/render-equipment-scenes.mjs');
  const {output, manifest} = await renderEquipmentScenes();
  assert.deepEqual(manifest, JSON.parse(await read('equipment-scenes-rendered.json')));
  for (const [name, wav] of Object.entries(output)) assert.deepEqual(wav, await read(name+'.wav'));
  const r = JSON.parse(await read('equipment-scenes.json'));
  const a = output['equipment-scene-early'], b = output['equipment-scene-late'];
  const raw = await read(r.accent.source + '.wav');
  const at = Object.values(r.variants).map(ms => ms*32);
  const len = r.accent.lengthMs*32;
  const changed = [0,0];
  for (let i=0; i<r.durationMs*32; i++) {
    const actual = a.readInt16LE(44+2*i)-b.readInt16LE(44+2*i);
    const mark = at.findIndex(start => i >= start && i < start+len);
    if (mark < 0) {
      assert.equal(actual, 0);
    } else {
      const j = i-at[mark];
      const expected = raw.readInt16LE(44+2*j) * r.accent.gain *
        Math.min(1,j/(r.accent.fadeInMs*32)) *
        Math.min(1,(len-1-j)/(r.accent.fadeOutMs*32)) * (mark ? -1 : 1);
      assert.ok(Math.abs(actual-expected) <= 1.000001);
      if (actual) changed[mark]++;
    }
  }
  assert.ok(changed.every(n => n > 1000));
});
