# パイプオルガンの足鍵盤

足で押す低音鍵盤の実録。配布元のC1・C2・C3の3組を、それぞれQuiet→Loudの順に聴けます。配布ラベルは録音ファイルのものです。低音成分や倍音の分布が異なり、録音条件も揃っていないため、音量だけを変えた比較ではありません。人工残響・音程補正・音量合わせはしていません。

素材ライセンス：[CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- C1・Quiet：[出典 Simon Dalzell (Ivy Audio)／Versilian Studios](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Pipe%20Organ/Quiet%20Pedal/NT5_PedalQuiet_C1_rr1.wav)。配布元Quiet Pedalの録音。
- C1・Loud：[出典 Simon Dalzell (Ivy Audio)／Versilian Studios](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Pipe%20Organ/Loud%20Pedal/Rode_Pedal_C1.wav)。配布元Loud Pedalの別録音。Quietを増幅したものではありません。
- C2・Quiet：[出典 Simon Dalzell (Ivy Audio)／Versilian Studios](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Pipe%20Organ/Quiet%20Pedal/NT5_PedalQuiet_C2_rr1.wav)。配布元Quiet Pedalの録音。
- C2・Loud：[出典 Simon Dalzell (Ivy Audio)／Versilian Studios](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Pipe%20Organ/Loud%20Pedal/Rode_Pedal_C2.wav)。配布元Loud Pedalの別録音。Quietを増幅したものではありません。
- C3・Quiet：[出典 Simon Dalzell (Ivy Audio)／Versilian Studios](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Pipe%20Organ/Quiet%20Pedal/NT5_PedalQuiet_C3_rr1.wav)。配布元Quiet Pedalの録音。
- C3・Loud：[出典 Simon Dalzell (Ivy Audio)／Versilian Studios](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Pipe%20Organ/Loud%20Pedal/Rode_Pedal_C3.wav)。配布元Loud Pedalの別録音。Quietを増幅したものではありません。

再生成：`python scripts/render-ambience.py --bank pipepedal --cache <保存先>`。出力は32 kHzモノラルPCMで、末尾に短いフェードを入れています。
