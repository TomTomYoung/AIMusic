# 環境音の出典

[乾いた葉を通る風](https://freesound.org/people/giddster/sounds/336652/) は giddster、[洞口の水滴](https://freesound.org/people/mentos987/sounds/818888/) は mentos987、[木芯ろうそくの火](https://freesound.org/people/NickTayloe/sounds/813328/) は NickTayloe。すべて CC0。洞口の録音は、投稿者が風音を弱めた版です。火は松明代用の候補で、実物の松明とは異なります。取得したのは公開 HQ MP3 プレビューであり、配布ページに記載された元 WAV ではありません。

入力をモノラル・32 kHz に変換。ループは末尾から先頭に向けて余弦の重みで重ね、ファイルの末尾と先頭を元録音の隣接サンプルにします。単発版は、水滴一滴が聞こえる範囲の両端だけをフェードします。一定のゲイン以外に新たな EQ・リバーブは足していません。出典・入力ハッシュ・切り出し・ゲインなどは `sources.json`、WAVのハッシュと音端は `rendered.json`。再生成には `python scripts/render-ambience.py --cache <キャッシュ用フォルダー>` と FFmpeg が必要です。FFmpeg の版が違うと端数が異なる場合があります。

小川は Yoyodaman234「Trickling Water 1」（CC0）の公開HQプレビューから7秒を取り、250 msのクロスフェードでループ化しました。[録音ページ](https://freesound.org/people/Yoyodaman234/sounds/349074/)

洞窟の水滴の公開MP3には、ファイルのSHA-256が異なる配信版があります。今回取得した版から切り出したループと一滴のWAVは、どちらも従来版と全バイト一致しました。検証済みの入力ハッシュを追加し、両版から再生成できます。

トタン屋根の雨は Sassaby「Medium rain on a tin roof」（[録音ページ](https://freesound.org/people/Sassaby/sounds/771981/)）。約24秒から、雨粒の強さが比較的そろった区間を8秒のループにしました。重ね合わせは550 msです。

波は Andrew Holman (amholma)「Gentle Waves - Quiet Beach」（[録音ページ](https://freesound.org/people/amholma/sounds/376795/)）。米国フロリダ州デスティンの砂浜で録音。約37.5秒から寄せ引きの強弱を含む9秒のループにしました。重ね合わせは750 msです。いずれもCC0の公開HQ MP3から作成し、人工残響は追加していません。

小屋の室内音は callmethefoo「Soft Room Tone」（[録音ページ](https://freesound.org/people/callmethefoo/sounds/744447/)）。森の小屋でのステレオ録音から、音量変化の少ない区間を7秒でループ化しました。700 msのクロスフェードで、会話の下にも敷ける低めのレベルまでゲインを調整しました。

雷一発は jzielke011「Thunder Clap 1」（[録音ページ](https://freesound.org/people/jzielke011/sounds/338091/)）。出典側でEQ済み。雷の頭から余韻までを10.4秒に収め、先頭80 msと末尾1.3秒だけをフェードしました。左右の平均でモノラルにし、同相成分が通常のダウンミックスでフルスケールを超えないようにしています。いずれもCC0の公開HQ MP3を使用し、新たな残響を加えていません。
