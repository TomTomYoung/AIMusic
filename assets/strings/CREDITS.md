# 弦の奏法と材質の音

## 録音と加工の区別

楽器の原音は111テイクです。ナイロン弦とスチール弦が各21、エレキが発音14・消音3・弦を放す音3、ベースが発音36・弦を放す音3・消音や指の音6、擦弦が4です。音名は中央のドをC4とし、MIDIの番号は60とします。

素材ごとの固定URL、配布ファイルのハッシュ、切り出し位置、入力形式、ゲインを [楽器](sources.json) と [材質](../materials/sources.json) に保存しています。CC0の原音を使用し、元の録音に含まれる部屋の響きは残しました。抽出した音に空間エフェクトを足していません。FFmpegでモノラル32 kHzに変換した後のフレーム数で指定し、浮動小数点のままフェードとゲインを適用して最後に16ビットPCMにします。出力のSHA-256は両ディレクトリの rendered.json にあります。

## ギター

[Meta Open Sound](https://github.com/facebookincubator/Meta-open-sound/tree/514c926efecdb3c7812bf00eedf8e5c8d61dd681/systems/instruments) の Meta Nylon Guitar と Meta Steel Guitar を使用しました。Meta Creative Audio の楽器用OGG音源は [CC0](https://github.com/facebookincubator/Meta-open-sound/blob/514c926efecdb3c7812bf00eedf8e5c8d61dd681/LICENSE) です。低い方からE2・B2・E3・G3・B3・E4の6本に第1弦のA4を加えました。ナイロン弦の弱音は指弾き、中音と強音はピック弾きです。強さの違いと弾き方の違いが含まれます。

[Karoryfer Samples の Shinyguitar](https://github.com/sfzinstruments/karoryfer.shinyguitar/tree/57243cca85277dbcc120ce17c6178032f93c80f3) はD. Smolkenが弾くアーチトップギターです。磁気ピックアップ側の録音から弱音・強音・消音・弦を放す音を切り出しました。[CC0](https://github.com/sfzinstruments/karoryfer.shinyguitar/blob/57243cca85277dbcc120ce17c6178032f93c80f3/LICENSE)

## ベース

[Black And Blue Basses](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses/tree/6e7d674cdb41be7a54dbccb15472401ad01099b9) はKaroryfer Samplesの5弦ベース2本です。Darkblack は指弾き、ネック側のピックアップ、Babyblue はピック弾き、ブリッジ側のピックアップです。同じ奏者の弾き方だけを比較する録音ではありません。スタッカート、ゴーストノート、弦を放す音はDarkblackの録音です。低いB弦から実音でB0・E1・A1・D2・G2・C3を割り当てています。ゴーストノートの音名は運指位置の目安です。[CC0](https://github.com/sfzinstruments/karoryfer.black-and-blue-basses/blob/6e7d674cdb41be7a54dbccb15472401ad01099b9/license)

[Swagbass](https://github.com/sfzinstruments/karoryfer.swagbass/tree/9d10fcae71af1975988ddecd5af1c95d372c7355) はD. Smolkenが弾くフラットワウンド弦のベースです。消音した弦、スラップ、手のひらの接触、指の移動を独立した素材として収録しました。[CC0](https://github.com/sfzinstruments/karoryfer.swagbass/blob/9d10fcae71af1975988ddecd5af1c95d372c7355/LICENSE)

## 滑音、ストロークと合成

[VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e/Strings) のヴァイオリン独奏、ヴィオラ合奏、チェロ合奏、コントラバス独奏の持続音を使用。録音はSam GossnerとSimon Dalzell、サンプル編集はElan Hickler / Soundemoteです。[CC0](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE)

滑音12種はこの4録音の再生速度を連続的に変えた加工例です。ストローク8種は、ギター各弦の実録をEmの押さえ方に合わせて順に重ねました。リュート6音とギターの自然倍音6音は減衰する部分音を足し合わせた合成です。リュートは低音にオクターブの弦、中音に僅かに調律をずらした弦を重ね、最高音を単弦にしました。ギターの自然倍音は弦中央に触れたときの偶数次の振動を使います。[全32種の再生成設定](techniques.json)

## 材質と火

材質と火はFreesoundのCC0の録音17点の公開HQ MP3から18素材に分離しました。音の名称は録音者の説明に基づきます。骨の種類や本物の骨を使ったかどうかは確認できません。松明用の音は薪の燃焼音から作ったループです。同じ原本から、はぜる瞬間の単発と、別の区間の持続音を分けました。ループは600 msの重ね合わせで継ぎ目を作っています。

[革ベルトを曲げる](https://freesound.org/people/breadparticles/sounds/584396/)　breadparticles　20.300 秒から 1.060 秒

[革ベルトを引き伸ばす](https://freesound.org/people/Joao_Janz/sounds/493154/)　Joao_Janz　0.130 秒から 2.310 秒

[ベルトを外す・留め具の金属音](https://freesound.org/people/Teebee_Deael/sounds/626503/)　Teebee_Deael　8.680 秒から 1.320 秒

[骨の束が落ちる](https://freesound.org/people/spookymodem/sounds/202091/)　spookymodem　0.660 秒から 1.780 秒

[骨同士の細かな接触](https://freesound.org/people/spookymodem/sounds/202102/)　spookymodem　0.190 秒から 1.440 秒

[傷んだ合板を引き裂く](https://freesound.org/people/loganzsound/sounds/774268/)　loganzsound　1.160 秒から 0.830 秒

[木の板が小さく割れる](https://freesound.org/people/LampEight/sounds/400653/)　LampEight　0.240 秒から 0.620 秒

[木の柵が割れる](https://freesound.org/people/LampEight/sounds/400638/)　LampEight　5.070 秒から 0.920 秒

[板が連続して裂ける](https://freesound.org/people/LampEight/sounds/400645/)　LampEight　69.840 秒から 2.930 秒

[板の落下と跳ね返り](https://freesound.org/people/Relenzo2/sounds/376035/)　Relenzo2　6.850 秒から 1.230 秒

[小さな石の擦れ](https://freesound.org/people/Vrymaa/sounds/802690/)　Vrymaa　0.520 秒から 1.430 秒

[ざらついた石の摩擦](https://freesound.org/people/Vrymaa/sounds/802689/)　Vrymaa　2.960 秒から 2.470 秒

[重い石板を引きずる](https://freesound.org/people/CheatinSloth/sounds/738784/)　CheatinSloth　7.930 秒から 1.410 秒

[石が転がる](https://freesound.org/people/Fission9/sounds/488660/)　Fission9　1.370 秒から 1.720 秒

[石が続けて落ちる](https://freesound.org/people/iwanPlays/sounds/567251/)　iwanPlays　0.000 秒から 3.750 秒

[石とレンガが崩れる](https://freesound.org/people/iwanPlays/sounds/567249/)　iwanPlays　0.000 秒から 3.730 秒

[火のはぜる一瞬](https://freesound.org/people/TheWoodlandNomad/sounds/363092/)　TheWoodlandNomad　9.475 秒から 0.360 秒

[松明用の炎の揺らぎ](https://freesound.org/people/TheWoodlandNomad/sounds/363092/)　TheWoodlandNomad　11.108 秒から 7.500 秒
