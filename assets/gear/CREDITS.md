# 探索の音を組み立てる

## 収録素材

新しい52点の出典はいずれも [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) で配布された効果音です。個別の音は配布ファイルから選び、モノラル32 kHzに変換し、使用区間の切り出し、両端のフェード、音量調整を行いました。区間は変換後のフレームを単位にしています。配布元ですでに施された編集や収録場所の反射は含まれます。

[qubodup の Liquid Bottle Drink Set](https://opengameart.org/content/liquid-bottle-drink-set) から、飲料ボトルの蓋、中身の揺れ、飲み込む音を使いました。薬瓶の作例の栓は従来のコルク、注ぐときの水流は蛇口の音です。

[laleksic の Various Sound Effects](https://opengameart.org/content/various-sound-effects) から、水流、ガラスの接触、硬貨、鍵、扉、きしみ、引き出し、金属の擦れとスイッチの音を使いました。[Cough-E の Door Lock Sounds](https://opengameart.org/content/door-lock-sounds) からは、施錠、解錠、閉まった扉の取っ手を揺する音を選びました。

[Kenney.nl の 50 RPG sound effects](https://opengameart.org/content/50-rpg-sound-effects) から、布、ベルト、革小物、硬貨、金属鍋の音を使いました。[AntumDeluge の Zipper](https://opengameart.org/content/zipper) は上着のファスナーの単音です。

[rubberduck の 100 CC0 metal and wood SFX](https://opengameart.org/content/100-cc0-metal-and-wood-sfx) から、木と金属の開閉・衝突、薄板、ばねの音を使いました。[Brian MacIntosh / BMacZero の Mechanical Sounds](https://opengameart.org/content/mechanical-sounds) からは機構の接触と作動音を選びました。

既存の8点は [探索道具](../props/CREDITS.md) のコルク、ラッチ、細い鎖、火打石、飛沫、マッチの消火と、[環境音](../ambience/CREDITS.md) の洞窟の水滴、木芯ろうそくの炎です。採用箇所と元音の情報は下記にも収録しています。

## 作例の使い分け

21の作例は元音を組み合わせて作りました。包帯は布、鞄は革とベルト、宝箱は木の閉止音や蝶番、松明は木芯ろうそくとマッチの録音で表現しています。鉄扉、踏み板、レバーも、動作に合わせて別々の接触音を並べています。

松明の作例は洞窟の水滴を同じ位置から流しています。水で消える場合は飛沫の後に炎を短く絞り、消火音が消えたあとも水滴を残しました。燃料切れでは炎の音量を1.73秒かけて落とします。再点灯は火打石の後に炎を加え、湿って点かない場合は二度目の火打石が聞こえます。

## 再生成

各音の配布元、SHA-256、アーカイブ内のファイル名、開始位置と長さ、フェード、ゲインは sources.json にあります。生成済みWAVのSHA-256は rendered.json に記録しました。配布元から再取得する場合は Python 3、FFmpeg、py7zr 1.1.4 を使って、リポジトリのルートから次を実行します。

    python scripts/render-gear.py --cache /tmp/aimusic-gear --output /tmp/aimusic-rebuilt

収録済みの音から21の作例を書き出す場合は Node.js だけで動きます。開始時刻・音量・使用区間を scenes.json に記録しています。2行目は試聴画面で保存したJSONの再生例です。

    node scripts/render-gear-scenes.mjs output
    node scripts/render-gear-scenes.mjs edited torch-wet.json

開始時刻は作例の先頭からのミリ秒です。チェックを外した素材と音量0の素材は保存する設定から外れます。合計のピークが0.89を超えるときだけ全体の音量を下げます。
