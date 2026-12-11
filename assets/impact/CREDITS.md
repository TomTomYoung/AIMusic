# 実録10種の出典

[danthemanspear の風船](https://freesound.org/people/danthemanspear/sounds/486630/) と [Tim_Verberne の小石落下](https://freesound.org/people/Tim_Verberne/sounds/576107/)。どちらも CC0、取得ファイルは公開 HQ MP3 プレビュー。音程や残響は追加せず、切り出し後に端だけをフェード。切り出しとゲインは `sources.json`、出力ハッシュは `rendered.json`。`python scripts/render-ambience.py --bank impact --cache <キャッシュ用フォルダー>` で再生成。低音は別途合成した原音。

ガラス瓶は [Sanderboah の Glass bottle shatter 1](https://freesound.org/people/Sanderboah/sounds/735633/)、陶器は [anna_bliss の Breaking pot short](https://freesound.org/people/anna_bliss/sounds/810043/)、氷は [getwecked の ice cracking](https://freesound.org/people/getwecked/sounds/764657/)（製氷皿の氷の近接録音、投稿者側で室内音を抑えています）。すべてCC0の公開HQ MP3から、素材ごとの一回分を切り出し。破片の尾は元録音に含まれるもので、合成の破裂や残響は足していません。ガラスと氷は左右を平均してモノラル化しました。

ガラス片は [JelloApocalypse の Glass Shards Moving](https://freesound.org/people/JelloApocalypse/sounds/802591/)（小さなガラス板や破片同士の音）。木は [ominouswhoosh の Wood Breaking](https://freesound.org/people/ominouswhoosh/sounds/679776/)（木の棒の束を折った一連の録音から別々の区間）。どちらもCC0の公開HQ MP3。板材を割った音やガラスそのものが割れる音とは区別しています。

比較作例は瓶の破砕に、190 ms遅らせたガラス片の接触を追加しています。追加残響はありません。作例の再生成は `node scripts/render-fracture-example.mjs`。素材と作例のJSONは別に保存しています。

軽い接触は [fleurescence の wine glass clink](https://freesound.org/people/fleurescence/sounds/573160/)（指でワイングラスを弾く）と [ekfink の glass jar_set on table_1](https://freesound.org/people/ekfink/sounds/235488/)（ガラス容器を木の天板へ置く）。いずれもCC0の公開HQ MP3を短く切り出し、人工残響を追加していません。瓶の破砕・破片とは独立した素材です。
