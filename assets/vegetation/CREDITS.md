# 枯れ葉・林道の録音素材

人工残響は追加していません。室内で枯れ葉を鳴らしたフォーリーと、屋外で録った音を区別しています。

- 枯れ葉・短い葉擦れ：[出典 qubodup](https://lpc.opengameart.org/content/20-rustles-dry-leaves)、CC0-1.0。室内で録った枯れ葉の短いフォーリー。 アーカイブ内の `rustle/rustle10.flac`。
- 枯れ葉・細かい連続の葉擦れ：[出典 qubodup](https://lpc.opengameart.org/content/20-rustles-dry-leaves)、CC0-1.0。室内で録った軽めの連続フォーリー。 アーカイブ内の `rustle/rustle04.flac`。
- 枯れ葉・強めの葉擦れ：[出典 qubodup](https://lpc.opengameart.org/content/20-rustles-dry-leaves)、CC0-1.0。室内で録った強めの連続フォーリー。 アーカイブ内の `rustle/rustle07.flac`。
- 落葉の森・環境音：[出典 Wilfredor](https://commons.wikimedia.org/wiki/File:Leaves_falling_from_the_trees_during_autumn_in_the_forest.wav)、CC0-1.0。森で録った落葉の環境音。Wikimedia Commonsの公開OGGの抜粋。
- 濡れた石混じりの林道・足音：[出典 tball74](https://commons.wikimedia.org/wiki/File:Forest_track.ogg)、Public Domain (author dedication)。濡れた石混じりの林道をゆっくり歩いた足音。元素材はPDSoundsのMP3で、配布時にOGGに変換されています。

再生成：枯れ葉3本の配布アーカイブから `sources.json` の `archiveMember` を展開し、キャッシュに `<id>.flac` として置いてください。ほか2本はそれぞれ `download` に記録したOGGです。 `python scripts/render-ambience.py --bank vegetation --cache <展開先>` を実行すると、入力SHA-256を照合して再生成します。
