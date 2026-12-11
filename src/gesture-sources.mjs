// Dry, phase-continuous oscillator parts. Level is pre-envelope gain, not whole-file RMS.
export const GESTURE_MODEL = 'aimusic-gesture/1';
export const GESTURE_SAMPLE_RATE = 32000;
const tau = 2 * Math.PI;
const ease = x => (1 - Math.cos(Math.PI * x)) / 2;
const frames = ms => Math.round(ms * GESTURE_SAMPLE_RATE / 1000);
const between = (x, min, max) => Number.isFinite(x) && x >= min && x <= max;

export function renderGesture(bank, preset) {
  if (bank?.model !== GESTURE_MODEL || bank.sampleRate !== GESTURE_SAMPLE_RATE ||
      !Array.isArray(bank.harmonics) || bank.harmonics.length < 1 || bank.harmonics.length > 4 ||
      !bank.harmonics.every(x => between(x, 0, 1)) ||
      bank.harmonics.reduce((a, b) => a + b, 0) > 1.5 ||
      !Array.isArray(preset?.notes) || !between(preset.notes.length, 1, 4)) {
    throw new RangeError('Invalid gesture recipe');
  }
  const notes = preset.notes.map(note => {
    if (!note || !between(note.offsetMs, 0, 3000) || !between(note.attackMs, 5, 1000) ||
        !between(note.holdMs, 0, 1000) || !between(note.releaseMs, 12, 3000) ||
        !between(note.fromHz, 100, 3000) || !between(note.toHz, 100, 3000) ||
        !between(note.level, 0, .25)) throw new RangeError('Invalid gesture note');
    const [offset, attack, hold, release] =
      [note.offsetMs, note.attackMs, note.holdMs, note.releaseMs].map(frames);
    return { ...note, offset, attack, holdUntil: attack + hold, length: attack + hold + release };
  });
  if (notes.reduce((sum, n) => sum + n.level, 0) * bank.harmonics.reduce((sum, x) => sum + x, 0) > .95)
    throw new RangeError('Gesture gain exceeds the safe mix bound');
  const left = new Float32Array(Math.max(...notes.map(n => n.offset + n.length)));
  for (const n of notes) {
    const glide = Math.log(n.toHz / n.fromHz);
    for (let i = 0; i < n.length; i++) {
      const u = i / (n.length - 1);
      const phase = tau * n.fromHz * (n.length - 1) / GESTURE_SAMPLE_RATE *
        (glide ? Math.expm1(glide * u) / glide : u);
      const envelope = i < n.attack ? ease(i / n.attack) : i < n.holdUntil ? 1
        : ease((n.length - 1 - i) / (n.length - 1 - n.holdUntil));
      const value = bank.harmonics.reduce((sum, h, k) => sum + h * Math.sin(phase * (k + 1)), 0);
      left[n.offset + i] += n.level * envelope * value;
    }
  }
  return { sampleRate: GESTURE_SAMPLE_RATE, left, right: left };
}
