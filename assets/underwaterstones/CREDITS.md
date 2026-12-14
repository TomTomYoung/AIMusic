# 水中で聞く小石と注水

水を張ったプラスチック槽の中から、小石を落とす音と水を注ぐ音を録った素材です。音を水中風に加工したのではなく、水中に置いたマイクで拾っています。注水は配布元で低域を抑えています。この試聴では人工残響を加えていません。

素材ライセンス：[CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- 小石を一つ落とす：[出典 thaighaudio](https://freesound.org/people/thaighaudio/sounds/349876/)。小石を一つずつ落とした録音から、前後の打点を含めず7.84秒から切り出しました。
- 小石が続けて落ちる：[出典 thaighaudio](https://freesound.org/people/thaighaudio/sounds/349877/)。複数の小石を落とした別録音から、2.34秒以降の連続する音を切り出しました。
- 水を注ぐ音：[出典 thaighaudio](https://freesound.org/people/thaighaudio/sounds/349879/)。水を注いだ別録音の9.2秒からの抜粋。作者の低域補正を含みます。

再生成：`python scripts/render-ambience.py --bank underwaterstones --cache <保存先>`。出力は32 kHzモノラルPCMで、末尾に短いフェードを入れています。
