// Sounding pitch uses C4 = MIDI 60. The bass files are labelled an octave higher.
export const GUITAR_ROOTS = [40,47,52,55,59,64,69];
const electric = {40:'e2',45:'a2',51:'eb3',54:'gb3',60:'c4',63:'eb4',69:'a4'};
const bass = {23:'b1',28:'e2',33:'a2',38:'d3',43:'g3',48:'c4'};
const dynamic = [['soft',54],['medium',95],['strong',127]];
const pair = [['soft',79],['strong',127]];
const all = [['',127]];

function keys(name, midi, prefix, roots, layers=all, family='撥弦楽器') {
  const takes = [];
  for (const [key, label] of Object.entries(roots)) {
    for (const [level, maxVelocity] of layers) {
      const id = [prefix, label, level].filter(Boolean).join('-');
      takes.push({id,root:Number(key),maxVelocity,path:'strings/' + id + '.wav'});
    }
  }
  return {name, midi, family, takes};
}
const numbers = notes => Object.fromEntries(notes.map(n => [n,n]));
const acoustic = numbers(GUITAR_ROOTS);
export const STRING_VOICES = Object.freeze({
  nylonGuitar: keys('ナイロン弦・強弱連動（実録）',24,'nylon',acoustic,dynamic),
  nylonFinger: keys('ナイロン弦・指弾き（実録）',24,'nylon',acoustic,[['soft',127]]),
  nylonPick: keys('ナイロン弦・ピック（実録）',24,'nylon',acoustic,[['medium',79],['strong',127]]),
  steelGuitar: keys('スチール弦ギター（実録）',25,'steel',acoustic,dynamic),
  jazzGuitar: keys('エレキ・アーチトップ（実録）',26,'electric',electric,pair),
  bassFinger: keys('ベース・指弾き（実録）',33,'bass-finger',bass,pair),
  bassPick: keys('ベース・ピック（実録）',34,'bass-picked',bass,pair),
  bassGhost: keys('ベース・ゴーストノート（実録）',33,'bass-ghost',bass),
  bassShort: keys('ベース・スタッカート（実録）',33,'bass-staccato',bass),
  luteCourse: keys('リュート・複弦（合成）',24,'lute',numbers([43,48,53,57,62,67])),
  guitarHarmonic: keys('ギター・自然倍音（合成）',31,'harmonic',numbers([52,57,62,67,71,76])),
  ...Object.fromEntries([
    ['violin','ヴァイオリン',40,69], ['viola','ヴィオラ',41,59],
    ['cello','チェロ',42,57], ['contrabass','コントラバス',43,40]
  ].flatMap(([id,name,midi,root]) => ['up','down'].map(direction => {
    const up = direction === 'up';
    const title = name + (up ? '・完全五度上行' : '・完全五度下行') + '（実録加工）';
    return [id + (up ? 'SlideUp' : 'SlideDown'),
      keys(title,midi,id + '-slide-' + direction,{[root]:''},all,'弦楽器の滑音')];
  })))
});
