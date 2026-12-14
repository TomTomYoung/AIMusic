# 酒場のざわめき

複数のパブの実録を録音者が重ねて、会話を聞き分けにくくした背景音です。市場の屋外録音とは別に、店内の会話の層として使えます。6秒で繰り返し、継ぎ目を0.6秒でなじませています。AIMusicでは人工残響を加えていません。

素材ライセンス：[CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- 酒場のざわめき：[出典 wjb_88](https://freesound.org/people/wjb_88/sounds/828867/)。録音者が何軒かのパブの音を重ねた素材。14秒からの一部分を使用。

再生成：`python scripts/render-ambience.py --bank tavern --cache <保存先>`。出力は32 kHzモノラルPCMで、継ぎ目にクロスフェードを入れています。
