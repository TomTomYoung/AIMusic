// Each example builds a regular editable graph. No pre-rendered samples.
import { blankGraph, createNode, arrange } from './sound-graph.mjs';
import { groupItems, groupView } from './sound-groups.mjs';

import { addBandSongs } from './band-songs.mjs';
export const examples = [];
function example(id, category, title, hint, config, build) {
  const g = Object.assign(blankGraph(title), config);
  const add = (type, values = {}, inputs = {}, name = '') => {
    const key = 'n' + g.nodes.length;
    g.nodes.push(createNode(type, key, 0, 0, values, inputs, name));
    return key;
  };
  const fx = (type, sound, params = {}, title) => add(type, params, { sound }, title);
  const tone = (wave, start, end, seconds, options = {}, title) =>
    add('osc', { wave, start, end, seconds, ...options }, {}, title);
  const mix = (...parts) => add('mix', {}, Object.fromEntries(parts.map((v, i) => ['abcd'[i], v])));
  const group = (title, ...members) => Object.assign(g, groupItems(g, members, title));
  const voice = (notes, instrument, volume, pan = 0, title) =>
    add('instrument', { instrument, volume, pan }, { notes }, title);
  const result = build({ add, fx, tone, mix, group, voice, g });
  g.nodes[0].inputs.sound = result;
  arrange(g);
  for (const item of g.groups || []) {
    const first = g.nodes.find((n) => n.id === item.members[0]);
    item.x = first.x + 112;
    item.y = first.y;
  }
  arrangeGroups(g);
  examples.push({ id, category, title, hint, graph: g });
}

addBandSongs(example);

const hybrids = [
  ['鉄の木琴', 'staff', 'iron', 'pluck', 'pent', 116, '0 2 3 1 4 3 2 1', '0 3 2 0'],
  ['剣の輪舞', 'sword', 'iron', 'mute', 'harmonic', 154, '0 4 2 5 4 6 5 2 1 0 2 4', '0 5 3 4'],
  ['石の祈り', 'hammer', 'stone', 'hit', 'japan', 76, '0 2 3 2 0 1', '0 0 2 1'],
  ['弓弦の水滴', 'bow', 'wood', 'pluck', 'lydian', 105, '0 4 7 2 3 5 2 0', '0 1 5 3'],
  ['盾の行進', 'shield', 'wood', 'mute', 'dorian', 134, '0 0 7 4 2 1 0 5', '0 2 3 4'],
  ['槍の三拍子', 'spear', 'stone', 'triple', 'minor', 122, '0 2 4 5 1 4', '0 4 5 3'],
  ['火花の階段', 'spark', 'iron', 'hit', 'whole', 140, '0 3 2 5 4 1 0 6', '0 2 1 0'],
  ['風のオルガン', 'air', 'wood', 'hit', 'major', 90, '0 2 1 4', '0 3 5 4'],
];
hybrids.forEach(([title, weapon, material, stroke, scale, tempo, pattern, data], i) => {
  example(
    'H' + (i + 1),
    '楽器化',
    title,
    '「原音」を単独試聴してから、楽器にした音と聴き比べられます。',
    { tempo, scale, loop: true, beats: i === 5 ? 3 : 4, seed: 71 + i },
    ({ add, fx, tone, mix, voice }) => {
      const original =
        i === 6
          ? tone('metal', 1040, 523, 0.21, { decay: 16 }, '原音')
          : i === 7
            ? mix(
                tone('noise', 2300, 300, 0.5, { gain: 0.1 }),
                tone('triangle', 262, 262, 0.7, { attack: 0.12, decay: 1 }),
              )
            : add('weapon', { weapon, material, stroke, gain: 0.58 }, {}, '原音');
      const chords = add('sequence', { data }, {}, 'コード進行');
      let notes = add(
        'phrase',
        { pattern, steps: pattern.split(' ').length, gate: 0.78, variation: 0.12, octave: i === 2 ? -1 : 0 },
        { chords },
        '旋律',
      );
      if (i === 2) {
        const mirror = add('transform', { mode: 'reverse', shift: 12 }, { notes }, '逆行する声部');
        notes = add('join', { beats: 1.5 }, { a: notes, b: mirror });
      }
      if (i === 6) {
        const end = add('hit', { pitch: 84, length: 0.32, start: 15.75 });
        notes = add('join', {}, { a: notes, b: end });
      }
      if (i === 3) {
        const lane = add('wave', { min: 0.4, max: 1, count: 12, cycles: 1 });
        notes = add('accent', {}, { notes, values: lane });
      }
      const lead = add('sampler', { tail: i === 2 ? 0.8 : 0.28, volume: 0.81 }, { notes, sound: original });
      const bed = add('phrase', { pattern: '0 4', steps: 2, octave: -1, gate: 0.94 }, { chords }, '低音');
      const bass = voice(bed, i === 2 ? 'pad' : 'bass', 0.59);
      const combo = mix(lead, bass);
      if (i === 0) return combo;
      return i % 2
        ? fx('room', combo, { tail: 1.45, wet: 0.33 })
        : fx('delay', combo, { ms: Math.round(45000 / tempo), feedback: 0.33 });
    },
  );
});

// Each score has its own scale, chord movement, motif, instrumentation and meter.
const tunes = [
  [
    '潮風の埠頭',
    112,
    4,
    62,
    'major',
    '0 4 5 3 1 4 0 4',
    '4 2 0 1 2 4 6 5 4 1 2 4 2 1 0 2',
    'flute',
    'pluck',
    6,
    0.09,
  ],
  ['夜行列車', 158, 4, 57, 'minor', '0 5 3 4 0 6 5 4', '0 4 3 4 7 6 4 3 1 0 1 3 4 5 3 2', 'pulse', 'pluck', 7, 0],
  ['灯りのワルツ', 94, 3, 60, 'major', '0 2 3 4 5 1 4 0', '2 4 7 6 5 4 2 1 2 4 3 2', 'bell', 'pad', 4, 0.12],
  ['雨宿り', 78, 4, 63, 'dorian', '0 3 1 4', '2 1 4 0 6 4 3 2 1 2 1 4 2 0 1 2', 'pluck', 'pad', 5, 0.25],
  ['水晶洞', 70, 3, 55, 'whole', '0 0 2 1', '7 5 3 2 4 1 6 5 7 3 2 1', 'bell', 'flute', 3, 0],
  [
    '砂漠の商隊',
    126,
    4,
    58,
    'harmonic',
    '0 4 3 4 5 1 4 0',
    '0 1 4 6 7 6 4 5 2 1 3 2 4 6 7 4',
    'pluck',
    'flute',
    7,
    0.18,
  ],
  ['風待ちの丘', 102, 4, 60, 'pent', '0 3 2 1 0 3 4 0', '0 2 3 4 5 2 4 1 3 2 0 1 2 3 2 1', 'flute', 'bell', 5, 0],
  ['からくり祭り', 138, 4, 62, 'japan', '0 2 3 0', '0 1 2 4 3 2 5 4 0 2 1 3 2 1 0 2', 'pluck', 'pulse', 7, 0.08],
  ['空の図書室', 84, 3, 64, 'lydian', '0 1 2 4 0 1 5 4', '0 2 3 4 6 7 4 3 2 1 0 4', 'pad', 'bell', 5, 0],
  [
    '地下水路',
    115,
    4,
    53,
    'dorian',
    '0 0 3 6 0 2 4 1',
    '7 4 6 4 3 2 1 4 2 4 0 3 6 5 4 3',
    'pulse',
    'pad',
    5,
    0.28,
  ],
  [
    '最後の門',
    174,
    4,
    57,
    'harmonic',
    '0 5 1 4 0 6 3 4',
    '0 7 6 7 5 4 3 2 4 2 4 6 7 4 2 1',
    'pulse',
    'pulse',
    8,
    0,
  ],
  [
    '朝のパン屋',
    120,
    4,
    65,
    'major',
    '0 5 1 4 2 5 4 0',
    '2 1 0 4 3 2 1 2 4 2 3 4 2 1 0 4',
    'bell',
    'pluck',
    6,
    0.29,
  ],
];
tunes.forEach(([title, tempo, beats, root, scale, data, pattern, inst, harmony, hits, swing], i) => {
  example(
    'B' + (i + 1),
    'BGM',
    title,
    'コード進行を変えると、旋律・伴奏・低音が一緒に動きます。シードを変えると装飾音も変わります。',
    { tempo, beats, root, scale, bars: 8, loop: true, seed: 730 + i * 51 },
    ({ add, voice, fx, mix, group }) => {
      const chords = add('sequence', { data }, {}, 'コード進行');
      const steps = beats * 2;
      const rhythm = add('rhythm', { count: steps, hits, offset: i % 3 });
      const melody = add(
        'phrase',
        { pattern, steps, variation: 0.18, swing, gate: inst === 'pad' ? 1.5 : 0.82 },
        { chords, mask: rhythm },
        '旋律',
      );
      const human = add('human', { time: tempo > 135 ? 5 : 13, amount: 9 }, { notes: melody });
      const lead = voice(human, inst, inst === 'pulse' ? 0.58 : 0.86, -0.1, '主旋律');
      const space =
        i % 3 === 1
          ? fx('delay', lead, { ms: Math.round(45000 / tempo), feedback: 0.28, repeats: 2 })
          : fx('room', lead, { wet: 0.34, tail: 1.85 });
      group('メロディ', rhythm, melody, human, lead, space);
      const arp = harmony !== 'pad';
      const chords2 = add(
        'phrase',
        {
          pattern: arp ? (beats === 3 ? '0 2 4 7 4 2' : '0 4 2 4 7 4 2 4') : '0',
          steps: arp ? steps : 1,
          voices: arp ? 1 : 3,
          gate: 0.93,
          octave: arp ? -1 : 0,
          velocity: arp ? 78 : 70,
          swing,
        },
        { chords },
        '分散・和音',
      );
      const bg = voice(chords2, harmony, harmony === 'pulse' ? 0.26 : 0.41, 0.39);
      group('伴奏', chords2, bg);
      const bottom = add(
        'phrase',
        {
          steps: beats === 3 ? 3 : tempo > 140 ? 8 : 4,
          pattern: beats === 3 ? '0 4 2' : i % 2 ? '0 0 4 7' : '0 4 7 4',
          octave: -2,
          gate: 0.84,
          velocity: 102,
        },
        { chords },
        'ベース音型',
      );
      const bass = voice(bottom, 'bass', 0.78);
      group('低音', bottom, bass);
      let all;
      if ([2, 4, 8].includes(i)) all = mix(space, bg, bass);
      else {
        const keys = [];
        const drums = ['kick', 'snare', 'hat'].map((key, j) => {
          const mask = add('sequence', {
            data: [tempo > 135 ? '1 0 0 1 1 0 0 1' : '1 0 0 0 1 0 0 0', '0 0 1 0 0 0 1 0', '1 1 1 1 1 1 1 1'][j],
          });
          const notes = add(
            'phrase',
            { steps: 8, pattern: '0', gate: 0.21, velocity: [106, 77, 60][j], swing },
            { mask },
          );
          const a = voice(notes, key, [0.76, 0.48, 0.39][j], j === 2 ? -0.32 : 0);
          keys.push(mask, notes, a);
          return a;
        });
        const kit = mix(...drums);
        group('リズム隊', ...keys, kit);
        all = mix(space, bg, bass, kit);
      }
      return fx('gain', all, { gain: 1.65 });
    },
  );
});

const effects = [
  ['抜刀', 'sword', 'iron', 'pluck', 7200, 750, 0.16, 67, 330, 58],
  ['木盾を割る', 'hammer', 'wood', 'hit', 3200, 180, 0.29, 35, 155, 42],
  ['氷の連撃', 'spear', 'iron', 'triple', 9100, 2500, 0.34, 22, 710, 200],
  ['弓を放つ', 'bow', 'wood', 'pluck', 600, 7600, 0.27, 85, 370, 110],
  ['石柱の崩壊', 'hammer', 'stone', 'triple', 1800, 90, 0.85, 130, 125, 28],
  ['槍の突進', 'spear', 'stone', 'mute', 280, 5600, 0.18, 145, 240, 67],
  ['防御成功', 'shield', 'iron', 'hit', 8200, 2400, 0.1, 21, 460, 110],
  ['杖の一振り', 'staff', 'wood', 'rub', 480, 2800, 0.48, 270, 800, 210],
];
effects.forEach(([title, weapon, material, stroke, a, b, d, ms, f, h], i) => {
  example(
    'S' + (i + 1),
    '戦闘 SE',
    title,
    '風切り音と衝突を別々に合成。「時間差」で刃が当たる瞬間を調整します。',
    { seed: 201 + i },
    ({ add, tone, fx, mix, g }) => {
      const wind = tone(
        'noise',
        a,
        b,
        d,
        { attack: d * 0.27, release: d * 0.61, gain: 0.64, decay: 1.2 },
        '風切り音',
      );
      const metal = add('weapon', {
        weapon,
        material,
        stroke,
        pitch: ['E4', 'C4', 'C5', 'G4', 'D4', 'F4', 'B4', 'A4'][i],
        gain: 0.76,
      });
      const body = tone(
        i === 2 ? 'metal' : 'sine',
        f,
        h,
        i === 4 ? 0.75 : 0.28,
        { curve: 0.32, decay: i === 4 ? 4 : 14, gain: 0.55 },
        '衝撃',
      );
      if (i === 1) {
        const strength = add('value', { value: 0.8 }, {}, '打撃の強さ');
        const scaled = add('math', { b: 0.7 }, { a: strength }, '低音の比率');
        g.nodes.find((n) => n.id === body).inputs.gain = scaled;
        g.nodes.find((n) => n.id === metal).inputs.gain = strength;
      }
      let hit = mix(body, metal);
      if (i === 1 || i === 4) hit = fx('drive', hit, { drive: 3.5, gain: 0.54 });
      if (i === 2) hit = fx('delay', hit, { ms: 63, feedback: 0.43 });
      const result = mix(wind, fx('offset', hit, { ms }));
      return i % 2 ? result : fx('room', result, { tail: i === 4 ? 1.6 : 0.55, wet: 0.21 });
    },
  );
});
const scenes = [
  ['雷鳴', 3000, 90, 1.7, 89, 26, 0.07],
  ['溶岩の泡', 320, 2600, 0.48, 127, 353, 0.055],
  ['転送ゲート', 560, 8600, 1.4, 170, 1340, 0.51],
  ['吹雪', 320, 3100, 4.8, 166, 257, 1.4],
  ['水中ソナー', 1800, 320, 0.66, 930, 790, 0.12],
  ['蒸気の噴出', 6200, 2300, 1.3, 211, 65, 0.21],
  ['洞窟の滴り', 3000, 700, 0.17, 640, 1420, 0.013],
  ['遺跡の扉', 240, 1500, 2.2, 51, 92, 0.47],
  ['魔法の吸収', 800, 5800, 1.1, 880, 155, 0.23],
  ['竜の咆哮', 790, 170, 0.95, 163, 63, 0.27],
  ['砂嵐のラジオ', 3800, 1230, 1.9, 893, 870, 0.37],
  ['夜の虫', 6500, 3800, 2.8, 3730, 3930, 0.43],
];
scenes.forEach(([title, a, b, d, f, h, attack], i) => {
  example(
    'E' + (i + 1),
    '環境・魔法',
    title,
    'ノイズと音程のある波形を重ねます。各音源の開始・終了 Hz で動きを変えられます。',
    { seed: 940 + i },
    ({ add, fx, tone, mix }) => {
      let noise = tone(
        'noise',
        a,
        b,
        d,
        { attack, release: d * 0.49, decay: i === 0 ? 2 : 0.35, gain: [4, 6, 11].includes(i) ? 0.105 : 0.51 },
        '空気',
      );
      let body = tone(
        ['sine', 'sine', 'triangle', 'sine', 'sine', 'saw', 'sine', 'metal', 'metal', 'saw', 'triangle', 'sine'][
          i
        ],
        f,
        h,
        d * 0.94,
        {
          attack: attack * 0.68,
          release: d * 0.54,
          decay: [4, 6].includes(i) ? 7 : 0.7,
          curve: i % 2 ? 0.5 : 2,
          gain: [3, 5, 10, 11].includes(i) ? 0.075 : 0.43,
        },
        '芯の音',
      );
      if ([0, 3, 7, 9, 10, 11].includes(i)) {
        let values = add(i % 2 ? 'wave' : 'random', { count: 32, min: 0.06, max: 1 });
        if (i === 3) values = add('resample', { count: 11 }, { values });
        const mod = add(
          'modulate',
          { cycles: [14, 1, 1, 3, 1, 1, 1, 8, 1, 33, 8, 17][i], depth: 0.9 },
          { values, sound: body },
        );
        body = mod;
        if (i === 10 || i === 3) noise = add('modulate', { cycles: i === 3 ? 3 : 9 }, { sound: noise, values });
      }
      if (i === 7) body = fx('envelope', body, { attack: 0.17, release: 0.26, decay: 0.2 });
      if (i === 8) body = fx('reverse', body);
      if (i === 0 || i === 9) body = fx('drive', body, { drive: 6, gain: 0.49 });
      if (i === 5 || i === 7) noise = fx('filter', noise, { start: a, end: b, mode: i === 5 ? 'high' : 'low' });
      let result = mix(noise, body);
      if ([1, 2, 4, 6, 11].includes(i))
        result = fx('delay', result, {
          ms: [0, 126, 208, 0, 402, 0, 279, 0, 0, 0, 0, 107][i],
          feedback: 0.55,
          repeats: 4,
        });
      return [3, 5, 10].includes(i)
        ? result
        : fx('room', result, { size: 1.45, wet: 0.42, tail: i === 6 ? 2.4 : 1.25 });
    },
  );
});

const cues = [
  ['決定', 'sine', 720, 940, 0.067, 1320, 1440, 0.12, 55],
  ['取り消し', 'triangle', 525, 450, 0.085, 392, 310, 0.107, 65],
  ['ページ送り', 'noise', 6100, 1220, 0.084, 160, 88, 0.07, 12],
  ['回復', 'sine', 440, 660, 0.18, 880, 1320, 0.32, 128],
  ['技能の閃き', 'metal', 1080, 2200, 0.105, 1670, 1790, 0.41, 68],
  ['警告', 'pulse', 370, 370, 0.14, 370, 370, 0.14, 208],
  ['コイン', 'triangle', 990, 990, 0.082, 1485, 1485, 0.33, 79],
  ['セーブ完了', 'sine', 740, 740, 0.12, 1109, 1109, 0.24, 115],
];
cues.forEach(([title, wave, f, h, d, f2, h2, d2, ms], i) => {
  example(
    'U' + (i + 1),
    '操作音',
    title,
    '二音の間隔を変えるには「時間差」を選択します。',
    { seed: 31 + i },
    ({ tone, fx, mix }) => {
      const first = tone(wave, f, h, d, { release: d * 0.5, decay: 6, gain: 0.42 }, '一音目');
      const second = tone(
        i === 2 ? 'sine' : wave,
        f2,
        h2,
        d2,
        { release: d2 * 0.75, decay: 5, gain: 0.35 },
        '二音目',
      );
      const out = mix(first, fx('offset', second, { ms }));
      return i === 3 || i === 7 ? fx('room', out, { tail: 0.58, wet: 0.3 }) : out;
    },
  );
});

export function arrangeGroups(g) {
  if (!g.groups?.length) return;
  const { entries } = groupView(g),
    groups = entries.filter((n) => !n.type),
    others = entries.filter((n) => n.type);
  if (others.length === 4 && others.some((n) => ['sequence', 'chart'].includes(n.type)) && groups.length >= 3) {
    const col = [others.some((n) => n.type === 'chart') ? 'chart' : 'sequence', 'mix', 'gain', 'output'];
    if (others.every((n) => col.includes(n.type))) {
      groups.forEach((n, i) => {
        n.x = 224;
        n.y = (i - (groups.length - 1) / 2) * 160;
      });
      others.forEach((n) => {
        n.x = [0, 448, 672, 896][col.indexOf(n.type)];
        n.y = 0;
      });
      return;
    }
  }
  const max = Math.ceil(Math.sqrt(entries.length));
  entries.forEach((n, i) => {
    n.x = (i % max) * 232;
    n.y = Math.floor(i / max) * 175;
  });
}
