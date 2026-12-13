# エレキギターの直結・アンプ比較の録音素材

出典：[FreePats FSBS Electric Guitar](https://freepats.zenvoid.org/ElectricGuitar/clean-electric-guitar.html)（[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)）。直結は音響処理前、クリーンとジャズはFreePats側で同じ録音をアンプとエフェクトラックに通したものです。AIMusic側で追加の残響なし。全音共通で−3 dB、冒頭3秒と末尾160 msのフェードのみ。

- ラ2・直結：[公開アーカイブ](https://github.com/freepats/electric-guitar-FSBS-direct/releases/download/2022-09-11/EGuitarFSBS-direct-SFZ%2BFLAC-20220911.7z) 内の `EGuitarFSBS-direct SFZ+FLAC-20220911/samples/bridge/A2_s2_01.flac`。アンプ前の電気信号。
- ラ2・クリーン：[公開アーカイブ](https://github.com/freepats/electric-guitar-FSBS-clean/releases/download/2026-08-07/EGuitarFSBS-clean-bridge-small-SFZ%2BFLAC-20260807.7z) 内の `EGuitarFSBS-clean bridge small SFZ+FLAC-20260807/samples/bridge/small/A2_s2_01.flac`。元配布者がアンプとエフェクトラックを通したクリーン版。
- ラ2・ジャズ：[公開アーカイブ](https://github.com/freepats/electric-guitar-FSBS-jazz/releases/download/2026-08-07/EGuitarFSBS-jazz-bridge-small-SFZ%2BFLAC-20260807.7z) 内の `EGuitarFSBS-jazz bridge small SFZ+FLAC-20260807/samples/bridge/small/A2_s2_01.flac`。元配布者がアンプとエフェクトラックを通したジャズ版。
- シ4・直結：[公開アーカイブ](https://github.com/freepats/electric-guitar-FSBS-direct/releases/download/2022-09-11/EGuitarFSBS-direct-SFZ%2BFLAC-20220911.7z) 内の `EGuitarFSBS-direct SFZ+FLAC-20220911/samples/bridge/B4_s6_01.flac`。アンプ前の電気信号。
- シ4・クリーン：[公開アーカイブ](https://github.com/freepats/electric-guitar-FSBS-clean/releases/download/2026-08-07/EGuitarFSBS-clean-bridge-small-SFZ%2BFLAC-20260807.7z) 内の `EGuitarFSBS-clean bridge small SFZ+FLAC-20260807/samples/bridge/small/B4_s6_01.flac`。元配布者がアンプとエフェクトラックを通したクリーン版。
- シ4・ジャズ：[公開アーカイブ](https://github.com/freepats/electric-guitar-FSBS-jazz/releases/download/2026-08-07/EGuitarFSBS-jazz-bridge-small-SFZ%2BFLAC-20260807.7z) 内の `EGuitarFSBS-jazz bridge small SFZ+FLAC-20260807/samples/bridge/small/B4_s6_01.flac`。元配布者がアンプとエフェクトラックを通したジャズ版。

再生成：公開アーカイブは素材本体ではありません。上記のアーカイブから、`sources.json` の `archiveMember` に書かれた FLAC を1本ずつ展開し、キャッシュに `<id>.flac` として置いてください。例えば直結ラ2は `direct-a2.flac` です。`python scripts/render-ambience.py --bank electriccomparisons --cache <展開先>` で各 FLAC の SHA-256 を照合して再生成します。
