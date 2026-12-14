import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../assets/foley/', import.meta.url);
const read = name => readFile(new URL(name, root));
test('foley clips preserve their individual recordings and playback boundaries', async () => {
  const sources = JSON.parse(await read('sources.json')).sounds;
  const r = JSON.parse(await read('rendered.json'));
  assert.deepEqual(sources.map(s => [s.id,s.mode]), [
    ['skin-gel-hand-squeeze','once'],['slime-wet-surface-impact','once'],['suction-cup-glass-release','once']
  ]);
  assert.equal(new Set(sources.map(s => s.inputSha256)).size, 3);
  for (const s of sources) {
    const wav = await read(s.id + '.wav');
    assert.equal(s.license, 'CC0-1.0');
    assert.equal(wav.readUInt16LE(22), 1);
    assert.equal(wav.readUInt32LE(24), 32000);
    assert.equal(wav.length, 44 + s.lengthFrames*2);
    assert.equal(createHash('sha256').update(wav).digest('hex'), r[s.id].wavSha256);
    assert.deepEqual([wav.readInt16LE(wav.length-2),wav.readInt16LE(44)], s.mode === 'loop' ? r[s.id].sourceBoundary : [0,0]);
    assert.ok(r[s.id].inputPeak > .009 && r[s.id].inputPeak < 1);
  }
});

test('the two gel examples preserve their common base and differ only at the two release placements', async () => {
  const { renderFoleyScenes } = await import('../scripts/render-foley-scenes.mjs');
  const {output, manifest} = await renderFoleyScenes();
  assert.deepEqual(manifest, JSON.parse(await read('foley-scenes-rendered.json')));
  for (const [name, wav] of Object.entries(output)) assert.deepEqual(wav, await read(name+'.wav'));
  const r = JSON.parse(await read('foley-scenes.json'));
  const a = output['gel-release-early'], b = output['gel-release-late'];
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
