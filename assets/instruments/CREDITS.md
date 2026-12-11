# 楽器の実録18素材

初出16テイクの出典は Versilian Studios の Versilian Community Sample Library（VCSL）です。元のWAVとライセンスは同じコミットに固定しました。各ファイルのURL、原本のSHA-256、切り出し範囲、ゲインは [sources.json](sources.json)、配布WAVのSHA-256は [rendered.json](rendered.json) にあります。[VCSLの収録方針](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/README.md) · [CC0 1.0](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/LICENSE)

ピアノはKawaiの奏者位置マイク（Player）のv1とv4、木琴は同じ弱打・遠方マイクでマレットを替えた録音、マリンバは同じ鍵のsoftとloud、リコーダーは同じ高さの短音と持続です。吊りシンバルは同一楽器のppと約2秒のクレッシェンド、ハイハットは同一セットの閉と開です。

AIMusicでは中央ドをC4＝MIDI 60と表記します。ピアノ原本のC1・C3・C5は実音でC2・C4・C6付近、木琴・マリンバ・リコーダーの原本のC4は実音でC5付近です。録音の聴き比べと鍵盤再生は同じ配布WAVを使います。

配布用にモノラル32 kHzのPCM16へ変換し、単発として使う区間を切り出し、両端をフェードしています。弱いテイクも聴けるよう個別にゲインを調整したので、原録音での強弱の音量比は変わります。収録現場の響きは残し、残響効果は加えていません。ピアノは各4.5秒、リコーダーの持続も4.5秒の抜粋で、ループは行いません。

再生成にはPython 3とFFmpegを使います。

```sh
python scripts/render-ambience.py --bank instruments --cache /tmp/aimusic-instrument-inputs
```

キックとスネアは Sound_Bar_KK の公開HQ MP3（CC0 1.0）。[Acoustic Drum Kick](https://freesound.org/people/Sound_Bar_KK/sounds/424662/) と [AD Snare](https://freesound.org/people/Sound_Bar_KK/sounds/685867/) の一打を使用し、音の頭と自然な減衰を残しました。スネアは左右を平均してモノラル化。作曲室でそれぞれ36（キック）、38（スネア）に固定し、MIDIでは打楽器チャンネルに出力します。既存の合成キックと合成スネアは変更していません。
