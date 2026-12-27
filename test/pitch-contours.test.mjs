import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {encodeWAV} from '../src/audio.mjs';
import {MODEL,RATE,renderContour} from '../src/pitch-contours.mjs';
const dir=new URL('../assets/contours/',import.meta.url);
const b=JSON.parse(readFileSync(new URL('recipes.json',dir)));
const clips=new Map(b.clips.map(({id,knots})=>[id,renderContour({seconds:b.seconds,rms:b.rms,knots})]));
function measured(x,t){
  const s=clips.get(x).left, p=Math.round(t*b.seconds*RATE), n=600;
  let count=0;
  for(let i=p-n;i<p+n;i++) if(s[i]<=0 && s[i+1]>0) count++;
  return count*RATE/(2*n);
}
test('all five pitch contours are byte reproducible, level matched, and continuous at both edges',()=>{
  assert.equal(b.model,MODEL);
  assert.equal(b.sampleRate,RATE);
  assert.equal(clips.size,5);
  for(const [id, rendered] of clips){
    const a=rendered.left;
    assert.equal(a.length,38400);
    assert.equal(Math.abs(a[0])+Math.abs(a.at(-1)),0);
    assert.ok(Math.abs(Math.sqrt(a.reduce((p,x)=>p+x*x,0)/a.length)-b.rms)<1e-6);
    assert.ok(a.every(x=>Math.abs(x)<.20));
    assert.deepEqual(Buffer.from(encodeWAV(rendered,1)),readFileSync(new URL(id+'.wav',dir)));
  }
});
test('the audible pitch actually falls, bounces, pauses, or oscillates as labeled',()=>{
  const near=(id,t,hz)=>assert.ok(Math.abs(measured(id,t)-hz)<=28);
  near('fixed-reference',.3,440);near('fixed-reference',.7,440);
  near('falling',.1,660);near('falling',.9,330);
  near('fall-and-bounce',.56,330);near('fall-and-bounce',.77,495);
  near('two-stage-rise',.35,440);near('two-stage-rise',.5,440);near('two-stage-rise',.9,660);
  assert.ok(measured('accelerating-wobble',.14)>measured('accelerating-wobble',.37));
  assert.ok(measured('accelerating-wobble',.8)>measured('accelerating-wobble',.88));
  assert.throws(()=>renderContour({seconds:1, rms:.1, knots:[[0,440],[0,880],[1,440]]}),RangeError);
});
