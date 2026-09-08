# 検証・CI・失敗時の調べ方

## 何を確認するか

`npm run check` はJavaScriptの構文、HTML IDの重複、参照先ファイルの存在を確認します。画面のボタンが動く保証ではありません。

`npm test` は原稿の範囲検査、ID・ノート重複、不正入力、原子的編集、revision競合、再送排除、Undo/Redo、原稿の往復、作曲再現性、9音色、WAV構造、消音、パン、レンダー上限、MIDI構造などを確認します。初期版は48件です。

`python test/browser.py` はローカルHTTPサーバーを起動し、実際のChromiumで16項目を確認します。`/AIMusic/` というPages相当のサブパスで開きます。UI起動、音符追加・移動・数値変更・削除、Undo/Redo、JSON操作、実WorkerのWAV生成、MidoによるMIDI読解、再生/停止、localStorageの再読み込み、破損原稿保護、430px画面を含みます。

ブラウザ試験の前提はPythonと `test/requirements.txt` の依存です。アプリ本体はPythonやMidoに依存しません。[Playwright Python](https://playwright.dev/python/docs/intro)／[MidoのMIDI説明](https://mido.github.io/mido/files/midi.html)

## 実行

```bash
npm run check
npm test
python -m pip install -r test/requirements.txt
python -m playwright install --with-deps chromium
python test/browser.py
```

CIは`.github/workflows/ci.yml`にあります。push・main宛てのPR・手動起動を対象にします。すべて読み取り権限です。静的検査、Nodeテスト、CLI音声生成、HTTPブラウザ試験を実行し、音声サンプル・画面・結果JSONをActions artifactへ保管します。リポジトリへの自動コミットや自動マージではありません。

既存ブランチへの追加変更は、同じブランチにコミットして新しいSHAの検査を見ます。過去の成功、テストファイルを用意しただけ、artifactを出しただけを最終完了にしません。

## 症状別

構文・INVALID_INPUTなら、最初のエラーのファイル名、項目名、期待値を確認します。NOTE_OVERLAPなら同トラック同音高の重なりを直します。曲を短くした直後のOUT_OF_BOUNDSなら、越境ノートを明示編集してから長さを変更します。

AUDIO_SUSPENDEDなら再生ボタンを押し、ブラウザのミュートや出力先を確認します。WORKER_FAILEDならfile://でなくHTTP配信か、モジュールのパス・CSP・404を確認します。

RESOURCE_LIMITなら、長さ・同時発音・サンプルレートを下げます。まず上限を無効化する対応は行いません。STALE_RENDERは音声生成中に原稿が変わったことを示す正常な保護です。

Playwrightのブラウザがない場合はinstallを実行します。`ERR_BLOCKED_BY_ADMINISTRATOR`は実行環境のアクセス制限であり、アプリの画面試験に到達した失敗とは異なります。環境の制限を無効化せず、実行可能なCIで試験します。オフラインのDOM確認をHTTP・実ストレージ・Worker試験の代わりにしません。

表示だけ成功して音が壊れる可能性もあるため、WAVの独立したデコードとMIDIの独立した読解を実施します。画質や曲の好みの評価は自動合格とは別に行います。
