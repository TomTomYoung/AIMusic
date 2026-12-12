const rate = 32000;
const tau = 2 * Math.PI;
const valid = (n, lo, hi) => Number.isFinite(n) && lo <= n && n <= hi;
const ease = x => .5 - .5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
const duration = ms => Math.round(ms * rate / 1000);

// Mono PCM16 data from the recording bank. Ignore RIFF metadata after the audio.
export function readStringPCM(buffer) {
  const v = new DataView(buffer);
  if (v.byteLength < 44 || v.getUint32(0) !== 0x52494646 ||
      v.getUint32(8) !== 0x57415645 || v.getUint32(12) !== 0x666d7420 ||
      v.getUint32(16,true) !== 16 || v.getUint16(20,true) !== 1 ||
      v.getUint16(22,true) !== 1 || v.getUint32(24,true) !== rate ||
      v.getUint16(34,true) !== 16 || v.getUint32(36) !== 0x64617461 ||
      !v.getUint32(40,true) || v.getUint32(40,true)%2 ||
      44 + v.getUint32(40,true) > v.byteLength) throw Error('Invalid source WAV');
  return Float32Array.from({length:v.getUint32(40,true)/2}, (_, i) => v.getInt16(44+i*2,true)/32768);
}

function finish(x, peak) {
  const max = x.reduce((m, a) => Math.max(m, Math.abs(a)), 0);
  if (!(max > 0) || !Number.isFinite(max)) throw RangeError('Invalid audio');
  const scale = peak / max;
  for (let i=0; i<x.length; i++) x[i] *= scale;
  return {sampleRate:rate, left:x, right:x};
}

// Fractional playback position with a windowed low-pass when reading faster
// than the recording rate. Increment the phase rather than restarting the bow.
function at(x, p, speed) {
  let sum=0, weights=0;
  const cutoff = 1 / Math.max(1, speed);
  const left = Math.floor(p);
  if (cutoff === 1 && p === left) return x[left];
  for (let i=Math.max(0,left-7); i<=Math.min(left+8,x.length-1); i++) {
    const d = i-p;
    const a = Math.PI*d*cutoff;
    const w = (a === 0 ? 1 : Math.sin(a)/a) * (.5+.5*Math.cos(Math.PI*d/8));
    sum += x[i]*w;
    weights += w;
  }
  return sum / weights;
}

function slide(r, source) {
  if (!(source instanceof Float32Array) || !valid(r.semitones,-12,12) ||
      !valid(r.travelMs,100,1400) || !valid(r.startMs,50,500) ||
      !valid(r.holdMs,50,650)) throw RangeError('Invalid glide');
  const n = duration(r.startMs + r.travelMs + r.holdMs);
  const y = new Float32Array(n);
  let pos = 0;
  for (let i=0; i<n; i++) {
    if (pos >= source.length-1) throw RangeError('Glide exceeds the source');
    const fraction = ease((i-duration(r.startMs)) / duration(r.travelMs));
    const speed = 2 ** (r.semitones*fraction/12);
    y[i] = at(source,pos,speed) * ease((n-1-i) / duration(Math.min(145,r.holdMs)));
    pos += speed;
  }
  return finish(y,.34);
}

export const CHORDS = Object.freeze({
  Em:[40,47,52,55,59,64], E:[40,47,52,56,59,64],
  Am:[null,45,52,57,60,64], C:[null,48,52,55,60,64],
  D:[null,null,50,57,62,66], Dm:[null,null,50,57,62,65], G:[43,47,50,55,59,67]
});
const openEm = CHORDS.Em;
function strum(r, samples) {
  if (!['up','down'].includes(r.direction) || !valid(r.stepMs,6,180) ||
      !Object.hasOwn(CHORDS,r.chord) || !Array.isArray(r.sources) || r.sources.length!==6) {
    throw RangeError('Invalid strum');
  }
  const notes = CHORDS[r.chord].map((pitch,i) => ({pitch,i})).filter(n=>n.pitch!==null);
  if (r.direction==='up') notes.reverse();
  const step = duration(r.stepMs);
  const y = new Float32Array(duration(2100)+step*(notes.length-1));
  for (const [j,{i,pitch}] of notes.entries()) {
    const x = samples[r.sources[i]];
    if (!(x instanceof Float32Array)) throw RangeError('Missing string');
    const speed = 2 ** ((pitch-openEm[i])/12);
    const n = Math.min(duration(2100),Math.floor((x.length-1)/speed));
    const gain = (1-.055*j) * (i<2 ? .9 : 1);
    for (let t=0; t<n; t++) {
      y[t+j*step] += at(x,t*speed,speed) * gain * ease((n-1-t)/duration(170));
    }
  }
  return finish(y,.48);
}

// Damped modes of a plucked string. A low lute course has an octave partner,
// middle courses have slightly different unisons and the top course is single.
// Touching the midpoint for the harmonic suppresses the odd modes.
function pluck(r) {
  const harmonic = r.kind==='harmonic';
  if (!Number.isInteger(r.pitch) || !valid(r.pitch,40,84) ||
      !valid(r.pluckPosition,.08,.38) || !valid(r.decaySeconds,.2,2)) throw RangeError('Invalid string');
  const hz = 440 * 2 ** ((r.pitch - 69 - (harmonic ? 12 : 0))/12);
  const voices = [[hz,1,0]];
  if (!harmonic && r.pitch<67) voices.push([hz * (r.pitch<=48 ? 2.003 : 1.0024),.68,51]);
  const y = new Float32Array(duration(2450));
  for (const [fundamental,gain,delay] of voices) {
    for (let m=harmonic?2:1; m<=40; m+=harmonic?2:1) {
      const f = fundamental*m*Math.sqrt(1+.000018*m*m);
      if (f > rate*.45) break;
      const body = harmonic ? 1 : 1 + .7/(1+((f-205)/38)**2) + .4/(1+((f-440)/75)**2);
      const amp = gain*body*Math.sin(Math.PI*m*r.pluckPosition)/m**1.32;
      const loss = Math.exp(-(1+.058*m*m)/r.decaySeconds/rate);
      const step = tau*f/rate;
      for (let t=0, a=amp; t<y.length-delay && Math.abs(a)>1e-7; t++,a*=loss) {
        y[t+delay] += a*Math.sin(t*step);
      }
    }
  }
  for (let t=0;t<y.length;t++) y[t] *= ease(t/80)*ease((y.length-1-t)/duration(220));
  return finish(y,harmonic ? .27 : .39);
}

export function playTechnique(recipe, samples={}) {
  switch (recipe.kind) {
    case 'slide': return slide(recipe,samples[recipe.source]);
    case 'strum': return strum(recipe,samples);
    case 'lute':
    case 'harmonic': return pluck(recipe);
    default: throw RangeError('Unknown technique');
  }
}
