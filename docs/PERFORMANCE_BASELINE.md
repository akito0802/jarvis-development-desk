# CI #23 性能測定基準

対象SHA d037e8374bea5b5f705298718c7cf1f6ec0e0158 / https://github.com/akito0802/jarvis-development-desk/actions/runs/51908585649
Node v22.23.5、合成20,000作品、5,048,928 bytes、各5回の中央値。JSON検証49.993ms、作品復元43.437ms、横断検索17.303ms、作品一覧検索9.667ms、ページ抽出0.003ms。実機・描画・IndexedDB書込は含まない。第17弾で復元のID照合をMap化したが、改善率は同条件での新測定確認まで未確定。

## CI #24 再測定
対象SHA 795b1952af250b8eece8e7ac62d2e1d6f24df8bd / https://github.com/akito0802/jarvis-development-desk/actions/runs/51912073976
同じ20,000作品・5,048,928 bytes・Node v22.23.5・各5回中央値。JSON 42.469ms（15.1%減）、作品復元33.097ms（23.8%減）、横断検索11.245ms（35.0%減）、一覧検索5.871ms（39.3%減）、ページ抽出0.003ms（同値）。別のCI実行環境のため、改善率をコードの因果効果とは断定しない。
