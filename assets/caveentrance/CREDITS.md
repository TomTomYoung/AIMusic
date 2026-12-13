# 洞窟の入口で聴く風と水滴

別々の洞窟で採録された2つの音です。風の向こうで雪解け水が落ちる音と、床に水がたまった小さな洞窟の水滴を分けて聴けます。公開MP3を切り出し、人工残響は加えていません。

素材ライセンス：[CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- 洞窟内から聴く外の風：[出典 ChristmasKrumble666](https://freesound.org/people/ChristmasKrumble666/sounds/691001/)。米ユタ州Bower’s Caveで録音。外の風が主で、洞内に落ちる雪解け水も含まれます。
- 小さな洞窟・水滴：[出典 mentos987](https://freesound.org/people/mentos987/sounds/818888/)。洞口から水のある床へ落ちる滴を録音。配布元が風を少し抑え、ここでは14 dB増幅しています。

再生成：`python scripts/render-ambience.py --bank caveentrance --cache <保存先>`。出力は32 kHzモノラルPCMで、末尾に短いフェードを入れています。
