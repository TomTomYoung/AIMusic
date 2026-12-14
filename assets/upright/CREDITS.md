# アップライトピアノの打鍵・離鍵・ペダル機構の録音素材

すべてCC0。人工残響は追加していません。

- アップライト・弱打：[出典 Simon Dalzell / Ivy Audio（VCSL）](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Zithers/Upright%20Piano%2C%20Knight/Sustains/Player_vl1_rr1_F4.wav)。サンプル内の弱い層。強打と同じゲインで処理しています。
- アップライト・強打：[出典 Simon Dalzell / Ivy Audio（VCSL）](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Zithers/Upright%20Piano%2C%20Knight/Sustains/Player_vl2_rr1_F4.wav)。同じ鍵の強い層。弱打の音量を上げただけではなく、別録音です。
- アップライト・離鍵：[出典 Simon Dalzell / Ivy Audio（VCSL）](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Zithers/Upright%20Piano%2C%20Knight/Releases/Player_rel_rr1_F4.wav)。鍵を戻す部分の別録音。静かな音なので試聴用に増幅しています。
- アップライト・ペダルを踏む：[出典 Simon Dalzell / Ivy Audio（VCSL）](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Zithers/Upright%20Piano%2C%20Knight/Pedal/On/Player_PedOn_000.wav)。ペダルを踏み込む機構音。踏んだ状態で打鍵した音ではありません。
- アップライト・ペダルを戻す：[出典 Simon Dalzell / Ivy Audio（VCSL）](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Chordophones/Zithers/Upright%20Piano%2C%20Knight/Pedal/Off/Player_PedOff_000.wav)。ペダルを離した時の機構音。踏み込みと同じゲインです。

再生成：`python scripts/render-ambience.py --bank upright --cache <保存先>`。

元ファイルのF4は持続部の主成分が実測約700 Hz（F5付近）。ピッチ変換せず、WAV名は出典の表記に従います。
