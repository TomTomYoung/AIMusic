// Versioned source recipes. A recording is not used by any of these presets.
export const RISE_SAMPLE_RATE = 32000;
export const RISE_MODEL = 'aimusic-rise/1';
const timing = { fromHz: 440, toHz: 1320, attackMs: 100, riseMs: 720, holdMs: 150, releaseMs: 350, rms: .125 };
export const RISE_PRESETS = Object.freeze([
  Object.freeze({ ...timing, id: 'sine-rise', name: '丸い正弦波', voice: 'sine' }),
  Object.freeze({ ...timing, id: 'bright-rise', name: '明るい倍音', voice: 'harmonic' }),
  Object.freeze({ ...timing, id: 'metal-fm-rise', name: '金属的なFM', voice: 'metal-fm' }),
]);
const tau = 2 * Math.PI;
const ease = x => .5 - .5 * Math.cos(Math.PI * x);
export function riseHz(recipe, ms) {
  return recipe.fromHz * (recipe.toHz / recipe.fromHz) ** Math.min(1, Math.max(0, ms / recipe.riseMs));
}
export function renderRise(recipe) {
  if (!recipe || !['sine', 'harmonic', 'metal-fm'].includes(recipe.voice) ||
      !['fromHz', 'toHz', 'attackMs', 'riseMs', 'holdMs', 'releaseMs', 'rms'].every(k => Number.isFinite(recipe[k])) ||
      recipe.fromHz < 80 || recipe.fromHz >= recipe.toHz || recipe.toHz > 1500 ||
      recipe.attackMs < 40 || recipe.attackMs > recipe.riseMs || recipe.riseMs > 5000 ||
      recipe.holdMs < 0 || recipe.holdMs > 5000 || recipe.releaseMs < 100 || recipe.releaseMs > 5000 ||
      recipe.rms <= 0 || recipe.rms > .18) throw new RangeError('Invalid rising source recipe');
  const releaseAt = recipe.riseMs + recipe.holdMs;
  const frames = Math.round((releaseAt + recipe.releaseMs) * RISE_SAMPLE_RATE / 1000);
  const left = new Float32Array(frames);
  const k = Math.log(recipe.toHz / recipe.fromHz) / (recipe.riseMs / 1000);
  const endCycles = recipe.fromHz * Math.expm1(k * recipe.riseMs / 1000) / k;
  let energy = 0, peak = 0;
  for (let i = 0; i < frames; i++) {
    const ms = i * 1000 / RISE_SAMPLE_RATE;
    const t = ms / 1000;
    const cycles = ms < recipe.riseMs ? recipe.fromHz * Math.expm1(k * t) / k
      : endCycles + (t - recipe.riseMs / 1000) * recipe.toHz;
    const phase = tau * cycles;
    const envelope = ease(Math.min(1, ms / recipe.attackMs)) * (ms < releaseAt ? 1
      : ease((frames - 1 - i) / Math.max(1, frames - 1 - releaseAt * RISE_SAMPLE_RATE / 1000)));
    // Continuous phase: no retrigger or transient at the start of the hold.
    let value = Math.sin(phase);
    if (recipe.voice === 'harmonic') value += .36 * Math.sin(phase * 2) + .15 * Math.sin(phase * 3);
    if (recipe.voice === 'metal-fm') {
      const index = .25 + .78 * ease(Math.min(1, ms / recipe.riseMs));
      value = .50 * value + .59 * Math.sin(phase + index * Math.sin(phase * 1.41421356237));
    }
    left[i] = value * envelope;
    energy += left[i] ** 2;
    peak = Math.max(peak, Math.abs(left[i]));
  }
  const gain = Math.min(recipe.rms / Math.sqrt(energy / frames), .88 / peak);
  for (let i = 0; i < frames; i++) left[i] *= gain;
  return { sampleRate: RISE_SAMPLE_RATE, left, right: left };
}
