// Modal frequency ratios, relative amplitudes and decay times in seconds.
export const weapons = {
  sword: {name:'鋼の剣', contact:3300, modes:[[1,1,.39],[1.51,.56,.34],[2.74,.41,.25],[4.18,.31,.15],[6.93,.21,.09]]},
  spear: {name:'鉄槍', contact:2100, modes:[[1,1,.33],[2.02,.24,.22],[3.98,.66,.29],[6.17,.37,.16],[8.1,.12,.08]]},
  hammer: {name:'戦槌', contact:780, modes:[[1,1,.22],[1.46,.52,.13],[2.15,.30,.10],[3.62,.13,.055]]},
  staff: {name:'木杖', contact:1550, modes:[[1,1,.13],[2.76,.60,.074],[5.4,.32,.042],[8.92,.10,.025]]},
  bow: {name:'弓弦', contact:2700, modes:[[1,1,.42],[2,.66,.28],[3,.37,.19],[4,.26,.13],[5,.18,.095]]},
  shield: {name:'鉄盾', contact:2450, modes:[[1,1,.36],[1.024,.64,.42],[1.62,.46,.29],[2.39,.36,.25],[3.83,.25,.16]]}
};
export const strokes = {hit:'一打',pluck:'はじく',rub:'こする',triple:'三連打',mute:'止め打ち'};
export const pitches = {C4:['ド',60],D4:['レ',62],E4:['ミ',64],F4:['ファ',65],G4:['ソ',67],A4:['ラ',69],B4:['シ',71],C5:['高いド',72]};
// Target resonances stay at these frequencies (Hz) as the weapon changes pitch.
export const materials = {
  wood: {name:'木', contact:1250, modes:[[146,.55,.080],[413,.36,.045],[905,.23,.022]]},
  iron: {name:'鉄', contact:4100, modes:[[307,.43,.32],[832,.29,.20],[1517,.23,.14],[2780,.17,.10]]},
  stone: {name:'石', contact:2450, modes:[[103,.58,.11],[624,.30,.037],[1893,.28,.027],[3107,.16,.015]]}
};
const rate = 24000, twoPi = 2 * Math.PI;
const strikes = {single:[[0,1]], triple:[[0,.82],[.117,.69],[.248,1]]};
const rubLength = .38;

function ring(out, start, hz, level, tau, stroke) {
  const angle = twoPi * hz / rate;
  const sn = Math.sin(angle), cs = Math.cos(angle);
  const decay = Math.exp(-1/(rate*tau));
  let sin = 0, cos = 1;
  for (let i=start; i<out.length; i++) {
    const age = (i-start)/rate;
    let envelope = stroke === 'pluck' ? Math.min(1,age/.008) : 1;
    const rubbing = stroke === 'rub' && age < rubLength;
    if (stroke === 'rub') {
      const t = Math.min(age,rubLength);
      envelope = Math.min(1,t/.10) * (.79+.15*Math.sin(twoPi*15*t)+.06*Math.sin(twoPi*28*t));
    }
    out[i] += level*sin*envelope;
    const damp = rubbing ? 1 : decay;
    const next = (sin*cs+cos*sn)*damp;
    cos = (cos*cs-sin*sn)*damp;
    sin = next;
  }
}

function contactNoise(out, start, cutoff, level, stroke, seed) {
  const top = 1-Math.exp(-twoPi*cutoff/rate), bottom = 1-Math.exp(-twoPi*cutoff*.25/rate);
  const rubbing = stroke === 'rub';
  const duration = rubbing ? rubLength+.035 : .075;
  const end = Math.min(out.length,start+Math.ceil(duration*rate));
  let high = 0, low = 0;
  for (let i=start; i<end; i++) {
    const t = (i-start)/rate;
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    const noise = seed/2147483648-1;
    high += top*(noise-high);
    low += bottom*(noise-low);
    const env = rubbing ? Math.min(1,t/.045,(duration-t)/.045)*(.72+.28*Math.sin(102*t))
      : Math.exp(-t/(stroke === 'pluck' ? .005 : .012))*Math.min(1,t/.001);
    out[i] += (high-low)*level*env;
  }
}

export function renderInstrument({weapon,stroke,material,pitch}) {
  const instrument = weapons[weapon], target = materials[material];
  const hz = 440 * 2 ** ((pitches[pitch][1]-69)/12);
  const hits = stroke === 'triple' ? strikes.triple : strikes.single;
  const tail = Math.max(...[...instrument.modes,...target.modes].map(mode=>mode[2]))*4.8+.018;
  const duration = stroke === 'mute' ? .20 : tail + (stroke === 'rub' ? rubLength : hits.at(-1)[0]);
  const samples = new Float32Array(Math.ceil(duration*rate));
  const gain = .85/Math.sqrt(instrument.modes.reduce((sum,mode)=>sum+mode[1],0));
  const brightness = stroke === 'pluck' ? .72 : stroke === 'rub' ? .84 : 1;
  for (const [time,velocity] of hits) {
    const start = Math.round(time*rate);
    for (const [i,[ratio,weight,tau]] of instrument.modes.entries()) {
      ring(samples,start,hz*ratio,velocity*weight*gain*brightness**i,tau,stroke);
    }
    for (const [freq,weight,tau] of target.modes) {
      ring(samples,start,freq,velocity*weight*(stroke === 'pluck' ? .48 : .8),tau,stroke);
    }
    contactNoise(samples,start,(instrument.contact+target.contact)/2,velocity*(stroke === 'pluck' ? .48 : 1.35),
      stroke,92531+instrument.contact+target.contact+start+pitches[pitch][1]);
  }
  for (let i=0; i<samples.length; i++) {
    const t = i/rate;
    let fade = Math.min(1,(samples.length-1-i)/(.018*rate));
    if (stroke === 'mute' && t>.074) fade *= Math.exp(-(t-.074)/.016);
    samples[i] = .89*Math.tanh(samples[i]*fade);
  }
  return {sampleRate:rate,left:samples,right:samples,channels:1};
}
