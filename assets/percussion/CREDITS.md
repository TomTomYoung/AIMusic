# 金属打楽器の実録

トライアングル2本は [Virtuosity Drums](https://versilian-studios.com/virtuosity-drums/)（Versilian Studios / Karoryfer Samples、演奏 Austin McMahon）、CC0。上流リポジトリの同じ Triangle1、近接マイクの WAV を使用。開放・ミュートの区別は上流の SFZ マッピングに従う。配布 WAV の減衰末尾は短縮しない。

フィンガーシンバルは [Luc Henrion – Finger cymbals.WAV](https://freesound.org/people/Luc%20Henrion/sounds/439616/)、CC0。ファイル名が WAV でも、使用した取得元は公開 HQ MP3 プレビュー。冒頭の無音を取り、約5.6秒の減衰を使う。後段の環境音を避けるため最後の80 msのみフェード。作者は無編集・エフェクトなしと記載しているが、録音環境の反射を取り除いたという意味ではない。

全素材は追加リバーブ、EQ、ピッチ操作なし。32 kHz・モノラル・16-bit PCM。打音から40 msのピークをそろえ、全体の平均音量はそろえない。切り出しの座標はFFmpegで変換した後の32 kHzフレーム。入力の取得先・指紋・座標は `sources.json`、出力の指紋とゲインは `rendered.json`。FFmpegの版によって変換時の端数が異なる可能性がある。

グロッケンは [Versilian Community Sample Library](https://versilian-studios.com/vcsl/)（CC0）の中強度 C7。[固定の原音](https://github.com/sgossner/VCSL/blob/c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e/Idiophones/Struck%20Idiophones/Glockenspiel/glock_medium_C7_01.wav)は44.1 kHz ステレオWAV。自然減衰後を1.5秒で区切る。先頭の打音前3.75 msだけフェードイン。逆再生素材はその出力PCMのサンプル順だけを反転。

木片は [SignatureSoundsOrg – Wood Block Percussion UI Click 1](https://freesound.org/people/SignatureSoundsOrg/sounds/882366/) の加工版ではない方、石は [xtra1 – Stone on Stone Hit](https://freesound.org/people/xtra1/sounds/858891/) の二打目です。ともにCC0のHQ MP3プレビューを使用。石は前後の打音と分離して末尾40 msのみフェード、木は全長を使用。別の録音なので打具・環境差も含みます。

金属棒は [ip.ellison – Metal Bars Hit8](https://freesound.org/people/ip.ellison/sounds/581565/)、牛革ジャケットと付属金具は [Vrymaa – Leather, Fraternal pats](https://freesound.org/people/Vrymaa/sounds/734550/)、袋の骨は [kellyconidi – bones.WAV](https://freesound.org/people/kellyconidi/sounds/218829/)。いずれもCC0で公開HQ MP3から変換。金属棒は全長、革と骨は短く分離し末尾20 msをフェード。骨の材質詳細や金属棒の合金は出典では未特定。
