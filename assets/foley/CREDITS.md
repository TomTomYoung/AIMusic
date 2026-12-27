# 粘りと剥がれの録音素材

すべてCC0。人工残響は追加していません。

- 手の中のジェルを押す：[出典 breadparticles](https://freesound.org/people/breadparticles/sounds/575333/)。手で肌用ジェルを押しつぶした録音の一節。粘る動きを表現するための素材です。
- ジェル状のものが濡れた面に当たる：[出典 e_r_r_1012](https://freesound.org/people/e_r_r_1012/sounds/837146/)。舞台用に録られた効果音から短い接触を切り出しました。
- ガラスから吸盤が外れる：[出典 michorvath](https://freesound.org/people/michorvath/sounds/386885/)。実物の吸盤をガラスから剥がす音。ジェルそのものの録音ではありません。

再生成：`python scripts/render-ambience.py --bank foley --cache <保存先>`。

比較作例は、同一の着地・粘りの上で吸盤音を0.86秒／1.24秒に配置したものです。二つは位置だけが異なります。追加残響なし。作例の再生成は `node scripts/render-foley-scenes.mjs`。
