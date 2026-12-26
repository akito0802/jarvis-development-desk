// Historical verified CI #36 only. No automatic acceptance or future-run success claims.
export const operationBaseline={sha:'b05bf41dff2f9d085d420616eba173cba7078c24',url:'https://github.com/akito0802/jarvis-development-desk/actions/runs/51944093346',unit:131,browser:104};
export const operationEvidence=[
  {
    "id": "home",
    "name": "開発司令室",
    "tests": [
      "project create, edit, search, reload persistence, archive, trash and restore",
      "dashboard separates historical CI from local originals and manual acceptance",
      "Q018-099 completion review export records historical CI and remaining priorities"
    ],
    "remaining": "実データ集計の全項目検証は未完了"
  },
  {
    "id": "projects",
    "name": "プロジェクト",
    "tests": [
      "project create, edit, search, reload persistence, archive, trash and restore",
      "project list paginates persisted data and filters across every page",
      "project edit cancellation and delete cancellation retain original record",
      "Q018-056 project detail reveals identity and safe external link",
      "Q018-034 navigation focus moves to main content and project tabs expose state",
      "Q018-064 incomplete new draft recovers after reload and only explicit save commits",
      "Q018-064 stale edit draft cannot replace changed source after reload"
    ],
    "remaining": "大量データ実機速度未測定"
  },
  {
    "id": "specs",
    "name": "公式仕様",
    "tests": [
      "official ledger preserves adopted counts and indicates untranscribed specifications",
      "genre original registration with user confirmation and read-only persistence",
      "meeting original registration and restore protection",
      "Q018-020 partial genre recovery stays separate and incomplete input is rejected",
      "Q003 conflicting candidate positions are visible without registering originals",
      "recovered 1330 originals are visible and bulk registration preserves local storage semantics",
      "all catalogue JSON rows and acceptance selector show recovered names before terminal registration"
    ],
    "remaining": "全原文収録済み・端末一括登録と不一致照合は利用者ごと"
  },
  {
    "id": "documents",
    "name": "設計資料",
    "tests": [
      "design room revision and approval history persists, release evidence and report export"
    ],
    "remaining": "本人認証なし"
  },
  {
    "id": "meeting",
    "name": "公式設定会議",
    "tests": [
      "official meeting creation, vote, adoption, revision, export and reload",
      "meeting batch template, nested number and safe specification exports"
    ],
    "remaining": "全分岐網羅未完了"
  },
  {
    "id": "versions",
    "name": "開発進捗",
    "tests": [
      "version roadmap and quality room preserve test and defect history"
    ],
    "remaining": "公開承認・自動公開なし"
  },
  {
    "id": "tasks",
    "name": "実装タスク",
    "tests": [
      "task board filters, version plan, evidence and template persistence"
    ],
    "remaining": "全依存関係組み合わせ未網羅"
  },
  {
    "id": "quality",
    "name": "品質保証",
    "tests": [
      "version roadmap and quality room preserve test and defect history",
      "design room revision and approval history persists, release evidence and report export",
      "quality evidence coverage detects mixed repositories in visible release gate"
    ],
    "remaining": "手動申告・外部自動検証との区別"
  },
  {
    "id": "integrations",
    "name": "外部連携",
    "tests": [
      "AI role registry and analysis with mocked read-only GitHub repository request"
    ],
    "remaining": "APIは模擬応答、実通信未保証"
  },
  {
    "id": "team",
    "name": "AIチーム",
    "tests": [
      "AI role registry and analysis with mocked read-only GitHub repository request"
    ],
    "remaining": "自律実行なし"
  },
  {
    "id": "special",
    "name": "専門管理",
    "tests": [
      "specialty game and academic template entries and shared asset references survive reload",
      "specialty entry editing preserves one record and rejects incomplete required fields"
    ],
    "remaining": "全80ジャンル実装前"
  },
  {
    "id": "analysis",
    "name": "分析・報告",
    "tests": [
      "AI role registry and analysis with mocked read-only GitHub repository request"
    ],
    "remaining": "全集計項目の境界未網羅"
  },
  {
    "id": "creative",
    "name": "制作連携",
    "tests": [
      "specialty game and academic template entries and shared asset references survive reload",
      "asset file round trip through actual browser storage and project backup"
    ],
    "remaining": "素材容量制限・同期なし"
  },
  {
    "id": "search",
    "name": "横断検索",
    "tests": [
      "workspace search and scoped backup export",
      "Q018-047 Q018-058 scope search and navigate with normalized text"
    ],
    "remaining": "実機速度未測定"
  },
  {
    "id": "audit",
    "name": "初期計画精査",
    "tests": [
      "audit status filters and report export preserve 100 item records",
      "audit exact commit filtering and export distinguish unrecorded results",
      "Q018-090 operation evidence export contains all 16 rooms and baseline SHA",
      "audit missing individual evidence filter retains full export"
    ],
    "remaining": "100項目の正式受入未完了"
  },
  {
    "id": "settings",
    "name": "保存・設定",
    "tests": [
      "download JSON, reject invalid import, confirm restore and retain data after reload",
      "stale second tab cannot overwrite newer committed project data",
      "Q018-069 Q018-079 rejected backup clears stale preview and cancel keeps existing project",
      "Q018-079 stale save conflict recovery explicitly discards only unsaved input",
      "Q018-066 Q018-082 Q018-085 real browser persists 20000 projects through import reload edit and export"
    ],
    "remaining": "全異常系・実機未検証"
  }
];
export function operationsMarkdown(){return ['# 全16管理室 操作証拠一覧','基準CI #36: '+operationBaseline.url,'対象SHA: '+operationBaseline.sha,'全235件合格。関連テストであり、全操作・受入合格ではない。',...operationEvidence.flatMap(r=>['## '+r.name,...r.tests.map(t=>'- '+t),'- 残課題：'+r.remaining])].join('\n')+'\n'}
