# 実装・検証状況

更新：2026-09-09。初期版0.1.0。

## 実装済み

HTML + JavaScriptのピアノロール、複数トラック、9内蔵音色、曲/ノート/トラック編集、Undo/Redo、ルール式作曲3テーマ、試聴、全曲ループ、音声Worker、WAV/MIDI/原稿/ジョブ出力、JSON読込、ブラウザ自動保存、AI操作API、Node CLI、入力保護・競合・再送排除を実装しています。

人間用の操作ガイド、仕様、API、構成、テスト、セキュリティ、引き継ぎをdocに配置しています。

## ローカル検証

Node.js v22.16.0で48件成功・0件失敗です。サンプルの作曲ジョブを実行し、実際のWAV/MIDI/原稿/ハッシュ付きreportを生成しています。

手元の通常HTTPブラウザ試験は、Chromiumがページ遷移をERR_BLOCKED_BY_ADMINISTRATORで拒否したため成立していません。この環境の制限は解除せず、下記GitHub Actionsで実HTTP試験を実施しました。

画面の視覚確認用に、同じHTML/CSS/UIコードをオフラインのDOMへ渡してデスクトップ・430px幅の画像も取得しました。この表示確認のみ、モジュールを結合し、storageとWorkerの境界をメモリ保存・直接PCM呼び出しへ置き換えています。これはCIのHTTP試験や公開サイトのスクリーンショットとは別物です。

草原・港町・戦闘の3デモをCLIから44,100Hz・ループ形式で生成し、Python waveでWAVを、MidoでMIDIを読み戻しました。長さはそれぞれ約16.55秒・20.00秒・12.97秒、MIDIノート数は232・232・264です。生成ファイルのSHA-256とreportの一致も確認しています。音楽的な品質の採用判断や、実機のスピーカー出力の聴感評価まで自動試験で保証したものではありません。

## GitHub Actions

実装コミット：`087af8a142a3a9050e5492ebade25fc37ae4cb0b`。mainへ反映済みです。空リポジトリの初期導入として反映し、PRの作成・手動アップロードは要求していません。

[AIMusic tests 実行 #1](https://github.com/TomTomYoung/AIMusic/actions/runs/34283852266) がsuccessで完了しました。Nodeテスト48件成功・0件失敗、HTTPで配信したChromiumのブラウザ統合試験16件成功です。構文・参照ファイルの検査、CLIの作曲・音声生成、artifactのアップロードも成功しました。

ブラウザ試験では、Pages相当の `/AIMusic/` サブパス起動、音符の追加・移動・長さの数値変更・削除、Undo/Redo、不正な一括操作の原子性、JSONコンソール、原稿ダウンロード、実WorkerのWAVダウンロードと独立した復号、MIDIダウンロードとMidoによる読解、実AudioContextの再生・停止、localStorage再読込、破損原稿保護、430px幅での表示、3テーマの生成を確認しました。

実行環境はNode.js 22.23.2、Python 3.12.14、Playwright 1.57.0のChromiumです。音声・原稿・実HTTP試験の画面・結果JSONは `aimusic-validation-and-demo` artifactに保存しています。artifactは7日保存で、音声をGitのファイルとして恒久格納した意味ではありません。

GitHubへ送った29ファイルのGit treeと手元で検証したファイルのGit treeは、どちらも `26f5176a686b541bff2cb7f2c08263d447e8d35b` で一致しました。現在のSTATUSへの結果追記はその後の文書更新です。

## 公開・未実装

確認時点のリポジトリAPIは `has_pages:false` です。GitHub Pagesの設定は変更していません。公開する場合はSettings → Pages → Deploy from a branch → main → /(root)を配信元に設定し、公開URLで別途確認します。CI内のサブパス試験は実際のPages公開の確認ではありません。

歌声、録音、MIDI import、部分ループ、シーク、WebMCP、GitHub自動格納は未実装です。生成レポートはgithubStored:false、reviewStatus:candidateとします。
