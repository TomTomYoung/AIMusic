# 笛の合図・短音から長いサイレンまでの録音素材

すべてCC0。人工残響は追加していません。

- 汽笛風の玩具・短い一吹き：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Train%20Whistle%2C%20Toy/Main_TrainLow_Short-001.wav)。長音・二吹き・下降と同じ18 dB増幅。
- 汽笛風の玩具・二吹き：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Train%20Whistle%2C%20Toy/Main_TrainLow_Double-001.wav)。前後の吹き方が異なる一続きのテイク。一つの短音を複製していません。
- 汽笛風の玩具・下降：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Train%20Whistle%2C%20Toy/Main_TrainLow_Fall-001.wav)。原音名Fall。終わりでの音の落ち方を残しました。
- 汽笛風の玩具・長い一吹き：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Train%20Whistle%2C%20Toy/Main_TrainLow_Sus-001.wav)。吹き始めの低い成分から長く続く成分への移り変わりを収録。
- 球入りの笛・短音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Ball%20Whistle/Main_BallWhistle_Short-001.wav)。2.6–2.8 kHz付近が目立つ短い一吹き。長音と同じ6 dB増幅。
- 球入りの笛・長音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Ball%20Whistle/Main_BallWhistle_Long-001.wav)。短音とは別テイク。吐く息で音程や揺れが変化します。
- サイレン笛・短い上昇：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Free%20Aerophones/Siren/Main_SirenWhistle-005.wav)。急に上がって切れる合図。次の長い録音と同じ18 dB増幅。
- サイレン笛・上昇して下降：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Free%20Aerophones/Siren/Main_SirenWhistle-008.wav)。主な基音が約300 Hzから1100 Hz付近へ上がり、ゆっくり下がる実録。人工的なピッチ変換やループ化なし。

再生成：`python scripts/render-ambience.py --bank whistlecalls --cache <保存先>`。
