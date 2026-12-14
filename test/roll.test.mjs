import test from 'node:test';
import assert from 'node:assert/strict';
import {blankProject, PPQ, totalTicks} from '../src/core.mjs';
import {visibleBars, playbackFrames, fitPitch} from '../src/roll.mjs';
import {pianoStudy, studyFromURL} from '../src/study.mjs';
import {renderProjectPCM} from '../src/audio.mjs';
import {selectTake} from '../src/recorded-samples.mjs';

test('partial last page and adjacent 3/4 regions have no sample gap', () => {
  const p = {...blankProject(), tempo:137, beatsPerBar:3, bars:7};
  const first = visibleBars(p,0,4), last = visibleBars(p,5,4);
  assert.equal(first.bar,1);
  assert.equal(last.bars,3);
  assert.equal(visibleBars(p,99,2).span,3*PPQ);
  for (const rate of [22050,44100,48000]) {
    assert.equal(playbackFrames(p,first,rate)[1],playbackFrames(p,last,rate)[0]);
    assert.equal(playbackFrames(p,last,rate)[1],Math.round(21*60/137*rate));
  }
});
test('pitch range fits edge keys and empty drum tracks', () => {
  for (const rows of [17,24,25]) {
    for (const pitch of [21,60,108]) {
      const low = fitPitch({notes:[{pitch}]},rows);
      assert.ok(low>=21 && low+rows<=109 && low<=pitch && low+rows>pitch);
    }
    assert.ok(Math.abs(fitPitch({notes:[],instrument:'kick'},rows)+rows/2-36)<=1);
  }
});
test('study preserves pitch and timing while switching recordings at 80',async () => {
  assert.equal(studyFromURL('?velocity=80'),null);
  const soft = studyFromURL('?demo=piano&velocity=0');
  assert.deepEqual(soft,pianoStudy(79));
  const loud = studyFromURL('?demo=piano&velocity=80');
  const a=soft.tracks[0], b=loud.tracks[0];
  assert.deepEqual(a.notes.map(n=>({...n,velocity:80})),b.notes);
  assert.equal(a.notes.at(-1).start+a.notes.at(-1).duration,totalTicks(soft));
  assert.equal(selectTake(a.instrument,a.notes[0]).id,'piano-mid-soft');
  assert.equal(selectTake(b.instrument,b.notes[0]).id,'piano-mid-strong');
  const [x,y] = await Promise.all([soft,loud].map(p=>renderProjectPCM(p,{mode:'loop'})));
  assert.ok(x.report.peak>0 && y.report.peak>0);
  assert.equal(x.left.length,y.left.length);
  assert.notDeepEqual(x.left.slice(0,4096),y.left.slice(0,4096));
});
