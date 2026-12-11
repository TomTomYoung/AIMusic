import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {blankProject,newTrack} from '../src/core.mjs';
import {renderProjectPCM} from '../src/audio.mjs';
import {BELL_SAMPLES} from '../src/bell-samples.mjs';

const folder = new URL('../assets/bells/',import.meta.url);
const pcmData = wav => wav.subarray(44,44+wav.readUInt32LE(40));

test('the dry audition reel contains the three credited PCM excerpts, unchanged and in order',async()=>{
  const sections = [];
  for (const {file} of Object.values(BELL_SAMPLES)) {
    const wav = await readFile(new URL(file,folder));
    assert.equal(wav.readUInt32LE(24),32000);
    const data = pcmData(wav);
    assert.equal(data.length,8*32000*2);
    assert.ok(wav.subarray(44+data.length).includes(Buffer.from('ICOP')));
    if (sections.length) sections.push(Buffer.alloc(.4*32000*2));
    sections.push(data);
  }
  assert.deepEqual(pcmData(await readFile(new URL('three-bells.wav',folder))),Buffer.concat(sections));
});

for (const [id,{root,file}] of Object.entries(BELL_SAMPLES)) {
  test(id+' renders the original strike at its keyboard root and twice as fast an octave up',async()=>{
    const wav = await readFile(new URL(file,folder));
    const project = blankProject('recording');
    project.master=1;
    const track = newTrack('bells');
    track.volume=1;track.pan=-1;track.instrument=id;
    track.notes=[{id:'strike',start:0,duration:480,velocity:127,pitch:root}];
    project.tracks=[track];
    const original=await renderProjectPCM(project,{sampleRate:48000});
    track.notes[0].pitch=root+12;
    const octave=await renderProjectPCM(project,{sampleRate:48000});
    for(let n=384;n<=512;n++){
      // At rate 48k, every third output frame is exactly on a 32k source frame.
      const sample=wav.readInt16LE(44+4*n)/32768;
      assert.ok(Math.abs(original.left[3*n]-.26*sample)<1e-7);
      const a=wav.readInt16LE(44+8*n), b=wav.readInt16LE(46+8*n);
      assert.ok(Math.abs(octave.left[3*n]-.26*(.75*a+.25*b)/32768)<1e-7);
    }
    assert.ok(original.right.every(v=>v===0));
  });
}
