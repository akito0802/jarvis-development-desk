# CI #23 性能測定基準

対象SHA d037e8374bea5b5f705298718c7cf1f6ec0e0158 / https://github.com/akito0802/jarvis-development-desk/actions/runs/51908585649
Node v22.23.5、合成20,000作品、5,048,928 bytes、各5回の中央値。JSON検証49.993ms、作品復元43.437ms、横断検索17.303ms、作品一覧検索9.667ms、ページ抽出0.003ms。実機・描画・IndexedDB書込は含まない。第17弾で復元のID照合をMap化したが、改善率は同条件での新測定確認まで未確定。
