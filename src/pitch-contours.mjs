export const MODEL = 'aimusic-pitch-contours/1';
export const RATE = 32000;
export function renderContour({knots, seconds, rms}) {
  if (!Number.isFinite(seconds) || seconds < .25 || seconds > 3 ||
      !Number.isFinite(rms) || rms < .02 || rms > .25 ||
      !Array.isArray(knots) || knots.length < 2 || knots.length > 48 ||
      knots.some((k, i) => !Array.isArray(k) || k.length !== 2 ||
        !Number.isFinite(k[0]) || k[0] < 0 || k[0] > 1 || (i && k[0] <= knots[i-1][0]) ||
        !Number.isFinite(k[1]) || k[1] < 100 || k[1] > 2400) ||
      knots[0][0] !== 0 || knots.at(-1)[0] !== 1) throw new RangeError('Invalid pitch contour');
  const n = Math.round(RATE*seconds), a = new Float32Array(n);
  const cosineRamp = x => (1 - Math.cos(Math.PI * Math.max(0, Math.min(1, x)))) / 2;
  let seg = 1, phase = 0, power = 0;
  for(let i=0;i<n;i++){
    const u = i/(n-1);
    while (u > knots[seg][0]) seg++;
    const [t0,f0] = knots[seg-1], [t1,f1] = knots[seg];
    const f = f0 * (f1/f0) ** cosineRamp((u-t0)/(t1-t0));
    a[i] = Math.sin(phase) * cosineRamp(i/(RATE*.018)) * cosineRamp((n-1-i)/(RATE*.06));
    phase = (phase + 2*Math.PI*f/RATE) % (2*Math.PI);
    power += a[i]**2;
  }
  const g = rms / Math.sqrt(power / n);
  for(let i=0;i<n;i++) a[i] *= g;
  return {sampleRate:RATE, left:a, right:a};
}
