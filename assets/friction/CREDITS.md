# 擦って持続する音・出典

[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- 弓で鳴らした金属筒：[Metal Cylinder 84x82 Bowed 2](https://freesound.org/people/odarmonix/sounds/854945/) / odarmonix。Freesoundの公開HQ MP3を0.50–4.25秒で抜粋。
- 弓で鳴らしたシンバル：[Bowed Cymbal 4 - High.wav](https://freesound.org/people/bendavisdrumguy%40gmail.com/sounds/215568/) / bendavisdrumguy。作者が処理した実録。公開HQ MP3を0.10–3.85秒で抜粋。
- ワイングラス：[Versilian Community Sample Library](https://versilian-studios.com/vcsl/) / Versilian Studios。Wine GlassesのSustains / Fast / glass4_D5_Fast_1_Main.wav、固定コミット `c1ea7bc` のWAVを0.275–4.025秒で抜粋。ファイル名の音名は元ファイルの表記で、AIMusicでは移調していません。

編集は32 kHzへの変換、モノラル化、抜粋、端のフェード、平均振幅の調整。音程やリバーブは追加加工していません（作者側の処理や収音時の響きは残ります）。Freesoundの2本はMP3を復号したWAVであり、その投稿のロスレス原本ではありません。

[sources.json](sources.json) のmediaにある入力を同ファイル中のsourceFile名で手元に保存し、FFmpegが使える環境で `python scripts/render-friction-sources.py <入力フォルダ>` を実行してください。入力ハッシュを照合してから変換します。FFmpegの版が違えば丸めの差が出る可能性があります。配布WAVの同一性はNodeの素材テストで照合します。
