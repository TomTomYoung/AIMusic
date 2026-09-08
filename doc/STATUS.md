# 実装・検証状況

更新：2026-09-09。初期版0.1.0。

## 実装済み

HTML + JavaScriptのピアノロール、複数トラック、9内蔵音色、曲/ノート/トラック編集、Undo/Redo、ルール式作曲3テーマ、試聴、全曲ループ、音声Worker、WAV/MIDI/原稿/ジョブ出力、JSON読込、ブラウザ自動保存、AI操作API、Node CLI、入力保護・競合・再送排除を実装しています。

人間用の操作ガイド、仕様、API、構成、テスト、セキュリティ、引き継ぎをdocに配置しています。

## ローカル検証

Node.js v22.16.0で48件成功・0件失敗です。サンプルの作曲ジョブを実行し、実際のWAV/MIDI/原稿/ハッシュ付きreportを生成しています。

通常のHTTPブラウザ試験は、この作業環境のChromiumがページ遷移をERR_BLOCKED_BY_ADMINISTRATORで拒否したため成立していません。HTTP試験を成功扱いにしていません。GitHub Actionsで実行する16項目の試験コードを同梱しています。

## GitHub Actions

初期コードの反映後に結果を追記します。この記載時点では、ワークフローを定義したことと成功確認を区別しています。

## 公開・未実装

GitHub Pagesの設定は変更していません。公開する場合はmainのルートを配信元に設定し、公開URLで別途確認します。CI内のサブパス試験は実際のPages公開の確認ではありません。

歌声、録音、MIDI import、部分ループ、シーク、WebMCP、GitHub自動格納は未実装です。生成レポートはgithubStored:false、reviewStatus:candidateとします。
