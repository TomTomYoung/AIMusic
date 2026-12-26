// Original phrases in scale degrees. Spaces are bar lines. Alternating short and
// long cells gives the player control over phrasing independently of the chart.
const songs = [
  {
    id: 'P1',
    name: '水曜だけの改札',
    bpm: 148,
    key: 62,
    tip: '8小節目のブレイクから、サビでリードを高い音域に跳ね上げます。',
    chart: 'Fmaj7 G Em7 Am7 Dm7 Em7 Fmaj7 G7 Fmaj7 G E7 Am7 Dm7 G7 Cadd9 C7',
    tune: '.234-2.1 1--.4-65 4-2.234- 5--42-.. .123-13- 2-45-4.2 3-56-754 6--...45 7-7-6-54 641-4-56 8-8-74-2 5---.457 8-7-5-31 4-656-41 2---0-12 4--...2-',
    comp: 'X--..x.. x-..x.x. X-..x.x. x--..x.. X--.x-.x x-..x.xx X-..x.x. X-...... X-.xx-.x x.x.X-.. X-.xx-.x x.x.X-.x X-.xx-.x x.x.X-.. X---x-x. X-....x.',
    answer:
      '0.12.1.2 0.21.20. 0.12.1.2 ..12.320 0.12.1.2 0.21.20. 0.12.1.2 ........ 01232102 01233210 01232102 01234321 01232102 01233210 0.1.2.3. 2-10....',
    bass: '0-0.4-7. 0.0-4.2u 0-0.4-7. 0-704.2u 0-0.4-7. 0.0-4.2u 0-0.4.7. 0-...... 0.074.02 0-4.7.4u 0.074.02 0.0.47.4 0.074.02 0.0-4.2u 0---4-20 0--.4..u',
    drums: [
      'X..xX... X..xX..x X..xX... X...X.x. X..xX... X..xX..x X..xX... X....... X.x.X.x. X.x.Xx.. X.x.X.x. X.x.X..x X.x.X.x. X.x.Xx.. X...X.x. X...X...',
      '..X...X. ..X...X. ..X...X. ..X...Xo ..X...X. ..X...X. ..X...X. X....oxx',
      'xoxoxoxo xoxoxoxx xoxoxoxo xoxoxoxo xoxoxoxo xoxoxoxo xoxoxoxo x.......',
    ],
    sounds: ['glow', 'tine', 'pluck', 'round', 'snare', 'hat'],
  },
  {
    id: 'P2',
    name: '透明な留守電',
    bpm: 114,
    key: 60,
    scale: 'minor',
    swing: 0.08,
    tip: '短調のシティポップ。エレピの食い込みと、返事のようなオルガンを分けて聴けます。',
    chart: 'Fm9 Bb9 Ebmaj9 Abmaj7 Dm7b5 G7b9 Cm9 C7 Fm9 Bb9 Ebmaj7 Abmaj7 Fm7 G7 Cm9 Cm9',
    tune: '..5-435. 6--.1.36 4-2---.1 2.435--- .1213-2. 1--4.321 0---.2-4 6-54.... 8--787-5 6-4.3-16 9-864-2. 5--.435- 7-5..321 4--.1-24 7-----62 4--.....',
    comp: '.X-.x.x- .x-..X-. X--..x-o .x..X--. x..X-.x. .X-.x.x- X---.x-. .x....x.',
    answer: '......21 ..0..2.1 ......12 ..3-2... ....1.20 ......2. ....2.1. .1.0....',
    bass: '0--.4.70 .0-4.7.u 0-.04--2 0.4..720 0--.4..2 0-4..u.u 0-.7-4.2 0-..4u..',
    drums: [
      'X....x..X..x.... X.....x.X.....x.',
      '....X......oX... ....X.......X.o.',
      'x.o.x.oxx.o.x.x. x.o.x..xx.oxx.o.',
    ],
    sounds: ['reed', 'tine', 'bubble', 'round', 'snare', 'hat'],
  },
  {
    id: 'P3',
    name: '猫舌の彗星',
    bpm: 172,
    key: 65,
    tip: '跳躍の多い主旋律とギターの刻み。最後の2小節だけ伴奏を抜き差しします。',
    chart: 'C G Am Em F C Dm G Am G F Em Dm G C G',
    tune: '4.24.247 6-414--- 5.25.257 8-424--- 7-56.753 4.24-201 3--231-3 4--...12 5-578-75 4-416-54 3-57a--9 8-7.4-24 8--573-1 6-4.1-61 7---.42. 1-...124',
    comp: 'X.x.xx.x X.xx..x. X.x.xx.x X.xx..x. X.xx..x. X.x.xx.x X.xx..x. x...xxx. Xx.xx.xx Xx.xx.xx Xx.xx.xx Xx.xx.xx Xx.xx.xx Xx.xx.xx X....... ..x.x.xx',
    answer: '0---2--- 1---0--- 2---1--- 0---1--- 0---2--- 1---0--- 2---1--- ........',
    bass: '07040704 0704040u 07040704 0704040u 07040704 0704040u 07040704 0...4.0u',
    drums: ['X...X.x. X..xX... X...X.x. X..xXx..', '..X...X. ..X...X. ..X...X. ..X..xXx', 'Xoxoxoxo Xoxoxoxx'],
    sounds: ['glow', 'chop', 'pad', 'bass', 'snare', 'hat'],
  },
  {
    id: 'P4',
    name: '夜を畳む',
    bpm: 94,
    key: 59,
    beats: 3,
    tip: '3拍子のバラード。6小節目から短いベルの応答が入り、後半で主旋律が一段上がります。',
    chart: 'Cmaj7 Em7 Fmaj7 G7 Am7 Em7 Fmaj7 G7 Cmaj7 Em7 Am7 Gm7 Fmaj7 Dm7 G7 Cadd9',
    tune: '2--.12 4---.2 35-4-3 1---.4 5--4-2 4---21 3--.23 4--.56 7--.68 9-84-- 7--.87 6-4-1- 5--3-2 3-5-81 4--6-1 0-----',
    comp: 'X----- x---x- x----- .x--x-',
    answer:
      '...... ...... ...... ...... ...... ...20. ....12 ..1-2. 012310 021210 012310 021210 012310 021210 0.2.1. 2-----',
    bass: '0---4- 0---2- 0---4- 0--4.u',
    drums: ['X..... X..... X...o. X.....', '....o. ..x...', 'x.o.o. .o..o.'],
    sounds: ['flute', 'tine', 'bell', 'upright', 'rim', 'ride'],
  },
  {
    id: 'R1',
    name: '日陰の特等席',
    bpm: 76,
    key: 62,
    swing: 0.045,
    tip: 'ワンドロップ。キックとリムを3拍目で重ね、ギターを各拍の裏で短く切ります。',
    chart: 'C G Am F C G F G7',
    tune: '..4-2.10 .1-4..61 2--..524 3-..52.. ..4-2.10 .6-41-.. 5-3.1..3 4--..1..',
    comp: '.X.x.X.x .X.x.X.x .X.x.X.x .X.x.X..',
    answer: '.o.o.o.o.o.o.o.o .o...o.o.o...o.o',
    bass: '0--..4.70--.4-2. ..0.4--.0----.4u 0---.7..4--..2.0 0-..4--...7.40..',
    drums: ['....X...', '....X... ....X..o', 'X.o.x.ooX.o.x.oo X.o.x.ooX.o.x.o.'],
    sounds: ['reed', 'chop', 'bubble', 'round', 'rim', 'hat'],
  },
  {
    id: 'R2',
    name: '団地ダブ',
    bpm: 71,
    key: 60,
    scale: 'minor',
    echo: true,
    tip: '3拍目の打音に低音が潜り込みます。主旋律を休ませた小節にもディレイの返しが残ります。',
    chart: 'Cm7 Cm7 Fm7 Gm7 Cm7 Abmaj7 Fm9 G7',
    tune: '7-.64... ........ ..3.5-32 4-...... 7.964... ....52.. .3-...21 4--.....',
    comp: '.x.x.X.x .x...X.. .x.x.X.x ...x.X.. .x.x.X.x .x.x.X.x .x...X.. .......x',
    answer: '..0..2.. .1....0. ..2-.... ...1.0..',
    bass: '0--.0.4.7--...4. 0---..6..4-.2... ..0-4.7.0--..4.. 0---.4...7.40-..',
    drums: ['....X... ....X... ....X... ....X..o', '....X... ....X.o. ....X... ....X...', 'xoxoxox. xoxox.oo'],
    sounds: ['bubble', 'chop', 'tine', 'round', 'rim', 'hat'],
  },
  {
    id: 'R3',
    name: '終点ヤシの木',
    bpm: 92,
    key: 65,
    tip: '四つ打ちのステッパーズ。短い裏打ちを保ちながら、低音はキックからずれて動きます。',
    chart: 'F G Em Am F C G G7',
    tune: '..5-3.25 6-4.141. .42.464- 52---... 7-.5.357 4--2..04 61.46.41 4---..23',
    comp: '.x.X.x.X .x.X.x.X .x.X.x.X .x.X.x..',
    answer: '.o.o.o.o.o.o.o.o .o.o...o.o.o...o',
    bass: '0-.4.70. ..04-.2u 0--.407. .0.74-2. 0-.4.70. ..04-.2u .0.74-2. 0--4.70u',
    drums: ['X.x.X.x.', '....X... ....X..o', 'Xoxoxoxo Xoxoxoxx'],
    sounds: ['tine', 'chop', 'bubble', 'round', 'rim', 'ride'],
  },
  {
    id: 'R4',
    name: '潮騒バス停',
    bpm: 84,
    key: 58,
    swing: 0.16,
    tip: 'ベースを先行させたロッカーズ。エレピとギターがずれた位置で応答します。',
    chart: 'Cmaj7 Am7 Dm7 G9 Em7 Am7 Dm9 G7',
    tune: '4--..242 .5.2..0. 31..53-1 ..4-6.14 2---.46. 75..4-2. .13..531 4-..1...',
    comp: '.x.X.x.X .x.x.x.x .X.x.X.x .x.x.X.x',
    answer: '....10.. ..21...0 .0.1..2. ...2..1.',
    bass: '0-..704. 0..40-2u .0.4.70. 0-4..0.u',
    drums: ['X...X... X...X..o', '....X... ....X.o.', 'x.oox.x.x.oox.x.'],
    sounds: ['flute', 'chop', 'tine', 'round', 'rim', 'hat'],
  },
  {
    id: 'J1',
    name: '地下三階の月',
    bpm: 154,
    key: 60,
    swing: 0.33,
    tip: '短い管のフレーズにエレピが合いの手を入れます。ベースは4拍目から次のルートへ半音で接近します。',
    chart: 'Dm9 G9 Cmaj9 A7b9 Dm7 G7 Em7 A7 Dm9 G9 Cmaj7 A7 Dm7 G7 C6 C6',
    tune: '.13.5-87 64.31-46 8--74.2. .51.2--. 8-53.12. 4.61.43. 2468-642 5---...0 .135..87 6--.1468 9-8.742. 5.241... 315-81-3 .64.3164 2--.10-- ....1.20',
    comp: '...x..X. .x...x.. x--..X.. ..x..x.. .X..x..o ...x..X. x-...x.. .x..X...',
    answer: '........ ........ ......01 ........ ........ ......21 ........ ..1..02.',
    bass: '024u 042u 024u 024u',
    drums: ['o...o... o...o.o.', '..o..o.. ..o...x. .o....o. ..o..ox.', 'x.Xox.Xo'],
    sounds: ['reed', 'tine', 'chop', 'upright', 'snare', 'ride'],
  },
  {
    id: 'J2',
    name: '午前二時の青',
    bpm: 112,
    key: 63,
    scale: 'dorian',
    swing: 0.37,
    tip: '12小節のブルース。短三度を含む旋律を属七の和音に重ね、4小節単位で問いと返事を変えます。',
    chart: 'C7 F9 C7 C7 F9 F9 C7 A7 Dm7 G9 C7 G7',
    tune: '.024-32. 0--...36 7-6.4-2. 0---...2 3-5.63-2 .0...236 76-42.0. ..5-2.10 1-3.5.67 6.43.14. 0--.20.. ..461...',
    comp: '.x....X. ...x.X.. X--..xo. ..X..x..',
    answer: '......1. ..21.... ......0. ..21....',
    bass: '024u 042u 0246 042u 0246 024u 024u 042u 024u 024u 046u 042u',
    drums: ['o...o...', '..x...x. ..o..ox.', 'x.Xox.Xo x.Xox.X.'],
    sounds: ['chop', 'tine', 'bubble', 'upright', 'snare', 'ride'],
  },
  {
    id: 'J3',
    name: '三角窓の雨',
    bpm: 132,
    key: 60,
    beats: 3,
    swing: 0.24,
    tip: 'ジャズワルツ。3拍ずつ歩くウッドベースと、2拍目に寄せた短い和音を組み合わせました。',
    chart: 'Dm9 G7 Cmaj7 A7 Dm7 G7 Em7 A7 Fmaj7 Fm6 Em7 A7 Dm9 G9 Cmaj9 C6',
    tune: '..1358 6-41.. 2.478- 5---.. 1.35-8 64-1.3 42-6-8 5---21 3--578 7--.21 2.4686 5-2-.. 135.81 .6-413 2-0--- ..1.20',
    comp: '..x.x. .x..X. ..X..o ..x.x.',
    answer: '...... ....1. ..1..2 ......',
    bass: '02u 04u 024 04u',
    drums: ['o.....', '..o... ....o.', 'x.Xox. x.x.Xo'],
    sounds: ['tine', 'chop', 'bell', 'upright', 'rim', 'ride'],
  },
  {
    id: 'J4',
    name: '鍵穴の向こう',
    bpm: 164,
    key: 60,
    swing: 0.31,
    changes: 2,
    tip: '1小節でコードが2回変わります。短い管の旋律と裏から入る和音を追いかけてみてください。',
    chart: 'Em7 A7 Dm7 G7 Cmaj7 Am7 Dm7 G9 Em7 A7 Dm7 G7 Cmaj9 C6 Dm9 G7',
    tune: '2.468.52 1358-641 2-476.5. .31.4-61 8642.521 35.8614. 7---2.0. ..1.4.6.',
    comp: 'x..x..X. .x..x..o ...xx..x .X..x.X.',
    answer: '........ ......21 ........ 0..2.1..',
    bass: '0u0u 040u 0u02 040u',
    drums: ['o...o...', '..o..ox. .o..o.x.', 'x.Xox.Xo'],
    sounds: ['reed', 'tine', 'chop', 'upright', 'snare', 'ride'],
  },
];

export function addBandSongs(example) {
  for (const [i, s] of songs.entries()) {
    const pop = s.id.startsWith('P'),
      reggae = s.id.startsWith('R'),
      jazz = !pop && !reggae;
    const category = pop ? 'J-POP' : reggae ? 'レゲエ' : 'ジャズ';
    const bars = s.chart.split(' ').length / (s.changes || 1);
    const config = {
      tempo: s.bpm,
      root: s.key,
      scale: s.scale || 'major',
      bars,
      beats: s.beats || 4,
      loop: true,
      seed: 13073 + i * 397,
    };
    example(s.id, category, s.name, s.tip, config, ({ add, group, voice, fx, mix }) => {
      const notes = add('chart', { chart: s.chart, changes: s.changes || 1 }, {}, 'コード譜');
      const track = (part, pattern, inst, volume, pan, gate, title, extra = {}) => {
        const seq = add(
          'part',
          {
            part,
            pattern,
            velocity: part === 'drum' ? 104 : 96,
            gate,
            swing: s.swing || 0,
            loose: jazz ? 8 : 4,
            ...extra,
          },
          { notes },
          title + 'の音型',
        );
        return [seq, voice(seq, inst, volume, pan, title)];
      };
      const lead = track(
        'melody',
        s.tune,
        s.sounds[0],
        s.sounds[0] === 'chop' ? 0.98 : 0.88,
        -0.05,
        0.93,
        '主旋律',
        { velocity: 105 },
      );
      const spatial = s.echo
        ? fx('delay', lead[1], { ms: Math.round(45000 / s.bpm), feedback: 0.52, repeats: 4 })
        : fx('room', lead[1], { tail: pop ? 1.12 : jazz ? 0.68 : 0.85, wet: pop ? 0.29 : 0.25 });
      group('主旋律', ...lead, spatial);
      const comp = track(
        'comp',
        s.comp,
        s.sounds[1],
        reggae ? 0.66 : 0.48,
        -0.39,
        reggae ? 0.27 : jazz ? 0.62 : 0.81,
        'コード',
        { strum: reggae ? 6 : 3 },
      );
      const organ = reggae && s.sounds[2] === 'bubble';
      const reply = track(
        organ ? 'comp' : 'arp',
        s.answer,
        s.sounds[2],
        organ ? 0.37 : 0.4,
        0.49,
        organ ? 0.46 : 0.75,
        '応答',
      );
      const harmony = mix(comp[1], reply[1]);
      group('伴奏と応答', ...comp, ...reply, harmony);
      const bass = track('bass', s.bass, s.sounds[3], reggae ? 0.99 : 0.84, 0, reggae ? 0.86 : 0.9, '低音', {
        velocity: 111,
        loose: reggae ? 7 : 3,
      });
      group('ベース', ...bass);
      const kit = ['kick', s.sounds[4], s.sounds[5]].map((inst, k) =>
        track(
          'drum',
          s.drums[k],
          inst,
          (pop ? [0.95, 0.65, 0.4] : reggae ? [0.96, 0.66, 0.42] : [0.54, 0.36, 0.64])[k],
          [0, -0.08, 0.23][k],
          k === 2 ? 0.56 : 0.48,
          ['キック', reggae ? 'リム' : 'スネア', inst === 'ride' ? 'ライド' : 'ハット'][k],
          { loose: k === 0 ? 0 : 4 },
        ),
      );
      const drums = mix(...kit.map((pair) => pair[1]));
      group('ドラム', ...kit.flat(), drums);
      const band = mix(spatial, harmony, bass[1], drums);
      return fx('gain', band, { gain: pop ? 1.73 : reggae ? 1.95 : 1.94 });
    });
  }
}
