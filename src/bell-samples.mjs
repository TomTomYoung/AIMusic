// Keyboard roots for original-speed playback. The two unpitched field recordings
// use the nearest key to the strongest sustained partial; the tube uses its source label.
export const BELL_SAMPLES = Object.freeze({
  handbell: {name:'ハンドベル（実録）', file:'handbell.wav', root:85, midi:10},
  templeBell: {name:'釣鐘（実録）', file:'temple-bell.wav', root:48, midi:14},
  tubularBell: {name:'チューブラーベル（実録）', file:'tubular-bell.wav', root:60, midi:14}
});

const cache = new Map();

function decodeBell(buffer) {
  const view = new DataView(buffer);
  if (buffer.byteLength < 44 || view.getUint32(0) !== 0x52494646 ||
      view.getUint32(8) !== 0x57415645 || view.getUint32(12) !== 0x666d7420 ||
      view.getUint32(16,true) !== 16 || view.getUint16(20,true) !== 1 ||
      view.getUint16(22,true) !== 1 || view.getUint32(24,true) !== 32000 ||
      view.getUint16(34,true) !== 16 || view.getUint32(36) !== 0x64617461) {
    throw Error('鐘の元音は32 kHz・モノラルのPCM16 WAVを指定してください。');
  }
  // LIST/INFO attribution follows the PCM and must not become audio samples.
  const size = view.getUint32(40,true);
  if (!size || size % 2 || size > buffer.byteLength - 44) throw Error('鐘のWAVが破損しています。');
  const samples = new Float32Array(size / 2);
  const integral = new Float64Array(samples.length + 1);
  for (let i=0;i<samples.length;i++) {
    samples[i] = view.getInt16(44+i*2,true) / 32768;
    integral[i+1] = integral[i] + samples[i];
  }
  return {sampleRate:32000,samples,integral};
}

async function readBell(id) {
  const url = new URL('../assets/bells/'+BELL_SAMPLES[id].file,import.meta.url);
  if (url.protocol === 'file:' && globalThis.process?.versions?.node) {
    const {readFile} = await import('node:fs/promises');
    const bytes = await readFile(url);
    return decodeBell(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  }
  const response = await fetch(url);
  if (!response.ok) throw Error(BELL_SAMPLES[id].name+'のWAVを取得できませんでした。');
  return decodeBell(await response.arrayBuffer());
}

export async function loadBellSamples(tracks) {
  const ids = new Set(tracks.filter(t=>t.notes.length && Object.hasOwn(BELL_SAMPLES,t.instrument)).map(t=>t.instrument));
  const entries = await Promise.all([...ids].map(async id=>{
    if (!cache.has(id)) cache.set(id,readBell(id).catch(error=>{cache.delete(id);throw error;}));
    return [id,await cache.get(id)];
  }));
  return Object.fromEntries(entries);
}
