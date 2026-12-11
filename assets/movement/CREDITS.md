# 泥の足音と衣擦れ

[walthamstow_walker の濡れた泥](https://freesound.org/people/walthamstow_walker/sounds/543775/) と [xkeril の歩行時の衣服](https://freesound.org/people/xkeril/sounds/788342/) はどちらも CC0。泥は屋外で実際に踏んだ録音で、息・衣擦れや背景音は分離していない。衣擦れは投稿者が足音なしと記載した別録音で、金具が目立つとされる後半は使わない。左右の足は未分類で、既存の浅水の一歩は別素材。

公開 HQ MP3 プレビューからモノラル32 kHz WAVに変換し、各2箇所を切り出した。組の中でゲインをそろえ、始終端を短くフェード。追加リバーブやEQはなし。入力ハッシュ、フレーム座標、ゲインは `sources.json`、出力ハッシュは `rendered.json`。 `python scripts/render-ambience.py --bank movement --cache <キャッシュ用フォルダー>` で再生成できる。
