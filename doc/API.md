# AI操作API / music-agent 1

## 1. AIが使う経路

ブラウザの `window.musicAgent` は、画面と同じMusicCoreを操作します。ただし、この名前のオブジェクトを置いただけでは任意のチャットから自動的に呼べません。対応するブラウザ実行機能がある環境で呼ぶか、Node.js経由で同じモジュールを実行してください。初版ではWebMCPを登録していません。

ブラウザを使えない環境でも、AIがJSON原稿またはジョブを作り、CLIで音声化し、原稿・音声を確認して修正する流れを実行できます。公開Pagesをマウスで操作したこととは区別します。

## 2. 最小の呼び出し

```javascript
const state = musicAgent.getState();
const score = musicAgent.getProject();
const result = musicAgent.applyBatch({
  projectId: state.projectId,
  expectedRevision: state.revision,
  operationId: 'tempo-change-001',
  commands: [{ type: 'project.update', changes: { tempo: 120 } }]
});
```

返却状態はversion、projectId、revision、title、tracks、notes、seconds、canUndo、canRedo、githubStoredを含みます。getProjectは分離されたコピーなので、そのコピーを直接変更してもアプリには反映されません。applyBatchで確定してください。

## 3. 操作の正確な形

```javascript
{ type: 'project.update', changes: { title: '曲名', tempo: 120, bars: 8, beatsPerBar: 4, master: 0.65 } }
{ type: 'track.add', track: { id: 'melody', name: '旋律', instrument: 'flute', volume: 0.6, pan: 0, mute: false, solo: false, notes: [] } }
{ type: 'track.update', trackId: 'melody', changes: { volume: 0.5, pan: -0.2 } }
{ type: 'track.remove', trackId: 'melody' }
{ type: 'notes.add', trackId: 'melody', notes: [{ id: 'n1', pitch: 60, start: 0, duration: 480, velocity: 100 }] }
{ type: 'note.update', trackId: 'melody', noteId: 'n1', changes: { duration: 240 } }
{ type: 'notes.remove', trackId: 'melody', noteIds: ['n1'] }
{ type: 'notes.transform', trackId: 'melody', noteIds: ['n1'], transpose: 2, shift: 480 }
```

各行は独立した構造の例で、一連の操作としてそのまま実行する例ではありません。changesには変更する項目だけを渡せます。notes.transformのtranspose/shiftは省略時0です。未知のコマンド・項目、範囲外の値、重複IDを拒否します。track.addは全フィールドを渡してください。

同じoperationIdの完全な再送は、元のrevisionから進んだ後でも再適用しません。再送は同一ペイロードに限定します。別の編集は必ず新しいoperationIdと最新revisionを使います。Undo後の古い再送でも音符を再挿入しません。

## 4. 原稿の置き換えと作曲

```javascript
const s = musicAgent.getState();
musicAgent.replaceProject({ projectId: s.projectId, expectedRevision: s.revision, replace: true, project: newProject });
```

置き換えも全体の妥当性を確認してから行います。UIでは確認ダイアログを出しますが、APIのreplace:trueは呼び出し側が置き換えを明示したことを表すため、ダイアログを出しません。呼び出し側がユーザーの未保存データを保護してください。

```javascript
const s = musicAgent.getState();
musicAgent.compose({ projectId:s.projectId, expectedRevision:s.revision, replace:true,
  settings:{theme:'field',seed:7,bars:8,root:60} });
```

themeはfield/town/battle、生成長は4/8/16小節、rootは48〜71のMIDI音高です。既定値はfield・seed7・8小節・root60です。テンプレートではなく任意の曲を作る場合、音符を直接組み立ててください。

## 5. 音を作る

```javascript
const pcm = await musicAgent.render({ sampleRate:44100, mode:'loop' });
const wav = await musicAgent.exportWAV({ sampleRate:44100, mode:'tail' });
const midi = musicAgent.exportMIDI();
const report = await musicAgent.analyze({ sampleRate:22050, mode:'loop' });
```

renderはFloat32Arrayのleft/right、sampleRate、report、projectId、revisionを返します。exportWAV/exportMIDIはUint8ArrayのbytesとmimeTypeを返します。これらを画面のダウンロードまたはツール固有のファイル転送へ渡してください。会話本文へ大きなBase64を貼る設計ではありません。

レンダー開始後に原稿が変わるとSTALE_RENDERになります。画面側は変更時にWorkerを中止します。既に鳴っていた古い音声は停止します。

## 6. ジョブとCLI

```json
{
  "format":"aimusic-job",
  "version":1,
  "project":{},
  "batches":[],
  "render":{"sampleRate":44100,"mode":"loop"}
}
```

上のproject:{}は説明用の差し込み箇所で、そのままでは不正です。実行可能な完全な例は [first-phrase.job.json](../examples/first-phrase.job.json) です。projectに完全な原稿を渡し、batchesにapplyBatchと同じ形の命令を順に入れます。最初のrevisionは0、成功するたびに1増えます。batchesは32件までです。

```bash
node scripts/render.mjs examples/first-phrase.job.json output-001
```

CLIはJSONが2MB以下か確認し、検証と音声生成を終えてから新しい出力フォルダを作ります。既存フォルダへの上書きを拒否します。ファイル書き込み中にディスク障害が起きた場合、部分フォルダが残ることはあります。report.jsonがあり、ハッシュも一致していることを確認してから保存成功と判断してください。

## 7. エラー

MusicErrorのcodeとmessageを確認します。REVISION_CONFLICTは状態を読み直す、NOTE_OVERLAPは同音の重複を解消する、OUT_OF_BOUNDSはノート長または曲長を直す、RESOURCE_LIMITは長さ・ノート数・重なり・サンプルレートを下げる、MIDI_OVERLAPは打楽器の重複を整理する、PUBLISH_UNAVAILABLEは別のGitHub連携へ成果物を渡す、という切り分けです。

失敗時に自動で制限を外したり、不正ノートを無断削除して成功扱いにしたりしません。

## ギター、ベース、リュート、滑音

[弦の奏法と材質の音](../strings.html) のIDをトラックの `instrument` に指定します。表示された鍵盤位置で原速になり、それ以外では最寄りの録音を移調します。音域のちょうど中間では低い側を優先します。

`nylonGuitar` は強さ1〜54で指弾き、55〜95で中程度のピック、96〜127で強いピックを選びます。`steelGuitar` は同じ境界で弱・中・強を切り替えます。`nylonFinger` は全域で指弾き、`nylonPick` と `jazzGuitar` は79と80の間で2段階に切り替えます。

ベースは `bassFinger` と `bassPick` の強弱がそれぞれ2段階です。切り替えは79と80の間です。`bassShort` はスタッカートで `bassGhost` は音程を弱めたゴーストノートです。原音の位置は23、28、33、38、43、48。ミュートや弦を放す音は試聴室で単独保存できます。`luteCourse` と `guitarHarmonic` は合成音です。

`violinSlideUp`、`violaSlideUp`、`celloSlideUp`、`contrabassSlideUp` は、原速では発音から235 ms後に完全五度上へ移動し始めます。末尾の `Up` を `Down` に替えると完全五度下に移動します。各音色の原速は順に69、59、57、40です。移調すると長さと移動時間も変わり、短い音符では到達前に音が切れることがあります。原速なら1.4秒以上の音符で末尾まで確認できます。MIDIは開始音と近いGM音色を出力します。速度変化を含む音そのものはWAVを使ってください。

試聴室の「奏法を試す」から保存したJSONは `node scripts/render-techniques.mjs output custom.json` でWAVに戻せます。ストロークはEm・E・Am・C・D・Dm・G、上下2方向、弦の間隔6〜180 msに対応します。滑音は上下12半音まで、移動時間100〜1400 msで設定できます。収録例の再生成は次の順番です。録音から作り直す場合はPython 3とFFmpegが必要です。既存の録音WAVを使う場合は最後のコマンドだけで済みます。

```sh
python scripts/render-string-recordings.py --bank strings --cache /tmp/aimusic-string-input
python scripts/render-string-recordings.py --bank materials --cache /tmp/aimusic-material-input
node scripts/render-techniques.mjs
```

## 実録の鐘

トラックの `instrument` に `handbell`、`templeBell`、`tubularBell` を指定できます。原音の鍵盤位置は順に85、48、60です。作曲室・Worker・エージェント・CLIは発音するトラックのWAVだけを読み込みます。Nodeで音声モジュールを直接使う場合は `await renderProjectPCM(project, options)` を呼びます。WAVは実録から再生し、MIDIでは対応するGM音色を指定します。[録音の出典と加工](../assets/bells/CREDITS.md)。

### 楽器の実録音色

`grandPiano` はMIDI 36・60・84を中心に、その音符に最も近い鍵の録音を使います。ちょうど中間の音は低い側を選びます。ピアノと `marimba` はvelocity 1〜79で弱打、80〜127で強打です。木琴は `xylophoneSoft`・`xylophoneHard`、リコーダーは `altoRecorderShort`・`altoRecorderSustain`。木琴・マリンバ・リコーダーの原速はMIDI 72です。`recordedHatClosed` と `recordedHatOpen` は固定打楽器で音高は42と46、MIDI出力はチャンネル10です。WAVと試聴は実録を使い、MIDI出力は対応するGM音色・打楽器を指定します。楽器・破壊音・操作音の試聴室にある吊りシンバル2種は単発素材です。作曲室の吊りシンバルは別個体の録音です。[原音と利用条件](../assets/instruments/CREDITS.md)

### 管弦楽・鍵盤・打楽器の追加音色

[試聴室](../catalog.html)の実録欄には、作曲用の音色IDとWAV素材IDを順に表示します。例えば `violinPizzicato` は楽譜の `instrument` に、`violin-pizzicato` は単音ファイルの名前に使います。全73音色・83テイクの対応は [ORCHESTRA](../src/orchestra.mjs) で参照できます。

`violin`、`viola`、`cello`、`contrabass` の各IDには `Sustain`、`Spiccato`、`Pizzicato`、`Tremolo` を付けます。楽器ごとに4奏法で原速の音高が一致します。`flute`、`piccolo`、`clarinet`、`oboe`、`bassoon` に `Sustain` または `Short` を付けると、各音符に近い方の録音を選びます。距離が同じなら低い録音を使います。例えば `fluteSustain` は音高78までが低い方、79からが高い方です。持続音はループせず、録音が尽きれば止まります。

金管は `hornMute`、`trumpetHarmon` など、鍵盤やハープは `electricPiano`、`organQuiet`、`concertHarp` などを指定できます。ティンパニ、グロッケン、チューブラーベルは音高を選べます。グロッケンとチューブラーベルの弱打と強打は独立した音色です。固定打楽器は `INSTRUMENTS[instrument].drum` に一致する音高で入力してください。例えば `claves` は75、`woodblock` は76です。MIDIは近いGM音色・打楽器に置き換わるため、奏法や音の違いをそのまま渡すにはWAVを使います。

### 単発の合成音

[音の動き13種](../assets/effects/motion.json)と[魔法・自然現象22種](../assets/effects/elements.json)は `renderEffect(preset)`、[ゲーム進行43種](../assets/effects/signals.json)は `renderGesture(bank,preset)` で生成します。すべて作曲用の音色IDとは別の素材IDです。録音の追加残響やADVのイベント割り当てはありません。

`aimusic-effect/1` の各声部は `offsetMs` 後に始まり、`durationMs` で終わります。`pitch` は周波数（Hz）、`level` は音量、`colour` は倍音量・変調深さを示す時刻と値の組です。ノイズの `pitch` はフィルターの上限周波数、`colour` は下限側の位置を制御します。時刻は声部開始を0 msとし、終点まで昇順に指定します。音量は両端を0にします。合成後の最大振幅は `peak` で調整します。合成音をすべて再生成するには `node scripts/render-effects.mjs` を使います。末尾にディレクトリを指定すると比較用の別出力を作れます。
