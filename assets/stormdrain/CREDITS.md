# 雨水が排水口に流れ込む音

小雨の中、路面に残った雨水が排水口に落ちる音です。遠い雨や川の流れとは違い、落ち口の空洞で響きます。排水口のすぐ横で録った前半から、録音方法の切り替わりを含まない部分を切り出しました。人工残響は加えていません。

素材ライセンス：[CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/)。

- 雨水が落ちる排水口：[出典 QuartzMMN](https://freesound.org/people/QuartzMMN/sounds/858174/)。QuartzMMNの Storm Drain 2026/05/29 の27秒から。モノラル化し、3 dB下げ、0.6秒のクロスフェードで6秒のループに加工。

再生成：`python scripts/render-ambience.py --bank stormdrain --cache <保存先>`。出力は32 kHzモノラルPCMで、継ぎ目にクロスフェードを入れています。
