export const sourceId = 'adv-critical-v4-3e2e9cfa20c0';
export const sourceHash = '3e2e9cfa20c01a6fd077db7955efe50f95ecb0100274ddb78d0e969b25444d03';
export const timing = Object.freeze({ lead: 6, fourth: 172, fourthEnd: 220, impact: 283 });
export const limits = Object.freeze({
  fourthDurationMs: [8, 48], impactAtMs: [195, 600], bodyDb: [-18, 9], edgeDb: [-18, 9]
});

export function readRecipe(value) {
  if (value?.format !== 'aimusic-se' || value.version !== 1 || value.source !== sourceId) {
    throw Error('会心第4版を元にしたSE原稿を指定してください。');
  }
  const result = { format: value.format, version: value.version, source: value.source };
  for (const [name, [min, max]] of Object.entries(limits)) {
    const n = value[name];
    if (!Number.isInteger(n) || n < min || n > max) throw Error(name + ' が設定範囲外です。');
    result[name] = n;
  }
  if (Object.keys(value).some(key => !Object.hasOwn(result, key))) throw Error('未対応の原稿項目があります。');
  return result;
}

// The bundled audition is a fixed, SHA-pinned stereo PCM16 WAV.
// Decode at its native clock even on devices with a 44.1/48 kHz audio context.
export function decodeReference(bytes) {
  const v = new DataView(bytes);
  if (v.byteLength !== 64684 || v.getUint32(0) !== 0x52494646 || v.getUint32(36) !== 0x64617461 ||
      v.getUint16(20, true) !== 1 || v.getUint16(22, true) !== 2 ||
      v.getUint32(24, true) !== 32000 || v.getUint16(34, true) !== 16) throw Error('基準WAVの形式が一致しません。');
  const frames = (v.byteLength - 44) / 4;
  const pcm = {sampleRate: 32000, left: new Float32Array(frames), right: new Float32Array(frames)};
  for (let i = 0; i < frames; i++) {
    const l = v.getInt16(44 + 4*i, true), r = v.getInt16(46 + 4*i, true);
    pcm.left[i] = l / (l < 0 ? 32768 : 32767);
    pcm.right[i] = r / (r < 0 ? 32768 : 32767);
  }
  return pcm;
}

export function renderSE(reference, recipe) {
  const edit = readRecipe(recipe);
  const {sampleRate} = reference;
  const frame = ms => Math.round(sampleRate * ms / 1000);
  const originalImpact = frame(timing.lead + timing.impact);
  const newImpact = frame(timing.lead + edit.impactAtMs);
  const cut = frame(timing.lead + timing.fourth + edit.fourthDurationMs);
  const fade = frame(4);
  const shorten = edit.fourthDurationMs < timing.fourthEnd - timing.fourth;
  const body = 10 ** (edit.bodyDb / 20), edge = 10 ** (edit.edgeDb / 20);
  const lowPass = 1 - Math.exp(-2 * Math.PI * 420 / sampleRate);
  const frames = newImpact + reference.left.length - originalImpact;
  let peak = 0;
  function channel(src) {
    const out = new Float32Array(frames);
    // End the pre-impact region in the quiet gap so the fourth hit can overlap the new impact.
    const preEnd = Math.min(originalImpact, frames);
    for (let i = 0; i < preEnd; i++) {
      out[i] = src[i] * (shorten ? Math.max(0, Math.min(1, (cut-i)/fade)) : 1);
    }
    let low = 0;
    for (let i = originalImpact; i < src.length; i++) {
      const x = src[i];
      low += lowPass * (x-low);
      // Complementary bands sum to the exact input at unity gain.
      out[newImpact + i-originalImpact] += x + (body-1)*low + (edge-1)*(x-low);
    }
    for (let i=0; i<out.length; i++) {
      peak = Math.max(peak, Math.abs(out[i]));
      out[i] = Math.max(-1, Math.min(1, out[i]));
    }
    return out;
  }
  const left=channel(reference.left), right=channel(reference.right);
  return {sampleRate, left, right, peak};
}
