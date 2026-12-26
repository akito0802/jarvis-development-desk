# Q018 初期計画100項目 個別証拠監査

基準 CI #16：21単体・34ブラウザ全合格。証拠欄は関連コード・検証記録・残課題。個別受入合格は未判定。

| ID | 項目 | 状態 | 証拠・残課題 |
|---|---|---|---|
| Q018-001 | GitHubリポジトリの新規作成または既存確認 | コード対応候補 | README.md / repository |
| Q018-002 | 正式プロジェクト名称の設定 | コード対応候補 | README.md / index.html |
| Q018-003 | v0.1.0のバージョン定義 | コード対応候補 | src/model.ts VERSION |
| Q018-004 | TypeScript開発環境の構築 | コード対応候補 | package.json / tsconfig.json |
| Q018-005 | ReactによるUI基盤構築 | コード対応候補 | src/App.tsx |
| Q018-006 | Viteビルド環境の構築 | コード対応候補 | package.json / CI #16 |
| Q018-007 | ディレクトリ構成の設計 | コード対応候補 | src/・tests/・docs/ |
| Q018-008 | 開発・本番環境の分離 | コード対応候補 | Vite build / preview |
| Q018-009 | README・開発ルール整備 | コード対応候補 | README.md / DEVELOPMENT_REPORT.md |
| Q018-010 | GitHub Pages公開基盤の設定 | 未完了 | 公開用workflowなし |
| Q018-011 | Q001〜Q017の確定事項原文の収集 | 未完了 | Q003_RECOVERY.md / src/specs.ts |
| Q018-012 | 基本機能120項目の登録 | 未完了 | Q004 未回収 |
| Q018-013 | 全80ジャンル分類の登録 | 未完了 | Q003 候補のみ |
| Q018-014 | 詳細仕様2640項目の登録準備 | 要追加確認 | src/specs.ts 2640枠 |
| Q018-015 | 仕様項目ごとの固有ID発行 | コード対応候補 | src/specs.ts ID生成 |
| Q018-016 | 採用元議題との紐付け | コード対応候補 | src/specs.ts 議題ID |
| Q018-017 | 正式採用状態の記録 | コード対応候補 | src/specs.ts adopted |
| Q018-018 | 実装状態の初期値設定 | コード対応候補 | src/specs.ts implementation |
| Q018-019 | 仕様の重複・不足確認 | 要追加確認 | src/model.ts 原文件数検証・重複は一部のみ |
| Q018-020 | 確認できない原文の未確認表示 | コード対応候補 | src/App.tsx 未転記表示 |
| Q018-021 | コア・リアクターのSVG原版制作 | コード対応候補 | public/icon.svg |
| Q018-022 | 正式文字ロゴの制作 | コード対応候補 | src/App.tsx 文字ロゴ |
| Q018-023 | 角丸スクエア型アプリアイコン制作 | コード対応候補 | public/icon.svg / 生成スクリプト |
| Q018-024 | Midnight Blue配色の実装 | コード対応候補 | src/style.css |
| Q018-025 | 共通デザイントークンの構築 | コード対応候補 | src/style.css CSS変数 |
| Q018-026 | 共通タイポグラフィ設定 | コード対応候補 | src/style.css font |
| Q018-027 | ダークテーマの実装 | コード対応候補 | src/style.css dark |
| Q018-028 | ライトテーマ切替基盤 | コード対応候補 | src/App.tsx テーマ |
| Q018-029 | コア起動型の簡易起動画面 | 要追加確認 | src/App.tsx 起動ステータス |
| Q018-030 | ファビコン・PWAアイコン設定 | コード対応候補 | index.html / manifest |
| Q018-031 | 共通ヘッダーの実装 | コード対応候補 | src/App.tsx header |
| Q018-032 | PC用サイドナビゲーション | コード対応候補 | src/App.tsx aside |
| Q018-033 | スマートフォン用ボトムナビゲーション | コード対応候補 | src/App.tsx bottom |
| Q018-034 | 管理室切替機能 | コード対応候補 | src/App.tsx go |
| Q018-035 | 共通カード・ボタン部品 | コード対応候補 | src/style.css panel/button |
| Q018-036 | 共通入力フォーム | コード対応候補 | 各管理室 label |
| Q018-037 | 共通ダイアログ | コード対応候補 | FoundationExtras.tsx dialog |
| Q018-038 | 共通通知表示 | コード対応候補 | src/App.tsx role=status |
| Q018-039 | レスポンシブレイアウト | コード対応候補 | src/style.css media |
| Q018-040 | 未実装画面の明確な案内 | 要追加確認 | 全管理室基盤・残機能の説明 |
| Q018-041 | 総合ダッシュボードの実装 | コード対応候補 | src/App.tsx renderHome |
| Q018-042 | 登録プロジェクト数の集計 | コード対応候補 | src/App.tsx active |
| Q018-043 | 開発状態別プロジェクト集計 | コード対応候補 | src/App.tsx 状態集計 |
| Q018-044 | 正式採用仕様数の表示 | コード対応候補 | src/App.tsx 2640 |
| Q018-045 | 採用・実装状態の分離表示 | 要追加確認 | src/specs.ts / taskCounts |
| Q018-046 | 最近の操作履歴表示 | コード対応候補 | src/App.tsx history |
| Q018-047 | 主要管理室への移動 | コード対応候補 | src/App.tsx go |
| Q018-048 | 開発予定の参照表示 | 要追加確認 | src/App.tsx ロードマップ導線 |
| Q018-049 | 重要警告表示領域 | コード対応候補 | src/App.tsx alert |
| Q018-050 | 架空データと実データの分離 | コード対応候補 | 端末内集計・テストfixture分離 |
| Q018-051 | 新規プロジェクト作成 | 既存テスト関連証拠 | src/model.ts putProject / browser CRUD |
| Q018-052 | プロジェクト固有ID発行 | コード対応候補 | src/model.ts uid |
| Q018-053 | 名称・概要・ジャンル登録 | コード対応候補 | src/model.ts cleanProject |
| Q018-054 | 複数ジャンル選択 | コード対応候補 | src/model.ts genres |
| Q018-055 | 優先度・開発状態設定 | コード対応候補 | src/model.ts STATUSES |
| Q018-056 | プロジェクト詳細画面 | 要追加確認 | src/App.tsx project details |
| Q018-057 | 登録内容の編集 | 既存テスト関連証拠 | browser CRUD |
| Q018-058 | 一覧検索・フィルター | 既存テスト関連証拠 | browser CRUD / filterProjects |
| Q018-059 | プロジェクトのアーカイブ | 既存テスト関連証拠 | browser CRUD archive |
| Q018-060 | 既存作品の確認付き登録 | 既存テスト関連証拠 | FoundationExtras.tsx / WorkspaceTools.tsx |
| Q018-061 | IndexedDB保存基盤構築 | コード対応候補 | src/model.ts openDB |
| Q018-062 | LocalStorage設定保存 | コード対応候補 | src/App.tsx localStorage |
| Q018-063 | 共通データスキーマ作成 | コード対応候補 | src/model.ts Data |
| Q018-064 | プロジェクトデータの自動保存 | 未完了 | 明示保存のみ（自動保存未実装） |
| Q018-065 | 入力データの検証 | コード対応候補 | src/model.ts validateData |
| Q018-066 | 再読み込み後のデータ維持 | 既存テスト関連証拠 | browser reload |
| Q018-067 | JSONバックアップ出力 | 既存テスト関連証拠 | browser JSON download |
| Q018-068 | JSONバックアップ取り込み | 既存テスト関連証拠 | browser JSON import |
| Q018-069 | 復元前確認・整合性検査 | コード対応候補 | src/model.ts prepareRestore |
| Q018-070 | 保存失敗・容量不足の警告 | 要追加確認 | src/App.tsx 保存エラー・容量概算 |
| Q018-071 | プロジェクト削除前確認 | 既存テスト関連証拠 | browser delete confirm |
| Q018-072 | ゴミ箱・論理削除の基盤 | 既存テスト関連証拠 | src/model.ts deleted |
| Q018-073 | 正式採用仕様の無断上書き防止 | コード対応候補 | src/model.ts addMeetingOriginals |
| Q018-074 | 変更履歴の基本保存 | コード対応候補 | src/model.ts record |
| Q018-075 | 不正なインポートデータの拒否 | 既存テスト関連証拠 | browser invalid import |
| Q018-076 | 外部リンクの安全性確認 | コード対応候補 | src/model.ts safeURL / URL制約 |
| Q018-077 | 秘密情報を保存対象から除外 | 要追加確認 | 秘密情報の完全検出なし |
| Q018-078 | 未承認外部書き込みの禁止 | コード対応候補 | 公開GETのみ / CI contents read |
| Q018-079 | 保存・復元エラー処理 | コード対応候補 | src/App.tsx エラー処理 |
| Q018-080 | 既存機能維持ルールの適用 | 要追加確認 | 回帰試験対象範囲のみ |
| Q018-081 | ビルド成功確認 | 既存テスト関連証拠 | CI #16 build |
| Q018-082 | データ保存・読み込みテスト | 既存テスト関連証拠 | CI #16 unit / browser |
| Q018-083 | 新規プロジェクト作成テスト | 既存テスト関連証拠 | CI #16 CRUD |
| Q018-084 | 編集・検索・分類テスト | 既存テスト関連証拠 | CI #16 CRUD |
| Q018-085 | バックアップ・復元テスト | 既存テスト関連証拠 | CI #16 backup |
| Q018-086 | スマートフォン画面検証 | 要追加確認 | CI #16 mobile viewport / 実機未確認 |
| Q018-087 | PCブラウザ画面検証 | 要追加確認 | CI #16 Chromium・WebKit |
| Q018-088 | 全実装ボタンの操作確認 | 要追加確認 | 全ボタン未網羅 |
| Q018-089 | 未実装・未確認機能の明示 | コード対応候補 | 各画面の制約表示 |
| Q018-090 | テスト結果と証拠の保存 | 既存テスト関連証拠 | Actions / PR #1 |
| Q018-091 | v0.1.0変更履歴の作成 | コード対応候補 | docs/DEVELOPMENT_REPORT.md |
| Q018-092 | 初期版実装項目一覧の作成 | 要追加確認 | docs/INITIAL_ACCEPTANCE_AUDIT.md |
| Q018-093 | 未実装仕様一覧の作成 | 要追加確認 | docs/INITIAL_ACCEPTANCE_AUDIT.md |
| Q018-094 | コミット・PR証拠の記録 | コード対応候補 | PR #1 / Actions |
| Q018-095 | GitHub Actions結果確認 | 要追加確認 | CI #14〜#16 |
| Q018-096 | 開発責任者の公開承認 | 未完了 | 公開承認未取得 |
| Q018-097 | GitHub Pagesへの公開 | 未完了 | Pages未公開 |
| Q018-098 | 公開URLの動作確認 | 未完了 | 公開URLなし |
| Q018-099 | 公式初期版開発報告書作成 | 要追加確認 | docs/PRE_RELEASE_REVIEW.md |
| Q018-100 | v0.1.1以降の開発候補整理 | 未完了 | 次期候補の整理途上 |

## 第24弾追補（上の表はCI #16時点の履歴）
基準CI #33は112単体＋96ブラウザ全208合格。Q018-011/012/013は開発版の原文回収・収録完了、端末一括登録と不一致照合は別。Q018-064は下書き自動保存・復元の部分実装、確定作品は明示保存。正式受入・公開承認とは区別。最新の動的監査台帳はsrc/audit.ts。
