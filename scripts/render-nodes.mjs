// Render the editable gallery or a single saved graph with the browser engine.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { renderGraph, parseGraph } from '../src/sound-graph.mjs';
import { examples } from '../src/sound-examples.mjs';
import { encodeWAV, encodeMIDI } from '../src/audio.mjs';

const [folder, file] = process.argv.slice(2);
if (!folder) throw Error('node scripts/render-nodes.mjs 出力先 [入力.nodes.json]');
const list = file
  ? [{ id: 'custom', category: '編集', graph: parseGraph(await readFile(file, 'utf8')) }]
  : examples;
await mkdir(folder);
const index = [];
for (const { id, category, graph } of list) {
  const { pcm, project, scoreError } = renderGraph(graph);
  const stem = id + '-' + graph.title.replace(/[^a-zA-Z0-9ぁ-んァ-ヶ一-龠ー_-]/g, '_');
  const write = (ext, data) => writeFile(join(folder, stem + ext), data, { flag: 'wx' });
  await write('.nodes.json', JSON.stringify(graph, null, 2));
  await write('.wav', encodeWAV(pcm));
  if (project) {
    await write('.music.json', JSON.stringify(project, null, 2));
    await write('.mid', encodeMIDI(project));
  }
  index.push({
    id,
    category,
    title: graph.title,
    stem,
    loop: graph.loop,
    score: !!project,
    scoreError,
    ...pcm.report,
  });
}
await writeFile(join(folder, 'index.json'), JSON.stringify(index, null, 2));
console.log(index.length + ' 作品を書き出しました。');
