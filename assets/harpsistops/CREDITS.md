# チェンバロの2音色と離鍵の録音素材

すべてCC0。人工残響は追加していません。

- Normal・打鍵：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Zithers/Harpsichord%2C%20English/Sustains/Normal/ZuckermannKitHarpsi_Normal_Sus_C4_rr1.wav)。同じ鍵の保持音。Luteと同じ長さ・ゲインです。
- Lute・打鍵：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Zithers/Harpsichord%2C%20English/Sustains/Lute/ZuckermannKitHarpsi_Lute_Sus_C4_rr1.wav)。同じ鍵のLute音色。Normal音を加工したものではなく別録音です。
- Normal・離鍵：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Zithers/Harpsichord%2C%20English/Releases/Normal/ZuckermannKitHarpsi_Normal_Rel_C4_rr1.wav)。手を離した時の別録音。Lute離鍵と同じゲインです。
- Lute・離鍵：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Zithers/Harpsichord%2C%20English/Releases/Lute/ZuckermannKitHarpsi_Lute_Rel_C4_rr1.wav)。打鍵の尾を切ったものではなく、離鍵素材です。

再生成：`python scripts/render-ambience.py --bank harpsistops --cache <保存先>`。
