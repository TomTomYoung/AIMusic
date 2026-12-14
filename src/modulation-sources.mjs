export const MODEL = 'aimusic-dry-modulation/1';
export const RATE = 32000;

export function renderModulation({type, carrier, modulator, depth, seconds, rms}) {
  const range = (v,lo,hi) => Number.isFinite(v) && lo<=v && v<=hi;
  if (!['sine','pm','ring','am'].includes(type) ||
      !range(carrier,80,2000) || !range(modulator,30,Math.min(600,carrier*.85)) ||
      !range(seconds,.4,3) || !range(rms,.03,.13) ||
      (type==='pm' && !range(depth,.1,2)) ||
      (type==='am' && !range(depth,.1,1)) ||
      ((type==='sine' || type==='ring') && depth!==undefined))
    throw new RangeError('Invalid dry modulation recipe');
  const n = Math.round(seconds*RATE);
  const left = new Float32Array(n);
  const tau = 2*Math.PI, c = tau*carrier/RATE, m=tau*modulator/RATE;
  const edge = t => .5-.5*Math.cos(Math.PI*Math.min(1,t));
  let power=0, peak=0;
  for(let i=0;i<n;i++){
    const signal=Math.sin(c*i);
    const mod=Math.sin(m*i);
    const x=type==='pm'? Math.sin(c*i+depth*mod)
      : type==='ring'? signal*mod
      : type==='am'? signal*(1+depth*mod)
      : signal;
    const y=x*edge(i/(RATE*.025))*edge((n-1-i)/(RATE*.06));
    left[i]=y;
    power+=y*y;
    peak=Math.max(peak,Math.abs(y));
  }
  const gain=rms/Math.sqrt(power/n);
  if(gain*peak>=.90) throw new RangeError('Requested RMS makes the peaks too large');
  for(let i=0;i<n;i++) left[i]*=gain;
  return {sampleRate:RATE,left,right:left};
}
