import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { encodeWAV } from '../src/audio.mjs';
import { MODEL, RATE, renderPrimitive } from '../src/primitive-sources.mjs';
const dir = new URL('../assets/primitives/', import.meta.url);
const {model,sampleRate,recipes} = JSON.parse(await fs.readFile(new URL('recipes.json',dir),'utf8'));
const render = id => renderPrimitive(recipes.find(r=>r.id===id)).left;
const rms = a => Math.sqrt(a.reduce((s,x)=>s+x*x,0) / a.length);
const movement = a => Math.sqrt(a.slice(1).reduce((s,x,i)=>s+(x-a[i])**2,0)/(a.length-1))/rms(a);
const portion = (a,start,end) => a.slice(Math.floor(start*a.length),Math.floor(end*a.length));

test('each raw electronic source reproduces exactly from the published recipes', async () => {
  assert.equal(model, MODEL);
  assert.equal(sampleRate, RATE);
  assert.equal(recipes.length, 11);
  for (const r of recipes) {
    const signal = renderPrimitive(r);
    const wave = Buffer.from(encodeWAV(signal,1));
    assert.deepEqual(wave,await fs.readFile(new URL(r.id+'.wav',dir)));
    assert.equal(wave.readUInt16LE(22),1);
    assert.equal(wave.readUInt32LE(24),32000);
    assert.equal(Math.abs(signal.left[0]),0);
    assert.equal(Math.abs(signal.left.at(-1)),0);
    assert.ok(Math.abs(rms(signal.left)-r.rms)<.00001);
    assert.ok(signal.left.every(x=>Math.abs(x)<.86));
  }
});

test('noise colours differ as intended; suction builds late and gust gets darker', () => {
  const white=render('noise-white'), low=render('noise-low'), band=render('noise-band');
  assert.equal(recipes[0].seed,recipes[1].seed);
  assert.equal(recipes[0].seed,recipes[2].seed);
  assert.ok(movement(low)<.45*movement(white));
  assert.ok(movement(band)>.9*movement(low));
  assert.ok(movement(band)<.85*movement(white));
  const suck=render('air-suction'), gust=render('air-gust');
  assert.ok(rms(portion(suck,.65,.91))>5*rms(portion(suck,.08,.28)));
  assert.ok(rms(portion(gust,.23,.45))>3*rms(portion(gust,.74,.92)));
  assert.ok(movement(portion(gust,.22,.42))>1.25*movement(portion(gust,.64,.84)));
  assert.notDeepEqual(white,renderPrimitive({...recipes[0],seed:recipes[0].seed+1}).left);
});

test('equal-pitch waveform contrasts have the expected second and third harmonics', () => {
  const amplitude = (a,hz) => {
    const x = a.slice(6400,16000);
    let c=0,s=0;
    for (let i=0;i<x.length;i++){
      const p=2*Math.PI*hz*i/RATE;
      c+=x[i]*Math.cos(p);s+=x[i]*Math.sin(p);
    }
    return 2*Math.hypot(c,s)/x.length;
  };
  for (const id of ['tone-sine','tone-triangle','tone-saw','tone-pulse-50','tone-pulse-18'])
    assert.ok(amplitude(render(id),330)>.065);
  const ratio = (id,h) => amplitude(render(id),330*h)/amplitude(render(id),330);
  assert.ok(ratio('tone-sine',3)<.001);
  assert.ok(Math.abs(ratio('tone-triangle',3)-1/9)<.001);
  assert.ok(Math.abs(ratio('tone-saw',2)-.5)<.001);
  assert.ok(ratio('tone-pulse-50',2)<.001);
  assert.ok(ratio('tone-pulse-18',2)>.75);
});

test('isolated thump descends in pitch while its amplitude falls', () => {
  const a = render('thump-low');
  const crossing = samples => samples.slice(1).reduce((n,x,i)=>n+Number(samples[i]<0 && x>=0),0);
  assert.ok(crossing(portion(a,.1,.3)) > crossing(portion(a,.65,.85))+1);
  assert.ok(rms(portion(a,.1,.3)) > 4*rms(portion(a,.74,.92)));
});
