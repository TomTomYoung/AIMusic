# オカリナの持続と息の切れの録音素材

すべてCC0。人工残響は追加していません。

- 標準型・直音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Ocarina%2C%20Typical/Sustains/Sus/StdOcarina_Sus_E4.wav)。原音名E4、主に約660 Hz。吹き始めから実際の音の消え方まで。
- 標準型・ビブラート：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Ocarina%2C%20Typical/Sustains/SusVib/StdOcarina_SusVib_E4.wav)。原音名E4。直音と同じゲインで、吹きながら変わる音程と音量を保持。
- 標準型・直音の吹き終わり：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Ocarina%2C%20Typical/Releases/Sus/StdOcarina_Sus_E4_rel.wav)。別配布のリリース素材。持続音に接合していません。
- 標準型・ビブラートの吹き終わり：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Ocarina%2C%20Typical/Releases/SusVib/StdOcarina_SusVib_E4_rel.wav)。別配布のリリース素材。直音の吹き終わりと同じゲイン。
- 小型・短音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Ocarina%2C%20Small/Staccato/ocarina_E5_staccato0.wav)。原音名E5、約1327 Hzの短い一吹き。
- 小型・持続の立ち上がり：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Ocarina%2C%20Small/Sustain/ocarina_E5_sustain0.wav)。原音名E5、冒頭は約1330 Hz。約20秒の実録のうち最初の6秒。終端は試聴用にフェード。

再生成：`python scripts/render-ambience.py --bank ocarina --cache <保存先>`。
