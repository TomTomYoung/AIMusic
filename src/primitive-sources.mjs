// Dry sources. The oscillator bank shares a level and pitch, the noise bank shares a stream.
export const MODEL = 'aimusic-primitives/1';
export const RATE = 32000;
const tau = 2 * Math.PI;
const types = ['white', 'low', 'band', 'suction', 'gust', 'sine', 'triangle', 'saw', 'pulse', 'thump'];
const between = (n, lo, hi) => Number.isFinite(n) && lo <= n && n <= hi;
const ease = x => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;
const lerp = (a, b, x) => a + (b - a) * x;
const pole = hz => -Math.expm1(-tau * hz / RATE);

export function renderPrimitive(recipe) {
  const r = recipe;
  if (!r || !types.includes(r.type) || !between(r.seconds, .16, 4) || !between(r.rms, .015, .16) ||
      !between(r.rise, .025, .94) || !between(r.release, .018, .97) || r.rise + r.release > 1.001)
    throw new RangeError('Invalid primitive recipe');
  const tonal = types.indexOf(r.type) >= types.indexOf('sine');
  let state = r.seed;
  if (tonal ? (!between(r.hz, 80, 1500) || (r.type === 'pulse' && !between(r.duty, .06, .5)) ||
      (r.type === 'thump' && !between(r.endHz, 28, r.hz*.9)))
      : (!Number.isInteger(state) || !between(state, 1, 0xffffffff)))
    throw new RangeError('Invalid pitch, duty or seed');
  const shaped = r.type !== 'white' && !tonal;
  if (shaped && (![r.lowFrom, r.lowTo, r.highFrom, r.highTo].every(x => between(x, 40, 12000)) ||
      r.lowFrom >= r.highFrom || r.lowTo >= r.highTo)) throw new RangeError('Invalid filter limits');
  const feedback = (hz, harmonics) => Math.min(harmonics, Math.floor((RATE * .45) / hz));
  const coefficients = [];
  if (tonal) {
    for (let k = 1; k <= feedback(r.hz,64); k++) {
      const a = (r.type === 'sine' || r.type === 'thump') ? (k === 1 ? 1 : 0)
        : r.type === 'triangle' ? (k % 2 ? 8 / Math.PI ** 2 * (-1) ** ((k - 1) / 2) / k ** 2 : 0)
        : r.type === 'saw' ? 2 / Math.PI * (-1) ** (k + 1) / k
        : 2 * Math.sin(Math.PI * k * r.duty) / (Math.PI * k);
      if (Math.abs(a) > 1e-12) coefficients.push([k, a]);
    }
  }
  const left = new Float32Array(Math.round(r.seconds * RATE));
  const glide = r.type === 'thump' ? Math.log(r.endHz/r.hz) : null;
  let lower = 0, upper = 0, sum = 0, peak = 0;
  for (let i=0; i<left.length; i++) {
    const t = i/(left.length-1);
    const envelope = ease(t/r.rise) * ease((1-t)/r.release);
    let sample;
    if (tonal) {
      const phase = tau * r.hz * (glide === null ? i : (left.length-1)*Math.expm1(glide*t)/glide) / RATE;
      sample = coefficients.reduce((x, [k,a]) => x + a *
        (r.type === 'pulse' ? Math.cos(k*phase) : Math.sin(k*phase)), 0);
    } else {
      state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
      const white = (state >>> 0) / 0x80000000 - 1;
      if (shaped) {
        const travel = ease(t);
        lower += pole(lerp(r.lowFrom,r.lowTo,travel)) * (white-lower);
        upper += pole(lerp(r.highFrom,r.highTo,travel)) * (white-upper);
      }
      sample = r.type === 'white' ? white : r.type === 'low' ? upper : upper-lower;
    }
    left[i] = sample * envelope;
    peak = Math.max(peak, Math.abs(left[i]));
    sum += left[i] ** 2;
  }
  const gain = Math.min(r.rms / Math.sqrt(sum/left.length), .86/peak);
  for (let i=0; i<left.length; i++) left[i] *= gain;
  return {sampleRate: RATE,left,right:left};
}
