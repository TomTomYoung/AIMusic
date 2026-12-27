# 管弦楽器・鍵盤・打楽器の録音

弦と管の47テイクには、Versilian Studios の VSCO 2 Community Edition を使用しました。録音は Sam Gossner と Simon Dalzell、サンプル編集は Elan Hickler / Soundemote です。[配布元](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) · [CC0 1.0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE)

ハープ、鍵盤、打楽器の36テイクには、Versilian Studios の Versilian Community Sample Library を使用しました。[配布元](https://github.com/sgossner/VCSL/tree/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e) · [CC0 1.0](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/LICENSE)

## 鍵盤位置と奏法

AIMusicでは中央のドをC4（MIDI 60）と呼びます。原速の位置は録音の音高を測って指定しました。ファイル名のオクターブ表記は録音によって異なります。ヴァイオリン独奏では、持続とピチカートに原本のC4、スピッカートとトレモロに原本のC3を用いて、4奏法を中央のドにそろえました。ヴィオラとチェロはセクション、コントラバスは独奏の録音です。

木管5種には持続と短音のそれぞれに2つの鍵域があり、音符に近い方を自動で使います。ほかの音程楽器は各奏法の1テイクを移調します。ティンパニは打面の非整数倍音を含むため、原速位置は一打・ロール共通でC♯3を目安としています。グロッケンの弱打・強打は約2112 Hzが共通の主成分なのでC7、チューブラーベルの弱打・強打は倍音の並びからC4を原速位置にしています。固定打楽器のMIDI番号は演奏する行を表します。標準MIDIで固有の音が割り当てられていないフレームドラム、ゴングなどには近いGM打楽器を割り当てました。

## 加工と再生成

入力WAVの冒頭から各発音を切り出し、32 kHz、モノラル、PCM16に統一しました。立ち上がりと末尾を短くフェードし、録音ごとにゲインを設定しています。グロッケンとチューブラーベルの弱打は、強打との音量差も聴けるように基準化した値から約5.7 dB下げています。元録音の部屋の響きは残し、人工リバーブは加えていません。持続音は長さの決まった抜粋です。

[元の録音と加工条件](sources.json)には原本URL、入力SHA-256、32 kHz変換後の開始フレームと長さ、フェード幅とゲインがあります。[配布WAVの検査値](rendered.json)と[音色ID、実音の鍵盤位置、MIDI割り当て](../../src/orchestra.mjs)も参照できます。再生成には Python 3 と FFmpeg を使います。

```sh
python scripts/render-ambience.py --bank orchestra --cache /tmp/aimusic-orchestra
```
