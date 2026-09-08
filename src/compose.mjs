import { blankProject,newTrack,validateProject,int,check,PPQ } from './core.mjs';
export const THEMES = Object.freeze({field:'草原をゆく',town:'港町の朝',battle:'夜明けの戦い'});
/** Small, disclosed rule-based composer. Not a text-to-music model. */
export function compose({theme='field',seed=7,bars=8,root=60}={}) {
  check(Object.hasOwn(THEMES,theme),'INVALID_INPUT','theme: field / town / battle');int(seed,0,2147483647,'seed');int(root,48,71,'root');
  check([4,8,16].includes(bars),'INVALID_INPUT','生成は4・8・16小節です');
  let rng=seed||1;const rand=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return(rng>>>0)/4294967296;};
  const p=blankProject(`song-${theme}-${seed}`);p.title=THEMES[theme];p.bars=bars;p.tempo=theme==='battle'?148:theme==='town'?96:116;
  p.tracks=[newTrack('lead','旋律',theme==='battle'?'pulse':'flute'),newTrack('arp','アルペジオ','pluck'),newTrack('bass','低音','bass'),
    newTrack('pad','和音','pad'),newTrack('kick','キック','kick'),newTrack('hat','ハイハット','hat')];
  if(theme==='battle')p.tracks.push(newTrack('snare','スネア','snare'));
  const vols=[.66,.46,.68,.28,.8,.32,.6];p.tracks.forEach((t,i)=>{t.volume=vols[i];t.pan=[-.12,.28,0,-.3,0,.25,0][i];});
  const minor=theme==='battle',scale=minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];
  const degree=d=>root+scale[(d%7+7)%7]+12*Math.floor(d/7);
  const progression=minor?[0,5,3,4]:theme==='town'?[0,5,1,4]:[0,3,5,4];
  const motifs=[[4,5,4,2,1,2],[2,4,5,4,2,1],[0,2,4,5,4,2],[2,1,0,1,2,4]];
  const motif=motifs[Math.floor(rand()*motifs.length)];let k=0;
  const note=(ti,start,duration,pitch,velocity)=>p.tracks[ti].notes.push({id:`n${++k}`,pitch,start:Math.round(start*PPQ),duration:Math.round(duration*PPQ),velocity});
  for(let bar=0;bar<bars;bar++){
    const d=progression[bar%4],at=bar*4,chord=[degree(d),degree(d+2),degree(d+4)];
    const times=theme==='battle'?[0,.5,1,2,2.5,3]:[0,.75,1.5,2,2.75,3.5];
    times.forEach((t,i)=>{
      let pitch=degree(motif[i]+(bar%2?1:0));
      if(i===0)pitch=chord[bar%3]+(bar%3===2?0:12);
      if(bar%4===3&&i>=4)pitch=degree(bar===bars-1?0:4);
      const dur=Math.min((times[i+1]??4)-t,theme==='battle'?.43:.66);
      note(0,at+t,dur,pitch,88+Math.floor(rand()*16));
    });
    const order=[0,1,2,1,0,2,1,2];for(let i=0;i<8;i++)note(1,at+i*.5,.39,chord[order[i]],i%2?60:74);
    note(2,at,1.72,chord[0]-12,100);note(2,at+2,1.68,chord[2]-12,87);
    for(const pitch of chord)note(3,at,3.55,pitch,66);
    for(const beat of theme==='battle'?[0,1.5,2,3.5]:[0,2])note(4,at+beat,.2,36,theme==='battle'?105:85);
    for(let i=0;i<8;i++)note(5,at+i*.5,.1,42,i%2?54:72);
    if(theme==='battle')for(const beat of[1,3])note(6,at+beat,.2,38,91);
  }
  return validateProject(p);
}
