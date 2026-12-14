# チューブラーベルの弱打と強打

管弦楽用チューブラーベルのレ4とファ4。各音で弱めの打音と強い打音を別録音で聴けます。既存のド4とは別の録音です。全テイクに同じ3 dBを加え、最初の4秒に切り出しています。人工残響や音程補正なし。録音そのものの響きは含みます。

素材ライセンス：[CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- レ4・弱めの打音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Tubular%20Bells%202/TB_hit_D4_v2_1.wav)。配布元の打撃レイヤー v2 の単独録音。既存音の音量を変えたものではありません。
- レ4・強い打音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Tubular%20Bells%202/TB_hit_D4_v4_2.wav)。配布元の打撃レイヤー v4 の単独録音。既存音の音量を変えたものではありません。
- ファ4・弱めの打音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Tubular%20Bells%202/TB_hit_F4_v2_2.wav)。配布元の打撃レイヤー v2 の単独録音。既存音の音量を変えたものではありません。
- ファ4・強い打音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Tubular%20Bells%202/TB_hit_F4_v4_1.wav)。配布元の打撃レイヤー v4 の単独録音。既存音の音量を変えたものではありません。

再生成：`python scripts/render-ambience.py --bank tubularlayers --cache <保存先>`。出力は32 kHzモノラルPCMで、末尾に短いフェードを入れています。
