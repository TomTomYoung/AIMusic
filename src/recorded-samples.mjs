import { ORCHESTRA } from './orchestra.mjs';

// Keyboard roots for original-speed playback. The two unpitched field recordings
// use the nearest key to the strongest sustained partial; the tube uses its source label.
export const BELL_SAMPLES = Object.freeze({
  handbell: {name:'ハンドベル（実録）', file:'handbell.wav', root:85, midi:10},
  templeBell: {name:'釣鐘（実録）', file:'temple-bell.wav', root:48, midi:14},
  tubularBell: {name:'チューブラーベル（実録）', file:'tubular-bell.wav', root:60, midi:14}
});

import { STRING_VOICES } from './string-bank.mjs';

// MIDI roots follow concert pitch (MIDI 60 = middle C). Source file octave names
// vary among libraries. Each sample is fetched only when a note selects it.
function take(id, root, maxVelocity = 127) {
  return {id, root, maxVelocity, path: 'instruments/' + id + '.wav'};
}
function pair(id, root) {
  return [take(id + '-soft', root, 79), take(id + '-strong', root)];
}

export const RECORDED_INSTRUMENTS = Object.freeze({
  ...Object.fromEntries(Object.entries(BELL_SAMPLES).map(([id, bell]) => [
    id, {name: bell.name, midi: bell.midi, takes: [
      {id, root: bell.root, maxVelocity: 127, path: 'bells/' + bell.file}
    ]}
  ])),
  ...STRING_VOICES,
  grandPiano: {name: 'グランドピアノ（実録）', midi: 0, takes: [
    ...pair('piano-low', 36), ...pair('piano-mid', 60), ...pair('piano-high', 84)
  ]},
  marimba: {name: 'マリンバ（実録）', midi: 12, takes: pair('marimba', 72)},
  xylophoneSoft: {name: '木琴・軟マレット（実録）', midi: 13, takes: [take('xylophone-soft', 72)]},
  xylophoneHard: {name: '木琴・硬マレット（実録）', midi: 13, takes: [take('xylophone-hard', 72)]},
  altoRecorderShort: {name: 'アルトリコーダー・短音（実録）', midi: 74, takes: [take('recorder-short', 72)]},
  altoRecorderSustain: {name: 'アルトリコーダー・持続（実録）', midi: 74, takes: [take('recorder-sustain', 72)]},
  recordedHatClosed: {name: 'ハイハット・閉（実録）', drum: 42, takes: [take('hat-closed', 42)]},
  recordedKick: {name: 'キック（実録）', drum: 36, takes: [take('acoustic-kick', 36)]},
  recordedSnare: {name: 'スネア（実録）', drum: 38, takes: [take('acoustic-snare', 38)]},
  recordedHatOpen: {name: 'ハイハット・開（実録）', drum: 46, takes: [take('hat-open', 46)]},
  ...ORCHESTRA
});

export function selectTake(instrument, note) {
  let best;
  let distance = Infinity;
  for (const take of RECORDED_INSTRUMENTS[instrument].takes) {
    const delta = Math.abs(take.root - note.pitch);
    if (note.velocity <= take.maxVelocity && delta < distance) {
      best = take;
      distance = delta;
    }
  }
  return best;
}

const cache = new Map();

function decodeRecording(buffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 44 || view.getUint32(0) !== 0x52494646 ||
      view.getUint32(8) !== 0x57415645 || view.getUint32(12) !== 0x666d7420 ||
      view.getUint32(16,true) !== 16 || view.getUint16(20,true) !== 1 ||
      view.getUint16(22,true) !== 1 || view.getUint32(24,true) !== 32000 ||
      view.getUint16(34,true) !== 16 || view.getUint32(36) !== 0x64617461) {
    throw Error('実録の元音は32 kHz・モノラルのPCM16 WAVを指定してください。');
  }
  // LIST/INFO attribution follows the PCM and must not become audio samples.
  const size = view.getUint32(40,true);
  if (!size || size % 2 || size > buffer.byteLength - 44) throw Error('実録のWAVが破損しています。');
  const samples = new Float32Array(size / 2);
  const integral = new Float64Array(samples.length + 1);
  for (let i=0;i<samples.length;i++) {
    samples[i] = view.getInt16(44+i*2,true) / 32768;
    integral[i+1] = integral[i] + samples[i];
  }
  return {sampleRate:32000,samples,integral};
}

async function readRecording(take) {
  const url = new URL('../assets/' + take.path, import.meta.url);
  if (url.protocol === 'file:' && globalThis.process?.versions?.node) {
    const {readFile} = await import('node:fs/promises');
    const bytes = await readFile(url);
    return decodeRecording(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  }
  const response = await fetch(url);
  if (!response.ok) throw Error(take.id+'のWAVを取得できませんでした。');
  return decodeRecording(await response.arrayBuffer());
}

export async function loadRecordedSamples(tracks) {
  const takes = new Map();
  for (const track of tracks) {
    if (!Object.hasOwn(RECORDED_INSTRUMENTS, track.instrument)) continue;
    for (const note of track.notes) {
      const take = selectTake(track.instrument, note);
      takes.set(take.id, take);
    }
  }
  const entries = await Promise.all([...takes.values()].map(async take => {
    if (!cache.has(take.id)) {
      cache.set(take.id, readRecording(take).catch(error => {
        cache.delete(take.id);
        throw error;
      }));
    }
    return [take.id, await cache.get(take.id)];
  }));
  return Object.fromEntries(entries);
}
