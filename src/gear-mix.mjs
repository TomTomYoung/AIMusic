const sampleRate = 32000;
const frames = ms => Math.round(ms * sampleRate / 1000);
const isTime = n => Number.isInteger(n) && n >= 0 && n <= 10000;
const fade = x => x >= 1 ? 1 : .5 - .5 * Math.cos(Math.PI*x);

// Read the fixed-format 32 kHz mono WAV assets in this library.
export function gearPCM(buffer) {
  const v = new DataView(buffer);
  if (v.byteLength<46 || v.getUint32(0)!==0x52494646 || v.getUint32(8)!==0x57415645 ||
      v.getUint32(12)!==0x666d7420 || v.getUint32(16,true)!==16 ||
      v.getUint16(20,true)!==1 || v.getUint16(22,true)!==1 ||
      v.getUint32(24,true)!==sampleRate || v.getUint16(34,true)!==16 ||
      v.getUint32(36)!==0x64617461 || v.getUint32(40,true)+44!==buffer.byteLength ||
      buffer.byteLength%2) throw Error('Unsupported WAV');
  return Float32Array.from({length:(buffer.byteLength-44)/2}, (_,i)=>v.getInt16(44+2*i,true)/32768);
}

// Delays stay absolute when isolating a sound. Attenuate only when the mix
// exceeds the ceiling, so reducing a fader also reduces the audible level.
export function mixGear(layers, sources) {
  if (!Array.isArray(layers) || !layers.length || layers.length>16) throw Error('Invalid layers');
  const tracks = layers.map(layer=>{
    const {source,delayMs,gain,startMs=0,durationMs,fadeInMs=0,fadeOutMs=0} = layer;
    const x = sources.get(source);
    if (!(x instanceof Float32Array) || ![delayMs,startMs,fadeInMs,fadeOutMs].every(isTime) ||
        (durationMs!==undefined && !isTime(durationMs)) || !Number.isFinite(gain) || gain<0 || gain>1)
      throw Error('Invalid layer');
    const start = frames(startMs);
    const n = durationMs===undefined ? x.length-start : frames(durationMs);
    if (n<2 || start+n>x.length || n>sampleRate*12 || frames(fadeInMs+fadeOutMs)>n)
      throw Error('Bad clip window');
    return {x,start,n,offset:frames(delayMs),gain,attack:frames(fadeInMs),release:frames(fadeOutMs)};
  });
  const left = new Float32Array(Math.max(...tracks.map(t=>t.offset+t.n)));
  for (const {x,start,n,offset,gain,attack,release} of tracks) {
    for (let i=0; i<n; i++) {
      const a = attack ? fade(i/(attack-1)) : 1;
      const b = release ? fade((n-1-i)/(release-1)) : 1;
      left[offset+i] += x[start+i] * gain * a * b;
    }
  }
  const peak = left.reduce((m,s)=>Math.max(m,Math.abs(s)),0);
  if (!Number.isFinite(peak) || !peak) throw Error('音を一つ以上有効にしてください。');
  if (peak>.89) for (let i=0; i<left.length; i++) left[i]*=.89/peak;
  return {sampleRate,left,right:left};
}
