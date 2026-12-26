import test from 'node:test';
import assert from 'node:assert/strict';
import { renderGraph, parseGraph, validateGraph, linkNodes, createNode, nodeTypes } from '../src/sound-graph.mjs';
import { groupView, groupItems, ungroup } from '../src/sound-groups.mjs';
import { examples } from '../src/sound-examples.mjs';
import { encodeWAV, encodeMIDI } from '../src/audio.mjs';
import { validateProject } from '../src/core.mjs';
const get = (id) => structuredClone(examples.find((e) => e.id === id).graph);
test('60 editable graphs cover every node, render finite stereo and retain playable score branches', () => {
  const seen = new Set(),
    types = new Set();
  for (const sample of examples) {
    const g = parseGraph(JSON.stringify(sample.graph));
    const { pcm, project, summaries, scoreError } = renderGraph(g);
    assert.equal(scoreError, '', sample.title);
    assert.equal(summaries.size, g.nodes.length, sample.id);
    g.nodes.forEach((n) => types.add(n.type));
    assert.equal(pcm.sampleRate, 48000);
    assert.equal(pcm.left.length, pcm.right.length);
    assert.ok(pcm.report.peak <= 0.931 && pcm.report.rms > 0.005, sample.title);
    if (g.loop) assert.equal(pcm.left.length, Math.round((48000 * 60 * g.bars * g.beats) / g.tempo));
    const wav = encodeWAV(pcm);
    assert.equal(wav.length, 44 + 4 * pcm.left.length);
    const fingerprint = Buffer.from(wav.buffer, 44, Math.min(wav.byteLength - 44, 16000)).toString('base64');
    assert.ok(!seen.has(fingerprint + wav.length), sample.title);
    seen.add(fingerprint + wav.length);
    assert.equal(!!project, /^[BHPRJ]/.test(sample.id));
    if (project) {
      validateProject(project);
      assert.equal(Buffer.from(encodeMIDI(project)).toString('ascii', 0, 4), 'MThd');
    }
  }
  assert.equal(seen.size, 60);
  assert.deepEqual([...types].sort(), Object.keys(nodeTypes).sort());
});
test('seed and JSON reproduce the same waveform, changing the seed varies noise', () => {
  const g = get('S1'),
    audio = renderGraph(g).pcm;
  assert.deepEqual(renderGraph(parseGraph(JSON.stringify(g))).pcm, audio);
  g.seed++;
  assert.notDeepEqual(renderGraph(g).pcm.left, audio.left);
});
test('shared instrument, direct preview, score export and disconnected branch', () => {
  const g = get('H1'),
    source = g.nodes.find((n) => n.type === 'weapon');
  const { pcm, project } = renderGraph(g);
  const single = renderGraph(g, source.id);
  assert.ok(single.pcm.report.seconds < 2);
  assert.equal(single.project, null);
  assert.equal(project.tracks.length, 2);
  source.values.material = 'stone';
  const other = renderGraph(g);
  assert.notDeepEqual(other.pcm.left, pcm.left);
  assert.deepEqual(other.project, project);
  g.nodes.push(createNode('room', 'unused'));
  assert.ok(!renderGraph(g).summaries.has('unused'));
});
test('typed links, cycles, unplugged inputs, number restoration and schema guards', () => {
  const g = get('H1');
  assert.throws(() => linkNodes(g, 'n2', 'out', 'sound'), /同じ色/);
  assert.throws(() => linkNodes(g, 'n7', 'n4', 'sound'), /循環/);
  assert.throws(() => renderGraph(linkNodes(g, null, 'out', 'sound')), /接続/);
  assert.throws(() => validateGraph({ ...g, seed: Infinity }));
  assert.throws(() => parseGraph('{"format":"aimusic-project"}'));
  assert.throws(() => parseGraph(' '.repeat(512001)));
  const v = createNode('value', 'control', 0, 0, { value: 0.44 });
  g.nodes.push(v);
  const wired = linkNodes(g, 'control', 'n1', 'gain');
  const reset = linkNodes(wired, null, 'n1', 'gain');
  assert.deepEqual(reset, g);
  v.values.value = 9;
  assert.throws(() => renderGraph(wired), /音量/);
  g.nodes.push(createNode('value', 'control'));
  assert.throws(() => validateGraph(g), /重複/);
});
test('nested groups preserve wire identities and PCM', () => {
  const g = get('U1'),
    pair = groupItems(g, ['n1', 'n2'], 'sources');
  const both = groupItems(pair, [pair.groups[0].id, 'n3'], 'signals');
  assert.equal(groupView(both).entries.length, 3);
  assert.deepEqual(ungroup(both, both.groups[1].id), pair);
  assert.deepEqual(renderGraph(both).pcm, renderGraph(g).pcm);
});

test('genre scores have seven independently editable parts and exact bar-length loops', () => {
  const songs = examples.filter((e) => /^[PRJ]/.test(e.id));
  assert.equal(songs.length, 12);
  for (const { graph } of songs) {
    const chart = graph.nodes.find((n) => n.type === 'chart');
    assert.equal(chart.values.chart.split(' ').length, graph.bars * chart.values.changes);
    const parts = graph.nodes.filter((n) => n.type === 'part');
    assert.equal(parts.length, 7);
    for (const n of parts) {
      assert.equal(n.inputs.notes, chart.id);
      const bars = n.values.pattern.split(' ');
      assert.equal(graph.bars % bars.length, 0);
      for (const bar of bars) assert.ok([1, 2, 4].includes(bar.length / graph.beats));
    }
  }
});
test('chord changes, one drop, swing, and chromatic approaches land on the intended ticks', () => {
  const context = { g: { root: 60, bars: 2, beats: 4, tempo: 120 }, random: () => 0.5 };
  const chords = nodeTypes.chart.run({ chart: 'Dm9 G7 Cmaj7 A7', changes: 2 }, context);
  const play = (part, pattern) =>
    nodeTypes.part.run(
      { notes: chords, part, pattern, swing: 1 / 3, loose: 0, strum: 0, gate: 0.8, velocity: 90, octave: 0 },
      context,
    );
  assert.deepEqual(
    play('bass', '0u0u').map((n) => n.pitch),
    [38, 42, 43, 35, 36, 44, 45, 37],
  );
  assert.deepEqual(
    play('drum', '....X...').map((n) => n.start),
    [960, 2880],
  );
  assert.deepEqual(
    play('drum', 'x.Xox.Xo')
      .slice(0, 6)
      .map((n) => n.start),
    [0, 480, 800, 960, 1440, 1760],
  );
  assert.deepEqual([...new Set(play('comp', '.x.x.x.x').map((n) => n.start))].slice(0, 4), [320, 800, 1280, 1760]);
  const g = get('P1');
  g.nodes.find((n) => n.type === 'chart').values.chart = 'H9';
  assert.throws(() => validateGraph(g), /コード記号/);
});
