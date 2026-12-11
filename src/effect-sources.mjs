// Pitch, spectral colour and amplitude have separate time lines. No room effects.
const rate = 32000;
const tau = 2 * Math.PI;
const frames = ms => Math.round(ms * rate / 1000);
const inRange = (x, min, max) => Number.isFinite(x) && x >= min && x <= max;

function curve(points, duration, min, max, exponential = false) {
  if (!Array.isArray(points) || points.length < 2 || points.length > 64 ||
      points[0]?.[0] !== 0 || points.at(-1)?.[0] !== duration ||
      !points.every((point, i) => Array.isArray(point) && point.length === 2 &&
        Number.isInteger(point[0]) && (i === 0 || point[0] > points[i-1][0]) &&
        inRange(point[1], min, max))) throw new RangeError('Invalid control points');
  let segment = 0;
  return ms => {
    while (segment < points.length - 2 && ms > points[segment + 1][0]) segment++;
    const [a, from] = points[segment], [b, to] = points[segment + 1];
    const weight = (1 - Math.cos(Math.PI * (ms - a) / (b - a))) / 2;
    return exponential ? from * (to / from) ** weight : from + (to - from) * weight;
  };
}

function addVoice(mix, voice) {
  const {offsetMs, durationMs, type, pitch, level, colour, vibrato} = voice;
  const offset = frames(offsetMs), count = frames(durationMs);
  const envelope = curve(level, durationMs, 0, 1);
  const hz = curve(pitch, durationMs, 30, type === 'noise' ? 11000 : 3000, true);
  const brightness = curve(colour, durationMs, 0, 1);
  if (level[0][1] !== 0 || level.at(-1)[1] !== 0 ||
      !['tone', 'noise', 'ring', 'fm'].includes(type)) throw new RangeError('Invalid voice');
  let state = voice.seed;
  if (type === 'noise' && !(Number.isInteger(state) && inRange(state, 1, 0xffffffff))) {
    throw new RangeError('Invalid noise seed');
  }
  if (vibrato && (!inRange(vibrato.fromHz, 0, 24) || !inRange(vibrato.toHz, 0, 24) ||
      !inRange(vibrato.cents, 0, 150))) throw new RangeError('Invalid vibrato');
  let phase = 0, slow = 0, fast = 0, lfo = 0;
  for (let i = 0; i < count; i++) {
    const progress = i / (count - 1);
    const ms = progress * durationMs;
    const colour = brightness(ms);
    let frequency = hz(ms);
    if (vibrato) {
      frequency *= 2 ** (Math.sin(lfo) * vibrato.cents / 1200);
      lfo += tau * (vibrato.fromHz + (vibrato.toHz - vibrato.fromHz) * progress) / rate;
    }
    let sample;
    if (type === 'noise') {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      const white = (state >>> 0) / 2147483648 - 1;
      // The upper cutoff follows pitch. Colour adjusts the lower cutoff independently.
      const pole = -tau * frequency / rate;
      fast += -Math.expm1(pole) * (white - fast);
      slow += -Math.expm1(pole * (.03 + .65 * colour)) * (white - slow);
      sample = fast - slow;
    } else if (type === 'fm') {
      sample = Math.sin(phase + colour * 1.7 * Math.sin(phase * Math.SQRT2));
    } else if (type === 'ring') {
      sample = Math.sin(phase) * (1 - colour + colour * Math.sin(phase * voice.ratio));
    } else {
      sample = Math.sin(phase) + colour * (.48 * Math.sin(2 * phase) + .24 * Math.sin(3 * phase));
    }
    phase += tau * frequency / rate;
    mix[offset + i] += sample * envelope(ms);
  }
}

export function renderEffect(recipe) {
  const {voices, peak} = recipe;
  if (!inRange(peak, .03, .75) || !Array.isArray(voices) || voices.length < 1 || voices.length > 24 ||
      voices.some(v => !inRange(v?.offsetMs, 0, 3000) || !inRange(v.durationMs, 8, 4000) ||
        (v.type === 'ring' && !inRange(v.ratio, .1, 1.5)))) throw new RangeError('Invalid effect');
  const length = Math.max(...voices.map(v => frames(v.offsetMs) + frames(v.durationMs)));
  const left = new Float32Array(length);
  for (const voice of voices) addVoice(left, voice);
  const max = left.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  if (!(max > 0)) throw new RangeError('Silent effect');
  for (let i = 0; i < length; i++) left[i] *= peak / max;
  return {left, right:left, sampleRate:rate};
}
