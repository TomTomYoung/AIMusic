# 実録16種の出典

[danthemanspear の風船](https://freesound.org/people/danthemanspear/sounds/486630/) と [Tim_Verberne の小石落下](https://freesound.org/people/Tim_Verberne/sounds/576107/)。どちらも CC0、取得ファイルは公開 HQ MP3 プレビュー。音程や残響は追加せず、切り出し後に端だけをフェード。切り出しとゲインは `sources.json`、出力ハッシュは `rendered.json`。`python scripts/render-ambience.py --bank impact --cache <キャッシュ用フォルダー>` で再生成。低音は別途合成した原音。

ガラス瓶は [Sanderboah の Glass bottle shatter 1](https://freesound.org/people/Sanderboah/sounds/735633/)、陶器は [anna_bliss の Breaking pot short](https://freesound.org/people/anna_bliss/sounds/810043/)、氷は [getwecked の ice cracking](https://freesound.org/people/getwecked/sounds/764657/)（製氷皿の氷の近接録音、投稿者側で室内音を抑えています）。すべてCC0の公開HQ MP3から、素材ごとの一回分を切り出し。破片の尾は元録音に含まれるもので、合成の破裂や残響は足していません。ガラスと氷は左右を平均してモノラル化しました。

ガラス片は [JelloApocalypse の Glass Shards Moving](https://freesound.org/people/JelloApocalypse/sounds/802591/)（小さなガラス板や破片同士の音）。木は [ominouswhoosh の Wood Breaking](https://freesound.org/people/ominouswhoosh/sounds/679776/)（木の棒の束を折った一連の録音から別々の区間）。どちらもCC0の公開HQ MP3。板材を割った音やガラスそのものが割れる音とは区別しています。

比較作例は瓶の破砕に、190 ms遅らせたガラス片の接触を追加しています。追加残響はありません。作例の再生成は `node scripts/render-fracture-example.mjs`。素材と作例のJSONは別に保存しています。

軽い接触は [fleurescence の wine glass clink](https://freesound.org/people/fleurescence/sounds/573160/)（指でワイングラスを弾く）と [ekfink の glass jar_set on table_1](https://freesound.org/people/ekfink/sounds/235488/)（ガラス容器を木の天板へ置く）。いずれもCC0の公開HQ MP3を短く切り出し、人工残響を追加していません。瓶の破砕・破片とは独立した素材です。

陶器の鉢が割れる音とは別に、次の4素材を追加しました。どれもCC0の公開HQ MP3で、人工残響なしです。

- 陶器のカップを爪で軽く叩く：[出典 Penny_1527](https://freesound.org/people/Penny_1527/sounds/849319/)。割らずに、爪で触れたときの軽い打音。
- 陶器のふたをずらす：[出典 FishPlinko](https://freesound.org/people/FishPlinko/sounds/756421/)。陶器のマグの縁を陶器のふたがこする短い音。
- 陶磁器の細かな破片が触れ合う：[出典 IENBA](https://freesound.org/people/IENBA/sounds/763616/)。すでに割れた破片を軽く動かした音。最初に器が割れる音は含みません。
- すでに割れた陶器の破片を落とす：[出典 Tumbleweed3288](https://freesound.org/people/Tumbleweed3288/sounds/381548/)。陶器片を落とした原録音の一回分。器本体を割る素材とは別です。

氷のひび割れとは別に、次の2素材を追加しました。どれもCC0の公開HQ MP3で、人工残響なしです。

- 氷片がグラスに落ちる：[出典 martinimeniscus](https://freesound.org/people/martinimeniscus/sounds/164454/)。先に入れた氷のあとから、一片をグラスに落とす部分。グラスや中の氷との接触音を含みます。
- 凍った表面をこする：[出典 cabled_mess](https://freesound.org/people/cabled_mess/sounds/335735/)。凍りついたプラスチック面をこする音。氷板を割る音ではありません。
