import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {encodeWAV} from '../src/audio.mjs';
import {MODEL,RATE,renderModulation} from '../src/modulation-sources.mjs';
const dir=new URL('../assets/modulation/',import.meta.url);
const b=JSON.parse(readFileSync(new URL('recipes.json',dir)));
const clips=new Map(b.clips.map(c=>[c.id,renderModulation({...b,...c})]));
function at(id,f){
  const x=clips.get(id).left;
  let re=0,im=0;
  for(let i=3200;i<35200;i++){const t=2*Math.PI*f*i/RATE;re+=x[i]*Math.cos(t);im+=x[i]*Math.sin(t);}
  return 2*Math.hypot(re,im)/RATE;
}
test('modulation comparisons match duration and level, and regenerate exactly',()=>{
  assert.equal(b.model,MODEL);
  assert.equal(b.sampleRate,RATE);
  assert.equal(clips.size,5);
  for(const [id, r] of clips){
    const a=r.left;
    assert.equal(a.length,38400);
    assert.equal(Math.abs(a[0])+Math.abs(a.at(-1)),0);
    assert.ok(Math.abs(Math.sqrt(a.reduce((p,x)=>p+x*x,0)/a.length)-b.rms)<1e-6);
    assert.ok(a.every(x=>Math.abs(x)<.32));
    assert.deepEqual(Buffer.from(encodeWAV(r,1)),readFileSync(new URL(id+'.wav',dir)));
  }
});
test('only ring suppresses the carrier; deeper FM produces wider sidebands',()=>{
  const carrier=440, lower=267,upper=613;
  for(const id of ['carrier-sine','fm-shallow','fm-deep','am-with-carrier']) assert.ok(at(id,carrier)>.07);
  assert.ok(at('ring-bipolar',carrier)<.0001);
  for(const f of [lower,upper]){
    assert.ok(at('ring-bipolar',f)>.1);
    assert.ok(at('am-with-carrier',f)>.06);
    assert.ok(at('carrier-sine',f)<.0001);
  }
  for(const f of [94,786]){
    assert.ok(at('fm-deep',f)>.03);
    assert.ok(at('fm-shallow',f)<.006);
    assert.ok(at('ring-bipolar',f)<.0001);
    assert.ok(at('am-with-carrier',f)<.0001);
  }
  assert.throws(()=>renderModulation({...b,type:'ring',depth:1}),RangeError);
});
