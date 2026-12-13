# ルネサンス・オルガンのストップ比較

低い鍵と高い鍵で、8′、4′、Fullの順に別テイクを比較します。4′は同じ鍵の8′より1オクターブ高く鳴ります。Fullも元素材の別録音です。人工残響は足さず、録音場所の響きを残しています。

素材ライセンス：[CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/)。

- 低い鍵・8′：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Renaissance%20Organ/8%27/RenOrgan_8foot_Room_C2_rr1.wav)。同じ鍵を8′で鳴らした実録。
- 低い鍵・4′：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Renaissance%20Organ/4%27/RenOrgan_4foot_Room_C2_rr1.wav)。8′と同じ鍵。基音は約1オクターブ上。
- 低い鍵・Full：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Renaissance%20Organ/Full/RenOrgan_Full_Room_C2_rr1.wav)。配布元の独立したFullの録音。AIMusicで8′と4′を合成した音ではありません。
- 高い鍵・8′：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Renaissance%20Organ/8%27/RenOrgan_8foot_Room_C4_rr1.wav)。同じ鍵を8′で鳴らした実録。
- 高い鍵・4′：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Renaissance%20Organ/4%27/RenOrgan_4foot_Room_C4_rr1.wav)。8′と同じ鍵。基音は約1オクターブ上。
- 高い鍵・Full：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Renaissance%20Organ/Full/RenOrgan_Full_Room_C4_rr1.wav)。配布元の独立したFullの録音。AIMusicで8′と4′を合成した音ではありません。

再生成：`python scripts/render-ambience.py --bank organstops --cache <保存先>`。出力は32 kHzモノラルPCMで、末尾に短いフェードを入れています。
