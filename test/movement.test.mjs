import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';

const root = new URL('../assets/movement/',import.meta.url);
const manifest = JSON.parse(await fs.readFile(new URL('sources.json',root),'utf8'));
const rendered = JSON.parse(await fs.readFile(new URL('rendered.json',root),'utf8'));

test('movement groups retain independently placeable takes', async () => {
  assert.deepEqual(manifest.sounds.map(s=>s.id), ['step-mud-1','step-mud-2','cloth-rustle-1','cloth-rustle-2','step-bare-wood-1','step-bare-wood-2','step-boots-wood-1','step-boots-wood-2','horse-grass-1','horse-grass-2','armor-move-1','armor-move-2','step-dry-leaves','step-leafy-path','step-fresh-snow','step-hard-snow','step-beach-sand','cloth-clothesline-flap','leather-jacket-creak','leather-jacket-buckle','heels-up-concrete-stairs','heels-down-concrete-stairs','landing-asphalt','landing-hard-surface','shoe-scuff-concrete','sneaker-sole-screech','running-wood-floor']);
  const hashes = new Set();
  for (const surface of ['mud','cloth','bare-wood','boots-wood','horse-grass','armor']) {
    const [a,b] = manifest.sounds.filter(s=>s.sourceGroup===surface);
    assert.equal(a.inputSha256,b.inputSha256);
    assert.equal(a.gainDb,b.gainDb);
    assert.ok(a.startFrame+a.lengthFrames<b.startFrame);
  }
  const ground = manifest.sounds.filter(s => ['step-dry-leaves','step-leafy-path','step-fresh-snow','step-hard-snow','step-beach-sand'].includes(s.id));
  assert.equal(new Set(ground.map(s=>s.inputSha256)).size,5);
  for (const s of manifest.sounds) {
    const wave=await fs.readFile(new URL(s.id+'.wav',root));
    assert.equal(s.license,'CC0-1.0');
    assert.equal(s.mode,'once');
    assert.equal(wave.readUInt16LE(22),1);
    assert.equal(wave.readUInt32LE(24),32000);
    assert.equal(wave.length,44+2*s.lengthFrames);
    assert.equal(wave.readInt16LE(44),0);
    assert.equal(wave.readInt16LE(wave.length-2),0);
    const hash=createHash('sha256').update(wave).digest('hex');
    assert.equal(hash,rendered[s.id].wavSha256);
    let peak=0;
    for (let i=44;i<wave.length;i+=2) peak=Math.max(peak,Math.abs(wave.readInt16LE(i)));
    assert.ok(peak>3000 && peak<23000);
    hashes.add(hash);
  }
  assert.equal(hashes.size,27);
});
