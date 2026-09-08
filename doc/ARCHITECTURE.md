# 内部構成と拡張の入口

## データの流れ

```text
人間のピアノロール / JSONコンソール
          ↓
window.musicAgent（src/agent.mjs）
          ↓
MusicCore（src/core.mjs）
  原稿 / 検証 / 原子的batch / revision / Undo
          ↓
renderPCM（src/audio.mjs）
          ├─ Browser Worker → AudioBuffer → 試聴
          ├─ WAV encoder → 音声ファイル
          └─ MIDI encoder → 演奏データ

Node CLI → 同じMusicCore・renderPCM → 原稿・音声・検証report
```

## 各ファイル

`core.mjs` はDOM、通信、時刻、ファイル操作に依存しない原稿モデルです。検証と編集の意味をここへ集約します。UIから直接配列を変更する実装は追加しないでください。

`audio.mjs` は内蔵音源、有限値検査、出力音量制御、WAV/MIDIエンコーダーです。音源変更時はRENDER_VERSIONを更新し、既存原稿の出音が変わることを明示します。IDを雑音のseedに使うため、ノイズ音符のID変更でも波形は変わり得ます。

`compose.mjs` は制約付きのルール式作曲補助です。旋律、和音、低音、打楽器を独立トラックへ出します。AIが直接書いた原稿を使う経路とは別です。自然言語からのモデル生成を実装したように表示しません。

`agent.mjs` はAIとUIの共有窓口です。rendererを注入できるため、Nodeは同期PCM関数、ブラウザはWorkerを使用します。原稿が変更された後に古い非同期音声を返すことは拒否します。

`app.mjs` は日本語UI、ポインター編集、ダウンロード、localStorage、再生を担当します。`worker.mjs` は音声計算を画面スレッドから分離します。`style.css` は画面幅に応じたレイアウトです。

`scripts/render.mjs` はファイル入出力の境界です。原稿の形式・サイズと出力先を検査します。GitHub APIを呼びません。`scripts/make-demo.mjs` は三つの実行可能な作曲ジョブを生成します。

## 認証との分離

Pagesには秘密鍵やGitHubトークンを置きません。将来、別リポジトリへ格納する場合も、描画エンジンに権限を持たせず、認証済みの保存処理を別層として接続します。現時点のpreparePublishは明示エラーです。

## 拡張方針

まず範囲選択・コピーペースト・部分ループ・トラック別WAVを追加し、その後にMIDI import、音色パラメータ、サンプル音源を検討します。データ形式に変更が必要ならversionを上げ、旧原稿を壊さない移行テストを用意します。録音や歌声モデルは別トラックの機能として設計します。
