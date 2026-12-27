# 探索道具と作用の録音

[xkeril のラッチ](https://freesound.org/people/xkeril/sounds/815492/)、[Zabuhailo の飛沫](https://freesound.org/people/Zabuhailo/sounds/143257/)、[squareal のマッチ消火](https://freesound.org/people/squareal/sounds/237402/)。すべて CC0、公開 HQ MP3 プレビューから 32 kHz モノラル WAV に変換。消火は火のついたマッチを水に入れた録音で、松明の実録ではない。切り出し・入出力ハッシュ・ゲインを JSON に保存し、EQ や人工リバーブは足していない。`python scripts/render-ambience.py --bank props --cache <キャッシュ用フォルダー>` で再生成できる。

追加した木戸は soundofsong の古い木の扉、コルクは mfearnley の空き瓶を開ける序盤の一回、火打石は 16FThumaF の火打石と火打金の録音から一打です。3件ともCC0の公開HQプレビューを使用しています。[木戸](https://freesound.org/people/soundofsong/sounds/647646/) · [瓶のコルク](https://freesound.org/people/mfearnley/sounds/434143/) · [火打石](https://freesound.org/people/16FThumaF/sounds/499027/)

鍵の開錠は [jcdecha の Key_Unlocking_Door_Struggling](https://freesound.org/people/jcdecha/sounds/235467/)。差し込みから機構の動きまで残しました。鎖は [loganzsound の Light Metal Chain Shake](https://freesound.org/people/loganzsound/sounds/874471/)。鍵束は [Huglex の Light Key Shake](https://freesound.org/people/Huglex/sounds/879765/)（出典側でノイズ処理済み）。硬貨は [Rickmk2 の Coin Drop](https://freesound.org/people/Rickmk2/sounds/162195/)（複数枚が硬い面に落ちる近接録音）です。

4素材ともCC0の公開HQ MP3を使用。両端のフェードと個別のゲイン以外に追加処理はなく、ステレオ素材は左右平均でモノラル化。鎖と鍵束は機構のクリックではなく小物同士の接触音、硬貨は操作成功の合図音ではなく物音として独立させています。

縄の張り2音は[実際の縄が張る録音（dansotak）](https://freesound.org/people/dansotak/sounds/137711/)。藁2音は[乾いた穀物の茎を扱った録音（Vrymaa）](https://freesound.org/people/Vrymaa/sounds/734643/)。乾いた葉と花は[花瓶の中身をつぶした録音（lolamadeus）](https://freesound.org/people/lolamadeus/sounds/179338/)。いずれもCC0。各音は独立した切り出しで、録音やゲインは統一していません。追加の残響はありません。出典とフレーム位置は sources.json、配布WAVのハッシュは rendered.json に保存しています。

砂素材はCC0の別々の録音。切り出し・ゲイン・入力と出力のハッシュを保存し、環境音成分の分離や人工残響の追加はしていません。
- 砂を砂の上に注ぐ：[録音者 nicoproson](https://freesound.org/people/nicoproson/sounds/627070/)
- 砂を木に落とす：[録音者 martinimeniscus](https://freesound.org/people/martinimeniscus/sounds/199334/)

下記の動作音は実録（すべてCC0）。切り出し・ゲイン・入出力ハッシュを記録し、人工残響は付けていません。

- 紙一枚をめくる：[録音者 Beussa](https://freesound.org/people/Beussa/sounds/749880/)。本のページを再現するために、一枚の紙をめくった録音。
- 本のページを一枚めくる：[録音者 pierreluclandry](https://freesound.org/people/pierreluclandry/sounds/840192/)。本のページを近くで録った音。紙一枚をめくった素材とは別録音。
- 紙を裂く：[録音者 florianreichelt](https://freesound.org/people/florianreichelt/sounds/447385/)。裂け始めから強い破れまでを含む短い区間。
- 鉛筆で短く書く：[録音者 ani_music](https://freesound.org/people/ani_music/sounds/632475/)。鉛筆を紙に走らせる短い抜粋。

下記の動作音は実録（すべてCC0）。切り出し・ゲイン・入出力ハッシュを記録し、人工残響は付けていません。

- 紙の束を落とす：[録音者 Sheyvan](https://freesound.org/people/Sheyvan/sounds/524752/)。重なった紙が落ちる音。紙一枚をめくる素材とは別録音。
- 木箱のふたを開ける：[録音者 The_Frisbee_of_Peace](https://freesound.org/people/The_Frisbee_of_Peace/sounds/573654/)。留め金単体とは別に、木箱を開ける動作を切り出した音。
- 木箱の留め金を下ろす：[録音者 The_Frisbee_of_Peace](https://freesound.org/people/The_Frisbee_of_Peace/sounds/573650/)。留め具の短い金属音。ふた全体を閉める音ではありません。

下記の動作音は実録（すべてCC0）。切り出し・ゲイン・入出力ハッシュを記録し、人工残響は付けていません。

- 古い木の床がきしむ 1：[録音者 TheBuilder15](https://freesound.org/people/TheBuilder15/sounds/367053/)。古い木床を踏んだときの軋み。床のたわみを足音に重ねられます。
- 古い木の床がきしむ 2：[録音者 TheBuilder15](https://freesound.org/people/TheBuilder15/sounds/367053/)。同じ録音から切り出した別テイク。
- 洞窟の水滴：[録音者 radioscoopfi](https://freesound.org/people/radioscoopfi/sounds/607071/)。洞窟で録った水滴の短い区間。部屋全体の背景音とは別です。
- 地下室の水滴：[録音者 antwerpsounddesign](https://freesound.org/people/antwerpsounddesign/sounds/547253/)。地下室で録った水滴一回分。録音に含まれる尾を残しています。
