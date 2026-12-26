// Audio port of TomTomYoung/vector geometryNodes.js, kit.js and series.js.
// A node has one typed result. Local values survive connecting and unplugging.
import { makeChart, playPart, readChart, readBars } from './band-patterns.mjs';
import { RECORDED_INSTRUMENTS } from './recorded-samples.mjs';
import { indexGroups } from './sound-groups.mjs';
import { engine } from './sound-dsp.mjs';
import { PPQ, INSTRUMENTS, record } from './core.mjs';
import { weapons, materials, strokes, pitches } from './se-instruments.mjs';

const num = (label, value, min, max, step = 1) => ({ kind: 'number', label, value, min, max, step });
const port = (label, kind, optional = false) => ({ kind, label, optional });
const pick = (label, value, options) => ({ kind: 'choice', label, value, options });
const list = (label, value) => ({ kind: 'list', label, value });
const names = (dict) => Object.fromEntries(Object.entries(dict).map(([k, v]) => [k, v.name || v[0]]));
const noteIn = port('音符', 'notes'),
  sound = port('音声', 'audio'),
  values = port('数列', 'series');
const count = num('個数', 16, 1, 128),
  pan = num('左右', 0, -1, 1, 0.01),
  volume = num('音量', 0.78, 0, 1, 0.01);
const gain = num('音量', 0.55, 0, 3, 0.01),
  velocity = num('強さ', 92, 1, 127);
const env = {
  attack: num('立ち上がり 秒', 0.004, 0, 4, 0.001),
  release: num('余韻 秒', 0.1, 0, 6, 0.001),
  decay: num('減衰', 3, 0, 40, 0.1),
};
const freq = { start: num('開始 Hz', 440, 18, 14000), end: num('終了 Hz', 880, 18, 14000) };
const range = { min: num('最小', 0, -1000, 1000, 0.01), max: num('最大', 1, -1000, 1000, 0.01) };
const octave = num('オクターブ', 0, -3, 3);
const ticks = (g) => g.beats * g.bars * PPQ;
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const bound = (v, min, max) => Math.max(min, Math.min(max, v));
export function randomSequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function numbers(s) {
  const a = s
    .trim()
    .split(/[ ,、]+/)
    .map(Number);
  if (!s.trim() || a.length > 128 || a.some((v) => !Number.isInteger(v) || Math.abs(v) > 127))
    throw Error('−127～127 の整数を空白で区切ってください。');
  return a;
}
const scales = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  pent: [0, 2, 4, 7, 9],
  japan: [0, 1, 5, 7, 8],
  harmonic: [0, 2, 3, 5, 7, 8, 11],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  whole: [0, 2, 4, 6, 8, 10],
};
export const scaleNames = {
  major: '長調',
  minor: '自然短調',
  dorian: 'ドリアン',
  pent: '五音音階',
  japan: '都節',
  harmonic: '和声短調',
  lydian: 'リディアン',
  whole: '全音音階',
};
function degree(g, i) {
  const s = scales[g.scale];
  return g.root + 12 * Math.floor(i / s.length) + s[((i % s.length) + s.length) % s.length];
}
function clipped(events, g) {
  if (events.length > 4096) throw Error('音符が4096個を超えています。');
  return events
    .filter((e) => e.start < ticks(g) && e.start >= 0)
    .map((e) => ({
      start: e.start,
      duration: bound(e.duration, 1, ticks(g) - e.start),
      pitch: bound(Math.round(e.pitch), 21, 108),
      velocity: bound(Math.round(e.velocity), 1, 127),
    }));
}
function phrase(p, { g, random }) {
  const a = numbers(p.pattern),
    prog = p.chords || [0],
    mask = p.mask || [1];
  const notes = [],
    steps = p.steps,
    unit = (g.beats * PPQ) / steps;
  for (let bar = 0; bar < g.bars; bar++) {
    for (let i = 0; i < steps; i++) {
      const j = bar * steps + i,
        v = mask[i % mask.length];
      if (v <= 0 || random() > p.chance) continue;
      const d =
        prog[bar % prog.length] + a[j % a.length] + (random() < p.variation ? (random() < 0.5 ? -1 : 1) : 0);
      for (let k = 0; k < p.voices; k++)
        notes.push({
          start: Math.round((j + (i % 2 ? p.swing : 0)) * unit),
          duration: Math.max(1, Math.round(unit * p.gate)),
          pitch: degree(g, Math.round(d) + k * 2) + p.octave * 12,
          velocity: p.velocity * (i % steps === 0 ? 1 : 0.87) * v,
        });
    }
  }
  return notes;
}
const node = (label, category, output, fields, help, run) => ({ label, category, output, fields, help, run });
const series = (label, fields, help, run) => node(label, '数列', 'series', fields, help, run);
const notes = (label, fields, help, run) => node(label, '作曲', 'notes', fields, help, run);
const src = (label, fields, help, run) => node(label, '音源', 'audio', fields, help, run);
const effect = (type, label, fields, help) =>
  node(label, '音響', 'audio', { sound, ...fields }, help, (p, c) => c.dsp.fx(p, type));
const mixInputs = {};
for (const k of ['a', 'b', 'c', 'd']) {
  mixInputs[k] = port('音声 ' + k.toUpperCase(), 'audio', k !== 'a');
  mixInputs[k + 'Gain'] = num('音量 ' + k.toUpperCase(), 1, 0, 2, 0.01);
}
export const typeNames = { number: '数値', series: '数列', notes: '音符', audio: '音声' };
export const nodeTypes = {
  value: node(
    '数値',
    '数値',
    'number',
    { value: num('値', 1, -20000, 20000, 0.01) },
    '出力を分岐して複数の設定を同時に変えます。',
    (p) => p.value,
  ),
  math: node(
    '計算',
    '数値',
    'number',
    {
      a: num('A', 1, -20000, 20000, 0.01),
      b: num('B', 2, -20000, 20000, 0.01),
      op: pick('演算', 'mul', { mul: '掛ける', add: '足す', sub: '引く', div: '割る', round: '四捨五入' }),
    },
    '音程比や時間差などに使います。',
    (p) => {
      if (p.op === 'div' && !p.b) throw Error('0では割れません。');
      return { mul: p.a * p.b, add: p.a + p.b, sub: p.a - p.b, div: p.a / p.b, round: Math.round(p.a) }[p.op];
    },
  ),
  sequence: series(
    '数列を入力',
    { data: list('整数列', '0 4 5 3') },
    '和音の移り変わりや発音位置を空白区切りで入力します。0 は基準音です。',
    (p) => numbers(p.data),
  ),
  rhythm: series(
    '均等なリズム',
    { count, hits: num('強拍の数', 7, 1, 128), offset: num('ずらす', 0, 0, 127) },
    '指定した個数の 1 を均等に配置します。発音マスクにつなぐと 0 が休符になります。',
    (p) => {
      if (p.hits > p.count) throw Error('強拍は個数以下にしてください。');
      return seq(p.count, (i) => Number(((i + p.offset) * p.hits) % p.count < p.hits));
    },
  ),
  wave: series(
    '波形の数列',
    { count, cycles: num('周期数', 1, 0.1, 32, 0.1), phase: num('位相', 0, 0, 1, 0.01), ...range },
    '滑らかな強弱の繰り返し。音声の振幅変調にも使えます。',
    (p) =>
      seq(
        p.count,
        (i) =>
          p.min + (p.max - p.min) * (0.5 + 0.5 * Math.sin(((i * p.cycles) / p.count + p.phase) * Math.PI * 2)),
      ),
  ),
  random: series('乱数列', { count, ...range }, '共通シードとノードIDから毎回同じ列を作ります。', (p, c) =>
    seq(p.count, () => p.min + c.random() * (p.max - p.min)),
  ),
  resample: series('数列を補間', { values, count }, '前後の値を直線でつなぎ、要素数を変えます。', (p) =>
    seq(p.count, (i) => {
      const x = (i * (p.values.length - 1)) / Math.max(1, p.count - 1),
        j = Math.floor(x);
      return p.values[j] + (x - j) * ((p.values[j + 1] ?? p.values[j]) - p.values[j]);
    }),
  ),
  phrase: notes(
    'フレーズ',
    {
      chords: port('小節ごとの度数', 'series', true),
      mask: port('発音マスク', 'series', true),
      pattern: list('音階内の移動量', '0 2 4 1 5 4 2 1'),
      steps: num('1小節の分割数', 8, 1, 32),
      voices: num('和音の音数', 1, 1, 4),
      octave,
      velocity,
      gate: num('音の長さ ×', 0.74, 0.05, 4, 0.01),
      variation: num('隣の音に変える確率', 0, 0, 1, 0.01),
      chance: num('発音確率', 1, 0, 1, 0.01),
      swing: num('跳ね', 0, 0, 0.48, 0.01),
    },
    '0 は基準音、1 は音階の次の音。整数列を繰り返します。和音の音数を増やすと三度ずつ積みます。',
    phrase,
  ),
  hit: notes(
    '一音',
    {
      pitch: num('MIDI 音高', 60, 21, 108),
      start: num('開始 拍', 0, 0, 127, 0.01),
      length: num('長さ 拍', 0.5, 0.01, 16, 0.01),
      velocity,
    },
    '曲頭を 0 拍として発音します。',
    (p) => [
      {
        pitch: p.pitch,
        start: Math.round(p.start * PPQ),
        duration: Math.round(p.length * PPQ),
        velocity: p.velocity,
      },
    ],
  ),
  transform: notes(
    '移調・反転',
    {
      notes: noteIn,
      shift: num('半音', 0, -36, 36),
      mode: pick('方向', 'up', { up: '順行', reverse: '逆行', flip: '音程を反転' }),
    },
    '逆行は音の長さを保って時間を反転。音程の反転は基準音を中心に行います。',
    (p, c) =>
      p.notes.map((e) => ({
        ...e,
        start: p.mode === 'reverse' ? ticks(c.g) - e.start - e.duration : e.start,
        pitch: (p.mode === 'flip' ? 2 * c.g.root - e.pitch : e.pitch) + p.shift,
      })),
  ),
  human: notes(
    '演奏の揺らぎ',
    { notes: noteIn, time: num('時刻 ±ms', 12, 0, 120), amount: num('強さ ±', 10, 0, 60) },
    '各音の位置と強さをシード付き乱数でずらします。',
    (p, c) =>
      p.notes.map((e) => ({
        ...e,
        start: bound(
          e.start + Math.round(((2 * c.random() - 1) * p.time * PPQ * c.g.tempo) / 60000),
          0,
          ticks(c.g) - 1,
        ),
        velocity: e.velocity + (2 * c.random() - 1) * p.amount,
      })),
  ),
  accent: notes(
    '数列で強弱',
    { notes: noteIn, values },
    '発音の順に数列を掛けます。0 以下の音は休符になります。',
    (p) =>
      p.notes
        .map((n, i) => ({ ...n, velocity: n.velocity * p.values[i % p.values.length] }))
        .filter((n) => n.velocity > 0),
  ),
  join: notes(
    '音符を合わせる',
    { a: port('音符 A', 'notes'), b: port('音符 B', 'notes'), beats: num('B の遅れ 拍', 0, 0, 32, 0.01) },
    'B の開始を遅らせて輪唱や連打を作れます。',
    (p) =>
      [...p.a, ...p.b.map((e) => ({ ...e, start: e.start + Math.round(p.beats * PPQ) }))].sort(
        (a, b) => a.start - b.start,
      ),
  ),
  chart: notes(
    'コード譜',
    {
      chart: { kind: 'chart', label: 'コード進行', value: 'Cmaj7 Am7 Dm7 G7' },
      changes: num('1小節のコード数', 1, 1, 2),
    },
    'C4 を基準にコード名を空白で区切ります。例　Dm9 G7 Cmaj7 A7。上の基準音で全体を移調します。',
    makeChart,
  ),
  part: notes(
    'パート演奏',
    {
      notes: port('コード譜', 'notes'),
      part: pick('役割', 'comp', {
        melody: '主旋律',
        comp: '和音',
        arp: '分散和音',
        bass: 'ベース',
        drum: '打楽器',
      }),
      pattern: { kind: 'bars', label: '演奏パターン', value: '.x.x.x.x' },
      octave,
      velocity,
      gate: num('音の長さ ×', 0.75, 0.06, 1, 0.01),
      swing: num('スウィング', 0, 0, 0.48, 0.01),
      loose: num('揺らぎ ±ms', 4, 0, 40),
      strum: num('和音のずれ ms', 0, 0, 18),
    },
    '空白で小節を区切ります。1文字が1ステップ、. は休符、- は前の音を伸ばします。',
    (p, c) => playPart(p, c, degree),
  ),
  instrument: src(
    '楽器で演奏',
    {
      notes: noteIn,
      instrument: pick(
        '音色',
        'pluck',
        names(
          Object.fromEntries(
            Object.entries(INSTRUMENTS).filter(([id]) => !Object.hasOwn(RECORDED_INSTRUMENTS, id)),
          ),
        ),
      ),
      volume,
      pan,
    },
    '作曲室の内蔵シンセで演奏します。打楽器は音高を自動で固定します。',
    (p, c, n) => c.dsp.instrument(p, n),
  ),
  sampler: src(
    '音を楽器にする',
    {
      notes: noteIn,
      sound,
      root: num('原音の MIDI 音高', 60, 21, 108),
      tail: num('余韻 秒', 0.18, 0, 4, 0.01),
      volume,
      pan,
    },
    '入力した効果音を音符の高さと強さで鳴らします。MIDI・作曲室ではベルに置き換わります。',
    (p, c, n) => c.dsp.sampler(p, n),
  ),
  weapon: src(
    '武器の共鳴',
    {
      weapon: pick('武器', 'sword', names(weapons)),
      material: pick('当たる物', 'iron', names(materials)),
      stroke: pick('奏法', 'hit', strokes),
      pitch: pick('音程', 'C4', names(pitches)),
      gain,
    },
    '武器と接触面の固有振動に打撃ノイズを重ねます。',
    (p, c) => c.dsp.weapon(p),
  ),
  osc: src(
    '波形・ノイズ',
    {
      wave: pick('波形', 'sine', {
        sine: '正弦波',
        triangle: '三角波',
        pulse: '矩形波',
        saw: 'のこぎり波',
        metal: '金属 FM',
        noise: '帯域ノイズ',
      }),
      ...freq,
      seconds: num('長さ 秒', 0.4, 0.02, 12, 0.01),
      curve: num('変化の曲がり', 1, 0.1, 6, 0.05),
      ...env,
      gain,
    },
    '周波数を開始から終了まで滑らかに動かします。ノイズでは通過帯域が移動します。',
    (p, c) => c.dsp.oscillator(p, c.random),
  ),
  envelope: effect('envelope', '音量の包絡線', env, '立ち上がり、減衰、余韻を秒単位で調整します。'),
  filter: effect(
    'filter',
    'フィルター',
    { mode: pick('通す帯域', 'low', { low: '低域', high: '高域' }), ...freq },
    '時間とともに境界周波数を移動します。',
  ),
  gain: effect('gain', '音量・左右', { gain, pan }, '左右のバランスと振幅を変更します。'),
  offset: effect(
    'offset',
    '時間差',
    { ms: num('遅れ ms', 100, 0, 5000) },
    '先頭に無音を足して、打撃と余韻のタイミングを合わせます。',
  ),
  delay: effect(
    'delay',
    'ディレイ',
    {
      ms: num('間隔 ms', 210, 1, 2000),
      feedback: num('反復ごとの倍率', 0.42, 0, 0.94, 0.01),
      repeats: num('反復回数', 3, 1, 10),
      ping: pick('左右交替', 'yes', { yes: 'あり', no: 'なし' }),
    },
    '指定した間隔で音を繰り返し、徐々に小さくします。',
  ),
  room: effect(
    'room',
    '残響',
    {
      tail: num('余韻 秒', 1.1, 0.15, 5, 0.05),
      size: num('部屋の広さ', 1, 0.2, 3, 0.05),
      wet: num('響き', 0.28, 0, 1, 0.01),
    },
    '左右で異なる反射時間を使います。',
  ),
  reverse: effect('reverse', '逆再生', {}, '音声全体を反転します。吸い込み音や予兆に使えます。'),
  drive: effect(
    'drive',
    '歪み',
    { drive: num('歪みの強さ', 3, 1, 30, 0.1), gain },
    '大きい振幅を滑らかに飽和させます。',
  ),
  modulate: effect(
    'modulate',
    '数列で音量変調',
    { values, cycles: num('繰り返し', 2, 1, 128), depth: num('深さ', 0.85, 0, 1, 0.01) },
    '数列を補間し、音量を連続的に変えます。',
  ),
  mix: node('ミキサー', '合成', 'audio', mixInputs, '最大4本を重ねます。ミキサー同士もつなげます。', (p, c) =>
    c.dsp.mix(p),
  ),
  output: node(
    '最終出力',
    '出力',
    null,
    { sound, level: num('出力倍率', 1, 0, 6, 0.01) },
    'ここにつながった音だけを再生・保存します。ピークを 0.93 以下に抑えます。',
    (p, c) => c.dsp.finish(p.sound, p.level),
  ),
};

function assert(ok, msg) {
  if (!ok) throw Error(msg);
}
export function createNode(type, id, x = 0, y = 0, overrides = {}, inputs = {}, title = '') {
  const values = {};
  for (const [k, f] of Object.entries(nodeTypes[type].fields)) if (f.value !== undefined) values[k] = f.value;
  return { type, id, x, y, values: { ...values, ...overrides }, inputs, title };
}
export function blankGraph(title = '新しい音') {
  return {
    format: 'aimusic-nodes',
    version: 1,
    title,
    tempo: 112,
    beats: 4,
    bars: 4,
    seed: 23,
    root: 60,
    scale: 'major',
    loop: false,
    nodes: [createNode('output', 'out')],
  };
}
function checkValue(f, v) {
  if (f.kind === 'number')
    assert(
      Number.isFinite(v) && v >= f.min && v <= f.max && (f.step < 1 || Number.isInteger(v)),
      f.label + ' は ' + f.min + '～' + f.max + (f.step === 1 ? ' の整数' : '') + 'です。',
    );
  if (f.kind === 'choice')
    assert(typeof v === 'string' && Object.hasOwn(f.options, v), '選択項目を確認してください。');
  if (f.kind === 'chart' || f.kind === 'bars') {
    assert(typeof v === 'string' && v.length <= 544, 'パターンを短くしてください。');
    if (f.kind === 'chart') readChart(v);
    else readBars(v);
  }
  if (f.kind === 'list') {
    assert(typeof v === 'string' && v.length <= 512, '数列を短くしてください。');
    numbers(v);
  }
}
export function validateGraph(g) {
  record(
    g,
    ['format', 'version', 'title', 'tempo', 'beats', 'bars', 'seed', 'root', 'scale', 'loop', 'nodes'],
    ['groups'],
  );
  assert(g.format === 'aimusic-nodes' && g.version === 1, 'サウンドノードの JSON を選んでください。');
  assert(
    typeof g.title === 'string' && g.title.trim() && g.title.length <= 60 && typeof g.loop === 'boolean',
    '曲名またはループ設定が不正です。',
  );
  for (const [k, min, max] of [
    ['tempo', 40, 240],
    ['bars', 1, 16],
    ['beats', 3, 4],
    ['root', 36, 84],
    ['seed', 0, 999999],
  ])
    assert(Number.isInteger(g[k]) && g[k] >= min && g[k] <= max, k + ' の範囲は ' + min + '～' + max + ' です。');
  assert(typeof g.scale === 'string' && Object.hasOwn(scales, g.scale), '音階を選んでください。');
  assert(Array.isArray(g.nodes) && g.nodes.length && g.nodes.length <= 128, 'ノードは1～128個です。');
  const nodes = new Map();
  for (const n of g.nodes) {
    record(n, ['type', 'id', 'x', 'y', 'values', 'inputs', 'title']);
    assert(
      typeof n.id === 'string' && /^[a-zA-Z][\w-]{0,39}$/.test(n.id) && !nodes.has(n.id),
      'ノードIDが不正か重複しています。',
    );
    assert(
      typeof n.type === 'string' &&
        Object.hasOwn(nodeTypes, n.type) &&
        typeof n.title === 'string' &&
        n.title.length <= 40,
      '不明なノードです。',
    );
    assert(
      [n.x, n.y].every((v) => Number.isFinite(v) && Math.abs(v) <= 1e5),
      '位置が範囲外です。',
    );
    const fields = nodeTypes[n.type].fields;
    record(
      n.values,
      Object.keys(fields).filter((k) => fields[k].value !== undefined),
    );
    record(
      n.inputs,
      [],
      Object.keys(fields).filter((k) => Object.hasOwn(typeNames, fields[k].kind)),
    );
    for (const [k, v] of Object.entries(n.values)) checkValue(fields[k], v);
    nodes.set(n.id, n);
  }
  if (g.groups !== undefined) indexGroups(g);
  const outputs = g.nodes.filter((n) => n.type === 'output');
  assert(outputs.length === 1, '最終出力は1個必要です。');
  const visited = new Set(),
    active = new Set();
  function check(n) {
    if (visited.has(n.id)) return;
    assert(!active.has(n.id), '循環する接続はできません。');
    active.add(n.id);
    for (const [key, id] of Object.entries(n.inputs)) {
      const f = nodeTypes[n.type].fields[key],
        from = nodes.get(id);
      assert(from, '接続元が見つかりません。');
      assert(f.kind === nodeTypes[from.type].output, '同じ色の端子を選んでください。');
      check(from);
    }
    active.delete(n.id);
    visited.add(n.id);
  }
  g.nodes.forEach(check);
  return { nodes, output: outputs[0] };
}
export function parseGraph(text) {
  assert(typeof text === 'string' && text.length <= 512000, 'JSONは512,000文字以内です。');
  const g = JSON.parse(text);
  validateGraph(g);
  return g;
}
export function linkNodes(graph, source, destination, key) {
  const target = graph.nodes.find((n) => n.id === destination);
  assert(target && Object.hasOwn(nodeTypes[target.type].fields, key), '入力を選択してください。');
  const inputs = { ...target.inputs };
  if (source === null) delete inputs[key];
  else inputs[key] = source;
  const next = { ...graph, nodes: graph.nodes.map((n) => (n === target ? { ...n, inputs } : n)) };
  validateGraph(next);
  return next;
}
export function renderGraph(g, id) {
  const { nodes, output } = validateGraph(g),
    dsp = engine(id ? { ...g, loop: false } : g),
    cache = new Map(),
    summaries = new Map();
  const target = id ? nodes.get(id) : output;
  assert(target, '試聴するノードが見つかりません。');
  function evaluate(n) {
    if (cache.has(n.id)) return cache.get(n.id);
    const { fields, output: kind, run, label } = nodeTypes[n.type],
      args = { ...n.values };
    try {
      for (const [key, f] of Object.entries(fields)) {
        if (Object.hasOwn(n.inputs, key)) {
          args[key] = evaluate(nodes.get(n.inputs[key]));
          if (f.kind === 'number') checkValue(f, args[key]);
        } else assert(f.value !== undefined || f.optional, f.label + ' を接続してください。');
      }
      let seed = g.seed;
      for (const char of n.id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
      let result = run(args, { g, dsp, random: randomSequence(seed) }, n);
      if (kind === 'notes') result = clipped(result, g);
      if (kind === 'number') assert(Number.isFinite(result) && Math.abs(result) <= 1e9, '数値が範囲外です。');
      cache.set(n.id, result);
      const samples =
        kind === 'notes'
          ? result.slice(0, 48).map((e) => e.pitch)
          : kind === 'series'
            ? result
            : kind === 'number'
              ? [result]
              : peaks(result, 60);
      summaries.set(n.id, {
        kind: kind || 'audio',
        samples,
        count: result.left ? result.left.length / 48000 : result.length,
      });
      return result;
    } catch (e) {
      if (e.nodeId) throw e;
      throw Object.assign(Error((n.title || label) + '　' + e.message), { nodeId: n.id });
    }
  }
  let result = evaluate(target);
  const kind = nodeTypes[target.type].output;
  if (kind === 'notes')
    result = dsp.instrument({ notes: result, instrument: 'pluck', volume: 0.8, pan: 0 }, target);
  if (kind === 'series' || kind === 'number') return { summaries };
  if (kind) result = dsp.finish(result, 1);
  const { tracks, ...pcm } = result;
  let project = null,
    scoreError = '';
  try {
    project = dsp.project(tracks);
  } catch (e) {
    scoreError = e.message;
  }
  return { pcm, project, summaries, scoreError };
}
function peaks(pcm, count) {
  const src = pcm.left,
    other = pcm.right;
  return seq(count, (i) => {
    let peak = 0;
    for (let j = Math.floor((i * src.length) / count); j < ((i + 1) * src.length) / count; j++)
      peak = Math.max(peak, Math.abs(src[j]), Math.abs(other[j]));
    return peak;
  });
}

// Lay out the DAG by longest upstream distance. Preserve the order of siblings.
export function arrange(g) {
  const { nodes } = validateGraph(g),
    depths = new Map(),
    columns = [];
  function depth(n) {
    if (depths.has(n.id)) return depths.get(n.id);
    const d = 1 + Math.max(-1, ...Object.values(n.inputs).map((id) => depth(nodes.get(id))));
    depths.set(n.id, d);
    return d;
  }
  for (const n of g.nodes) (columns[depth(n)] ??= []).push(n);
  for (const [d, col] of columns.entries())
    col.forEach((n, i) => {
      n.x = d * 230;
      n.y = (i - (col.length - 1) / 2) * 174;
    });
  return g;
}
