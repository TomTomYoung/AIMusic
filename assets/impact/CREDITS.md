# 実録5種の出典

[danthemanspear の風船](https://freesound.org/people/danthemanspear/sounds/486630/) と [Tim_Verberne の小石落下](https://freesound.org/people/Tim_Verberne/sounds/576107/)。どちらも CC0、取得ファイルは公開 HQ MP3 プレビュー。音程や残響は追加せず、切り出し後に端だけをフェード。切り出しとゲインは `sources.json`、出力ハッシュは `rendered.json`。`python scripts/render-ambience.py --bank impact --cache <キャッシュ用フォルダー>` で再生成。低音は別途合成した原音。

ガラス瓶は [Sanderboah の Glass bottle shatter 1](https://freesound.org/people/Sanderboah/sounds/735633/)、陶器は [anna_bliss の Breaking pot short](https://freesound.org/people/anna_bliss/sounds/810043/)、氷は [getwecked の ice cracking](https://freesound.org/people/getwecked/sounds/764657/)（製氷皿の氷の近接録音、投稿者側で室内音を抑えています）。すべてCC0の公開HQ MP3から、素材ごとの一回分を切り出し。破片の尾は元録音に含まれるもので、合成の破裂や残響は足していません。ガラスと氷は左右を平均してモノラル化しました。
