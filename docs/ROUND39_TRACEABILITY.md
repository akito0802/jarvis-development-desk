# 第39弾 採用80項目・暫定照合台帳

2026-12-27。対象：PR #5の固定SHA beb7921b422e31676c64005bde5d07b8d69f5ac5 と継続開発ブランチ。コード候補は関連実装が存在するという意味で、個別受入や仕様全体の実装完了ではない。全80項目完了とは判定しない。個別テストの網羅と正式受入は別途必要。

第38弾 Pages公開成功 52039537623。PR #4公開 52054463028（352/352）。CI #180 78ブラウザ不合格、原因修正後 #181 359/359、#185 361/361。最新 #187 結果未確定時点の台帳。

|番号|採用項目|関連コード・証拠候補|現段階|
|---:|---|---|---|
|01|全作品の統合開発状況一覧|PortfolioDashboard.tsx / portfolio.ts|コード候補|
|02|作品別の開発ダッシュボード|PortfolioDashboard.tsx / ProjectProgress.tsx|コード候補|
|03|作品間の優先順位管理|PortfolioDashboard.tsx|コード候補|
|04|作品間の依存関係管理|portfolio.ts / PortfolioDashboard.tsx|追加：世代付き再登録・古い解除/有効記録の保護、CI未確定|
|05|開発停滞作品の抽出|portfolio.ts|部分：更新日による候補|
|06|作品別の完成判定|projectReadiness.ts / PortfolioDashboard.tsx|追加：全登録版の品質条件・不足理由の表示、正式受入とは別|
|07|作品別の開発履歴タイムライン|projectTimeline.ts / PortfolioDashboard.tsx|追加：IDで帰属する試験・不具合・設計・計画等、分類検索・JSON出力|
|08|作品ごとの開発計画テンプレート|PlanTemplates.tsx / planning.ts|コード候補|
|09|複数作品の進捗比較|PortfolioDashboard.tsx|コード候補：6作品まで|
|10|作品別の開発報告書出力|portfolio.ts|コード候補|
|11|リポジトリ情報の読み取り強化|operations.ts / githubSnapshot.ts|コード候補：公開GET|
|12|最新コミット情報の取得|githubSnapshot.ts|コード候補：先頭10件|
|13|ブランチ一覧取得|githubSnapshot.ts|コード候補：先頭10件|
|14|Pull Request管理・参照|GitHubSnapshots.tsx|部分：参照のみ|
|15|CI実行状況の取得|githubSnapshot.ts|コード候補|
|16|CI合格・不合格履歴の管理|GitHubSnapshots.tsx|部分：取得スナップショット|
|17|GitHub Pages公開情報の参照|githubSnapshot.ts|部分：API権限依存|
|18|開発バージョンとコミットの紐付け|GitHubSnapshots.tsx|コード候補：証拠URL|
|19|GitHub取得情報の端末内保存|githubSnapshot.ts / GitHubSnapshots.tsx|コード候補：10件・競合拒否|
|20|外部通信エラー・API制限への対応|githubSnapshot.ts|部分：エラー表示・上限・タイムアウト|
|21|ガントチャートの日程操作強化|PlanningPanels.tsx / planning.ts|追加：行内日付編集・履歴保持、CI未確定|
|22|クリティカルパスの複数経路分析|planning.ts|コード候補：件数上限100万・表示20|
|23|マイルストーンの詳細一括編集|planning.ts / PlanningPanels.tsx|追加：関連版の割当・解除、仕様追記、CI未確定|
|24|開発計画テンプレートの分類管理|PlanTemplates.tsx|コード候補|
|25|予定工数と実績工数の比較|WorkDashboard.tsx / planning.ts|コード候補|
|26|工数超過理由の分類集計|WorkDashboard.tsx|部分：理由の完全一致集計|
|27|バージョン別完成条件の設定|release.ts / GovernanceRooms.tsx|コード候補：追加必須条件|
|28|開発予定のカレンダー表示|ScheduleCalendar.tsx|コード候補|
|29|期限超過の優先対応キュー|scheduleQueue.ts / ScheduleCalendar.tsx|追加：優先度・期限順、予定種別、ページ分割・JSON出力|
|30|期間別の開発実績レポート|WorkDashboard.tsx|部分：予定日基準のJSON|
|31|開発司令室の個別レイアウト刷新|App.tsx / CommandWidgets.tsx|部分：全面刷新未受入|
|32|プロジェクトカードの高品質化|style.css / App.tsx|部分：デザイン受入未確認|
|33|公式仕様台帳の閲覧性改善|App.tsx / SpecificationCoverage.tsx|コード候補|
|34|会議・投票画面の操作性改善|RoomContext.tsx / MeetingRoom.tsx|部分：既存機能・概要改善|
|35|開発進捗画面の視覚的改善|ScheduleCalendar.tsx / style.css|部分：全操作未受入|
|36|品質保証画面の情報整理|ReleaseRooms.tsx / qualityQueue.ts|追加：任意省描画・状態/重大度/検索・全件品質条件維持、CI未確定|
|37|全16管理室の個別レイアウト精査|RoomContext.tsx / style.css|部分：個別概要・配色・導線|
|38|共通UIコンポーネントの統一|RoomContext.tsx / style.css|部分：全コンポーネント統一未完|
|39|スマホ専用ナビゲーション強化|App.tsx / style.css|コード候補：既存モバイル導線|
|40|ライト・ダークテーマの配色精査|style.css / browser/foundation.spec.ts|部分：概要カードのコントラスト試験|
|41|横断検索から会議詳細への直接遷移|WorkspaceTools.tsx / MeetingRoom.tsx|コード候補|
|42|実装タスク詳細への直接遷移|TaskRoom.tsx / WorkspaceTools.tsx|コード候補|
|43|バージョン詳細への直接遷移|ReleaseRooms.tsx / WorkspaceTools.tsx|コード候補|
|44|設計資料詳細への直接遷移|GovernanceRooms.tsx / WorkspaceTools.tsx|部分：資料単位|
|45|公式仕様一覧の省描画強化|App.tsx|コード候補：40件ページ|
|46|実装タスク一覧の描画負荷削減|TaskRoom.tsx|コード候補：状態別20件|
|47|変更履歴一覧の仮想スクロール|HistoryWindow.tsx / GovernanceRooms.tsx|追加分：検証待ち|
|48|統計集計処理の効率化|portfolio.ts / specCatalog.ts|部分：測定と最適化継続|
|49|不要な再描画の削減|NetworkGraph.tsx / App.tsx|部分：依存計算再利用等|
|50|20,000作品規模の性能比較試験|scripts/benchmark.ts|コード候補：新規2測定は検証待ち|
|51|バックアップ競合解決対象の拡張|model.ts / BackupDetail.tsx|部分：保護対象拡張、全競合未解決|
|52|世代間の詳細フィールド比較|model.ts / BackupDetail.tsx|追加：選択記録の入れ子差分、ID照合・変更前後・JSON出力、100差分上限|
|53|破損データの検査分類強化|model.ts / BackupDetail.tsx|コード候補|
|54|非破壊復元候補の生成強化|model.ts / BackupDetail.tsx|コード候補：現在記録保持|
|55|保存容量上限の耐久検証|tests/browser/foundation.spec.ts|追加：20MiB超過拒否・容量不足の模擬試験、実機容量未確認|
|56|複数タブの同時保存検証|tests/browser/foundation.spec.ts|部分：確定データ・世代、全ストア未網羅|
|57|保存失敗時の復旧導線改善|App.tsx / model.ts / BackupDetail.tsx|追加：未保存候補のJSON退避、容量・権限・競合を分類、CI未確定|
|58|削除済みデータの統合復元管理|BackupDetail.tsx / deletedRecords.ts|追加：5分類の個別確認復元・世代付き依存再登録・分類検索・JSON出力、CI未確定|
|59|バックアップと端末設定の一括管理|WorkspaceBundle.tsx|部分：個別確認復元、全ストア原子的処理なし|
|60|外部取得データの安全性検証|githubSnapshot.ts|部分：形式・URL検査、第三者監査未実施|
|61|正式仕様2,950件の実装状態照合|specCatalog.ts / SpecificationCoverage.tsx|部分：端末記録照合、個別実装未確認|
|62|未実装仕様の自動抽出|specCatalog.ts|部分：未紐付け・要確認候補、未実装と断定不可|
|63|初期100項目の個別試験拡充|audit.ts / tests/model.test.ts|部分：個別受入未完|
|64|採用仕様と実装証拠の紐付け強化|specCatalog.ts / meeting.ts|コード候補|
|65|仕様別の不具合管理|specCatalog.ts / release.ts / ReleaseRooms.tsx / App.tsx|追加：直接指定・テスト経由・未解決集計、CI未確定|
|66|次期開発候補の自動整理|specificationWorkPacket|コード候補|
|67|ChatGPT向け開発指示文の生成|PortfolioDashboard.tsx / SpecificationCoverage.tsx|コード候補：確認コピー用|
|68|AIチームへの担当割り当て文生成|OperationsRooms.tsx|コード候補：自動実行なし|
|69|公式開発会議の採用内容引き継ぎ|MeetingRoom.tsx / meeting.ts|コード候補：タスク紐付け|
|70|未完了項目の優先順位付け支援|specCatalog.ts|コード候補|
|71|第38弾のPages公開成功確認|Actions run 52039537623|公開成功確認済|
|72|全16管理室の操作試験追加|tests/browser/foundation.spec.ts|部分：概要・ナビゲーション、全操作未網羅|
|73|スマホ画面の回帰試験|tests/browser/foundation.spec.ts|コード候補：実機別|
|74|アクセシビリティ自動検査強化|App.tsx / tests/browser/foundation.spec.ts|追加：スキップリンクと全16室の可視入力欄の名前検査、包括監査未実施|
|75|大容量データの保存復元試験|tests/browser/foundation.spec.ts|部分：合成データ20,000作品|
|76|既存機能の全回帰試験|CI #181・#185・#187|進行中：最新SHAの結果必須|
|77|依存関係の脆弱性監査|CI / Pages workflow|進行中：最新SHAの結果必須|
|78|性能測定の継続比較|scripts/benchmark.ts|進行中：新規測定追加|
|79|完成判定資料の更新|docs/ROUND39_TRACEABILITY.md|部分：候補と未確認を分離|
|80|全試験合格後のmain統合・Pages更新|PR #5 / Pages|進行中：合格SHA限定|

## 判定方針
- CIは対象SHAの回帰試験。正式仕様の個別受入と区別する。
- 追加ブランチはPR #5を前提とする。合格済みの本番版を維持し、最新SHAの全試験合格前に公開しない。
- 残優先：実機・包括アクセシビリティ、個別画面全面刷新、日程直接操作、全種復元競合と容量耐久、仕様別不具合台帳、個別受入。

## 追補：PR #5確定
CI #187（52083803132）は182単体＋182ブラウザ＝364/364合格、依存監査0。本番ビルド成功。main 統合コミット 355c69c61d51ddd7757c25b1a91f9a40f821305c。Pagesはmain再検証・デプロイの別確認が必要。継続分のCIは別途。80項目の正式受入完了は未判定。

## 追補：PR #6と追加開発
PR #5 Pages 52084787024 は364/364合格、2026-12-27 18:06 JST公開成功。PR #6 CI #188 (52084822983) は366/366合格、監査0、main統合 28251e8e9eec297f84be819abb14b2d2a26e4ba8。公開CIは別途確認。行内ガント日付編集、仕様別不具合台帳、未解決不具合の優先候補化を追加。全80項目の正式受入完了ではない。

## 追補：PR #6公開・PR #7回帰修正・保存保全
PR #6 Pages 52096566424 は366/366合格、2026-12-27 19:52 JST公開成功、依存監査0。PR #7 CI #189 (52097004768) は184/184単体、184/186ブラウザ、計368/370。既存目標日とガント目標日の曖昧な入力名を解消し、ガント終了予定日へ変更。旧回帰試験維持。修正SHAのCI結果は未確定。別ブランチに保存失敗時のメモリ内候補の退避、容量不足模擬試験、20MiB超過拒否、可視入力欄名とキーボード導線の検査を追加。実機容量・包括的アクセシビリティ・個別受入の完了は未判定。

## 追補：CI #191・#192と継続開発
CI #191 (52097904501) 370/370合格、CI #192 (52098023821) 377/377合格、依存監査0。PR #7 main統合 140f744f0e03620fc76846f2d8126cc59e6d70f2。PR #8の重複修正競合を解消し、合格時の5ファイルを同一blobで再配置した新SHA ddfb0c22671c01e7f93146398a25e21c24668ece はCI #193再検証中。追加分：依存関係の世代管理と再登録、関連版・仕様の原子的な一括編集。正式受入は未判定。

## 追補：PR #7公開、PR #8・#9統合、参考完成条件と期限管理
PR #7 Pages 52170249408：370/370合格、2026-12-28 06:05 JST公開成功、監査0。CI #193 (52170450767) 377/377合格、PR #8 main 152ed56519b450b594040a9b0bf34364280b2b4b。CI #194 (52170783742) 379/379合格、PR #9 main be9fde8c515601bbf1e08fa7269a51edc4ea766c。監査0。両main公開CIの結果は別途確認。追加分：全登録版の参考品質条件、理由付き完成判定・報告書、期限超過キューの優先度・種別・出力。新規CI未確定。正式受入・実機検証・全面UI刷新は未完了。

## 追補：PR #8・#9公開、PR #10統合、記録詳細化
PR #8 Pages 52173161289 377/377合格、2026-12-28 06:30 JST公開成功。PR #9 Pages 52173183316 379/379合格、06:38 JST公開成功。CI #195 52173524318 は383/383合格（189単体・194ブラウザ）、監査0、PR #10 main ebeaeec384eb4b47cefd2ce08bfd82e21b3b809f。公開CIは別途確認。追加分：入れ子差分の変更前後、検索・ページ分割・個別JSON出力、作品別日時付き履歴の拡張と省描画。CI結果未確定。元の保存記録は変更しない。正式受入・実機・包括アクセシビリティ・全室全面刷新は未完了。

## 追補：PR #10公開、PR #11統合、削除復元と品質一覧
PR #10 Pages 52204790614：383/383合格、2026-12-28 10:55 JST公開成功、監査0。CI #196 52205188777：387/387合格（191単体・196ブラウザ）、監査0。PR #11 main 3df3c8b37096454c123c19d509168ae632898dbd。公開CIは別途確認。追加分：削除済み5分類の横断確認・個別復元・依存再登録、品質一覧の任意20件描画・検索・最新状態/重大度フィルター。手動申告・全件品質ゲートは既存方式維持。未登録のカード入力は表示切替で失われる可能性があるため明示。正式受入・実機検証・包括アクセシビリティ・全室全面刷新は未完了。


## 追補：PR #12統合と工数・期間集計の拡張
CI #218 (52733283416) 193単体＋202ブラウザ＝395/395合格、依存監査ゲート合格。PR #12 main統合 de4bf775d9ef3171cdb101c47d2b40f3cb1b4803。Pagesデプロイ #23成功、公開CI #22は別途確認。第39弾26・30：理由の表記ゆれ統合を選択可能（完全一致を既定維持、元の表記を保持）、目標日・実績開始日・実績終了日を選択し欠損日数を明示、JSON出力へ条件を反映。集計は自己申告記録に限定し原因推定・実績未入力の日付補完は行わない。追加試験のCIは未確定。正式受入・実機容量・包括アクセシビリティ・全面UI刷新は未完了。


## 追補：PR #12公開・CI観測履歴の拡張
CI #218 395/395合格。PR #12 main de4bf775d9ef3171cdb101c47d2b40f3cb1b4803、Pages公開CI #22 (52741591440)・デプロイ #23 (52741589410) 成功確認。第39弾16・19：保存済みCI観測をリポジトリ・実行IDで集約し、最新観測の結果で絞込、旧観測を保持、同時刻競合を明示、個別取得記録と絞込結果をJSON出力。既存保存形式・上限・非破壊方式を維持。未取得の履歴やGitHub最新状態は保証しない。追加CI未確定。正式受入は未判定。


## 追補：統合順序と個別取得記録整理
CI #219はブラウザ環境準備中に中断し再実行。CI #220 (52741860611) 395/395、#221 (52742569583) 397/397、#222 (52743175141) 398/398合格、依存監査0。いずれも各時点のSHAの証拠。PR #25へ#23、#26へ#25を順次取り込み、両追補と単体・ブラウザ試験を保持した統合SHAを再検証する。第39弾19：個別の取得記録を明示確認後に削除可能とし、選択内容と最新保存値の不一致・破損時は拒否。他の記録・保存上限・既存データ形式を保持。全80項目正式受入は未判定。
