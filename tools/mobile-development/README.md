# スマホ中心の開発用ツールキット

本番アプリの依存関係から独立した検証環境。既存のゲームや公開ページは変更しない。

| 技術 | 役割 | 導入状態 |
|---|---|---|
| Three.js | 3D描画 | 検証用依存関係 |
| Babylon.js | 3D描画・物理演算基盤 | 検証用依存関係 |
| Phaser | 2Dゲーム | 検証用依存関係 |
| Howler.js | 音声 | 検証用依存関係 |
| GitHub Actions | 自動検証 | 専用ワークフロー |
| Playwright | モバイルWebKit検証 | 検証用依存関係（既存本体と分離） |
| Vitest | 単体テスト | 検証用依存関係 |
| Supabase | クラウドDB | SDKのみ。アカウント・認証・RLS設定が必要 |
| Sentry | エラー監視 | SDKのみ。DSN・プライバシー設定が必要 |
| OpenStreetMap | 地理データ | 帰属表示のサンプルのみ。データ取得なし |

## 検証手順

Node.js 24を想定。初回は npm install、npm test、npm run build、npx playwright install webkit、npm run test:browser の順で実施。
初回検証後、依存解決結果とロックファイルを確認して固定する。本番導入は別PRで行う。
SupabaseとSentryは初期化せず、外部送信・データベース作成・有料契約を行わない。
OSMはODbLおよび帰属表示・タイル利用方針に従い、必要な地域データを個別に取得する。https://www.openstreetmap.org/copyright

## 作品別の候補

- YOKOSUKA WALK: Three.js または Babylon.js、OSM、Playwright
- Our Blue Days: Howler.js、Phaser（必要な場合）、Playwright、Vitest
- MYTHOS ATLAS: Three.js（可視化のみ）、Vitest
- JARVIS DEVELOPMENT DESK: GitHub Actions、Playwright、Vitest
- Band History Archive: Vitest、必要に応じSupabase

3Dエンジンを同一画面に同時採用する必要はない。各作品の現行構成と重複・互換性を別途確認する。
モバイルWebKitエミュレーションは実機iPhone検証の代わりにはならない。

## CI検証証跡（次期改善）

CIはロックファイルが存在すれば npm ci を使用し、存在しなければ npm install で生成する。生成されたロックファイル、依存関係一覧、ブラウザレポートは Actions の成果物 mobile-toolkit-evidence に14日間保存する。ロックファイルをレビューしてコミットするまでは完全な再現性は未達とする。外部通信を遮断・記録するブラウザテストも追加し、Supabase・Sentryの実接続は引き続き保留する。
