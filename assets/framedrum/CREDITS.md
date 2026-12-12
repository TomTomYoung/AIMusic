# フレームドラム大小の打ち分けの録音素材

すべてCC0。人工残響は追加していません。

- 大・開放打ち：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Struck%20Membranophones/Frame%20Drum/HDrumL_Hit_v2_rr1_Sum.wav)。膜を鳴らす一打。大のミュート打ちと同じ23 dBの増幅。
- 大・ミュート打ち：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Struck%20Membranophones/Frame%20Drum/HDrumL_HitMuted_v2_rr1_Sum.wav)。開放打ちと同じ個体・同じ収録層（v2、rr1）。打力は校正されていません。
- 大・小さな接触音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Struck%20Membranophones/Frame%20Drum/HDrumL_Hand_rr1_Sum.wav)。原音名Hand。打音とは別の録音で、25 dB増幅しても小さい音です。
- 小・開放打ち：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Struck%20Membranophones/Frame%20Drum/HDrumS_Hit_v2_rr1_Sum.wav)。膜を鳴らす一打。小のミュート打ちと同じ25 dBの増幅。
- 小・ミュート打ち：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Struck%20Membranophones/Frame%20Drum/HDrumS_HitMuted_v2_rr1_Sum.wav)。開放打ちと同じ個体・同じ収録層（v2、rr1）。打力は校正されていません。
- 小・小さな接触音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Membranophones/Struck%20Membranophones/Frame%20Drum/HDrumS_Hand_v1_rr1_Sum.wav)。原音名Hand。打音とは別の録音で、25 dB増幅しても小さい音です。

再生成：`python scripts/render-ambience.py --bank framedrum --cache <保存先>`。
