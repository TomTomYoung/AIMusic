# 波紋のような粒音と乾いた鳴り

オーシャンドラムを鳴らしたときの粒の流れと、ビブラスラップを打ったときの乾いた震えを別々に聴く素材です。前者は海の現地録音ではありません。楽器ごとに同じ音量補正を加え、別テイク間の強弱は残しています。人工残響は加えていません。

素材ライセンス：[CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- オーシャンドラム・テイク1：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Other%20Membranophones/Ocean%20Drum/OceanDrum_Sus_1_Mid.wav)。ゆっくり立ち上がるテイク。 元の録音から8.5秒を抜粋し、24 dB増幅。
- オーシャンドラム・テイク2：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Other%20Membranophones/Ocean%20Drum/OceanDrum_Sus_2_Mid.wav)。早めに音が膨らむ別テイク。 元の録音から8.5秒を抜粋し、24 dB増幅。
- オーシャンドラム・テイク3：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Other%20Membranophones/Ocean%20Drum/OceanDrum_Sus_3_Mid.wav)。粒音の山を何度か含む別テイク。 元の録音から8.5秒を抜粋し、24 dB増幅。
- ビブラスラップ・一打1：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Vibraslap/Legacy/vibraslap_rr1.wav)。打った後の震えを含む別テイク。聴き比べやすいように両テイク同じ14 dB増幅。
- ビブラスラップ・一打2：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Vibraslap/Legacy/vibraslap_rr2.wav)。打った後の震えを含む別テイク。聴き比べやすいように両テイク同じ14 dB増幅。

再生成：`python scripts/render-ambience.py --bank rattlewaves --cache <保存先>`。出力は32 kHzモノラルPCMで、末尾に短いフェードを入れています。
