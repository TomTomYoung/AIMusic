# 2台のリード式エレピ比較

Wurlitzer EP203WとHohner Pianet Tの実録。同じラ1とド♯4で弱打・強打を並べ、最後にPianet Tの離鍵を比較できます。原配布の段階で音量が調整されているため、力と音量の関係ではなくアタックと倍音の違いを聴く素材です。人工残響と音程補正はありません。

素材ライセンス：[CC-BY-3.0](https://creativecommons.org/licenses/by/3.0/)。

録音：Greg Sullivan。SFZ配布版のマッピング・変換：kinwie。全収録に同じ -3 dB のゲインを適用し、指定時間で切り出して短いフェード、32 kHzモノラルPCM化を行っています。原盤の強弱音量や録音機材を揃えた比較ではありません。

- ラ1・Wurlitzer EP203W・弱打：[出典 Greg Sullivan; SFZ: kinwie](https://github.com/sfzinstruments/GregSullivan.E-Pianos/blob/8c3e581acda3594b553948ff0222d4f84a698376/Wurlitzer%20EP200/Samples/a1pp.flac)。元ライブラリで別収録された打鍵。
- ラ1・Wurlitzer EP203W・強打：[出典 Greg Sullivan; SFZ: kinwie](https://github.com/sfzinstruments/GregSullivan.E-Pianos/blob/8c3e581acda3594b553948ff0222d4f84a698376/Wurlitzer%20EP200/Samples/a1ff.flac)。元ライブラリで別収録された打鍵。
- ラ1・Hohner Pianet T・弱打：[出典 Greg Sullivan; SFZ: kinwie](https://github.com/sfzinstruments/GregSullivan.E-Pianos/blob/8c3e581acda3594b553948ff0222d4f84a698376/Pianet%20T/Samples/33_A1_P.flac)。元ライブラリで別収録された打鍵。
- ラ1・Hohner Pianet T・強打：[出典 Greg Sullivan; SFZ: kinwie](https://github.com/sfzinstruments/GregSullivan.E-Pianos/blob/8c3e581acda3594b553948ff0222d4f84a698376/Pianet%20T/Samples/33_A1_FF.flac)。元ライブラリで別収録された打鍵。
- ラ1・Pianet T・離鍵：[出典 Greg Sullivan; SFZ: kinwie](https://github.com/sfzinstruments/GregSullivan.E-Pianos/blob/8c3e581acda3594b553948ff0222d4f84a698376/Pianet%20T/Samples/33_A1_release.flac)。鍵から指を離した際の別録音。打鍵音の末尾ではありません。
- ド♯4・Wurlitzer EP203W・弱打：[出典 Greg Sullivan; SFZ: kinwie](https://github.com/sfzinstruments/GregSullivan.E-Pianos/blob/8c3e581acda3594b553948ff0222d4f84a698376/Wurlitzer%20EP200/Samples/db4pp.flac)。元ライブラリで別収録された打鍵。
- ド♯4・Wurlitzer EP203W・強打：[出典 Greg Sullivan; SFZ: kinwie](https://github.com/sfzinstruments/GregSullivan.E-Pianos/blob/8c3e581acda3594b553948ff0222d4f84a698376/Wurlitzer%20EP200/Samples/db4ff.flac)。元ライブラリで別収録された打鍵。
- ド♯4・Hohner Pianet T・弱打：[出典 Greg Sullivan; SFZ: kinwie](https://github.com/sfzinstruments/GregSullivan.E-Pianos/blob/8c3e581acda3594b553948ff0222d4f84a698376/Pianet%20T/Samples/61_C%234_P.flac)。元ライブラリで別収録された打鍵。
- ド♯4・Hohner Pianet T・強打：[出典 Greg Sullivan; SFZ: kinwie](https://github.com/sfzinstruments/GregSullivan.E-Pianos/blob/8c3e581acda3594b553948ff0222d4f84a698376/Pianet%20T/Samples/61_C%234_FF.flac)。元ライブラリで別収録された打鍵。
- ド♯4・Pianet T・離鍵：[出典 Greg Sullivan; SFZ: kinwie](https://github.com/sfzinstruments/GregSullivan.E-Pianos/blob/8c3e581acda3594b553948ff0222d4f84a698376/Pianet%20T/Samples/61_C%234_release.flac)。鍵から指を離した際の別録音。打鍵音の末尾ではありません。

再生成：`python scripts/render-ambience.py --bank epianoreeds --cache <保存先>`。出力は32 kHzモノラルPCMで、末尾に短いフェードを入れています。
