# CI #23 性能測定基準

対象SHA d037e8374bea5b5f705298718c7cf1f6ec0e0158 / https://github.com/akito0802/jarvis-development-desk/actions/runs/51908585649
Node v22.23.5、合成20,000作品、5,048,928 bytes、各5回の中央値。JSON検証49.993ms、作品復元43.437ms、横断検索17.303ms、作品一覧検索9.667ms、ページ抽出0.003ms。実機・描画・IndexedDB書込は含まない。第17弾で復元のID照合をMap化したが、改善率は同条件での新測定確認まで未確定。

## CI #24 再測定
対象SHA 795b1952af250b8eece8e7ac62d2e1d6f24df8bd / https://github.com/akito0802/jarvis-development-desk/actions/runs/51912073976
同じ20,000作品・5,048,928 bytes・Node v22.23.5・各5回中央値。JSON 42.469ms（15.1%減）、作品復元33.097ms（23.8%減）、横断検索11.245ms（35.0%減）、一覧検索5.871ms（39.3%減）、ページ抽出0.003ms（同値）。別のCI実行環境のため、改善率をコードの因果効果とは断定しない。

## CI #25 再測定
対象SHA 02e9b9580cada97f0284b8472d97cdc6037f60a4 / https://github.com/akito0802/jarvis-development-desk/actions/runs/51915612231
Node v22.23.5、合成20,000作品。中央値 JSON49.316ms、作品復元43.207ms、横断検索18.183ms、一覧検索10.903ms、ページ抽出0.003ms。#24より遅い結果もあり、別CI環境の変動として記録し、速度向上保証はしない。実ブラウザの20,000作品取り込み・保存・再読込・編集・出力シナリオはChromium 6.3秒、WebKit 7.5秒で合格。各操作の単独時間ではない。実機未検証。

## CI #27
対象SHA 37f15e1aee9b309af40bac999a20eb7844832a3a、https://github.com/akito0802/jarvis-development-desk/actions/runs/51919717141 。20,000作品モデル中央値 JSON32.754ms、復元31.811ms、横断検索8.785ms、一覧検索4.331ms、抽出0.002ms。ブラウザ耐久シナリオ Chromium4.5秒/WebKit7.3秒。環境差あり。実機ではない。

## CI #30
64047776c2ee55b8631135ddb43b2ae9c15cdeba / https://github.com/akito0802/jarvis-development-desk/actions/runs/51920511204
モデル中央値 JSON28.904ms、復元29.845ms、横断検索10.842ms、一覧検索5.758ms、抽出0.002ms。20,000作品ブラウザ耐久 Chromium4.7秒/WebKit7.4秒。環境差あり、実機ではない。

## CI #31
9f93b46a22b03ea83ae5b77b5261daff6977a185 / https://github.com/akito0802/jarvis-development-desk/actions/runs/51921575571
モデル中央値 JSON48.047ms、復元48.743ms、横断検索17.969ms、一覧検索9.472ms、抽出0.003ms。20,000作品ブラウザ耐久 Chromium6.9秒/WebKit9.5秒。環境変動あり、実機ではない。

## CI #33
99be77fdf772ca30fd16cab422e945fb20b20109 / https://github.com/akito0802/jarvis-development-desk/actions/runs/51922791456
モデル中央値 JSON30.700ms、復元32.600ms、横断検索11.588ms、一覧検索6.380ms、抽出0.002ms。20,000作品ブラウザ耐久 Chromium4.6秒/WebKit7.4秒。環境差あり・実機未検証。

## CI #34
c81ef37e6cd02d3b4e89a47abef8cdc3ec8fbc3e / https://github.com/akito0802/jarvis-development-desk/actions/runs/51924810412
モデル中央値 JSON33.671ms、復元31.825ms、横断検索11.898ms、一覧検索6.591ms、抽出0.002ms。20,000作品ブラウザ耐久 Chromium4.7秒/WebKit7.4秒。環境差あり、実機ではない。

## CI #35（ブラウザ2件不合格）
57ad6c7361512fd6a05720e549f805b653084536 / https://github.com/akito0802/jarvis-development-desk/actions/runs/51939451258
JSON39.231ms、復元37.074ms、横断検索11.377ms、一覧5.975ms、抽出0.002ms。20,000作品耐久 Chromium5.6秒/WebKit8.0秒は合格。環境差あり。全CI合格ではない。

## CI #36
b05bf41dff2f9d085d420616eba173cba7078c24 / https://github.com/akito0802/jarvis-development-desk/actions/runs/51944093346
JSON36.419ms、復元31.817ms、横断検索10.175ms、一覧5.299ms、抽出0.002ms。20,000作品耐久 Chromium5.3秒/WebKit8.4秒。環境差あり。
