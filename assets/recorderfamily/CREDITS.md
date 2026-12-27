# リコーダー3種の同じ音と低音の録音素材

すべてCC0。人工残響は追加していません。

- ソプラノ・短音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Baroque%20Soprano%20Recorder/Staccato/SopRecorder_Stac_C4_rr1_Main.wav)。約520 Hz。原音名C4で、ソプラノの持続と同じゲイン。
- ソプラノ・持続：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Baroque%20Soprano%20Recorder/Sustain/SopRecorder_Sus_C4_rr1_Main.wav)。約522 Hz。元の長い持続を約10.3秒収録。
- テナー・短音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Baroque%20Tenor%20Recorder/Staccato/TenRecorder_Stac_C4_rr1_Main.wav)。約526 Hz。原音名C4で、テナーの持続と同じゲイン。
- テナー・持続：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Baroque%20Tenor%20Recorder/Sustain/TenRecorder_Sus_C4_rr1_Main.wav)。約521 Hz。ソプラノとは別の楽器でほぼ同じ高さ。
- バス・短音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Baroque%20Bass%20Recorder/Staccato/BassRecorder_Stac_C4_rr1_Main.wav)。約524 Hz。原音名C4で、バスの同音の持続と同じゲイン。
- バス・持続：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Baroque%20Bass%20Recorder/Sustain/BassRecorder_Sus_C4_rr1_Main.wav)。約520 Hz。ソプラノとテナーに近い音程です。
- バスの低いド・短音：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Baroque%20Bass%20Recorder/Staccato/BassRecorder_Stac_C3_rr1_Main.wav)。基音約262 Hz。吹き始めは1オクターブ上の倍音が強め。原音名C3。
- バスの低いド・持続：[出典 Versilian Community Sample Library](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Aerophones/Edge-blown%20Aerophones/Baroque%20Bass%20Recorder/Sustain/BassRecorder_Sus_C3_rr1_Main.wav)。基音約262 Hz。低い短音と同じ増幅量。

再生成：`python scripts/render-ambience.py --bank recorderfamily --cache <保存先>`。
