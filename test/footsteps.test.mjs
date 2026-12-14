import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
const dir = new URL('../assets/footsteps/', import.meta.url);
const load = name => fs.readFile(new URL(name, dir));
const bank = JSON.parse(await load('sources.json'));
const rendered = JSON.parse(await load('rendered.json'));

test('each surface keeps two distinct, nonoverlapping footsteps from the same source recording', async () => {
  assert.equal(bank.sounds.length, 14);
  const fingerprints = new Set();
  for (const surface of ['stone','wood','gravel','grass','dirt','metal','water']) {
    const group = bank.sounds.filter(s => s.sourceGroup === surface);
    assert.equal(group.length, 2);
    assert.equal(group[0].inputSha256, group[1].inputSha256);
    assert.equal(group[0].gainDb, group[1].gainDb);
    assert.ok(group[0].startFrame + group[0].lengthFrames < group[1].startFrame);
    for (const source of group) {
      const wave = await load(source.id + '.wav');
      const meta = rendered[source.id];
      assert.equal(source.mode, 'once');
      assert.equal(source.license, 'CC0-1.0');
      assert.equal(wave.readUInt16LE(22), 1);
      assert.equal(wave.readUInt32LE(24), 32000);
      assert.equal(wave.readUInt32LE(40), 2 * source.lengthFrames);
      assert.equal(wave.readInt16LE(44), 0);
      assert.equal(wave.readInt16LE(wave.length-2), 0);
      const hash = createHash('sha256').update(wave).digest('hex');
      assert.equal(hash, meta.wavSha256);
      let max = 0;
      for (let i = 44; i < wave.length; i += 2) max = Math.max(max, Math.abs(wave.readInt16LE(i)));
      assert.ok(max > 3000 && max < 31000);
      fingerprints.add(hash);
    }
  }
  assert.equal(fingerprints.size, 14);
});

test('exploration objects are distinct credited one-shots with bounded PCM', async () => {
  const props = new URL('../assets/props/', import.meta.url);
  const pack = JSON.parse(await fs.readFile(new URL('sources.json', props)));
  const meta = JSON.parse(await fs.readFile(new URL('rendered.json', props)));
  assert.deepEqual(pack.sounds.map(x => x.id), ['latch-click','single-splash','match-extinguish','creaking-door','bottle-cork','flint-strike','lock-turn','light-chain','keyring-jingle','coins-drop','rope-tight-long','rope-tight-short','straw-rustle','straw-crunch','dry-leaves-crunch','sand-pour-pile','sand-pour-wood','paper-page-flip','book-page-turn','paper-tear','pencil-write-short','paper-stack-drop','wooden-chest-open','wooden-chest-latch-down','old-floorboard-creak-1','old-floorboard-creak-2','cave-water-drop','basement-water-drop']);
  assert.equal(new Set(Object.values(meta).map(s => s.wavSha256)).size, pack.sounds.length);
  for (const group of ['rope-tension','straw']) {
    const takes = pack.sounds.filter(s => s.sourceGroup === group);
    assert.equal(takes.length, 2);
    assert.equal(takes[0].inputSha256, takes[1].inputSha256);
    assert.ok(takes[0].startFrame + takes[0].lengthFrames < takes[1].startFrame);
  }
  for (const s of pack.sounds) {
    assert.match(s.inputSha256, /^[a-f0-9]{64}$/);
    const wave = await fs.readFile(new URL(s.id + '.wav', props));
    assert.equal(s.mode, 'once');
    assert.equal(s.license, 'CC0-1.0');
    assert.equal(wave.readUInt16LE(22), 1);
    assert.equal(wave.readUInt32LE(24), 32000);
    assert.equal(wave.length, 44 + s.lengthFrames * 2);
    assert.equal(wave.readInt16LE(44), 0);
    assert.equal(wave.readInt16LE(wave.length-2), 0);
    const hash = createHash('sha256').update(wave).digest('hex');
    assert.equal(hash, meta[s.id].wavSha256);
    let max = 0;
    for (let i=44; i<wave.length; i+=2) max = Math.max(max, Math.abs(wave.readInt16LE(i)));
    assert.ok(max > 5000 && max < 31000);
  }
});

test('contact, impacts and fractures stay distinct and match credited PCM', async () => {
  const root = new URL('../assets/impact/', import.meta.url);
  const src = JSON.parse(await fs.readFile(new URL('sources.json',root),'utf8'));
  const meta = JSON.parse(await fs.readFile(new URL('rendered.json',root),'utf8'));
  assert.deepEqual(src.sounds.map(s=>s.id), ['balloon-pop','small-stones-fall','glass-bottle-break','ceramic-pot-break','ice-tray-crack','glass-pieces-contact','wood-sticks-snap','wood-sticks-crunch','wine-glass-finger-tap','glass-jar-set-wood','ceramic-cup-nail-tap','ceramic-lid-scrape','porcelain-shards-contact','pottery-fragments-drop','ice-cube-into-glass','ice-surface-scrape']);
  assert.equal(new Set(Object.values(meta).map(s=>s.wavSha256)).size, src.sounds.length);
  for (const s of src.sounds) {
    const wav = await fs.readFile(new URL(s.id+'.wav',root));
    assert.equal(s.license,'CC0-1.0');
    assert.equal(s.mode,'once');
    assert.equal(wav.readUInt16LE(22),1);
    assert.equal(wav.readUInt32LE(24),32000);
    assert.equal(wav.length,44+s.lengthFrames*2);
    assert.equal(wav.readInt16LE(44),0);
    assert.equal(wav.readInt16LE(wav.length-2),0);
    assert.equal(createHash('sha256').update(wav).digest('hex'),meta[s.id].wavSha256);
    assert.match(s.inputSha256, /^[a-f0-9]{64}$/);
    assert.ok(meta[s.id].inputPeak > .01 && meta[s.id].inputPeak < 1);
    let peak = 0;
    for (let i=44; i<wav.length; i+=2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
    assert.ok(peak > 6000 && peak < 31000, s.id);
  }
});


test('glass example matches its recipe and adds the pieces only after 190ms', async () => {
  const root = new URL('../assets/impact/', import.meta.url);
  const read = p => fs.readFile(new URL(p, root));
  const {renderFractureExample} = await import('../scripts/render-fracture-example.mjs');
  const [bottle, pieces, demo] = await Promise.all(
    ['glass-bottle-break.wav','glass-pieces-contact.wav','glass-break-then-pieces.wav'].map(read));
  assert.deepEqual(await renderFractureExample(), demo);
  assert.notDeepEqual(pieces, bottle);
  const delay = 190*32;
  const frames = Math.max((bottle.length-44)/2, delay+(pieces.length-44)/2);
  assert.equal(demo.length, 44+2*frames);
  const at = (w,i) => i >= 0 && 44+2*i < w.length ? w.readInt16LE(44+2*i) : 0;
  for(let i=0;i<frames;i++){
    assert.equal(at(demo,i), Math.round(.85*at(bottle,i)+.36*at(pieces,i-delay)) || 0);
  }
});
