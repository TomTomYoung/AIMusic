# 草と土の接触音

手で草をかき分けた音と、スコップで土をすくって落とした音。試聴用の公開MP3から切り出し、人工残響は加えていません。

素材ライセンス：[CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- 手で草をかき分ける：[出典 instinctual777](https://freesound.org/people/instinctual777/sounds/636945/)。公園で草を手で動かした屋外録音。小さな音を聴き取れるように16 dB増幅。
- スコップで土をすくって落とす：[出典 Ali_6868](https://freesound.org/people/Ali_6868/sounds/384361/)。スコップでこする音と土が穴に落ちる音を含む録音。土だけを滑らせた音ではありません。

再生成：`python scripts/render-ambience.py --bank groundhandling --cache <保存先>`。出力は32 kHzモノラルPCMで、末尾に短いフェードを入れています。
