import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const dir = new URL('../assets/impact/', import.meta.url);
const rate = 32000;

export async function renderFractureExample() {
  const recipe = JSON.parse(await readFile(new URL('fracture-example.json', dir), 'utf8'));
  if (recipe.sampleRate !== rate || !Array.isArray(recipe.layers) || !recipe.layers.length) {
    throw Error('Invalid fracture recipe');
  }
  const layers = await Promise.all(recipe.layers.map(async ({source, startMs, gain}) => {
    if (!/^[a-z][a-z0-9-]+$/.test(source) || !Number.isInteger(startMs) ||
        startMs < 0 || startMs > 2000 || !Number.isFinite(gain) || gain < 0 || gain > 1) {
      throw Error('Invalid fracture layer');
    }
    const pcm = await readFile(new URL(source + '.wav', dir));
    if (pcm.toString('ascii', 0, 4) !== 'RIFF' || pcm.toString('ascii', 36, 40) !== 'data' ||
        pcm.readUInt16LE(20) !== 1 || pcm.readUInt16LE(22) !== 1 ||
        pcm.readUInt32LE(24) !== rate || pcm.readUInt16LE(34) !== 16 ||
        pcm.readUInt32LE(40) !== pcm.length - 44 || pcm.length % 2 !== 0) {
      throw Error('Expected 32 kHz mono PCM16');
    }
    return { pcm, gain, start: startMs * 32, frames: (pcm.length - 44) / 2 };
  }));
  const frames = Math.max(...layers.map(x => x.start + x.frames));
  const mix = new Float64Array(frames);
  for (const layer of layers) {
    for (let i = 0; i < layer.frames; i++) {
      mix[layer.start + i] += layer.gain * layer.pcm.readInt16LE(44 + 2*i);
    }
  }
  const out = Buffer.alloc(44 + 2*frames);
  layers[0].pcm.copy(out, 0, 0, 44);
  out.writeUInt32LE(out.length - 8, 4);
  out.writeUInt32LE(2*frames, 40);
  for (let i = 0; i < frames; i++) {
    if (Math.abs(mix[i]) > 0.94 * 32767) throw Error('Fracture mix exceeds peak limit');
    out.writeInt16LE(Math.round(mix[i]), 44 + 2*i);
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await writeFile(new URL('glass-break-then-pieces.wav', dir), await renderFractureExample());
}
