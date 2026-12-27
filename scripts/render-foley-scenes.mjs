import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { renderTimedComparison } from './render-equipment-scenes.mjs';

const folder = new URL('../assets/foley/', import.meta.url);

export function renderFoleyScenes() {
  return renderTimedComparison(folder, 'foley-scenes.json', 'aimusic-foley-scene/1');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { output, manifest } = await renderFoleyScenes();
  for (const [name, wav] of Object.entries(output)) await writeFile(new URL(name + '.wav', folder), wav);
  await writeFile(new URL('foley-scenes-rendered.json', folder), JSON.stringify(manifest, null, 2) + '\n');
}
