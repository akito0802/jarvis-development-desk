# 全16管理室 操作証拠一覧

基準CI #21 https://github.com/akito0802/jarvis-development-desk/actions/runs/51907459114
対象SHA ff8ffe144e3543d4566f869405962476816a370f。29単体＋48ブラウザ全合格。各行は実際のブラウザテスト名（両ブラウザ）。網羅試験や個別正式受入ではない。

## 開発司令室
- project create, edit, search, reload persistence, archive, trash and restore
- 残課題：実データ集計の全項目検証は未完了

## プロジェクト
- project create, edit, search, reload persistence, archive, trash and restore
- project list paginates persisted data and filters across every page
- 残課題：大量データ実機速度未測定

## 公式仕様
- official ledger preserves adopted counts and indicates untranscribed specifications
- genre original registration with user confirmation and read-only persistence
- meeting original registration and restore protection
- 残課題：正式原文1330件未登録

## 設計資料
- design room revision and approval history persists, release evidence and report export
- 残課題：本人認証なし

## 公式設定会議
- official meeting creation, vote, adoption, revision, export and reload
- meeting batch template, nested number and safe specification exports
- 残課題：全分岐網羅未完了

## 開発進捗
- version roadmap and quality room preserve test and defect history
- 残課題：公開承認・自動公開なし

## 実装タスク
- task board filters, version plan, evidence and template persistence
- 残課題：全依存関係組み合わせ未網羅

## 品質保証
- version roadmap and quality room preserve test and defect history
- design room revision and approval history persists, release evidence and report export
- 残課題：手動申告・外部自動検証との区別

## 外部連携
- AI role registry and analysis with mocked read-only GitHub repository request
- 残課題：APIは模擬応答、実通信未保証

## AIチーム
- AI role registry and analysis with mocked read-only GitHub repository request
- 残課題：自律実行なし

## 専門管理
- specialty game and academic template entries and shared asset references survive reload
- 残課題：全80ジャンル実装前

## 分析・報告
- AI role registry and analysis with mocked read-only GitHub repository request
- 残課題：全集計項目の境界未網羅

## 制作連携
- specialty game and academic template entries and shared asset references survive reload
- asset file round trip through actual browser storage and project backup
- 残課題：素材容量制限・同期なし

## 横断検索
- workspace search and scoped backup export
- 残課題：実機速度未測定

## 初期計画精査
- audit status filters and report export preserve 100 item records
- audit exact commit filtering and export distinguish unrecorded results
- 残課題：100項目の正式受入未完了

## 保存・設定
- download JSON, reject invalid import, confirm restore and retain data after reload
- stale second tab cannot overwrite newer committed project data
- 残課題：全異常系・実機未検証

## 第16弾追補
CI #22: 2225e0bba60b5be934d5f4ae2b22e8dbb645b295 / https://github.com/akito0802/jarvis-development-desk/actions/runs/51907960517 — 44単体・52ブラウザ全合格。上記の操作テストを再確認。横断検索の範囲指定、操作証拠出力、および13項目の個別単体試験が合格。全操作網羅・正式受入とは区別。

## 第17弾追補
CI #23: d037e8374bea5b5f705298718c7cf1f6ec0e0158 / 54単体＋58ブラウザ全112合格。Q018の累計23項目の独立部分試験、原文の不完全入力拒否、破損復元・取消、専門項目の編集と必須入力を確認。全操作網羅・正式受入とは区別。

## 第18弾追補
CI #24: 795b1952af250b8eece8e7ac62d2e1d6f24df8bd / 62単体＋64ブラウザ全126合格。司令室品質表示、原文候補照合、編集・削除取消の新規シナリオ合格。全操作網羅ではない。

## 第19弾追補
CI #25: 02e9b9580cada97f0284b8472d97cdc6037f60a4 / 67単体＋68ブラウザ全135合格。20,000作品実ブラウザ保存耐久、完成判定資料出力を追加確認。全操作網羅ではない。

## 第21弾基準
CI #27 82単体・78ブラウザ全160合格。実装証拠・リポジトリ整合性、テーマ・Escape操作合格。全操作網羅とは区別。

## 第22弾基準
CI #30 92単体＋82ブラウザ全174合格。個別証拠未確認フィルタ・ナビゲーションフォーカス・タブ状態・最新試験不合格判定を確認。全操作網羅ではない。

## 第23弾基準
CI #31 100単体＋88ブラウザ全188合格。状態集計・議題別原文回収導線、作品詳細・保存競合回復を確認。全操作網羅ではない。

## 第24弾追補
基準CI #33全208件合格、依存監査0、ビルド成功。Q002〜Q011の1330件は収録コードと回収資料を全件再照合し一致。全2950件の参照・ID検査、仕様台帳・検索・受入選択欄の共通原文解決、基準SHAの手動証拠付き全仕様JSON出力、端末未登録と回収済みの区別、下書き保留・保存競合検査・失敗表示を追加。6単体・2ブラウザシナリオ追加。原会話の独立再照合、全操作、正式受入、実機、第三者監査、公開承認は未完了。下書きの厳密なタブ間排他は未保証。新CI結果は別途確認。Pages保留。
