# 泥の足音と衣擦れ

[walthamstow_walker の濡れた泥](https://freesound.org/people/walthamstow_walker/sounds/543775/) と [xkeril の歩行時の衣服](https://freesound.org/people/xkeril/sounds/788342/) はどちらも CC0。泥は屋外で実際に踏んだ録音で、息・衣擦れや背景音は分離していない。衣擦れは投稿者が足音なしと記載した別録音で、金具が目立つとされる後半は使わない。左右の足は未分類で、既存の浅水の一歩は別素材。

公開 HQ MP3 プレビューからモノラル32 kHz WAVに変換し、各2箇所を切り出した。組の中でゲインをそろえ、始終端を短くフェード。追加リバーブやEQはなし。入力ハッシュ、フレーム座標、ゲインは `sources.json`、出力ハッシュは `rendered.json`。 `python scripts/render-ambience.py --bank movement --cache <キャッシュ用フォルダー>` で再生成できる。

木の床の裸足は [FOSSarts の male walking barefoot on wood floor 1](https://freesound.org/people/FOSSarts/sounds/740294/)、重い革ブーツは [Vrymaa の Footsteps Boots - Hardwood, walk](https://freesound.org/people/Vrymaa/sounds/734600/)。どちらもCC0の公開HQ MP3から重ならない2区間を切り出し、素材の用途に合わせて同じ種類の2テイクには同じゲインを適用。録音場所とゲインが異なるので、靴だけを替えた実験や元の音量差の測定ではありません。新たな残響は加えていません。

草地の馬は [Luisa_Sanchez の Horse steps on grass](https://freesound.org/people/Luisa_Sanchez/sounds/813383/)。歩行を二つの短い区間に分け、草地の成分は残しています。着用した甲冑の金属音は [CalGre の Armor.wav](https://freesound.org/people/CalGre/sounds/467120/) の非連続の2区間。どちらもCC0、公開HQ MP3、左右を平均してモノラル化。生の音量を比較する素材ではありません。人工残響は追加していません。

乾いた落ち葉、落ち葉の積もった柔らかい道、コンクリートの上に深く積もった新雪、硬い雪の4素材。別々の録音から短く切り出し、マイク・場所・ゲインは統一していません。元の録音の条件を保存し、人工残響は加えていません。配布元はすべてCC0。

- 乾いた落ち葉を踏む：[録音者 Brikaro](https://freesound.org/people/Brikaro/sounds/855672/)
- 落ち葉の積もった柔らかい道を踏む：[録音者 jackcursham](https://freesound.org/people/jackcursham/sounds/444278/)
- 深く積もった新雪を踏む：[録音者 Kinoton](https://freesound.org/people/Kinoton/sounds/419708/)
- 硬い雪を踏む：[録音者 JRWEntertainment](https://freesound.org/people/JRWEntertainment/sounds/614137/)

砂素材はCC0の別々の録音。切り出し・ゲイン・入力と出力のハッシュを保存し、環境音成分の分離や人工残響の追加はしていません。
- 砂浜を靴で歩く：[録音者 amholma](https://freesound.org/people/amholma/sounds/376797/)

下記の動作音は実録（すべてCC0）。切り出し・ゲイン・入出力ハッシュを記録し、人工残響は付けていません。

- 物干しの布がはためく：[録音者 leonelmail](https://freesound.org/people/leonelmail/sounds/330638/)。物干しに掛けた布の短いはためき。歩くときの衣擦れとは別です。
- 革の上着がきしむ：[録音者 Vrymaa](https://freesound.org/people/Vrymaa/sounds/734598/)。重い革の上着を着けたときの軋み。金属の留め具の録音とは分けています。
- 革の上着のバックルを扱う：[録音者 Vrymaa](https://freesound.org/people/Vrymaa/sounds/734599/)。金属バックルの短い操作。革のきしみも録音に含まれます。

下記の動作音は実録（すべてCC0）。切り出し・ゲイン・入出力ハッシュを記録し、人工残響は付けていません。

- ヒールでコンクリートの階段を上る：[録音者 georgisound](https://freesound.org/people/georgisound/sounds/368832/)。階段を上る連続した足音。平らな面での一歩とは別の素材です。
- ヒールでコンクリートの階段を下りる：[録音者 georgisound](https://freesound.org/people/georgisound/sounds/368835/)。下りの連続した足音。録音場所の自然な響きを残しています。
- アスファルトに短く着地する：[録音者 m7med807](https://freesound.org/people/m7med807/sounds/792766/)。ジャンプ後の短い着地音。歩行や踏み切りとは別の素材です。
- 硬い面に着地する：[録音者 elynch0901](https://freesound.org/people/elynch0901/sounds/464489/)。両足の着地に使える衝撃音。録音の床材は特定されていません。

下記の動作音は実録（すべてCC0）。切り出し・ゲイン・入出力ハッシュを記録し、人工残響は付けていません。

- 靴底がコンクリートを擦る：[録音者 LPA134](https://freesound.org/people/LPA134/sounds/329514/)。地面に靴底を短く擦る音。滑りやすい場面で足音に重ねられます。
- スニーカーの靴底が鳴る：[録音者 olivierklein](https://freesound.org/people/olivierklein/sounds/712789/)。硬い路面にスニーカーを擦った近接録音。歩行や転倒そのものの音ではありません。
- 木の床を駆ける：[録音者 ralph.whitehead](https://freesound.org/people/ralph.whitehead/sounds/565713/)。木床に続けて当たる足音。歩く一歩と走るリズムを使い分けられます。
