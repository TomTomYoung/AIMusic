// Procedural instruments. One function per note keeps the voice state local.
// Note envelopes, stereo position and the MIDI note clock are shared with audio.mjs.
export const bandVoices = {
  tine: { name: 'エレピ', midi: 4, release: 0.23 },
  chop: { name: 'カッティングギター', midi: 28, release: 0.043 },
  bubble: { name: 'オルガン', midi: 16, release: 0.055 },
  round: { name: '指弾きベース', midi: 33, release: 0.078 },
  upright: { name: 'ウッドベース', midi: 32, release: 0.094 },
  reed: { name: 'リード管', midi: 65, release: 0.12 },
  glow: { name: 'ポップリード', midi: 81, release: 0.11 },
  rim: { name: 'リムショット', drum: 37, release: 0.08 },
  ride: { name: 'ライド', drum: 51, release: 0.31 },
};
const tau = Math.PI * 2;
export function makeBandVoice(id, hz, velocity, rate, seed) {
  const strength = velocity / 127,
    step = tau * hz;
  let state = seed,
    last = 0;
  function noise() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const value = state / 2147483648 - 1,
      hi = value - last;
    last = value;
    return hi;
  }
  function h(x, k) {
    return hz * k < rate * 0.46 ? Math.sin(x * k) : 0;
  }
  const fall = (t, k) => Math.exp(-k * t);
  switch (id) {
    case 'tine':
      return (t) => {
        const x = step * t;
        const tine = (0.35 + strength * 1.2) * fall(t, 6.3) * h(x, 2.003);
        return (
          (0.83 * Math.sin(x + tine) + 0.095 * h(x, 2.012) * fall(t, 2.4) + 0.12 * h(x, 6.94) * fall(t, 23)) *
          fall(t, 1.62) *
          (1 + 0.05 * Math.sin(t * 31))
        );
      };
    case 'glow':
      return (t) => {
        const x = step * t + 0.0031 * hz * fall(t, 78) + 0.037 * Math.sin(33 * t) * (1 - fall(t, 7));
        return (
          (0.54 * h(x, 1) + 0.29 * h(x, 1.004) + 0.22 * h(x, 2) + 0.12 * h(x, 3) + 0.05 * h(x, 5)) *
          (0.73 + 0.27 * fall(t, 8))
        );
      };
    case 'reed':
      return (t) => {
        const x = step * t + hz * 0.006 * fall(t, 42) + hz * 0.0008 * Math.sin(33 * t) * (1 - fall(t, 3));
        const air = 0.026 * noise() * fall(t, 26);
        return (
          (0.76 * h(x, 1) + 0.29 * h(x, 2) + 0.21 * h(x, 3) + 0.13 * h(x, 4) + 0.075 * h(x, 5) + air) *
          (1 - fall(t, 86)) *
          (0.8 + 0.2 * fall(t, 14))
        );
      };
    case 'bubble':
      return (t) => {
        const x = step * t + 0.07 * Math.sin(36 * t);
        return (
          (0.53 * h(x, 1) + 0.32 * h(x, 2) + 0.17 * h(x, 3) + 0.1 * h(x, 4) + 0.17 * h(x, 6) * fall(t, 24)) *
          (0.92 + 0.08 * Math.cos(t * 38))
        );
      };
    case 'chop':
      return (t) => {
        const x = step * t;
        return (
          (0.5 * h(x, 1) + 0.36 * h(x, 2.002) + 0.25 * h(x, 3) + 0.18 * h(x, 5.01) + 0.1 * h(x, 7)) * fall(t, 11) +
          0.24 * noise() * fall(t, 113)
        );
      };
    case 'round':
    case 'upright':
      return (t) => {
        const x = step * t + 0.085 * (1 - fall(t, 60));
        if (id === 'round')
          return (0.96 * h(x, 1) + (0.22 * h(x, 2) + 0.12 * h(x, 3) + 0.09 * h(x, 4)) * fall(t, 7)) * fall(t, 1.4);
        return (
          (0.83 * h(x, 1) + 0.41 * h(x, 2.004) + 0.18 * h(x, 3.01) + 0.13 * h(x, 4.03) * fall(t, 9)) *
            fall(t, 3.3) +
          0.12 * noise() * fall(t, 85)
        );
      };
    case 'rim':
      return (t) =>
        0.8 * Math.sin(tau * 468 * t) * fall(t, 44) +
        0.48 * Math.sin(tau * 1670 * t) * fall(t, 82) +
        noise() * 0.42 * fall(t, 77);
    case 'ride':
      return (t) =>
        0.33 * noise() * fall(t, 9) +
        (0.15 * Math.sin(tau * 3231 * t) +
          0.11 * Math.sin(tau * 4263 * t) +
          0.09 * Math.sin(tau * 5193 * t) +
          0.08 * Math.sin(tau * 7349 * t)) *
          fall(t, 12);
    default:
      throw Error('未登録のバンド音色です。');
  }
}
