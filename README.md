# AIMusic

[サウンドノードを開く](nodes.html)　音楽とSEを同じ配線で生成できます。30種類のノードと60作例を収録。J-POP・レゲエ・ジャズを各4曲追加。[操作方法・一括書き出し](doc/SOUND-NODES.md)

人間とAIが同じ原稿を編集する、HTML + JavaScriptの作曲室です。ピアノロール、複数トラック、内蔵シンセ、WAV・MIDI・原稿JSONの出力を備えています。外部AIサービスやサンプル音源の契約は不要です。

[管弦楽と効果音の試聴室](catalog.html)では、実録83テイクと合成78音を分類・奏法・用途・IDで検索し、絞った音を連続試聴して個別のWAVを保存できます。例えば「ヴァイオリン」で4奏法を、「フルート 持続」で低音と高音を、「結界」で展開・維持・破れを聴き比べられます。楽器は作曲室の73音色として演奏できます。[録音と変換条件](assets/orchestra/CREDITS.md) · [音色と合成パラメータ](doc/API.md)

[戦闘効果音室](se.html) では、ADVの会心の旧版と編集版を戦闘BGMに重ねて聴き比べ、効果音原稿JSONとWAVを保存できます。

[武器楽器・接触音工房](se-lab.html) では、6種の武器を5通りの奏法、3種の相手材質、8音で鳴らせます。壁への接触・盾割り・氷の崩壊では、ADVの採用音を編集し、技ごとの旧音や自分で保存した版と比較できます。

[探索の音を組み立てる](gear.html) では、瓶・布・革・扉・鍵・仕掛けの52素材と既存の8素材を使った21の作例を試せます。各音の有効・無効、開始時刻、音量を変えてWAVと再生成用JSONを保存できます。[出典と再生成方法](assets/gear/CREDITS.md) に録音と作例の区別を記載しました。

[鐘の実録試聴](bells.html)ではハンドベル、飛騨の里の釣鐘、チューブラーベルの一打を同じ音量基準で比較できます。3音とも作曲室の音色一覧から演奏できます。[オフライン試聴室（ZIP）](examples/recorded-bells-audition.zip)は展開して `bells.html` を開くと使えます。[録音クレジット](assets/bells/CREDITS.md)

[上昇する元音の試聴](rise.html)では、打音のない上昇音を3種類、同じ長さ・平均音量で単独比較できます。同じ試聴ページで、弓で擦った金属筒・シンバルと、摩擦で鳴らしたワイングラスの実録も聴けます。鍵盤音色とは別のSE素材です。WAVと編集パラメータを保存できます。
前触れの二音、短い頂点、固定音程と上昇音程の余韻も同じページで単独比較できます。余韻2種は音程以外の設定を共通にし、人工リバーブを使いません。生成するには `node scripts/render-gestures.mjs`。
トライアングル（開放・ミュート）とフィンガーシンバルの実録も聴けます。追加リバーブなしで、減衰の差を残したまま打ち始めのレベルを比較できます。
[環境音素材](ambience.html) では、背景用ループ16種と単発の水滴・雷鳴を試聴できます。焚き火と炉内、小雨と本降り、岩を越える川と排水路、夕暮れのカエルと夜の虫などを個別に聴き比べ、WAVと再生成用JSONを保存できます。
[足音素材](footsteps.html)では石床・木板・砂利・草・土・金属板・浅水から各2テイクを別々に聴けます。
[泥の足音と衣擦れ](movement.html)に各2テイク。浅水の2テイクは既存ページに残しています。
[探索道具と作用の素材](props.html)にラッチ・飛沫・火が水に触れて消える音・古い木戸のきしみ・瓶のコルク・火打石の一打を収録。

[楽器・破壊音・画面操作音の試聴](sound-room.html)に、楽器の実録16テイク、破壊音の部品8種、画面操作音9種、破壊音を重ねた作例2本があります。ピアノの低・中・高の弱打／強打、木琴の軟・硬マレットなどを単独で比較してWAVを保存できます。作曲室に追加した実録8音色の指定方法は[音色API](doc/API.md)にあります。破壊音と操作音の再生成は `node scripts/render-game-sounds.mjs`。
[合成の元素材](primitives.html)では、色の異なるノイズ3種、吸い込みと突風、330 Hzにそろえた基本波形5種を個別に試聴し、WAVと再生成用JSONを保存できます。
[破裂・低音・小石](impact.html)は、風船の実録、低音の合成、小石落下の実録を別々に試せる素材です。

[弦の奏法と材質の音](strings.html) には、楽器の原音111テイク、材質と火の18素材、ストローク・滑音・リュート・自然倍音32種があります。奏法を変更して試聴し、WAVと再生成用JSONを保存できます。作曲室の追加19音色の指定は [音色API](doc/API.md)、入力の出典は [クレジット](assets/strings/CREDITS.md) にあります。

[技能の閃き・金属のピコーン↑](se-lab.html#metal-pikoon) は実録チューブラーベルの響きと上昇する電子音を重ねた効果音です。[試聴用WAV](examples/se/metal-pikoon.wav)

[金属のピコーンとテレビ風電子音](cue-collection.html) で20種類を個別または連続で試聴できます。[オフライン試聴室とWAV一式](examples/metal-tv-20.zip)。音源の再生成は NumPy・SciPy のある Python で `python scripts/render-cue-collection.py` を実行します。

[M01 真鍮の鈴のピコーン↑](brass-pikoon.html) では、原音と10通りのアレンジを聴き比べられます。[個別WAVとオフライン試聴室](examples/brass-pikoon-10.zip)。再生成は `python scripts/render-brass-variations.py`。

[軽く高い真鍮のピコーン↑](brass-light.html) には、M01と各10案の全音上げ、M01の変更前後を続けたWAVがあります。[残響が昇るM01](examples/se/brass-light/M01-rising-room.wav) と [前回との比較WAV](examples/se/brass-light/M01-room-compare.wav) も試聴できます。[個別WAV一式](examples/brass-light.zip)

[軽10の5番「高く抜ける」のアレンジ10種](brass-l05.html)では、ADVの技能閃き音に [02「小さなピ」](examples/se/brass-l05/L05-02.wav) を暫定採用しました（2026-12-11）。ほかの9案も番号・編集内容・個別WAVを保存しています。[連続WAV](examples/se/brass-l05/L05-compare.wav)・[個別WAVとオフライン試聴ページ](examples/brass-l05.zip)。

## まず使う

リポジトリのルートで、次を実行します。Pythonは開発時の静的HTTP配信に使うだけで、アプリのバックエンドではありません。

```bash
python -m http.server 8000
```

ブラウザで `http://localhost:8000/` を開き、再生を押してください。HTMLのダブルクリック（file://）はES ModulesとWorkerの読み込みを保証しないため対象外です。

画面内の「作曲の出発点」で、草原・港町・戦闘の3テーマを生成できます。生成はルール式であり、内蔵された大規模生成AIモデルではありません。生成後の音符はすべて編集できます。

## AIから使う

ブラウザには `window.musicAgent`、Node.jsには同じ `src/core.mjs` と `src/agent.mjs` を公開しています。AIが原稿JSONや操作ジョブを作り、同じシンセで音声を出せます。人間はその原稿を画面で開いて続きを編集できます。

```bash
node scripts/render.mjs examples/first-phrase.job.json output-first-phrase
node scripts/make-demo.mjs artifacts/scores
node scripts/render.mjs artifacts/scores/field.job.json artifacts/field
```

出力ディレクトリには `song.wav`、`song.mid`、`project.music.json`、SHA-256付き `report.json` を作ります。既存の出力フォルダは上書きしません。必要な場合は別名を使います。

## 調べる

[docの入口](doc/README.md)から、人間用の操作ガイド、仕様、AI用API、構成、検証、引き継ぎへ進めます。最新の検証実績は [doc/STATUS.md](doc/STATUS.md) を確認してください。

## 検査

```bash
npm run check
npm test
python -m pip install -r test/requirements.txt
python -m playwright install chromium
python test/browser.py
```

GitHub Actionsはpush・main宛てPR・手動実行で検査します。自動マージやGitHubへの音声保存は行いません。

## 現行範囲

作曲室は最大8トラック、32小節、180秒、4096ノートです。4/4・3/4、固定テンポに対応し、音色は全123種類です。従来の31音色に管弦楽・鍵盤・打楽器の73音色と弦の奏法など19音色が加わりました。生録音、歌声生成、VST、音声ファイル・MIDIの読み込み、途中のテンポ変更、WebMCP登録、別リポジトリへの自動保存は未対応です。MIDIは内蔵シンセの音そのものを保存する形式ではありません。
