# 環境音の出典

[乾いた葉を通る風](https://freesound.org/people/giddster/sounds/336652/) は giddster、[洞口の水滴](https://freesound.org/people/mentos987/sounds/818888/) は mentos987、[木芯ろうそくの火](https://freesound.org/people/NickTayloe/sounds/813328/) は NickTayloe。すべて CC0。洞口の録音は、投稿者が風音を弱めた版です。火は松明代用の候補で、実物の松明とは異なります。取得したのは公開 HQ MP3 プレビューであり、配布ページに記載された元 WAV ではありません。

入力をモノラル・32 kHz に変換。ループは末尾から先頭に向けて余弦の重みで重ね、ファイルの末尾と先頭を元録音の隣接サンプルにします。単発版は、水滴一滴が聞こえる範囲の両端だけをフェードします。一定のゲイン以外に新たな EQ・リバーブは足していません。出典・入力ハッシュ・切り出し・ゲインなどは `sources.json`、WAVのハッシュと音端は `rendered.json`。再生成には `python scripts/render-ambience.py --cache <キャッシュ用フォルダー>` と FFmpeg が必要です。FFmpeg の版が違うと端数が異なる場合があります。

小川は Yoyodaman234「Trickling Water 1」（CC0）の公開HQプレビューから7秒を取り、250 msのクロスフェードでループ化しました。[録音ページ](https://freesound.org/people/Yoyodaman234/sounds/349074/)

洞窟の水滴の公開MP3には、ファイルのSHA-256が異なる配信版があります。今回取得した版から切り出したループと一滴のWAVは、どちらも従来版と全バイト一致しました。検証済みの入力ハッシュを追加し、両版から再生成できます。

トタン屋根の雨は Sassaby「Medium rain on a tin roof」（[録音ページ](https://freesound.org/people/Sassaby/sounds/771981/)）。約24秒から、雨粒の強さが比較的そろった区間を8秒のループにしました。重ね合わせは550 msです。

波は Andrew Holman (amholma)「Gentle Waves - Quiet Beach」（[録音ページ](https://freesound.org/people/amholma/sounds/376795/)）。米国フロリダ州デスティンの砂浜で録音。約37.5秒から寄せ引きの強弱を含む9秒のループにしました。重ね合わせは750 msです。いずれもCC0の公開HQ MP3から作成し、人工残響は追加していません。

小屋の室内音は callmethefoo「Soft Room Tone」（[録音ページ](https://freesound.org/people/callmethefoo/sounds/744447/)）。森の小屋でのステレオ録音から、音量変化の少ない区間を7秒でループ化しました。700 msのクロスフェードで、会話の下にも敷ける低めのレベルまでゲインを調整しました。

雷一発は jzielke011「Thunder Clap 1」（[録音ページ](https://freesound.org/people/jzielke011/sounds/338091/)）。出典側でEQ済み。雷の頭から余韻までを10.4秒に収め、先頭80 msと末尾1.3秒だけをフェードしました。左右の平均でモノラルにし、同相成分が通常のダウンミックスでフルスケールを超えないようにしています。いずれもCC0の公開HQ MP3を使用し、新たな残響を加えていません。

## 火・雨・流水・生き物の追加録音

以下はすべて Freesound で CC0 として配布されている録音の公開HQ MP3プレビューを使いました。32 kHz・モノラルに変換し、指定した長さと末尾の750 msを切り出し、末尾を先頭に重ねてループ化しています。加工後の長さを下に記載します。追加した処理は一定ゲインと継ぎ目のクロスフェードです。録音者が施した加工と収録環境の響きは残っています。

[屋外の焚き火](https://freesound.org/people/RCSound99/sounds/654043/)　RCSound99 の録音の約17.92秒から9秒間。焚き火の薪が乾いた音を立ててはぜる録音です。

[薪ストーブの炉内](https://freesound.org/people/Sadiquecat/sounds/852986/)　Sadiquecat の録音の約4.41秒から9秒間。薪が燃えて細くシューッと鳴る、炉の内側の音です。

[小雨](https://freesound.org/people/soundrecorder7/sounds/167034/)　soundrecorder7 の録音の約14.93秒から9秒間。雨粒が細かく落ち続けます。

[葉を打つ雨粒](https://freesound.org/people/Valerej.aif/sounds/851873/)　Valerej.aif の録音の約2.89秒から9秒間。小雨が葉に当たる、一粒ずつの強弱を残しました。録音者が低域をカットしています。

[本降りの雨](https://freesound.org/people/JoelMcDaniel/sounds/828933/)　JoelMcDaniel の録音の約3.28秒から9秒間。密度の高い強い雨。雷鳴は単発素材から別に重ねられます。

[岩を越える川の流れ](https://freesound.org/people/BonnyOrbit/sounds/442478/)　BonnyOrbit の録音の約23.51秒から9秒間。スイスのティチーノで収録された、川の水が大きな岩を越えていく音です。

[雨水の排水路](https://freesound.org/people/SJM62/sounds/83350/)　SJM62 の録音の約6.88秒から9秒間。排水路を流れる水を少し離れた位置から収録しています。

[夏の夜のコオロギ](https://freesound.org/people/Defelozedd94/sounds/522298/)　Defelozedd94 の録音の約18.64秒から11秒間。スイスの庭で夜間に収録。録音者が背景の雑音を低減しています。

[夕暮れのカエルの群れ](https://freesound.org/people/bmacphail/sounds/569543/)　bmacphail の録音の約2.26秒から11秒間。バンクーバーの森の小道で日暮れ時に近くから収録しています。
