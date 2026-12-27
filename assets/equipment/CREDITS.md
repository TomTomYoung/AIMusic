# 機械室の実録と演出素材

すべてCC0の公開HQ MP3プレビューを使用。人工残響、故障の模倣や設備の種類の推定はしていません。配管の録音には収録場所の響きが残っています。

- 給湯機が立ち上がる：[録音者 WavJunction.com](https://freesound.org/people/WavJunction.com/sounds/553529/)。実際の給湯機の起動。無音に近い状態から低いうなりが立ち上がる部分。
- 給湯機の運転音：[録音者 WavJunction.com](https://freesound.org/people/WavJunction.com/sounds/553529/)。同じ給湯機の定常区間。起動とは切り離してループで再生。
- 暖房機械室の配管まわり：[録音者 RutgerMuller](https://freesound.org/people/RutgerMuller/sounds/104086/)。旧校舎のコンクリート造の暖房室で配管の近くを録音。ポンプ単体ではありません。
- バルブの取っ手がきしむ：[録音者 CHallSmith](https://freesound.org/people/CHallSmith/sounds/870874/)。シャワーのバルブを回した録音。少量の水音が含まれます。
- 機器から空気が抜ける：[録音者 mcpable](https://freesound.org/people/mcpable/sounds/131932/)。掘削設備で録った空気放出。温水配管のエア抜きではなく、演出用の素材です。

再生成：`python scripts/render-ambience.py --bank equipment --cache <保存先>`。元録音は配布WAVと区別し、切り出しやハッシュは sources.json と rendered.json に保存。

停止の2音もCC0の実録。

- 排水ポンプの停止：[録音者 craigsmith](https://freesound.org/people/craigsmith/sounds/482747/)。金属容器を排水するポンプを切る部分。古い録音のため水音と背景ノイズも残っています。
- 空気圧縮機の停止と余韻：[録音者 The-Sacha-Rush](https://freesound.org/people/The-Sacha-Rush/sounds/455305/)。モーターが止まり、空気音が弱くなる実録の抜粋。給湯機の停止音ではありません。

比較作例 A/B は機種の異なる既存素材を重ねたフィクション。空気音の位置以外、音量・切り出し・全体尺・背景は同じです。残響は追加していません。入出力ハッシュは equipment-scenes.json / equipment-scenes-rendered.json。再生成：`node scripts/render-equipment-scenes.mjs`。
