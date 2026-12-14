# チベットのベル：通常・ミュート・揺らし

同じ作者が同じ日に公開したチベットのベルの実録です。通常の鳴り、ミュートと明記された短い音、揺れる音を別録音で比べます。止め方や録音の距離は配布元に記載がありません。アタックの位置を約20ミリ秒に揃え、三本とも2 dB下げました。人工残響は加えていません。

素材ライセンス：[CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- 通常の鳴り：[出典 FirediesProductions](https://freesound.org/people/FirediesProductions/sounds/556138/)。Chime 02の録音。打音とそのあとに続く響きの冒頭4秒。
- ミュート：[出典 FirediesProductions](https://freesound.org/people/FirediesProductions/sounds/556139/)。Muted 01と記載された独立した短い録音。通常音を切って作った素材ではありません。
- 揺れる鳴り：[出典 FirediesProductions](https://freesound.org/people/FirediesProductions/sounds/556140/)。Vibratoと記載された別録音。揺れが聞こえる冒頭4秒。

再生成：`python scripts/render-ambience.py --bank tibetanchime --cache <保存先>`。出力は32 kHzモノラルPCMで、末尾に短いフェードを入れています。
