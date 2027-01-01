import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function open(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '＋ 新規プロジェクト', exact: true })).toBeEnabled();
}
async function create(page: Page, name: string) {
  await page.getByRole('button', { name: '＋ 新規プロジェクト', exact: true }).click();
  await page.getByLabel('名称（必須）').fill(name);
  await page.getByLabel('概要').fill('Automated QA fixture');
  await page.getByLabel('ジャンル（必須・読点で複数指定）').fill('ゲーム、音楽');
  await page.getByRole('button', { name: '保存する', exact: true }).click();
}
async function confirm(page: Page) {
  await page.getByRole('dialog').getByRole('button', { name: '確定', exact: true }).click();
}
async function settings(page: Page) {
  await page.locator('aside').getByRole('button', { name: /保存・設定/ }).click();
  await expect(page.getByRole('heading', { name: '保存・設定', exact: true })).toBeVisible();
}

test('project create, edit, search, reload persistence, archive, trash and restore', async ({page}) => {
  await open(page);
  await expect(page.locator('.metric').filter({ hasText: '登録作品' }).getByText('0', { exact: true })).toBeVisible();
  await create(page, 'QA Project');
  await expect(page.getByText('プロジェクトを保存しました', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'QA Project', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '編集', exact: true }).click();
  await page.getByLabel('名称（必須）').fill('QA Edited');
  await page.getByRole('button', { name: '保存する', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'QA Edited', exact: true })).toBeVisible();
  await page.getByLabel('プロジェクト検索').fill('not present');
  await expect(page.getByText('該当するプロジェクトはありません。')).toBeVisible();
  await page.getByLabel('プロジェクト検索').fill('');
  await page.getByLabel('ジャンルで絞り込み').selectOption('音楽');
  await expect(page.getByRole('heading', { name: 'QA Edited', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '＋ 新規プロジェクト', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: '一覧を見る' }).click();
  await expect(page.getByRole('heading', { name: 'QA Edited', exact: true })).toBeVisible();
  await page.locator('.project').getByRole('button', { name: 'アーカイブ', exact: true }).click();
  await confirm(page);
  await expect(page.getByText('アーカイブしました', { exact: true })).toBeVisible();
  await page.locator('.tabs').getByRole('button', { name: 'アーカイブ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'QA Edited', exact: true })).toBeVisible();
  await page.locator('.project').getByRole('button', { name: '削除', exact: true }).click();
  await confirm(page);
  await expect(page.getByText('ゴミ箱へ移動しました', { exact: true })).toBeVisible();
  await page.locator('.tabs').getByRole('button', { name: 'ゴミ箱', exact: true }).click();
  await page.locator('.project').getByRole('button', { name: '復元', exact: true }).click();
  await confirm(page);
  await expect(page.getByText('復元しました', { exact: true })).toBeVisible();
  await page.locator('.tabs').getByRole('button', { name: 'アーカイブ', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'QA Edited', exact: true })).toBeVisible();
});

test('download JSON, reject invalid import, confirm restore and retain data after reload', async ({page}) => {
  await open(page);
  await create(page, 'Backup QA');
  await expect(page.getByText('プロジェクトを保存しました', { exact: true })).toBeVisible();
  await settings(page);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSONバックアップ出力' }).click();
  const download = await downloadPromise;
  const path = await download.path();
  if (!path) throw new Error('Backup download unavailable');
  const bytes = await readFile(path);
  expect(JSON.parse(bytes.toString()).projects[0].name).toBe('Backup QA');
  const picker = page.getByLabel('JSONファイル選択', { exact: true });
  await picker.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"schema":2}') });
  await expect(page.getByRole('alert')).toContainText('取り込み拒否');
  const empty = Buffer.from(JSON.stringify({schema:1,projects:[],history:[]}));
  await picker.setInputFiles({ name: 'empty.json', mimeType: 'application/json', buffer: empty });
  await page.getByRole('button', { name: '復元する', exact: true }).click();
  await confirm(page);
  await expect(page.getByText('バックアップを復元しました', { exact: true })).toBeVisible();
  await expect(page.getByText(/登録 0 件/)).toBeVisible();
  await picker.setInputFiles({ name: 'saved.json', mimeType: 'application/json', buffer: bytes });
  await page.getByRole('button', { name: '復元する', exact: true }).click();
  await confirm(page);
  await expect(page.getByText(/登録 1 件/)).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: '＋ 新規プロジェクト', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: '一覧を見る' }).click();
  await expect(page.getByRole('heading', { name: 'Backup QA', exact: true })).toBeVisible();
});

test('official ledger preserves adopted counts and indicates untranscribed specifications', async ({page}) => {
  await open(page);
  await page.getByRole('button', { name: '仕様台帳を確認' }).click();
  await expect(page.locator('.spec-row')).toHaveCount(100);
  await page.getByLabel('議題選択').selectOption('Q017');
  await expect(page.locator('.spec-row')).toHaveCount(120);
  await page.getByLabel('議題選択').selectOption('Q016');
  await expect(page.locator('.spec-row')).toHaveCount(320);
  await expect(page.locator('.spec-row').first()).toContainText('統一されたJARVISデザインコンセプト');
  await page.getByLabel('議題選択').selectOption('Q011');
  await expect(page.locator('.spec-row').first()).toContainText('原文未転記');
  await page.getByLabel('議題選択').selectOption('Q016');
  await page.getByLabel('仕様検索').fill('Q016-320');
  await expect(page.locator('.spec-row')).toHaveCount(1);
  await expect(page.locator('.spec-row')).toContainText('未紐付け・未評価');
});

test('mobile navigation, narrow viewport layout, theme and generated icons', async ({page, request}) => {
  await page.setViewportSize({width:390,height:844});
  await open(page);
  await expect(page.locator('nav.bottom')).toBeVisible();
  await page.locator('nav.bottom').getByRole('button', {name:/プロジェクト/}).click();
  await expect(page.getByRole('heading', {name:'プロジェクト管理室'})).toBeVisible();
  await page.getByRole('button', {name:'＋ 新規登録',exact:true}).click();
  await page.getByLabel('名称（必須）').fill('Mobile QA');
  await page.getByLabel('ジャンル（必須・読点で複数指定）').fill('Web');
  await page.getByRole('button', {name:'保存する',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Mobile QA'})).toBeVisible();
  await page.getByRole('button',{name:'テーマ切替',exact:true}).click();
  await expect(page.locator('.app')).toHaveClass('app light');
  await page.reload();
  await expect(page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true})).toBeEnabled();
  await expect(page.locator('.app')).toHaveClass('app light');
  for (const width of [390,320]) {
    await page.setViewportSize({width,height:844});
    const sizes = await page.evaluate(() => ({doc:document.documentElement.scrollWidth, view:innerWidth}));
    expect(sizes.doc).toBeLessThanOrEqual(sizes.view);
  }
  for (const size of [192,512]) {
    const response=await request.get('/icon-'+size+'.png');
    expect(response.ok()).toBeTruthy();
    const png=await response.body();
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
  }
});

test('stale second tab cannot overwrite newer committed project data', async ({page,context}) => {
  await open(page);
  const other=await context.newPage();
  await open(other);
  await create(page,'First writer');
  await expect(page.getByText('プロジェクトを保存しました',{exact:true})).toBeVisible();
  await create(other,'Stale writer');
  await expect(other.getByRole('alert')).toContainText('別のタブでデータが更新されました');
  await other.reload();
  await expect(other.getByRole('button',{name:'＋ 新規プロジェクト',exact:true})).toBeEnabled();
  await other.getByRole('button',{name:'一覧を見る'}).click();
  await expect(other.getByRole('heading',{name:'First writer',exact:true})).toBeVisible();
  await expect(other.getByRole('heading',{name:'Stale writer',exact:true})).toHaveCount(0);
});

test('existing repository preview, selected import, duplicate detection and reload',async ({page})=>{
 await open(page);await page.getByRole('button',{name:'一覧を見る'}).click();
 await page.getByText('既存プロジェクトの一括登録',{exact:true}).click();
 await page.getByLabel('リポジトリURL一覧').fill('Existing QA\thttps://github.com/example/repo\nhttps://github.com/EXAMPLE/REPO.git\nhttps://evil.example/repo');
 await page.getByRole('button',{name:'登録候補を確認'}).click();
 await expect(page.getByText('1件選択 / 3件（無効・重複 2件）')).toBeVisible();
 await page.getByLabel('登録ジャンル（必須・読点区切り）').fill('ゲーム');
 await page.getByLabel('登録開発状態').selectOption('開発中');
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'選択した候補を登録'}).click();
 await expect(page.getByRole('heading',{name:'Existing QA'})).toBeVisible();
 await page.reload();await page.getByRole('button',{name:'一覧を見る'}).click();await expect(page.getByRole('heading',{name:'Existing QA'})).toBeVisible();
});
test('genre original registration with user confirmation and read-only persistence',async ({page})=>{
 await open(page);await page.getByRole('button',{name:'仕様台帳を確認'}).click();
 await page.getByLabel('議題選択').selectOption('Q003');
 await page.getByText('Q003の正式採用原文を登録（0/80）',{exact:true}).click();
 const text=Array.from({length:80},(_,i)=>String(i+1).padStart(3,'0')+'：QA genre '+i).join('\n');
 await page.getByLabel('番号付き80ジャンル原文').fill(text);
 await page.getByRole('button',{name:'原文形式を確認'}).click();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'正式原文として登録'}).click();
 await expect(page.getByText('ユーザー確認済み：80/80件。上書き不可。JSONバックアップに含まれます。')).toBeVisible();
 await page.reload();await open(page);await page.getByRole('button',{name:'仕様台帳を確認'}).click();await page.getByLabel('議題選択').selectOption('Q003');
 await expect(page.locator('.spec-row').last()).toContainText('QA genre 79');
});
test('keyboard skip link and native dialog escape restores focus without deletion',async ({page})=>{
 await open(page);await page.keyboard.press('Tab');await expect(page.getByRole('link',{name:'メインコンテンツへ移動'})).toBeFocused();
 await create(page,'Keyboard QA');await expect(page.getByRole('heading',{name:'Keyboard QA'})).toBeVisible();
 const del=page.locator('.project').getByRole('button',{name:'削除',exact:true});await del.click();await expect(page.getByRole('dialog')).toBeVisible();
 await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);await expect(del).toBeFocused();await expect(page.getByRole('heading',{name:'Keyboard QA'})).toBeVisible();
});

test('meeting original registration and restore protection',async ({page})=>{
 await open(page);await page.getByRole('button',{name:'仕様台帳を確認'}).click();await page.getByLabel('議題選択').selectOption('Q004');
 await page.getByText('Q004 正式原文を登録（0/120）',{exact:true}).click();
 await page.getByLabel('番号付き会議原文').fill(Array.from({length:120},(_,i)=>String(i+1).padStart(3,'0')+'：QA original '+i).join('\n'));
 await page.getByRole('button',{name:'会議原文を確認'}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'会議原文を確定登録'}).click();
 await expect(page.locator('.spec-row').last()).toContainText('QA original 119');
 await settings(page);await page.getByLabel('JSONファイル選択',{exact:true}).setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:1,projects:[],history:[]}))});
 await page.getByRole('button',{name:'復元する',exact:true}).click();await confirm(page);await expect(page.getByText('バックアップを復元しました',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'直前の復元前データを確認'}).click();await expect(page.getByRole('heading',{name:'復元プレビュー'})).toBeVisible();
 await page.locator('aside').getByRole('button',{name:/公式仕様/}).click();await page.getByLabel('議題選択').selectOption('Q004');await expect(page.locator('.spec-row').last()).toContainText('QA original 119');
});

test('official meeting creation, vote, adoption, revision, export and reload',async ({page})=>{
 await open(page);await create(page,'Council QA');await expect(page.getByRole('heading',{name:'Council QA',exact:true})).toBeVisible();
 await page.locator('aside').getByRole('button',{name:/公式設定会議/}).click();
 await page.getByLabel('会議名',{exact:true}).fill('QA Council');await page.getByLabel('対象プロジェクト').selectOption({label:'Council QA'});
 await page.getByRole('button',{name:'会議を作成',exact:true}).click();await expect(page.getByText('会議を作成しました',{exact:true})).toBeVisible();
 await page.getByLabel('会議を選択').selectOption({label:'QA Council / Council QA'});
 await page.getByLabel('議題名',{exact:true}).fill('QA Topic');await page.getByLabel('選択肢 1 名称').fill('Alpha');await page.getByLabel('選択肢 2 名称').fill('Beta');await page.getByRole('button',{name:'議題を保存'}).click();
 await page.getByRole('radio',{name:/Alpha/}).check();await page.getByRole('button',{name:'投票を保存',exact:true}).click();
 await expect(page.getByText('投票を保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'正式採用する'}).click();
 await expect(page.getByRole('heading',{name:'正式採用 第1版'})).toBeVisible();await page.getByText('再審議を開始',{exact:true}).click();await page.getByLabel('再審議理由（必須）').fill('QA reason');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'再審議する'}).click();
 await page.getByRole('radio',{name:/Beta/}).check();await page.getByRole('button',{name:'投票を保存',exact:true}).click();await expect(page.getByText('投票を保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'正式採用する'}).click();await expect(page.getByRole('heading',{name:'正式採用 第2版'})).toBeVisible();
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'公式仕様書（Markdown）を出力'}).click();const dl=await downloadPromise;const path=await dl.path();expect(path).toBeTruthy();const txt=await readFile(path!,'utf8');expect(txt).toContain('正式採用 第2版');expect(txt).toContain('QA reason');
 await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:/公式設定会議/}).click();await page.getByLabel('会議を選択').selectOption({label:'QA Council / Council QA'});await expect(page.getByRole('heading',{name:'正式採用 第2版'})).toBeVisible();
});

test('meeting batch template, nested number and safe specification exports',async ({page})=>{await open(page);await create(page,'Batch QA');await expect(page.getByRole('heading',{name:'Batch QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/公式設定会議/}).click();await page.getByLabel('会議名',{exact:true}).fill('Batch Council');await page.getByLabel('対象プロジェクト').selectOption({label:'Batch QA'});await page.getByRole('button',{name:'会議を作成',exact:true}).click();await expect(page.getByText('会議を作成しました',{exact:true})).toBeVisible();await page.getByLabel('会議を選択').selectOption({label:'Batch Council / Batch QA'});await page.getByRole('button',{name:'基本会議テンプレートを読み込む'}).click();await page.getByRole('button',{name:'一括登録を確認'}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'議題を一括登録',exact:true}).click();await expect(page.getByRole('heading',{name:'Q001 開発方式'})).toBeVisible();await page.getByLabel('親議題（任意）').selectOption({label:'Q001 開発方式'});await page.getByRole('button',{name:'基本会議テンプレートを読み込む'}).click();await page.getByRole('button',{name:'一括登録を確認'}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'議題を一括登録',exact:true}).click();await expect(page.getByRole('heading',{name:'Q001.01 開発方式'})).toBeVisible();const first=page.locator('.topic-card').first();await first.getByRole('radio',{name:/段階的拡張/}).check();await first.getByRole('button',{name:'投票を保存',exact:true}).click();await expect(page.getByText('投票を保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await first.getByRole('button',{name:'正式採用する'}).click();await first.getByLabel('実装タスク名').fill('Implement QA');await first.getByRole('button',{name:'実装タスクを登録'}).click();await expect(first.getByLabel('タスク状態 Implement QA')).toBeVisible();await page.getByRole('button',{name:'ChatGPT用採用文を生成'}).click();await expect(page.getByLabel('採用メッセージ（コピーして利用）')).toHaveValue(/正式採用：段階的拡張/);for(const format of ['HTML','JSON']){const p=page.waitForEvent('download');await page.getByRole('button',{name:format+'出力',exact:true}).click();const dl=await p;expect(dl.suggestedFilename()).toMatch(new RegExp('\\.'+format.toLowerCase()+'$'));}});

test('task board filters, version plan, evidence and template persistence',async ({page})=>{await open(page);await create(page,'Task QA');await expect(page.getByRole('heading',{name:'Task QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/公式設定会議/}).click();await page.getByLabel('会議名',{exact:true}).fill('Task Council');await page.getByLabel('対象プロジェクト').selectOption({label:'Task QA'});await page.getByRole('button',{name:'会議を作成',exact:true}).click();await expect(page.getByText('会議を作成しました',{exact:true})).toBeVisible();await page.getByLabel('会議を選択').selectOption({label:'Task Council / Task QA'});await page.getByRole('button',{name:'基本会議テンプレートを読み込む'}).click();await page.getByRole('button',{name:'一括登録を確認'}).click();await page.getByLabel('テンプレート名').fill('Saved QA');await page.getByRole('button',{name:'テンプレートを保存',exact:true}).click();await expect(page.getByText('テンプレートを保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'議題を一括登録',exact:true}).click();const card=page.locator('.topic-card').first();await card.getByRole('radio',{name:/段階的拡張/}).check();await card.getByRole('button',{name:'投票を保存',exact:true}).click();await expect(page.getByText('投票を保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await card.getByRole('button',{name:'正式採用する'}).click();await card.getByLabel('実装タスク名').fill('Build QA');await card.getByRole('button',{name:'実装タスクを登録'}).click();await expect(card.getByLabel('タスク状態 Build QA')).toBeVisible();await page.locator('aside').getByRole('button',{name:/実装タスク/}).click();await expect(page.getByRole('heading',{name:'実装タスク管理室'})).toBeVisible();await page.getByLabel('タスク検索').fill('Build QA');const task=page.locator('.task-card');await expect(task).toHaveCount(1);await task.getByText('対象バージョン・優先度・依存関係',{exact:true}).click();await task.getByLabel('対象バージョン',{exact:true}).fill('v0.1.0');await task.getByLabel('タスク優先度').selectOption('S');await task.getByRole('button',{name:'タスク計画を保存'}).click();await expect(page.getByText('タスク計画を保存しました',{exact:true})).toBeVisible();await task.getByText('証拠・テスト結果（0件）',{exact:true}).click();await task.getByRole('combobox',{name:'証拠分類',exact:true}).selectOption('test');await expect(task.getByRole('combobox',{name:'証拠分類',exact:true})).toHaveValue('test');await expect(task.getByRole('combobox',{name:'テスト結果',exact:true})).toBeVisible();await task.getByRole('combobox',{name:'テスト結果',exact:true}).selectOption('fail');await task.getByLabel('証拠URL').fill('https://example.org/ci/1');await task.getByLabel('証拠説明').fill('QA failure');await task.getByRole('button',{name:'証拠を登録'}).click();await expect(page.getByText('証拠を登録しました',{exact:true})).toBeVisible();await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:/実装タスク/}).click();await page.getByLabel('バージョンで絞る').selectOption('v0.1.0');await expect(page.getByRole('heading',{name:'Build QA'})).toBeVisible();await page.locator('.task-card').getByText('証拠・テスト結果（1件）',{exact:true}).click();await expect(page.getByText(/不合格申告/)).toBeVisible();await page.locator('aside').getByRole('button',{name:/公式設定会議/}).click();await page.getByLabel('会議を選択').selectOption({label:'Task Council / Task QA'});await expect(page.getByLabel('保存済みテンプレート').locator('option').filter({hasText:'Saved QA'})).toHaveCount(1);});

test('version roadmap and quality room preserve test and defect history',async ({page})=>{await open(page);await create(page,'Release QA');await expect(page.getByRole('heading',{name:'Release QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/開発進捗/}).click();await expect(page.getByRole('heading',{name:'バージョン管理室'})).toBeVisible();await page.getByLabel('対象作品',{exact:true}).selectOption({label:'Release QA'});await page.getByLabel('バージョン名',{exact:true}).fill('v0.1.0');await page.getByRole('button',{name:'バージョンを登録',exact:true}).click();await expect(page.getByText('バージョンを登録しました',{exact:true})).toBeVisible();await page.getByLabel('管理バージョン',{exact:true}).selectOption({label:'Release QA / v0.1.0'});await page.getByLabel('開発工程',{exact:true}).selectOption('検証');await page.getByRole('button',{name:'工程を保存',exact:true}).click();await expect(page.getByText('工程を保存しました',{exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/品質保証/}).click();await page.getByLabel('管理バージョン',{exact:true}).selectOption({label:'Release QA / v0.1.0'});await page.getByLabel('テスト名称').fill('QA case');await page.getByLabel('期待結果').fill('Expected');await page.getByRole('button',{name:'テストケースを登録',exact:true}).click();const c=page.locator('.qa-case');await c.getByLabel('試験結果',{exact:true}).selectOption('fail');await c.getByLabel('試験記録').fill('Failure');await c.getByRole('button',{name:'試験結果を登録',exact:true}).click();await expect(c.getByText(/最新：不合格申告/)).toBeVisible();await page.getByLabel('不具合名称').fill('QA bug');await page.getByLabel('関連テスト',{exact:true}).selectOption({label:'QA case'});await page.getByLabel('不具合の関連正式仕様ID（任意）').fill('Q018-064');await page.getByLabel('不具合の詳細').fill('Report');await page.getByRole('button',{name:'不具合を登録',exact:true}).click();const b=page.locator('.qa-bug');await b.getByLabel('修正・再検証記録').fill('Fixing');await b.getByRole('button',{name:'不具合履歴を追加',exact:true}).click();await expect(b.getByText(/主要 \/ 修正中/)).toBeVisible();await page.reload();await open(page);await page.getByRole('button',{name:'品質保証室へ',exact:true}).click();await page.getByLabel('管理バージョン',{exact:true}).selectOption({label:'Release QA / v0.1.0'});await expect(page.locator('.qa-case').getByText(/最新：不合格申告/)).toBeVisible();await expect(page.locator('.qa-bug').getByText(/主要 \/ 修正中/)).toBeVisible();await expect(page.locator('.qa-bug')).toContainText('直接関連仕様：Q018-064');await page.locator('aside').getByRole('button',{name:'公式仕様',exact:true}).click();await page.getByLabel('議題選択').selectOption('Q018');await page.getByLabel('仕様検索').fill('Q018-064');await page.getByRole('button',{name:'Q018-064の詳細',exact:true}).click();const detail=page.locator('.spec-detail');await detail.getByText('仕様別不具合台帳（1件）',{exact:true}).click();await expect(detail.getByText('QA bug',{exact:true})).toBeVisible();await detail.getByRole('button',{name:'関連版の品質保証へ'}).click();await expect(page.locator('.qa-bug')).toContainText('QA bug');page.once('dialog',d=>d.accept());await page.getByRole('checkbox',{name:'品質一覧の省描画モード'}).check();await page.getByLabel('試験一覧の絞り込み').selectOption('pass');await expect(page.locator('.qa-case')).toHaveCount(0);await page.getByLabel('試験一覧の絞り込み').selectOption('fail');await expect(page.locator('.qa-case')).toHaveCount(1);await page.getByLabel('不具合重大度の絞り込み').selectOption('critical');await expect(page.locator('.qa-bug')).toHaveCount(0);await page.getByLabel('不具合重大度の絞り込み').selectOption('major');await expect(page.locator('.qa-bug')).toHaveCount(1);});

test('design room revision and approval history persists, release evidence and report export',async ({page})=>{await open(page);await create(page,'Governance QA');await expect(page.getByRole('heading',{name:'Governance QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/設計資料/}).click();await page.getByLabel('資料対象作品',{exact:true}).selectOption({label:'Governance QA'});await page.getByLabel('資料名',{exact:true}).fill('Design QA');await page.getByLabel('資料本文（Markdown・テキスト）').fill('First draft');await page.getByRole('button',{name:'資料を登録',exact:true}).click();await expect(page.getByText('資料を登録しました',{exact:true})).toBeVisible();await page.getByLabel('資料を選択',{exact:true}).selectOption({label:'Governance QA / Design QA'});await page.getByLabel('承認者名').fill('QA reviewer');await page.getByLabel('承認理由').fill('Reviewed');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'保存版を承認'}).click();await expect(page.getByText('資料承認を記録しました',{exact:true})).toBeVisible();await page.getByLabel('改訂本文').fill('Second draft');await page.getByLabel('資料改訂理由').fill('Change');await page.getByRole('button',{name:'改訂版を保存'}).click();await expect(page.getByText('資料を改訂しました',{exact:true})).toBeVisible();await page.getByText('第1版：Design QA / 承認記録あり',{exact:true}).click();await expect(page.getByText('First draft',{exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/開発進捗/}).click();await page.getByLabel('対象作品',{exact:true}).selectOption({label:'Governance QA'});await page.getByLabel('バージョン名',{exact:true}).fill('v0.2.0');await page.getByRole('button',{name:'バージョンを登録',exact:true}).click();await expect(page.getByText('バージョンを登録しました',{exact:true})).toBeVisible();await page.getByLabel('管理バージョン',{exact:true}).selectOption({label:'Governance QA / v0.2.0'});await expect(page.getByText('参考条件未充足',{exact:true})).toBeVisible();await page.getByLabel('GitHub証拠分類',{exact:true}).selectOption('ci');await page.getByLabel('GitHub証拠URL').fill('https://github.com/example/repo/actions/runs/1');await page.getByLabel('GitHub証拠説明').fill('Manual evidence');await page.getByRole('button',{name:'GitHub証拠を登録'}).click();await expect(page.getByText('GitHub証拠を登録しました',{exact:true})).toBeVisible();await page.getByLabel('変更内容').fill('QA change');await page.getByRole('button',{name:'変更履歴を登録'}).click();await expect(page.getByText('変更履歴を登録しました',{exact:true})).toBeVisible();const pending=page.waitForEvent('download');await page.getByRole('button',{name:'公式開発報告書出力'}).click();const dl=await pending;const path=await dl.path();expect(await readFile(path!,'utf8')).toContain('QA change');await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:/設計資料/}).click();await page.getByLabel('資料を選択',{exact:true}).selectOption({label:'Governance QA / Design QA'});await expect(page.getByText('第1版：Design QA / 承認記録あり',{exact:true})).toBeVisible();});

test('AI role registry and analysis with mocked read-only GitHub repository request',async ({page})=>{await open(page);await create(page,'Ops QA');await expect(page.getByRole('heading',{name:'Ops QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/AIチーム/}).click();await page.getByLabel('部門名').fill('QA Dept');await page.getByRole('button',{name:'部門を登録',exact:true}).click();await expect(page.getByText('部門を登録しました',{exact:true})).toBeVisible();await page.getByLabel('担当部門',{exact:true}).selectOption({label:'QA Dept'});await page.getByLabel('担当者名').fill('QA Agent');await page.getByLabel('役割',{exact:true}).fill('Reviewer');await page.getByRole('button',{name:'担当者を登録',exact:true}).click();await expect(page.getByText('担当者を登録しました',{exact:true})).toBeVisible();await page.getByLabel('ミッション対象作品',{exact:true}).selectOption({label:'Ops QA'});await page.getByLabel('ミッション担当者',{exact:true}).selectOption({label:'QA Agent'});await page.getByLabel('ミッション名').fill('QA Mission');await page.getByRole('button',{name:'ミッションを登録',exact:true}).click();await expect(page.getByRole('heading',{name:'QA Mission'})).toBeVisible();await page.getByLabel('ミッション状態',{exact:true}).selectOption('reported');await page.getByLabel('ミッション記録').fill('Manual report');await page.getByRole('button',{name:'ミッションを更新',exact:true}).click();await expect(page.getByText('ミッションを更新しました',{exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/分析・報告/}).click();await expect(page.getByRole('heading',{name:'総合開発分析室'})).toBeVisible();await expect(page.locator('.metric').filter({hasText:'ミッション'}).getByText('1',{exact:true})).toBeVisible();await page.route('https://api.github.com/repos/example/repo',route=>route.fulfill({json:{full_name:'example/repo',default_branch:'main',private:false},headers:{'access-control-allow-origin':'*'}}));await page.locator('aside').getByRole('button',{name:/外部連携/}).click();await page.getByLabel('参照するリポジトリURL').fill('https://github.com/example/repo');await page.getByRole('button',{name:'リポジトリ情報を取得'}).click();await expect(page.getByRole('heading',{name:'example/repo'})).toBeVisible();await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:/AIチーム/}).click();await expect(page.getByRole('heading',{name:'QA Mission'})).toBeVisible();});

test('specialty game and academic template entries and shared asset references survive reload',async ({page})=>{await open(page);await create(page,'Special QA');await expect(page.getByRole('heading',{name:'Special QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/専門管理/}).click();await page.getByLabel('専門管理対象作品',{exact:true}).selectOption({label:'Special QA'});await page.getByRole('button',{name:'ゲーム用テンプレートを登録',exact:true}).click();await expect(page.getByText('ゲーム用テンプレートを登録しました',{exact:true})).toBeVisible();await page.getByRole('button',{name:'学術用テンプレートを登録',exact:true}).click();await expect(page.getByText('学術用テンプレートを登録しました',{exact:true})).toBeVisible();await page.getByLabel('モジュールを選択',{exact:true}).selectOption({label:'キャラクター・イベント台帳 / Special QA'});await page.getByLabel('専門データ名称').fill('QA Character');await page.getByLabel('分類（必須）',{exact:true}).fill('Character');await page.getByLabel('設定・シナリオ（必須）').fill('QA setting');await page.getByRole('button',{name:'専門データを保存',exact:true}).click();await expect(page.getByRole('heading',{name:'QA Character'})).toBeVisible();await page.locator('aside').getByRole('button',{name:/制作連携/}).click();await page.getByLabel('素材作成元作品',{exact:true}).selectOption({label:'Special QA'});await page.getByLabel('素材名称').fill('QA Asset');await page.getByLabel('素材出典・作成者').fill('QA creator');await page.getByLabel('権利・利用条件').fill('Unknown');await page.getByRole('button',{name:'素材を登録',exact:true}).click();await expect(page.getByRole('heading',{name:'QA Asset'})).toBeVisible();await page.getByLabel('利用素材',{exact:true}).selectOption({label:'QA Asset'});await page.getByLabel('素材利用先作品',{exact:true}).selectOption({label:'Special QA'});await page.getByLabel('利用目的').fill('QA mockup');await page.getByRole('button',{name:'素材利用を登録',exact:true}).click();await expect(page.getByText('Special QA / QA mockup',{exact:true})).toBeVisible();await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:/制作連携/}).click();await expect(page.getByText('Special QA / QA mockup',{exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/専門管理/}).click();await page.getByLabel('モジュールを選択',{exact:true}).selectOption({label:'キャラクター・イベント台帳 / Special QA'});await expect(page.getByRole('heading',{name:'QA Character'})).toBeVisible();});

test('workspace search and scoped backup export',async ({page})=>{await open(page);await create(page,'Search QA');await expect(page.getByRole('heading',{name:'Search QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/横断検索/}).click();await page.getByLabel('横断検索キーワード').fill('Search QA');await expect(page.getByRole('heading',{name:'Search QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/保存・設定/}).click();await page.getByLabel('バックアップ対象作品',{exact:true}).selectOption({label:'Search QA'});const p=page.waitForEvent('download');await page.getByRole('button',{name:'作品バックアップ出力'}).click();const dl=await p;const path=await dl.path();const json=JSON.parse(await readFile(path!,'utf8'));expect(json.projects).toHaveLength(1);expect(json.projects[0].name).toBe('Search QA');await page.locator('aside').getByRole('button',{name:/初期計画精査/}).click();await expect(page.locator('.spec-row')).toHaveCount(100);});

test('all 16 workspace navigation buttons open real screens',async({page})=>{await open(page);const buttons=page.locator('aside button');await expect(buttons).toHaveCount(16);for(let i=0;i<16;i++){await buttons.nth(i).click();await expect(buttons.nth(i)).toHaveAttribute('aria-current','page');await expect(page.locator('main h1')).toBeVisible();await expect(page.locator('main')).not.toContainText('保存データを読み込み中');}await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'管理室メニュー'}).click();await expect(page.locator('aside')).toBeVisible();await page.locator('aside').getByRole('button',{name:/横断検索/}).click();await expect(page.getByRole('heading',{name:'全管理室横断検索'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();});
test('asset file round trip through actual browser storage and project backup',async({page})=>{await open(page);await create(page,'File QA');await expect(page.getByRole('heading',{name:'File QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/制作連携/}).click();await page.getByLabel('素材作成元作品',{exact:true}).selectOption({label:'File QA'});await page.getByLabel('素材名称').fill('File fixture');await page.getByLabel('素材出典・作成者').fill('QA');await page.getByLabel('権利・利用条件').fill('QA');await page.getByRole('button',{name:'素材を登録',exact:true}).click();await expect(page.getByRole('heading',{name:'File fixture'})).toBeVisible();page.once('dialog',d=>d.accept());await page.getByLabel('素材ファイル File fixture',{exact:true}).setInputFiles({name:'qa.bin',mimeType:'application/octet-stream',buffer:Buffer.from([1,2,3])});await expect(page.getByText('素材ファイルを登録しました',{exact:true})).toBeVisible();await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:/制作連携/}).click();const pending=page.waitForEvent('download');await page.getByRole('button',{name:'素材ファイルを保存'}).click();const dl=await pending;expect(await readFile((await dl.path())!)).toEqual(Buffer.from([1,2,3]));await settings(page);await page.getByLabel('バックアップ対象作品',{exact:true}).selectOption({label:'File QA'});const p=page.waitForEvent('download');await page.getByRole('button',{name:'作品バックアップ出力'}).click();const file=await p;const json=JSON.parse(await readFile((await file.path())!,'utf8'));expect(json.specialty.assets[0].file.base64).toBe('AQID');});

test('Q018-015 Q018-016 acceptance record from audit and cross-linked specification persists',async({page})=>{await open(page);await page.locator('aside').getByRole('button',{name:/初期計画精査/}).click();await page.getByText('初期100項目の受入試験記録',{exact:true}).click();await page.getByLabel('受入対象仕様',{exact:true}).selectOption('Q018-015');await page.getByLabel('対象コミットSHA').fill('a'.repeat(40));await page.getByLabel('受入試験内容・結果').fill('QA fixture only');await page.getByLabel('受入証拠URL').fill('https://example.org/qa');await page.getByRole('button',{name:'受入試験記録を保存',exact:true}).click();await expect(page.getByText('受入試験記録を保存しました',{exact:true})).toBeVisible();await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:/公式仕様/}).click();await page.getByLabel('議題選択').selectOption('Q018');await page.getByLabel('仕様検索').fill('Q018-015');await expect(page.locator('.spec-row')).toContainText('合格申告');});
test('Q018-086 Q018-087 responsive navigation and accessible button names on all initial screens',async({page})=>{await open(page);for(const width of [1280,390,320]){await page.setViewportSize({width,height:844});for(let i=0;i<16;i++){if(width<=800)await page.getByRole('button',{name:'管理室メニュー'}).click();await page.locator('aside button').nth(i).click();await expect(page.locator('main h1')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();const invalid=await page.locator('main button:visible,header button:visible').evaluateAll(bs=>bs.filter(b=>!(b.getAttribute('aria-label')?.trim()||b.textContent?.trim())).length);expect(invalid).toBe(0);}}});

test('audit status filters and report export preserve 100 item records',async({page})=>{await open(page);await page.locator('aside').getByRole('button',{name:/初期計画精査/}).click();await page.getByLabel('監査状態',{exact:true}).selectOption('未完了');await expect(page.locator('.spec-row')).toHaveCount(5);await page.getByLabel('監査状態',{exact:true}).selectOption('');await expect(page.locator('.spec-row')).toHaveCount(100);const p=page.waitForEvent('download');await page.getByRole('button',{name:'個別証拠監査を出力',exact:true}).click();const dl=await p;const report=await readFile((await dl.path())!,'utf8');expect(report).toContain('Q018-100');expect(report).toContain('個別受入合格を示すものではない');});

test('project list paginates persisted data and filters across every page',async({page})=>{await open(page);await page.evaluate(async()=>{const rows=Array.from({length:105},(_,i)=>({id:'page-'+i,name:'Paged '+String(i).padStart(3,'0'),description:'QA fixture',genres:['ゲーム'],priority:'A',status:'企画',url:'',createdAt:'2026-12-26T00:00:00Z',updatedAt:'2026-12-26T00:00:00Z',archived:false,deleted:false}));await new Promise<void>((resolve,reject)=>{const request=indexedDB.open('jdd-foundation-v1',1);request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result;const tx=db.transaction('state','readwrite');tx.objectStore('state').put({schema:1,projects:rows,history:[]},'main');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}}})});await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:'プロジェクト',exact:true}).click();await expect(page.locator('.project')).toHaveCount(50);await page.getByRole('button',{name:'次のページ',exact:true}).click();await expect(page.getByRole('heading',{name:'Paged 050',exact:true})).toBeVisible();await page.getByRole('button',{name:'次のページ',exact:true}).click();await expect(page.locator('.project')).toHaveCount(5);await expect(page.getByRole('button',{name:'次のページ',exact:true})).toBeDisabled();await page.getByLabel('プロジェクト検索').fill('Paged 000');await expect(page.locator('.project')).toHaveCount(1);await expect(page.getByRole('heading',{name:'Paged 000',exact:true})).toBeVisible();});
test('audit exact commit filtering and export distinguish unrecorded results',async({page})=>{await open(page);await page.locator('aside').getByRole('button',{name:/初期計画精査/}).click();await page.getByLabel('監査対象コミット（任意）').fill('bad');await expect(page.getByRole('button',{name:'個別証拠監査を出力'})).toBeDisabled();await page.getByLabel('監査対象コミット（任意）').fill('a'.repeat(40));await expect(page.getByText(/対象SHAの手動受入：0\/100件/)).toBeVisible();const p=page.waitForEvent('download');await page.getByRole('button',{name:'個別証拠監査を出力'}).click();const dl=await p;const report=await readFile((await dl.path())!,'utf8');expect(report).toContain('Q018-100 | 未記録');});

test('Q018-047 Q018-058 scope search and navigate with normalized text',async({page})=>{await open(page);await create(page,'Ｑ018 fixture');await expect(page.getByRole('heading',{name:'Ｑ018 fixture'})).toBeVisible();await page.locator('aside').getByRole('button',{name:/横断検索/}).click();await page.getByLabel('横断検索キーワード').fill('Q018');await page.getByLabel('検索対象管理室').selectOption('projects');await expect(page.getByRole('heading',{name:'Ｑ018 fixture'})).toBeVisible();await expect(page.getByRole('button',{name:'管理室を開く'})).toHaveCount(1);await page.getByRole('button',{name:'管理室を開く'}).click();await expect(page.getByRole('heading',{name:'プロジェクト管理室'})).toBeVisible();});
test('Q018-090 operation evidence export contains all 16 rooms and baseline SHA',async({page})=>{await open(page);await page.locator('aside').getByRole('button',{name:/初期計画精査/}).click();await page.getByText('全16管理室の操作証拠一覧',{exact:true}).click();const p=page.waitForEvent('download');await page.getByRole('button',{name:'操作証拠一覧を出力'}).click();const dl=await p;const out=await readFile((await dl.path())!,'utf8');expect(out).toContain('b05bf41dff2f9d085d420616eba173cba7078c24');expect(out.split('\n').filter(s=>s.startsWith('## '))).toHaveLength(16);});

test('Q018-020 partial genre recovery stays separate and incomplete input is rejected',async({page})=>{await open(page);await page.getByRole('button',{name:'仕様台帳を確認'}).click();await page.getByLabel('議題選択').selectOption('Q003');await page.getByText('後半回収候補（38件・番号照合待ち）',{exact:true}).click();await expect(page.getByText('043：学術研究サイト',{exact:true})).toBeVisible();await page.getByText('Q003の正式採用原文を登録（0/80）',{exact:true}).click();await page.getByLabel('番号付き80ジャンル原文').fill('043：学術研究サイト');await page.getByRole('button',{name:'原文形式を確認'}).click();await expect(page.getByRole('alert')).toContainText('80行');await expect(page.getByRole('button',{name:'正式原文として登録'})).toHaveCount(0);await expect(page.locator('.spec-row').first()).toContainText('原文未転記');});
test('Q018-069 Q018-079 rejected backup clears stale preview and cancel keeps existing project',async({page})=>{await open(page);await create(page,'Restore Cancel QA');await expect(page.getByRole('heading',{name:'Restore Cancel QA'})).toBeVisible();await settings(page);const picker=page.getByLabel('JSONファイル選択',{exact:true});const empty=Buffer.from(JSON.stringify({schema:1,projects:[],history:[]}));await picker.setInputFiles({name:'valid.json',mimeType:'application/json',buffer:empty});await expect(page.getByRole('heading',{name:'復元プレビュー'})).toBeVisible();await picker.setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{broken')});await expect(page.getByRole('alert')).toContainText('取り込み拒否');await expect(page.getByRole('heading',{name:'復元プレビュー'})).toHaveCount(0);await picker.setInputFiles({name:'valid.json',mimeType:'application/json',buffer:empty});await page.getByRole('button',{name:'復元する',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'キャンセル',exact:true}).click();await expect(page.getByText(/登録 1 件/)).toBeVisible();await page.reload();await open(page);await page.getByRole('button',{name:'一覧を見る'}).click();await expect(page.getByRole('heading',{name:'Restore Cancel QA'})).toBeVisible();});
test('specialty entry editing preserves one record and rejects incomplete required fields',async({page})=>{await open(page);await create(page,'Edit Special QA');await expect(page.getByRole('heading',{name:'Edit Special QA'})).toBeVisible();await page.locator('aside').getByRole('button',{name:/専門管理/}).click();await page.getByLabel('専門管理対象作品',{exact:true}).selectOption({label:'Edit Special QA'});await page.getByRole('button',{name:'ゲーム用テンプレートを登録',exact:true}).click();await expect(page.getByText('ゲーム用テンプレートを登録しました',{exact:true})).toBeVisible();await page.getByLabel('モジュールを選択',{exact:true}).selectOption({label:'キャラクター・イベント台帳 / Edit Special QA'});await page.getByLabel('専門データ名称').fill('First entry');await page.getByRole('button',{name:'専門データを保存'}).click();await expect(page.getByRole('alert')).toBeVisible();await page.getByLabel('分類（必須）',{exact:true}).fill('Character');await page.getByLabel('設定・シナリオ（必須）').fill('First');await page.getByRole('button',{name:'専門データを保存'}).click();await expect(page.getByRole('heading',{name:'First entry'})).toBeVisible();await page.getByRole('button',{name:'この項目を編集'}).click();await page.getByLabel('専門データ名称').fill('Edited entry');await page.getByRole('button',{name:'専門データを保存'}).click();await expect(page.getByRole('heading',{name:'Edited entry'})).toBeVisible();await expect(page.getByRole('heading',{name:'First entry'})).toHaveCount(0);await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:/専門管理/}).click();await page.getByLabel('モジュールを選択',{exact:true}).selectOption({label:'キャラクター・イベント台帳 / Edit Special QA'});await expect(page.getByRole('heading',{name:'Edited entry'})).toBeVisible();});

test('dashboard separates historical CI from local originals and manual acceptance',async({page})=>{await open(page);const panel=page.locator('.release-overview');await expect(panel.getByRole('heading',{name:'公開前品質状況'})).toBeVisible();await expect(panel).toContainText('235件');await expect(panel).toContainText('1620/2950');await expect(panel).toContainText('1330件');await panel.getByText('20,000作品の実測値（CI #36）',{exact:true}).click();await expect(panel).toContainText('36.419 ms');await panel.getByRole('button',{name:'個別検証・残課題を確認'}).click();await expect(page.getByRole('heading',{name:'初期実装計画100項目精査'})).toBeVisible();});
test('Q003 conflicting candidate positions are visible without registering originals',async({page})=>{await open(page);await page.getByRole('button',{name:'仕様台帳を確認'}).click();await page.getByLabel('議題選択').selectOption('Q003');await page.getByText('原文番号照合（7件の重複候補）',{exact:true}).click();await expect(page.getByText('学術研究サイト：前半候補 035 ／ 後半候補 043',{exact:true})).toBeVisible();await expect(page.locator('.spec-row').first()).toContainText('原文未転記');});
test('project edit cancellation and delete cancellation retain original record',async({page})=>{await open(page);await create(page,'Cancel QA');await expect(page.getByRole('heading',{name:'Cancel QA'})).toBeVisible();await page.getByRole('button',{name:'編集',exact:true}).click();await page.getByLabel('名称（必須）').fill('Unsaved QA');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'キャンセル',exact:true}).click();await expect(page.getByRole('heading',{name:'Cancel QA'})).toBeVisible();await page.locator('.project').getByRole('button',{name:'削除',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'キャンセル',exact:true}).click();await expect(page.getByRole('heading',{name:'Cancel QA'})).toBeVisible();await page.reload();await open(page);await page.getByRole('button',{name:'一覧を見る'}).click();await expect(page.getByRole('heading',{name:'Cancel QA'})).toBeVisible();});

test('Q018-066 Q018-082 Q018-085 real browser persists 20000 projects through import reload edit and export',async({page})=>{test.setTimeout(90000);await open(page);await settings(page);const stamp='2026-12-26T00:00:00Z';const projects=Array.from({length:20000},(_,i)=>({id:'stress-'+i,name:'Stress '+String(i).padStart(5,'0'),description:'Synthetic browser fixture',genres:['ゲーム'],priority:'A',status:'企画',url:'',createdAt:stamp,updatedAt:stamp,archived:false,deleted:false}));const input=Buffer.from(JSON.stringify({schema:1,projects,history:[]}));await page.getByLabel('JSONファイル選択',{exact:true}).setInputFiles({name:'stress.json',mimeType:'application/json',buffer:input});await page.getByRole('button',{name:'復元する',exact:true}).click();await confirm(page);await expect(page.getByText(/登録 20000 件/)).toBeVisible({timeout:20000});await page.reload();await open(page);await page.getByRole('button',{name:'一覧を見る'}).click();await page.getByLabel('プロジェクト検索').fill('Stress 19999');await expect(page.locator('.project')).toHaveCount(1);await page.getByRole('button',{name:'編集',exact:true}).click();await page.getByLabel('名称（必須）').fill('Stress Edited');await page.getByRole('button',{name:'保存する',exact:true}).click();await expect(page.getByText('プロジェクトを保存しました',{exact:true})).toBeVisible({timeout:20000});await settings(page);const p=page.waitForEvent('download');await page.getByRole('button',{name:'JSONバックアップ出力'}).click();const dl=await p;const data=JSON.parse(await readFile((await dl.path())!,'utf8'));expect(data.projects).toHaveLength(20000);expect(data.projects.find((x:{id:string})=>x.id==='stress-19999').name).toBe('Stress Edited');expect(data.projects[0].name).toBe('Stress 00000');});
test('Q018-099 completion review export records historical CI and remaining priorities',async({page})=>{await open(page);const panel=page.locator('.release-overview');await panel.getByText('優先順位付き残課題',{exact:true}).click();await expect(panel.getByRole('heading',{name:/正式原文の完全回収/})).toBeVisible();const p=page.waitForEvent('download');await panel.getByRole('button',{name:'完成判定資料を出力'}).click();const dl=await p;const out=await readFile((await dl.path())!,'utf8');expect(out).toContain('未完成・正式受入未完了');expect(out).toContain('235件合格');expect(out).toContain('未登録 1330');});

test('Q018-069 restore preview shows removal impact and cancellation keeps current record',async({page})=>{await open(page);await create(page,'Impact QA');await expect(page.getByRole('heading',{name:'Impact QA'})).toBeVisible();await settings(page);await page.getByLabel('JSONファイル選択',{exact:true}).setInputFiles({name:'empty.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:1,projects:[],history:[]}))});await expect(page.locator('.restore-impact')).toContainText('除外 1件');await page.getByRole('button',{name:'復元する',exact:true}).click();await expect(page.getByRole('dialog')).toContainText('除外 1件');await page.getByRole('dialog').getByRole('button',{name:'キャンセル',exact:true}).click();await expect(page.getByText(/登録 1 件/)).toBeVisible();await page.getByRole('button',{name:'取消',exact:true}).click();await expect(page.getByRole('heading',{name:'復元プレビュー'})).toHaveCount(0);});
test('Q018-011 missing original export enumerates gaps without registering candidates',async({page})=>{await open(page);const panel=page.locator('.release-overview');const p=page.waitForEvent('download');await panel.getByRole('button',{name:'未登録原文一覧を出力'}).click();const dl=await p;const out=await readFile((await dl.path())!,'utf8');expect(out.split('\n').filter(x=>x.startsWith('- Q'))).toHaveLength(1330);expect(out).toContain('Q003-080：端末未登録 ／ 独自ジャンルの自由登録');expect(panel).toContainText('1330件');});

test('Q018-028 theme toggle exposes pressed state and persists across reload',async({page})=>{await open(page);const theme=page.locator('header').getByRole('button',{name:'テーマ切替'});await expect(theme).toHaveAttribute('aria-pressed','false');await theme.click();await expect(theme).toHaveAttribute('aria-pressed','true');await page.reload();await expect(theme).toHaveAttribute('aria-pressed','true');await theme.click();await expect(theme).toHaveAttribute('aria-pressed','false');});
test('Q018-033 Q018-034 mobile navigation closes on Escape and restores focus',async({page})=>{await open(page);await page.setViewportSize({width:390,height:844});const menu=page.getByRole('button',{name:'管理室メニュー'});await menu.click();await expect(menu).toHaveAttribute('aria-expanded','true');await page.locator('aside button').first().focus();await page.keyboard.press('Escape');await expect(menu).toHaveAttribute('aria-expanded','false');await expect(menu).toBeFocused();});
test('quality evidence coverage detects mixed repositories in visible release gate',async({page})=>{await open(page);await create(page,'Evidence QA');await expect(page.getByRole('heading',{name:'Evidence QA'})).toBeVisible();await page.locator('aside').getByRole('button',{name:/開発進捗/}).click();await page.getByLabel('対象作品',{exact:true}).selectOption({label:'Evidence QA'});await page.getByLabel('バージョン名',{exact:true}).fill('v0.1.0');await page.getByRole('button',{name:'バージョンを登録'}).click();await expect(page.getByText('バージョンを登録しました',{exact:true})).toBeVisible();await page.getByLabel('管理バージョン',{exact:true}).selectOption({label:'Evidence QA / v0.1.0'});await page.getByLabel('GitHub証拠分類').selectOption('commit');await page.getByLabel('GitHub証拠URL').fill('https://github.com/example/repo/commit/'+'a'.repeat(40));await page.getByLabel('GitHub証拠説明').fill('Fixture');await page.getByRole('button',{name:'GitHub証拠を登録'}).click();await expect(page.getByText('GitHub証拠を登録しました',{exact:true})).toBeVisible();await page.getByLabel('GitHub証拠分類').selectOption('pr');await page.getByLabel('GitHub証拠URL').fill('https://github.com/other/repo/pull/1');await page.getByLabel('GitHub証拠説明').fill('Fixture 2');await page.getByRole('button',{name:'GitHub証拠を登録'}).click();await expect(page.getByText('GitHub証拠を登録しました',{exact:true})).toBeVisible();await expect(page.locator('.line').filter({hasText:'GitHub証拠のリポジトリ整合性'})).toContainText('未充足');await page.getByText('タスク別証拠・必須試験の内訳',{exact:true}).click();await expect(page.locator('.evidence-coverage')).toContainText('https://github.com/other/repo');});

test('audit missing individual evidence filter retains full export',async({page})=>{await open(page);await page.locator('aside').getByRole('button',{name:/初期計画精査/}).click();await page.getByLabel(/個別単体証拠の未確認項目のみ/).check();await expect(page.locator('.spec-row')).toHaveCount(45);const p=page.waitForEvent('download');await page.getByRole('button',{name:'個別証拠監査を出力'}).click();const dl=await p;const out=await readFile((await dl.path())!,'utf8');expect(out).toContain('Q018-100');expect(out.split('\n').filter(x=>x.startsWith('| Q018-'))).toHaveLength(100);await page.getByLabel(/個別単体証拠の未確認項目のみ/).uncheck();await expect(page.locator('.spec-row')).toHaveCount(100);});
test('Q018-034 navigation focus moves to main content and project tabs expose state',async({page})=>{await open(page);await page.locator('aside').getByRole('button',{name:'プロジェクト',exact:true}).click();await expect(page.locator('main')).toBeFocused();await expect(page.getByRole('button',{name:'通常',exact:true})).toHaveAttribute('aria-pressed','true');await page.getByRole('button',{name:'アーカイブ',exact:true}).click();await expect(page.getByRole('button',{name:'アーカイブ',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.getByRole('button',{name:'通常',exact:true})).toHaveAttribute('aria-pressed','false');});

test('Q018-043 Q018-047 status dashboard and original coverage navigate to exact meeting',async({page})=>{await open(page);await create(page,'Status QA');await expect(page.getByRole('heading',{name:'Status QA'})).toBeVisible();await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();const panel=page.locator('.release-overview');await panel.getByText('開発状態別集計（通常作品）',{exact:true}).click();await expect(panel.locator('.status-grid .line').filter({hasText:'企画'})).toContainText('1件');await panel.getByText('議題別原文回収状況',{exact:true}).click();await expect(panel.locator('.original-progress').filter({hasText:'Q003'})).toContainText('未登録 80');await panel.getByRole('button',{name:'Q003の原文を確認'}).click();await expect(page.getByLabel('議題選択')).toHaveValue('Q003');});
test('Q018-056 project detail reveals identity and safe external link',async({page})=>{await open(page);await create(page,'Detail QA');await expect(page.getByRole('heading',{name:'Detail QA'})).toBeVisible();await page.getByRole('button',{name:'編集',exact:true}).click();await page.getByLabel('公開・リポジトリURL（任意）').fill('https://example.org');await page.getByRole('button',{name:'保存する',exact:true}).click();await expect(page.getByText('プロジェクトを保存しました',{exact:true})).toBeVisible();await page.getByText('詳細情報',{exact:true}).click();await expect(page.locator('.project')).toContainText('ID:');const link=page.getByRole('link',{name:'登録URLを開く'});await expect(link).toHaveAttribute('href','https://example.org');await expect(link).toHaveAttribute('rel','noopener noreferrer');});
test('Q018-079 stale save conflict recovery explicitly discards only unsaved input',async({page,context})=>{await open(page);const other=await context.newPage();await open(other);await create(page,'Current QA');await expect(page.getByText('プロジェクトを保存しました',{exact:true})).toBeVisible();await create(other,'Unsaved QA');await expect(other.getByRole('alert')).toContainText('別のタブでデータが更新されました');other.once('dialog',d=>d.dismiss());await other.getByRole('button',{name:'最新データを読み直す'}).click();await expect(other.getByLabel('名称（必須）')).toHaveValue('Unsaved QA');other.once('dialog',d=>d.accept());await other.getByRole('button',{name:'最新データを読み直す'}).click();await expect(other.getByRole('button',{name:'一覧を見る'})).toBeVisible();await other.getByRole('button',{name:'一覧を見る'}).click();await expect(other.getByRole('heading',{name:'Current QA'})).toBeVisible();await expect(other.getByRole('heading',{name:'Unsaved QA'})).toHaveCount(0);await other.close();});

test('Q018-064 incomplete new draft recovers after reload and only explicit save commits',async({page})=>{await open(page);await page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true}).click();await page.getByLabel('名称（必須）').fill('Draft QA');await expect(page.getByText(/下書き自動保存済み/)).toBeVisible();await page.reload();await expect(page.locator('.draft-recovery')).toContainText('Draft QA');await page.getByRole('button',{name:'下書きを復元',exact:true}).click();await expect(page.getByLabel('名称（必須）')).toHaveValue('Draft QA');await expect(page.locator('.project')).toHaveCount(0);await page.getByLabel('ジャンル（必須・読点で複数指定）').fill('ゲーム');await page.getByRole('button',{name:'保存する',exact:true}).click();await expect(page.getByRole('heading',{name:'Draft QA'})).toBeVisible();await expect(page.locator('.draft-recovery')).toHaveCount(0);await page.reload();await expect(page.getByRole('button',{name:'下書きを復元'})).toHaveCount(0);});
test('Q018-064 edited draft survives reload and cancellation keeps committed original',async({page})=>{await open(page);await create(page,'Original QA');await expect(page.getByRole('heading',{name:'Original QA'})).toBeVisible();await page.getByRole('button',{name:'編集',exact:true}).click();await page.getByLabel('名称（必須）').fill('Draft Edit QA');await expect(page.getByText(/下書き自動保存済み/)).toBeVisible();await page.reload();await page.getByRole('button',{name:'下書きを復元',exact:true}).click();await expect(page.getByLabel('名称（必須）')).toHaveValue('Draft Edit QA');await expect(page.getByRole('heading',{name:'Original QA'})).toBeVisible();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'キャンセル',exact:true}).click();await expect(page.getByLabel('名称（必須）')).toHaveCount(0);await expect.poll(()=>page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('jdd-project-draft-v1:')).length)).toBe(0);await expect(page.getByRole('heading',{name:'Original QA'})).toBeVisible();await page.reload();await expect(page.getByRole('button',{name:'下書きを復元'})).toHaveCount(0);});
test('Q018-064 stale edit draft cannot replace changed source after reload',async({page,context})=>{await open(page);await create(page,'Source QA');await expect(page.getByRole('heading',{name:'Source QA'})).toBeVisible();await page.getByRole('button',{name:'編集',exact:true}).click();await page.getByLabel('名称（必須）').fill('Stale QA');await expect(page.getByText(/下書き自動保存済み/)).toBeVisible();const other=await context.newPage();await open(other);await other.getByRole('button',{name:'一覧を見る'}).click();await other.getByRole('button',{name:'編集',exact:true}).click();await other.getByLabel('名称（必須）').fill('Updated QA');await other.getByRole('button',{name:'保存する',exact:true}).click();await expect(other.getByRole('heading',{name:'Updated QA'})).toBeVisible();await page.reload();await expect(page.locator('.draft-recovery')).toContainText('元の作品に変更あり');await expect(page.getByRole('button',{name:'下書きを復元',exact:true})).toBeDisabled();await other.close();});

test('recovered 1330 originals are visible and bulk registration preserves local storage semantics',async({page})=>{await open(page);await page.getByRole('button',{name:'仕様台帳を確認',exact:true}).click();const panel=page.locator('.recovered-originals');await expect(panel).toContainText('1330/1330件');await page.getByLabel('議題選択').selectOption('Q003');await expect(page.locator('.spec-row').filter({hasText:'Q003-080'})).toContainText('独自ジャンルの自由登録');await expect(panel).toContainText('端末未登録 1330件');await panel.getByRole('button',{name:'回収原文を一括登録'}).click();await confirm(page);await expect(panel).toContainText('端末未登録 0件');await expect(panel.getByRole('button',{name:'回収原文を一括登録'})).toBeDisabled();await page.reload();await page.locator('aside').getByRole('button',{name:'公式仕様',exact:true}).click();await expect(panel).toContainText('端末未登録 0件');await page.getByLabel('議題選択').selectOption('Q011');await expect(page.locator('.spec-row').filter({hasText:'Q011-220'})).toContainText('JARVIS CREATIVE STUDIOとのチーム連携');});

test('Q018-064 keep draft closes editor without committing and can resume later',async({page})=>{await open(page);await page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true}).click();await page.getByLabel('名称（必須）').fill('Held QA');await page.getByRole('button',{name:'下書きを保留',exact:true}).click();await expect(page.getByLabel('名称（必須）')).toHaveCount(0);await expect(page.locator('.draft-recovery')).toContainText('Held QA');await expect(page.locator('.project')).toHaveCount(0);await page.reload();await page.getByRole('button',{name:'下書きを復元',exact:true}).click();await expect(page.getByLabel('名称（必須）')).toHaveValue('Held QA');});
test('all catalogue JSON rows and acceptance selector show recovered names before terminal registration',async({page})=>{await open(page);await page.getByRole('button',{name:'仕様台帳を確認',exact:true}).click();await page.getByLabel('議題選択').selectOption('Q003');await page.getByText('仕様別受入試験の登録',{exact:true}).click();await expect(page.getByLabel('受入対象仕様').locator('option').filter({hasText:'Q003-080 独自ジャンルの自由登録'})).toHaveCount(1);const p=page.waitForEvent('download');await page.getByRole('button',{name:'全仕様・基準SHA受入証拠を出力'}).click();const dl=await p;const doc=JSON.parse(await readFile((await dl.path())!,'utf8'));expect(doc.items).toHaveLength(2950);expect(doc.items.find((x:{id:string})=>x.id==='Q003-080').reference).toBe('独自ジャンルの自由登録');expect(doc.items.filter((x:{acceptance:unknown})=>x.acceptance!==null)).toHaveLength(0);});

test('official spec links persist, update specification status and command queue',async ({page})=>{await open(page);await create(page,'Task QA');await expect(page.getByRole('heading',{name:'Task QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/公式設定会議/}).click();await page.getByLabel('会議名',{exact:true}).fill('Task Council');await page.getByLabel('対象プロジェクト').selectOption({label:'Task QA'});await page.getByRole('button',{name:'会議を作成',exact:true}).click();await expect(page.getByText('会議を作成しました',{exact:true})).toBeVisible();await page.getByLabel('会議を選択').selectOption({label:'Task Council / Task QA'});await page.getByRole('button',{name:'基本会議テンプレートを読み込む'}).click();await page.getByRole('button',{name:'一括登録を確認'}).click();await page.getByLabel('テンプレート名').fill('Saved QA');await page.getByRole('button',{name:'テンプレートを保存',exact:true}).click();await expect(page.getByText('テンプレートを保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'議題を一括登録',exact:true}).click();const card=page.locator('.topic-card').first();await card.getByRole('radio',{name:/段階的拡張/}).check();await card.getByRole('button',{name:'投票を保存',exact:true}).click();await expect(page.getByText('投票を保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await card.getByRole('button',{name:'正式採用する'}).click();await card.getByLabel('実装タスク名').fill('Build QA');await card.getByRole('button',{name:'実装タスクを登録'}).click();await expect(card.getByLabel('タスク状態 Build QA')).toBeVisible();await page.locator('aside').getByRole('button',{name:/実装タスク/}).click();await expect(page.getByRole('heading',{name:'実装タスク管理室'})).toBeVisible();await page.getByLabel('タスク検索').fill('Build QA');const task=page.locator('.task-card');await expect(task).toHaveCount(1);await task.getByText('正式仕様の紐付け（0件）',{exact:true}).click();await task.getByLabel('正式仕様ID（複数可）').fill('Q018-064、Q003-080');await task.getByRole('button',{name:'仕様紐付けを保存'}).click();await expect(page.getByText('仕様紐付けを保存しました',{exact:true})).toBeVisible();await task.getByLabel('状態：Build QA').selectOption('reported');await expect(page.getByText('タスク状態を更新しました',{exact:true})).toBeVisible();await page.reload();await open(page);await page.getByRole('button',{name:'仕様台帳を確認',exact:true}).click();await page.getByLabel('議題選択').selectOption('Q003');await expect(page.locator('.spec-row').filter({hasText:'Q003-080'})).toContainText('全関連タスク実装報告済・未検証');await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();await page.getByText('全仕様の実装状態・承認待ち',{exact:true}).click();await expect(page.locator('.release-overview .status-grid .line').filter({hasText:'全関連タスク実装報告済・未検証'})).toContainText('2件');});

test('batch planned specification tasks and state filters persist',async ({page})=>{await open(page);await create(page,'Task QA');await expect(page.getByRole('heading',{name:'Task QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/公式設定会議/}).click();await page.getByLabel('会議名',{exact:true}).fill('Task Council');await page.getByLabel('対象プロジェクト').selectOption({label:'Task QA'});await page.getByRole('button',{name:'会議を作成',exact:true}).click();await expect(page.getByText('会議を作成しました',{exact:true})).toBeVisible();await page.getByLabel('会議を選択').selectOption({label:'Task Council / Task QA'});await page.getByRole('button',{name:'基本会議テンプレートを読み込む'}).click();await page.getByRole('button',{name:'一括登録を確認'}).click();await page.getByLabel('テンプレート名').fill('Saved QA');await page.getByRole('button',{name:'テンプレートを保存',exact:true}).click();await expect(page.getByText('テンプレートを保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'議題を一括登録',exact:true}).click();const card=page.locator('.topic-card').first();await card.getByRole('radio',{name:/段階的拡張/}).check();await card.getByRole('button',{name:'投票を保存',exact:true}).click();await expect(page.getByText('投票を保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await card.getByRole('button',{name:'正式採用する'}).click();await card.getByLabel('実装タスク名').fill('Build QA');await card.getByRole('button',{name:'実装タスクを登録'}).click();await expect(card.getByLabel('タスク状態 Build QA')).toBeVisible();await page.locator('aside').getByRole('button',{name:/実装タスク/}).click();await expect(page.getByRole('heading',{name:'実装タスク管理室'})).toBeVisible();await page.getByLabel('タスク検索').fill('Build QA');const task=page.locator('.task-card');await expect(task).toHaveCount(1);await page.getByLabel('一括登録先の確定議題').selectOption({label:'Task Council / 開発方式'});await page.getByLabel('一括登録仕様ID').fill('Q018-064、Q018-065');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'仕様タスクを一括登録',exact:true}).click();await expect(page.getByText('仕様タスクを一括登録しました',{exact:true})).toBeVisible();await page.reload();await open(page);await page.getByRole('button',{name:'仕様台帳を確認',exact:true}).click();await page.getByLabel('議題選択').selectOption('Q018');await page.getByLabel('実装状態で絞る').selectOption('planned');await expect(page.locator('.spec-row')).toHaveCount(2);await page.getByLabel('仕様証拠で絞る').selectOption('failed');await expect(page.locator('.spec-row')).toHaveCount(0);});

test('specification detail distinguishes unlinked and baseline acceptance without fabricating evidence',async({page})=>{await open(page);await page.getByRole('button',{name:'仕様台帳を確認',exact:true}).click();await page.getByLabel('議題選択').selectOption('Q018');await page.getByLabel('仕様検索').fill('Q018-064');await page.getByRole('button',{name:'Q018-064の詳細'}).click();const panel=page.locator('.spec-detail');await expect(panel).toContainText('関連タスク 0件');await expect(panel).toContainText('基準SHAの受入：未記録');await panel.getByRole('button',{name:'詳細を閉じる'}).click();await expect(panel).toHaveCount(0);});

test('Q018-064 two tabs reject stale draft writes and retain the other tab draft',async({page,context})=>{
  await open(page);
  await page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true}).click();
  await page.getByLabel('名称（必須）').fill('Shared draft');
  await page.getByLabel('ジャンル（必須・読点で複数指定）').fill('ゲーム');
  await page.getByRole('button',{name:'下書きを保留',exact:true}).click();
  await expect(page.locator('.draft-recovery')).toContainText('Shared draft');
  const other=await context.newPage();
  await open(other);
  await page.getByRole('button',{name:'下書きを復元',exact:true}).click();
  await other.getByRole('button',{name:'下書きを復元',exact:true}).click();
  await other.getByLabel('名称（必須）').fill('Winning draft');
  await other.getByRole('button',{name:'下書きを保留',exact:true}).click();
  await expect(other.locator('.draft-recovery')).toContainText('Winning draft');
  await page.getByLabel('名称（必須）').fill('Stale edit');
  await expect(page.locator('.draft-warning')).toContainText('別のタブで下書きが変更されました');
  await page.getByRole('button',{name:'保存する',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('確定保存を停止しました');
  page.once('dialog',d=>d.accept());
  await page.getByRole('button',{name:'キャンセル',exact:true}).click();
  await expect(page.locator('.draft-recovery')).toContainText('Winning draft');
  await expect(page.locator('.project')).toHaveCount(0);
  await other.close();
});

test('Q018-064 final project save waits for Web Locks and rechecks the draft after acquisition',async({page,context})=>{
  await open(page);
  const supports=await page.evaluate(()=>!!navigator.locks);
  test.skip(!supports,'Web Locks unavailable in this browser');
  await page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true}).click();
  await page.getByLabel('名称（必須）').fill('Original lock draft');
  await page.getByLabel('ジャンル（必須・読点で複数指定）').fill('ゲーム');
  await page.getByRole('button',{name:'下書きを保留',exact:true}).click();
  await expect(page.locator('.draft-recovery')).toContainText('Original lock draft');
  await page.getByRole('button',{name:'下書きを復元',exact:true}).click();
  const other=await context.newPage();
  await open(other);
  try{
    await other.evaluate(()=>new Promise<void>((acquired,reject)=>{
      void navigator.locks.request('jdd-project-drafts-v1',async()=>{
        acquired();
        await new Promise<void>(release=>window.addEventListener('jdd-test-write-lock',()=>release(),{once:true}));
        const key=Object.keys(localStorage).find(k=>k.startsWith('jdd-project-draft-v1:'));
        if(!key)throw Error('Draft fixture missing');
        const raw=JSON.parse(localStorage.getItem(key)!);
        raw.fields.name='External locked update';
        localStorage.setItem(key,JSON.stringify(raw));
        await new Promise<void>(release=>window.addEventListener('jdd-test-release-lock',()=>release(),{once:true}));
      }).catch(reject);
    }));
    await page.getByRole('button',{name:'保存する',exact:true}).click();
    await expect.poll(()=>page.evaluate(async()=>(await navigator.locks.query()).pending?.some(l=>l.name==='jdd-project-drafts-v1')??false)).toBe(true);
    await expect(page.locator('.project')).toHaveCount(0);
    await other.evaluate(()=>window.dispatchEvent(new Event('jdd-test-write-lock')));
    await expect.poll(()=>page.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith('jdd-project-draft-v1:')&&localStorage.getItem(k)?.includes('External locked update')))).toBe(true);
    await other.evaluate(()=>window.dispatchEvent(new Event('jdd-test-release-lock')));
    await expect(page.getByRole('alert')).toContainText('確定保存を停止しました');
    await page.reload();
    await expect(page.locator('.draft-recovery')).toContainText('External locked update');
    await page.getByRole('button',{name:'一覧を見る'}).click();
    await expect(page.locator('.project')).toHaveCount(0);
  }finally{await other.close();}
});

test('command risk dashboard filters selected SHA and links exact specification with full export',async({page})=>{
 await open(page);
 await page.getByText('仕様・受入の要対応一覧',{exact:true}).click();
 const panel=page.locator('.spec-risk');
 await expect(panel).toContainText('要対応 2950/2950件');
 await panel.getByLabel('要対応対象範囲').selectOption('Q018');
 await expect(panel).toContainText('要対応 100/100件');
 await expect(panel.locator('.entry-card')).toHaveCount(25);
 await panel.getByRole('button',{name:'次の要対応ページ'}).click();
 await expect(panel.locator('.entry-card').first()).toContainText('Q018-026');
 const p=page.waitForEvent('download');
 await panel.getByRole('button',{name:'対象範囲の全要対応データを出力'}).click();
 const dl=await p;const doc=JSON.parse(await readFile((await dl.path())!,'utf8'));
 expect(doc.items).toHaveLength(100);expect(doc.summary.needsReview).toBe(100);
 await panel.getByRole('button',{name:'Q018-026の要対応詳細'}).click();
 await expect(page.getByLabel('議題選択')).toHaveValue('Q018');
 await expect(page.locator('.spec-detail')).toContainText('Q018-026');
});
test('initial acceptance filters select only records from the requested SHA',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:/初期計画精査/}).click();
 await page.getByText('初期100項目の受入試験記録',{exact:true}).click();
 await page.getByLabel('受入対象仕様').selectOption('Q018-015');
 await page.getByLabel('対象コミットSHA').fill('a'.repeat(40));
 await page.getByLabel('受入結果').selectOption('fail');
 await page.getByLabel('受入試験内容・結果').fill('QA fixture only');
 await page.getByLabel('受入証拠URL').fill('https://example.org/qa');
 await page.getByRole('button',{name:'受入試験記録を保存',exact:true}).click();
 await expect(page.getByText('受入試験記録を保存しました',{exact:true})).toBeVisible();
 await page.getByLabel('監査対象コミット（任意）').fill('a'.repeat(40));
 await page.getByLabel('初期100項目の受入状態').selectOption('fail');
 await expect(page.locator('.spec-row')).toHaveCount(1);
 await expect(page.locator('.spec-row')).toContainText('Q018-015');
 await page.getByLabel('監査対象コミット（任意）').fill('b'.repeat(40));
 await expect(page.locator('.spec-row')).toHaveCount(0);
 await page.getByLabel('初期100項目の受入状態').selectOption('missing');
 await expect(page.locator('.spec-row')).toHaveCount(100);
});
test('all sixteen workspace navigation controls are keyboard accessible and restore main focus',async({page})=>{
 await open(page);await page.setViewportSize({width:1280,height:844});
 const nav=page.locator('aside button');await expect(nav).toHaveCount(16);
 for(let i=0;i<16;i++){await nav.nth(i).focus();await page.keyboard.press('Enter');await expect(nav.nth(i)).toHaveAttribute('aria-current','page');await expect(page.locator('main')).toBeFocused();await expect(page.locator('main h1')).toBeVisible();}
});

test('meeting unlinked specification picker previews and registers exact IDs',async ({page})=>{await open(page);await create(page,'Task QA');await expect(page.getByRole('heading',{name:'Task QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/公式設定会議/}).click();await page.getByLabel('会議名',{exact:true}).fill('Task Council');await page.getByLabel('対象プロジェクト').selectOption({label:'Task QA'});await page.getByRole('button',{name:'会議を作成',exact:true}).click();await expect(page.getByText('会議を作成しました',{exact:true})).toBeVisible();await page.getByLabel('会議を選択').selectOption({label:'Task Council / Task QA'});await page.getByRole('button',{name:'基本会議テンプレートを読み込む'}).click();await page.getByRole('button',{name:'一括登録を確認'}).click();await page.getByLabel('テンプレート名').fill('Saved QA');await page.getByRole('button',{name:'テンプレートを保存',exact:true}).click();await expect(page.getByText('テンプレートを保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'議題を一括登録',exact:true}).click();const card=page.locator('.topic-card').first();await card.getByRole('radio',{name:/段階的拡張/}).check();await card.getByRole('button',{name:'投票を保存',exact:true}).click();await expect(page.getByText('投票を保存しました',{exact:true})).toBeVisible();page.once('dialog',d=>d.accept());await card.getByRole('button',{name:'正式採用する'}).click();await card.getByLabel('実装タスク名').fill('Build QA');await card.getByRole('button',{name:'実装タスクを登録'}).click();await expect(card.getByLabel('タスク状態 Build QA')).toBeVisible();await page.locator('aside').getByRole('button',{name:/実装タスク/}).click();await expect(page.getByRole('heading',{name:'実装タスク管理室'})).toBeVisible();await page.getByLabel('タスク検索').fill('Build QA');const task=page.locator('.task-card');await expect(task).toHaveCount(1);await page.getByLabel('一括登録先の確定議題').selectOption({label:'Task Council / 開発方式'});await page.getByLabel('未紐付け仕様の議題').selectOption('Q002');await expect(page.getByText(/選択決定版：紐付け 0\/10件/)).toBeVisible();await page.getByRole('button',{name:'未紐付け仕様を次の最大100件選択'}).click();await expect(page.getByLabel('一括登録仕様ID')).toHaveValue(Array.from({length:10},(_,i)=>'Q002-'+String(i+1).padStart(3,'0')).join('、'));page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'仕様タスクを一括登録',exact:true}).click();await expect(page.getByText('仕様タスクを一括登録しました',{exact:true})).toBeVisible();await expect(page.getByText(/選択決定版：紐付け 10\/10件/)).toBeVisible();await expect(page.getByRole('button',{name:'未紐付け仕様を次の最大100件選択'})).toBeDisabled();});

test('project progress dashboard selects registered project without fabricated progress',async({page})=>{
 await open(page);await create(page,'Progress QA');await expect(page.getByRole('heading',{name:'Progress QA',exact:true})).toBeVisible();
 await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();
 await page.getByText('プロジェクト別進捗',{exact:true}).click();
 const panel=page.locator('.project-progress');await panel.getByLabel('進捗対象プロジェクト').selectOption({label:'Progress QA'});
 await expect(panel).toContainText('作品の実装報告率：0/0（対象なし）');
 await panel.getByText('正式バージョン別進捗',{exact:true}).click();await expect(panel).toContainText('登録版なし');
 await page.locator('aside').getByRole('button',{name:/分析・報告/}).click();
 await expect(page.getByRole('heading',{name:'プロジェクト別進捗分析'})).toBeVisible();
 await expect(page.getByRole('heading',{name:'開発操作履歴（最新50件）'})).toBeVisible();
});

test('independent dependency graph rejects cycle and survives reload',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'公式仕様',exact:true}).click();
 await page.getByText('独立仕様依存関係の管理',{exact:true}).click();const panel=page.locator('.dependency-planner');
 await panel.getByRole('textbox',{name:'依存元仕様ID',exact:true}).fill('Q018-001');await panel.getByLabel('前提仕様ID').fill('Q018-002');
 await panel.getByRole('button',{name:'仕様依存を登録',exact:true}).click();await expect(page.getByText('仕様依存を登録しました',{exact:true})).toBeVisible();
 await expect(panel.getByRole('group',{name:'選択仕様の直接依存図'})).toContainText('Q018-002');
 await panel.getByRole('textbox',{name:'依存元仕様ID',exact:true}).fill('Q018-002');await panel.getByLabel('前提仕様ID').fill('Q018-001');await panel.getByRole('button',{name:'仕様依存を登録',exact:true}).click();
 await expect(panel.getByRole('alert')).toContainText('循環');await expect(panel).toContainText('登録済み依存関係 1件');
 await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:'公式仕様',exact:true}).click();await page.getByText('独立仕様依存関係の管理',{exact:true}).click();
 await expect(panel).toContainText('登録済み依存関係 1件');
});
test('project milestone registers and persists completion claim',async({page})=>{
 await open(page);await create(page,'Milestone QA');await expect(page.getByRole('heading',{name:'Milestone QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();
 const panel=page.locator('.milestone-planner');await panel.getByLabel('マイルストーン対象作品').selectOption({label:'Milestone QA'});await panel.getByLabel('マイルストーン名').fill('Release review');await panel.getByLabel('目標日').fill('2027-01-31');await panel.getByLabel('マイルストーン関連仕様ID（任意）').fill('Q018-001');
 await panel.getByRole('button',{name:'マイルストーンを登録',exact:true}).click();await expect(page.getByText('マイルストーンを登録しました',{exact:true})).toBeVisible();
 await panel.getByLabel('マイルストーン状態：Release review').selectOption('done');await expect(panel).toContainText('完了申告 1/1件');
 await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();await panel.getByLabel('マイルストーン対象作品').selectOption({label:'Milestone QA'});await expect(panel).toContainText('完了申告 1/1件');
});

test('dependency transitive trace exposes missing prerequisites and preserves removal',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'公式仕様',exact:true}).click();await page.getByText('独立仕様依存関係の管理',{exact:true}).click();const p=page.locator('.dependency-planner');
 for(const [from,to] of [['Q018-001','Q018-002'],['Q018-002','Q018-003']]){await p.getByRole('textbox',{name:'依存元仕様ID',exact:true}).fill(from);await p.getByLabel('前提仕様ID').fill(to);await p.getByRole('button',{name:'仕様依存を登録',exact:true}).click();await expect(p.getByLabel('前提仕様ID')).toHaveValue('');}
 await p.getByRole('textbox',{name:'依存元仕様ID',exact:true}).fill('Q018-001');await p.getByText('多階層の依存追跡',{exact:true}).click();await expect(p).toContainText('実装報告未完了・未紐付けの前提仕様 2件');await expect(p).toContainText('2段階 ／ Q018-003');
 await p.getByText('全体俯瞰・階層統計',{exact:true}).click();await expect(p).toContainText('接続仕様 3件');
 page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Q018-002への依存を解除'}).click();await expect(p).toContainText('解除記録 1件');await expect(p).toContainText('実装報告未完了・未紐付けの前提仕様 0件');
});
test('milestone edits schedule, filters overdue and soft deletes with history',async({page})=>{
 await open(page);await create(page,'Schedule QA');await expect(page.getByRole('heading',{name:'Schedule QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();const p=page.locator('.milestone-planner');
 await p.getByLabel('マイルストーン対象作品').selectOption({label:'Schedule QA'});await p.getByLabel('マイルストーン名').fill('Schedule test');await p.getByLabel('開始日（任意）').fill('2020-01-01');await p.getByLabel('目標日').fill('2020-01-31');await p.getByRole('button',{name:'マイルストーンを登録',exact:true}).click();
 await expect(p).toContainText('期限超過 1件');await p.getByLabel('期限超過のみ').check();await p.getByText('開発スケジュール（ガント表示）',{exact:true}).click();await expect(p.locator('.gantt-bar')).toHaveCount(1);
 await p.getByRole('button',{name:'編集',exact:true}).click();await p.getByLabel('マイルストーン名').fill('Edited schedule');await p.getByRole('button',{name:'マイルストーンを編集',exact:true}).click();await expect(p.locator('.entry-card').getByText('Edited schedule',{exact:true})).toBeVisible();
 await p.getByText('変更履歴 1件',{exact:true}).click();await expect(p).toContainText('Schedule test');
 page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'削除',exact:true}).click();await expect(p).toContainText('完了申告 0/0件');await expect(p).toContainText('削除済みマイルストーン（1件）');
});

test('network zoom and explicit dependency reinstatement',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'公式仕様',exact:true}).click();await page.getByText('独立仕様依存関係の管理',{exact:true}).click();const p=page.locator('.dependency-planner');
 await p.getByRole('textbox',{name:'依存元仕様ID',exact:true}).fill('Q018-001');await p.getByLabel('前提仕様ID').fill('Q018-002');await p.getByRole('button',{name:'仕様依存を登録',exact:true}).click();await expect(p).toContainText('登録済み依存関係 1件');
 await p.getByText('全体ネットワーク表示',{exact:true}).click();await expect(p.locator('canvas')).toBeVisible();await p.getByRole('button',{name:'拡大',exact:true}).click();await expect(p).toContainText('125%');
 page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Q018-002への依存を解除'}).click();await expect(p).toContainText('解除記録 1件');
 await p.getByText('解除済み依存関係',{exact:true}).click();page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'再登録',exact:true}).click();await expect(p).toContainText('登録済み依存関係 1件 ／ 解除記録 0件');
});
test('command shortcuts persist and storage audit reads saved data',async({page})=>{
 await open(page);const p=page.locator('.command-shortcuts');await p.getByText('ショートカットのカスタマイズ',{exact:true}).click();await p.getByRole('checkbox',{name:'保存・設定',exact:true}).check();await expect(p.getByRole('button',{name:'保存・設定へ',exact:true})).toBeVisible();
 await page.reload();await open(page);await p.getByRole('button',{name:'保存・設定へ',exact:true}).click();await page.getByRole('button',{name:'保存済みデータを監査'}).click();await expect(page.getByText(/保存形式・参照・循環検査合格/)).toBeVisible();
});

test('backup generations cap at three and preview without replacing active state',async({page})=>{
 await open(page);await settings(page);const p=page.getByRole('heading',{name:'バックアップ世代管理・容量確認'}).locator('..');
 for(let i=0;i<4;i++){await p.getByRole('button',{name:'確定データの世代を保存',exact:true}).click();await expect(p.getByRole('button',{name:'確定データの世代を保存',exact:true})).toBeEnabled();await expect(p.getByRole('button',{name:'この世代の復元をプレビュー'})).toHaveCount(Math.min(i+1,3));}
 await page.reload();await open(page);await settings(page);await p.getByRole('button',{name:'世代一覧を読み込む'}).click();await expect(p.getByRole('button',{name:'この世代の復元をプレビュー'})).toHaveCount(3);
 await p.getByRole('button',{name:'この世代の復元をプレビュー'}).first().click();await expect(page.getByRole('heading',{name:'復元プレビュー',exact:true})).toBeVisible();await page.getByRole('button',{name:'取消',exact:true}).click();await expect(page.getByRole('heading',{name:'復元プレビュー',exact:true})).toHaveCount(0);
});
test('network filters and layout have accessible controls at mobile width',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);await page.getByRole('button',{name:'管理室メニュー',exact:true}).click();await page.locator('aside').getByRole('button',{name:'公式仕様',exact:true}).click();await page.getByText('独立仕様依存関係の管理',{exact:true}).click();const p=page.locator('.dependency-planner');
 await p.getByText('全体ネットワーク表示',{exact:true}).click();await p.getByLabel('配置方式',{exact:true}).selectOption('depth');await p.getByLabel('議題別表示',{exact:true}).selectOption('Q018');await p.getByRole('checkbox',{name:'選択仕様の関連経路を強調'}).check();await expect(p.locator('canvas')).toBeVisible();await expect(p.getByRole('checkbox',{name:'選択仕様の関連経路を強調'})).toBeChecked();
});
test('milestone work compares declared effort and persists after reload',async({page})=>{
 await open(page);await create(page,'Work QA');await expect(page.getByRole('heading',{name:'Work QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();const p=page.locator('.milestone-planner');
 await p.getByLabel('マイルストーン対象作品').selectOption({label:'Work QA'});await p.getByLabel('マイルストーン名').fill('Effort');await p.getByLabel('開始日（任意）').fill('2027-01-01');await p.getByLabel('目標日').fill('2027-01-05');await p.getByRole('button',{name:'マイルストーンを登録',exact:true}).click();
 await p.getByText('進捗率・計画実績比較',{exact:true}).click();await p.getByLabel('進捗率（%）',{exact:true}).fill('40');await p.getByLabel('予定工数（時間）',{exact:true}).fill('10');await p.getByLabel('実績工数（時間）',{exact:true}).fill('12');await p.getByRole('button',{name:'計画・実績を保存'}).click();await expect(p).toContainText('工数差 2 時間');await expect(p).toContainText('進捗申告 40%');
});

test('all sixteen rooms remain reachable through the mobile navigation with named heading',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);
 const names=['開発司令室','プロジェクト','公式仕様','設計資料','公式設定会議','開発進捗','実装タスク','品質保証','外部連携','AIチーム','専門管理','分析・報告','制作連携','横断検索','初期計画精査','保存・設定'];
 const menu=page.getByRole('button',{name:'管理室メニュー',exact:true});
 for(const name of names){await menu.click();const nav=page.locator('aside').getByRole('button',{name,exact:true});await expect(nav).toBeVisible();await nav.click();await expect(page.locator('main h1')).toHaveCount(1);await expect(page.locator('main h1')).toBeVisible();await expect(menu).toHaveAttribute('aria-expanded','false');}
});

test('milestone restore and dashboard aggregate retain the recorded work',async({page})=>{
 await open(page);await create(page,'Aggregate QA');await expect(page.getByRole('heading',{name:'Aggregate QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();const p=page.locator('.milestone-planner');
 await p.getByLabel('マイルストーン対象作品').selectOption({label:'Aggregate QA'});await p.getByLabel('マイルストーン名').fill('Effort QA');await p.getByLabel('目標日').fill('2027-01-05');await p.getByRole('button',{name:'マイルストーンを登録',exact:true}).click();
 await p.getByText('進捗率・計画実績比較',{exact:true}).click();await p.getByLabel('進捗率（%）',{exact:true}).fill('40');await p.getByLabel('予定工数（時間）',{exact:true}).fill('10');await p.getByLabel('実績工数（時間）',{exact:true}).fill('12');await p.getByLabel('実績開始日',{exact:true}).fill('2027-01-01');await p.getByLabel('実績終了日',{exact:true}).fill('2027-01-06');await p.getByLabel('工数超過理由（自己申告）').fill('ＡＢＣ  QA');await p.getByRole('button',{name:'計画・実績を保存'}).click();await expect(p).toContainText('工数差 2 時間');
 page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'削除',exact:true}).click();await expect(p).toContainText('削除済みマイルストーン（1件）');await p.getByText('削除済みマイルストーン（1件）',{exact:true}).click();page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'削除済みマイルストーンを復元'}).click();await expect(p).toContainText('完了申告 0/1件');
 await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();const dashboard=page.locator('.work-dashboard');await dashboard.getByLabel('実績集計作品',{exact:true}).selectOption({label:'Aggregate QA'});await expect(dashboard).toContainText('工数超過 1件');await expect(dashboard).toContainText('12.00 h');
 await dashboard.getByLabel('集計日付基準').selectOption('actual-end');await dashboard.getByLabel('集計開始日（実績終了日基準）').fill('2027-01-06');await dashboard.getByLabel('集計終了日（実績終了日基準）').fill('2027-01-06');await expect(dashboard).toContainText('工数超過 1件');await dashboard.getByText('工数超過理由の集計（1分類）',{exact:true}).click();await dashboard.getByLabel('工数超過理由の集計方法').selectOption('normalized');await expect(dashboard).toContainText('abc qa');await expect(dashboard).toContainText('元の表記：ＡＢＣ QA');await dashboard.getByLabel('集計日付基準').selectOption('milestone-due');await expect(dashboard).toContainText('工数超過 0件');
});
test('individual backup generation deletion preserves the other snapshot',async({page})=>{
 await open(page);await settings(page);const p=page.getByRole('heading',{name:'バックアップ世代管理・容量確認'}).locator('..');
 for(let i=0;i<2;i++){await p.getByRole('button',{name:'確定データの世代を保存',exact:true}).click();await expect(p.getByRole('button',{name:'この世代の復元をプレビュー'})).toHaveCount(i+1)}
 page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'この世代を削除',exact:true}).first().click();await expect(p.getByRole('button',{name:'この世代の復元をプレビュー'})).toHaveCount(1);
 await p.getByText('世代の整合性・競合確認',{exact:true}).click();await p.getByRole('button',{name:'非破壊で復元可能性を検査'}).click();await expect(p).toContainText('整合性検査合格・差分 0件');
});
test('named search presets and optional virtual results preserve search access',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'横断検索',exact:true}).click();
 await page.getByLabel('横断検索キーワード').fill('Q018');await page.getByLabel('検索対象管理室',{exact:true}).selectOption('specs');await page.getByText('複数検索プリセット',{exact:true}).click();await page.getByLabel('プリセット名').fill('Initial');await page.getByRole('button',{name:'名前付き条件を保存'}).click();await expect(page.getByText('Initial',{exact:true})).toBeVisible();
 await page.getByLabel('横断検索キーワード').fill('other');await page.getByRole('button',{name:'適用',exact:true}).click();await expect(page.getByLabel('横断検索キーワード')).toHaveValue('Q018');await page.getByRole('checkbox',{name:'省描画スクロール（固定行・最大8件描画）'}).check();await expect(page.locator('.virtual-hit')).toHaveCount(8);
});

test('command widget settings reorder and hide without losing project access',async({page})=>{
 await open(page);const p=page.locator('.command-widgets');await p.getByText('司令室ウィジェット配置・表示設定',{exact:true}).click();await p.getByRole('button',{name:'開発実績を上へ',exact:true}).click();await expect(p.locator('.work-dashboard')).toBeVisible();
 await p.getByRole('checkbox',{name:'開発実績',exact:true}).uncheck();await expect(p.locator('.work-dashboard')).toHaveCount(0);await page.reload();await open(page);await expect(p.locator('.work-dashboard')).toHaveCount(0);
 await p.getByText('司令室ウィジェット配置・表示設定',{exact:true}).click();await p.getByRole('button',{name:'初期配置に戻す',exact:true}).click();await expect(p.locator('.work-dashboard')).toBeVisible();
});
test('cross-project plan template adds shifted milestones without changing source',async({page})=>{
 await open(page);await create(page,'Source Plan');await expect(page.getByRole('heading',{name:'Source Plan',exact:true})).toBeVisible();
 await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();await create(page,'Target Plan');await expect(page.getByRole('heading',{name:'Target Plan',exact:true})).toBeVisible();
 await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();const p=page.locator('.milestone-planner');await p.getByLabel('マイルストーン対象作品').selectOption({label:'Source Plan'});await p.getByLabel('マイルストーン名').fill('Design phase');await p.getByLabel('開始日（任意）').fill('2027-01-01');await p.getByLabel('目標日').fill('2027-01-05');await p.getByRole('button',{name:'マイルストーンを登録',exact:true}).click();await expect(p).toContainText('完了申告 0/1件');
 await page.getByText('開発計画テンプレート・作品間複製',{exact:true}).click();await page.getByLabel('複製元作品',{exact:true}).selectOption({label:'Source Plan'});await page.getByLabel('計画テンプレート名').fill('Design template');await page.getByRole('button',{name:'計画テンプレートを作成'}).click();await page.getByLabel('複製先作品',{exact:true}).selectOption({label:'Target Plan'});await page.getByLabel('計画基準日').fill('2027-02-01');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'開発計画を複製',exact:true}).click();await expect(page.getByText('開発計画を複製しました',{exact:true})).toBeVisible();await p.getByLabel('マイルストーン対象作品').selectOption({label:'Target Plan'});await expect(p).toContainText('2027-02-05');
});

test('all sixteen desktop rooms have named navigation, unique main landmark and heading',async({page})=>{
 await open(page);
 const nav=page.locator('aside'),names=['開発司令室','プロジェクト','公式仕様','設計資料','公式設定会議','開発進捗','実装タスク','品質保証','外部連携','AIチーム','専門管理','分析・報告','制作連携','横断検索','初期計画精査','保存・設定'];
 for(const name of names){const button=nav.getByRole('button',{name,exact:true});await expect(button).toBeVisible();await button.click();await expect(button).toHaveAttribute('aria-current','page');await expect(page.getByRole('main')).toHaveCount(1);await expect(page.getByRole('main').getByRole('heading',{level:1})).toHaveCount(1);await expect(page.getByRole('main').getByRole('heading',{level:1})).toBeVisible()}
});

test('validated template JSON persists in full backup and rejects cyclic input',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();await page.getByText('開発計画テンプレート・作品間複製',{exact:true}).click();await page.getByText('JSON入出力・編集',{exact:true}).click();
 const t={name:'JSON Plan',items:[{title:'Design',dueOffset:4,startOffset:0,specIds:['Q018-001'],plannedHours:10,prerequisites:[]}]};await page.getByLabel('計画テンプレートJSON',{exact:true}).fill(JSON.stringify(t));await page.getByRole('button',{name:'JSONを新規候補として検証'}).click();await page.getByRole('button',{name:'テンプレートを確定保存'}).click();await expect(page.getByText('計画テンプレートを保存しました',{exact:true})).toBeVisible();await expect(page.getByText('JSON Plan',{exact:true})).toBeVisible();
 await page.reload();await open(page);await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();await page.getByText('開発計画テンプレート・作品間複製',{exact:true}).click();await expect(page.getByText('JSON Plan',{exact:true})).toBeVisible();
});
test('batch schedule editing shifts selected due dates and keeps unselected dates',async({page})=>{
 await open(page);await create(page,'Batch Plan');await expect(page.getByRole('heading',{name:'Batch Plan',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();const p=page.locator('.milestone-planner');await p.getByLabel('マイルストーン対象作品').selectOption({label:'Batch Plan'});
 for(const title of ['Alpha','Beta']){await p.getByLabel('マイルストーン名').fill(title);await p.getByLabel('目標日').fill('2027-01-05');await p.getByRole('button',{name:'マイルストーンを登録',exact:true}).click();await expect(p.getByLabel('マイルストーン名')).toHaveValue('')}
 await p.getByText('日程の一括編集',{exact:true}).click();await p.getByRole('checkbox',{name:'Alpha ／ 2027-01-05',exact:true}).check();await p.getByLabel('移動日数（負数で前倒し）').fill('2');page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'選択日程を一括変更'}).click();await expect(p.getByRole('checkbox',{name:'Alpha ／ 2027-01-07',exact:true})).toBeVisible();await expect(p.getByRole('checkbox',{name:'Beta ／ 2027-01-05',exact:true})).toBeVisible();await p.getByRole('checkbox',{name:'Alpha ／ 2027-01-07',exact:true}).check();await p.getByLabel('追加する正式仕様ID（既存仕様は保持）').fill('Q018-064');page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'選択詳細を一括変更'}).click();await expect(page.getByText('マイルストーン詳細を一括変更しました',{exact:true})).toBeVisible();await expect(p.locator('.entry-card').filter({has:page.getByText('Alpha',{exact:true})})).toContainText('Q018-064');
});

test('expanded command widgets migrate the old three-widget settings',async({page})=>{
 await page.addInitScript(()=>{if(!localStorage.getItem('jdd-command-widgets-v1'))localStorage.setItem('jdd-command-widgets-v1',JSON.stringify({order:['review','work','shortcuts'],hidden:[]}))});await open(page);
 const p=page.locator('.command-widgets');await p.getByText('司令室ウィジェット配置・表示設定',{exact:true}).click();await expect(p.locator('.widget-config-row')).toHaveCount(9);await expect(p.locator('.widget-config-row').first()).toContainText('公開前品質');await p.getByRole('checkbox',{name:'操作履歴',exact:true}).uncheck();await expect(p.getByRole('heading',{name:'最近の操作',exact:true})).toHaveCount(0);await expect(page.getByRole('heading',{name:'重要な未確認事項',exact:true})).toBeVisible();
});
test('search opens exact project record and returns to full project list',async({page})=>{
 await open(page);await create(page,'Search focus QA');await expect(page.getByRole('heading',{name:'Search focus QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();await create(page,'Other project QA');await expect(page.getByRole('heading',{name:'Other project QA',exact:true})).toBeVisible();
 await page.locator('aside').getByRole('button',{name:'横断検索',exact:true}).click();await page.getByLabel('横断検索キーワード').fill('Search focus QA');await page.getByRole('button',{name:'作品詳細を開く',exact:true}).click();await expect(page.locator('.project')).toHaveCount(1);await expect(page.locator('.project details')).toHaveAttribute('open','');await expect(page.locator('.project')).toContainText('Search focus QA');await page.getByRole('button',{name:'作品一覧に戻る'}).click();await expect(page.locator('.project')).toHaveCount(2);
});
test('invalid backup inspection never overwrites current project data',async({page})=>{
 await open(page);await create(page,'Preserved QA');await expect(page.getByRole('heading',{name:'Preserved QA',exact:true})).toBeVisible();await settings(page);await page.getByText('破損バックアップの非破壊検査',{exact:true}).click();await page.getByLabel('検査用バックアップJSON',{exact:true}).setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{')});await expect(page.getByText(/検証不合格 ／ JSON構文/)).toBeVisible();await expect(page.getByText(/登録 1 件/)).toBeVisible();
});
test('two tabs save independent backup generations without dropping either',async({page,context})=>{
 await open(page);await settings(page);const other=await context.newPage();await open(other);await settings(other);const a=page.getByRole('button',{name:'確定データの世代を保存',exact:true}),b=other.getByRole('button',{name:'確定データの世代を保存',exact:true});await Promise.all([a.click(),b.click()]);await expect(page.getByText('確定データの世代保存が完了しました',{exact:true})).toBeVisible();await expect(other.getByText('確定データの世代保存が完了しました',{exact:true})).toBeVisible();await page.getByRole('button',{name:'世代一覧を読み込む'}).click();await expect(page.getByRole('button',{name:'この世代の復元をプレビュー'})).toHaveCount(2);await other.close();
});

test('all management rooms expose individual workspace identity in both themes on mobile',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);
 const names=['開発司令室','プロジェクト','公式仕様','設計資料','公式設定会議','開発進捗','実装タスク','品質保証','外部連携','AIチーム','専門管理','分析・報告','制作連携','横断検索','初期計画精査','保存・設定'];
 const menu=page.getByRole('button',{name:'管理室メニュー',exact:true});
 for(const theme of ['dark','light']){if(theme==='light')await page.locator('header').getByRole('button',{name:'テーマ切替',exact:true}).click();
 for(let i=0;i<names.length;i++){await menu.click();await page.locator('aside').getByRole('button',{name:names[i],exact:true}).click();const p=page.locator('main .room-context');await expect(p).toBeVisible();await expect(p.locator('.room-index')).toHaveText(String(i+1).padStart(2,'0'));await expect(page.locator('main h1')).toHaveCount(1);await expect(page.locator('main h1')).toBeVisible();}}
});
test('optional project virtualization renders a bounded window and opens exact record',async({page})=>{
 await open(page);await settings(page);const stamp='2026-12-26T00:00:00Z';
 const projects=Array.from({length:80},(_,i)=>({id:'virtual-'+i,name:'Virtual '+String(i).padStart(3,'0'),description:'Synthetic fixture',genres:['ゲーム'],priority:'A',status:'企画',url:'',createdAt:stamp,updatedAt:stamp,archived:false,deleted:false}));
 await page.getByLabel('JSONファイル選択',{exact:true}).setInputFiles({name:'virtual.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:1,projects,history:[]}))});await page.getByRole('button',{name:'復元する',exact:true}).click();await confirm(page);await expect(page.getByText(/登録 80 件/)).toBeVisible();
 await page.locator('aside').getByRole('button',{name:'プロジェクト',exact:true}).click();await page.getByRole('checkbox',{name:'作品一覧の省描画モード'}).check();await expect(page.locator('.project-virtual-row')).toHaveCount(10);await page.locator('.project-virtual-viewport').evaluate(el=>el.scrollTop=el.scrollHeight);await expect(page.getByRole('button',{name:'Virtual 079の詳細を開く'})).toBeVisible();await page.getByRole('button',{name:'Virtual 079の詳細を開く'}).click();await expect(page.locator('.project')).toHaveCount(1);await expect(page.getByRole('heading',{name:'Virtual 079',exact:true})).toBeVisible();
});

test('portfolio dependency management blocks cyclic prerequisites and supports project report',async({page})=>{
 await open(page);await create(page,'Portfolio A');await expect(page.getByRole('heading',{name:'Portfolio A',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();await create(page,'Portfolio B');await expect(page.getByRole('heading',{name:'Portfolio B',exact:true})).toBeVisible();
 await page.locator('aside').getByRole('button',{name:'分析・報告',exact:true}).click();const p=page.locator('.portfolio-dashboard');await p.getByRole('checkbox',{name:'比較対象：Portfolio A'}).check();await p.getByRole('checkbox',{name:'比較対象：Portfolio B'}).check();await expect(p.getByRole('heading',{name:'複数作品の進捗比較（最大6作品）'})).toBeVisible();await expect(p.getByLabel('Portfolio Aの実装報告率')).toBeVisible();await expect(p.getByLabel('Portfolio Bの実装報告率')).toBeVisible();await p.getByRole('button',{name:'作品別開発状況を開く：Portfolio A'}).click();await p.getByLabel('前提作品',{exact:true}).selectOption({label:'Portfolio B'});await p.getByRole('button',{name:'前提作品を登録'}).click();await expect(page.getByText('作品依存を登録しました',{exact:true})).toBeVisible();await p.getByRole('button',{name:'作品別開発状況を開く：Portfolio B'}).click();await p.getByLabel('前提作品',{exact:true}).selectOption({label:'Portfolio A'});await p.getByRole('button',{name:'前提作品を登録'}).click();await expect(p.getByRole('alert')).toContainText('作品依存循環');const dl=page.waitForEvent('download');await p.getByRole('button',{name:'作品別開発報告書出力'}).click();const report=await readFile((await (await dl).path())!,'utf8');expect(report).toContain('Portfolio B');expect(report).toContain('全登録版の参考品質条件充足');await p.getByText('作品別開発履歴・日程',{exact:true}).click();const timeline=p.getByRole('region',{name:'作品別履歴一覧'});await expect(timeline.locator('.history-window-row')).toHaveCount(2);await p.getByLabel('作品履歴の分類').selectOption('作品');await timeline.getByLabel('履歴内検索').fill('作品登録');await expect(timeline.locator('.history-window-row')).toHaveCount(1);await p.getByText(/作品別の参考完成条件（/).click();await expect(p.getByText('未充足：全登録版の参考品質条件充足',{exact:true})).toBeVisible();await p.getByRole('button',{name:'作品別開発状況を開く：Portfolio A'}).click();page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'依存解除',exact:true}).click();await expect(page.getByText('作品依存を解除しました',{exact:true})).toBeVisible();await p.getByLabel('前提作品',{exact:true}).selectOption({label:'Portfolio B'});page.once('dialog',d=>d.accept());await p.getByRole('button',{name:'前提作品を再登録',exact:true}).click();await expect(page.getByText('作品依存を再登録しました',{exact:true})).toBeVisible();
});

test('version-specific completion criteria preserve manual history and cannot bypass default gate',async({page})=>{
 await open(page);await create(page,'Condition QA');await expect(page.getByRole('heading',{name:'Condition QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:/開発進捗/}).click();await page.getByLabel('対象作品',{exact:true}).selectOption({label:'Condition QA'});await page.getByLabel('バージョン名',{exact:true}).fill('v0.1.0');await page.getByRole('button',{name:'バージョンを登録',exact:true}).click();await expect(page.getByText('バージョンを登録しました',{exact:true})).toBeVisible();await page.getByLabel('管理バージョン',{exact:true}).selectOption({label:'Condition QA / v0.1.0'});await page.getByLabel('追加完成条件名').fill('Manual device QA');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'追加完成条件を登録',exact:true}).click();await expect(page.getByText('版固有条件を登録しました',{exact:true})).toBeVisible();await page.getByLabel('追加条件の結果').selectOption('met');await page.getByLabel('追加条件の確認根拠').fill('Fixture only');await page.getByRole('button',{name:'追加条件の確認結果を記録'}).click();await expect(page.getByText('最新：充足申告',{exact:true})).toBeVisible();await expect(page.getByText('参考条件未充足',{exact:true})).toBeVisible();
});
test('workspace bundle round trip preview does not silently restore',async({page})=>{
 await open(page);await create(page,'Bundle QA');await expect(page.getByRole('heading',{name:'Bundle QA',exact:true})).toBeVisible();await settings(page);const dl=page.waitForEvent('download');await page.getByRole('button',{name:'統合バックアップ出力',exact:true}).click();const path=await (await dl).path();const buffer=await readFile(path!);const archive=JSON.parse(buffer.toString('utf8'));expect(archive.data.projects).toHaveLength(1);expect(archive.kind).toBe('jdd-workspace-bundle');archive.preferences.settings['jdd-theme']='light';archive.githubSnapshots=[{repo:'example/repo',at:'2027-01-01T00:00:00Z',commits:[],branches:[],pulls:[],runs:[],pages:'',errors:[]}];await page.getByLabel('統合バックアップ検査',{exact:true}).setInputFiles({name:'bundle.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(archive))});await expect(page.getByText('作品データの形式・復元候補検査合格（未適用）',{exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'復元プレビュー'})).toHaveCount(0);page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'検証済み表示設定を適用'}).click();expect(await page.evaluate(()=>localStorage.getItem('jdd-theme'))).toBe('light');page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'GitHub取得履歴を安全に統合'}).click();await expect(page.getByText('GitHub取得履歴を統合しました：1件',{exact:true})).toBeVisible();expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('jdd-github-snapshots-v1')??'[]').length)).toBe(1);await page.getByRole('button',{name:'作品データを既存の復元プレビューへ'}).click();await expect(page.getByRole('heading',{name:'復元プレビュー'})).toBeVisible();await page.getByRole('button',{name:'取消',exact:true}).click();await expect(page.getByText(/登録 1 件/)).toBeVisible();
});

test('formal coverage opens selected group and exact SHA detail, exports bounded candidates',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'初期計画精査',exact:true}).click();const coverage=page.locator('.specification-coverage');await coverage.getByText('全2,950仕様の議題別照合・次期開発候補',{exact:true}).click();await expect(coverage.getByText('全仕様枠 2950件 ／ 照合要対応 2950件')).toBeVisible();await coverage.getByRole('button',{name:'候補を選択：Q018',exact:true}).click();await coverage.getByLabel('候補抽出件数').selectOption('10');const dl=page.waitForEvent('download');await coverage.getByRole('button',{name:'開発候補JSON出力'}).click();const p=JSON.parse(await readFile((await (await dl).path())!,'utf8'));expect(p.items).toHaveLength(10);expect(p.scope).toBe('Q018');await coverage.getByRole('button',{name:'Q018-001の照合詳細'}).click();await expect(page.locator('.spec-detail')).toContainText(p.sha);await expect(page.locator('.spec-detail')).toContainText('Q018-001');
});
test('compact specification pages preserve full search and exact detail',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'公式仕様',exact:true}).click();await page.getByLabel('議題選択').selectOption('Q016');await page.getByRole('checkbox',{name:'仕様一覧の省描画モード（40件ずつ）'}).check();await expect(page.locator('.spec-row')).toHaveCount(40);await page.getByRole('button',{name:'次の仕様ページ'}).click();await expect(page.locator('.spec-row').first()).toContainText('Q016-041');await page.getByLabel('仕様検索').fill('Q016-320');await expect(page.locator('.spec-row')).toHaveCount(1);await page.getByRole('button',{name:'Q016-320の詳細'}).click();await expect(page.locator('.spec-detail')).toContainText('Q016-320');
});
test('room overview cards use readable theme contrast and named related navigation',async({page})=>{
 test.setTimeout(90000);await open(page);await page.setViewportSize({width:390,height:844});const theme=page.locator('header').getByRole('button',{name:'テーマ切替',exact:true});for(let mode=0;mode<2;mode++){for(let i=0;i<16;i++){await page.getByRole('button',{name:'管理室メニュー',exact:true}).click();await page.locator('aside button').nth(i).click();const room=page.getByRole('region',{name:'管理室ダッシュボード'});await expect(room.locator('dd')).toHaveCount(3);const ratios=await room.locator('dd,dt').evaluateAll(nodes=>{function rgb(s:string){return (s.match(/[\d.]+/g)??[]).slice(0,3).map(Number)}function lum(v:number[]){return v.map(n=>{const c=n/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4}).reduce((n,c,i)=>n+c*[.2126,.7152,.0722][i],0)}return nodes.map(n=>{const f=lum(rgb(getComputedStyle(n).color)),b=lum(rgb(getComputedStyle(n.parentElement!).backgroundColor));return (Math.max(f,b)+.05)/(Math.min(f,b)+.05)})});expect(ratios.every(n=>n>=4.5)).toBeTruthy();await room.getByText('この管理室の操作ガイド',{exact:true}).click();const buttons=room.getByRole('button',{name:/関連室：/});await expect(buttons).toHaveCount(2);expect(await buttons.evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44))).toBeTruthy();await room.getByText('この管理室の操作ガイド',{exact:true}).click();}await theme.click();}await page.getByRole('button',{name:'管理室メニュー'}).click();await page.locator('aside button').first().click();const room=page.getByRole('region',{name:'管理室ダッシュボード'});await room.getByText('この管理室の操作ガイド',{exact:true}).click();await room.getByRole('button',{name:'関連室：統合分析',exact:true}).click();await expect(page.locator('main h1')).toHaveText('総合開発分析室');await expect(page.locator('main')).toBeFocused();
});

test('corrupt backup generation cannot prevent read-only export of valid sibling',async({page})=>{
 await open(page);await create(page,'Generation recovery QA');await settings(page);await page.getByRole('button',{name:'確定データの世代を保存',exact:true}).click();await expect(page.getByText('確定データの世代保存が完了しました',{exact:true})).toBeVisible();
 await page.evaluate(()=>new Promise<void>((resolve,reject)=>{const req=indexedDB.open('jdd-foundation-v1',1);req.onerror=()=>reject(req.error);req.onsuccess=()=>{const db=req.result,tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),q=store.get('manual-backup-generations-v1');q.onsuccess=()=>store.put([...q.result,{id:'corrupt-fixture',at:'invalid',data:{}}],'manual-backup-generations-v1');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}}}));
 await page.getByText('保存世代の個別非破壊検査',{exact:true}).click();await page.getByRole('button',{name:'保存世代を個別検査',exact:true}).click();await expect(page.getByText('検査 2件 ／ 合格 1件',{exact:true})).toBeVisible();const dl=page.waitForEvent('download');await page.getByRole('button',{name:'正常世代 1 をJSON出力',exact:true}).click();const data=JSON.parse(await readFile((await (await dl).path())!,'utf8'));expect(data.projects[0].name).toBe('Generation recovery QA');await expect(page.getByText(/登録 1 件/)).toBeVisible();
});

test('full operation history is bounded and finds the exact old record',async({page})=>{
 await open(page);await settings(page);const stamp='2026-12-26T00:00:00Z',history=Array.from({length:80},(_,i)=>({id:'history-'+i,at:stamp,action:'Fixture operation',target:'History '+String(i).padStart(3,'0')}));
 await page.getByLabel('JSONファイル選択',{exact:true}).setInputFiles({name:'history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:1,projects:[],history}))});await page.getByRole('button',{name:'復元する',exact:true}).click();await confirm(page);await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();await page.getByText('全操作履歴の省描画',{exact:true}).click();const room=page.getByRole('region',{name:'操作履歴一覧'});await expect(room.locator('.history-window-row')).toHaveCount(10);await room.getByLabel('履歴内検索').fill('History 079');await expect(room.locator('.history-window-row')).toHaveCount(1);await room.getByRole('button',{name:/履歴詳細：Fixture operation/}).click();await expect(room.locator('.history-window-detail')).toContainText('History 079');
});

test('Gantt inline date editing preserves existing record and rejects reversed dates',async({page})=>{
 await open(page);await create(page,'Gantt direct QA');await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();const p=page.locator('.milestone-planner');await p.getByLabel('マイルストーン対象作品').selectOption({label:'Gantt direct QA'});await p.getByLabel('マイルストーン名').fill('Direct plan');await p.getByLabel('開始日（任意）',{exact:true}).fill('2027-01-01');await p.getByLabel('目標日',{exact:true}).fill('2027-01-03');await p.getByRole('button',{name:'マイルストーンを登録',exact:true}).click();await p.getByText('開発スケジュール（ガント表示）',{exact:true}).click();await p.getByText('直接日程変更',{exact:true}).click();const editor=p.locator('.gantt-date-editor');await editor.getByLabel('ガント開始日').fill('2027-01-06');await expect(editor.getByRole('button',{name:'ガント日程を確定'})).toBeDisabled();await editor.getByLabel('ガント終了予定日',{exact:true}).fill('2027-01-08');page.once('dialog',d=>d.accept());await editor.getByRole('button',{name:'ガント日程を確定'}).click();await expect(page.getByText('ガント日程を更新しました',{exact:true})).toBeVisible();await expect(p.getByText(/目標日 2027-01-08/)).toBeVisible();
});

test('simulated quota failure keeps durable data and exports unsaved candidate without silent retry',async({page})=>{
 await open(page);await create(page,'Durable project');await expect(page.getByRole('heading',{name:'Durable project',exact:true})).toBeVisible();
 await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value:unknown,key?:IDBValidKey){if(key==='main')throw new DOMException('Simulated quota failure','QuotaExceededError');return put.call(this,value,key)}});
 await page.getByRole('button',{name:'編集',exact:true}).click();await page.getByLabel('名称（必須）').fill('Unsaved candidate');await page.getByRole('button',{name:'保存する',exact:true}).click();
 const panel=page.locator('.failed-save-recovery');await expect(panel).toContainText('保存容量不足');const dl=page.waitForEvent('download');await panel.getByRole('button',{name:'未保存候補をJSON出力'}).click();const data=JSON.parse(await readFile((await (await dl).path())!,'utf8'));expect(data.projects[0].name).toBe('Unsaved candidate');
 const durable=await page.evaluate(()=>new Promise<string>((resolve,reject)=>{const request=indexedDB.open('jdd-foundation-v1',1);request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,tx=db.transaction('state','readonly'),q=tx.objectStore('state').get('main');q.onsuccess=()=>resolve(q.result.projects[0].name);q.onerror=()=>reject(q.error);tx.oncomplete=()=>db.close()}}));expect(durable).toBe('Durable project');
 await page.reload();await open(page);await expect(page.locator('.failed-save-recovery')).toHaveCount(0);
});
test('20MiB import boundary rejects oversized files without retaining stale restore preview',async({page})=>{
 await open(page);await create(page,'Import boundary');await settings(page);const input=page.getByLabel('JSONファイル選択',{exact:true});
 await input.setInputFiles({name:'valid.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:1,projects:[],history:[]}))});await expect(page.getByRole('heading',{name:'復元プレビュー'})).toBeVisible();
 await input.setInputFiles({name:'oversize.json',mimeType:'application/json',buffer:Buffer.alloc(20*1024*1024+1,32)});await expect(page.getByRole('alert')).toContainText('20MiBを超えるファイルは取り込めません');await expect(page.getByRole('heading',{name:'復元プレビュー'})).toHaveCount(0);await expect(page.getByText(/登録 1 件/)).toBeVisible();
});
test('skip link transfers keyboard focus and all sixteen rooms expose names for visible form controls',async({page})=>{
 test.setTimeout(90000);await open(page);await page.setViewportSize({width:1280,height:844});const skip=page.getByRole('link',{name:'メインコンテンツへ移動'});await skip.focus();await page.keyboard.press('Enter');await expect(page.locator('main')).toBeFocused();
 for(let i=0;i<16;i++){await page.locator('aside button').nth(i).click();const missing=await page.locator('main input:not([type=hidden]),main select,main textarea').evaluateAll(nodes=>nodes.filter(node=>{const el=node as HTMLInputElement;const rect=el.getBoundingClientRect();if(!rect.width||!rect.height||getComputedStyle(el).visibility==='hidden')return false;const labelled=el.getAttribute('aria-labelledby')?.split(/\s+/).some(id=>document.getElementById(id)?.textContent?.trim());return !el.getAttribute('aria-label')?.trim()&&!labelled&&!el.title.trim()&&!Array.from(el.labels??[]).some(label=>label.textContent?.trim())}).map(el=>el.outerHTML.slice(0,160)));expect(missing,'unnamed visible form controls in workspace '+i).toEqual([])}
});

test('overdue queue filters release and milestone records and exports selected scope',async({page})=>{
 await open(page);await create(page,'Queue QA');await page.locator('aside').getByRole('button',{name:'開発進捗',exact:true}).click();await page.getByLabel('対象作品',{exact:true}).selectOption({label:'Queue QA'});await page.getByLabel('バージョン名',{exact:true}).fill('v0.1.0');
 await page.getByLabel('予定日',{exact:true}).fill('2020-01-02');await page.getByRole('button',{name:'バージョンを登録',exact:true}).click();await expect(page.getByText('バージョンを登録しました',{exact:true})).toBeVisible();const p=page.locator('.milestone-planner');await p.getByLabel('マイルストーン対象作品').selectOption({label:'Queue QA'});await p.getByLabel('マイルストーン名').fill('Old plan');await p.getByLabel('目標日',{exact:true}).fill('2020-01-01');await p.getByRole('button',{name:'マイルストーンを登録',exact:true}).click();const q=page.locator('.schedule-calendar');await q.getByText('期限超過の優先対応キュー（2件）',{exact:true}).click();await expect(q.locator('.overdue-row')).toHaveCount(2);await q.getByLabel('期限超過の対象').selectOption('release');await expect(q.locator('.overdue-row')).toHaveCount(1);await expect(q.locator('.overdue-row')).toContainText('v0.1.0');const dl=page.waitForEvent('download');await q.getByRole('button',{name:'期限超過キューをJSON出力'}).click();const data=JSON.parse(await readFile((await (await dl).path())!,'utf8'));expect(data.items).toHaveLength(1);expect(data.items[0].kind).toBe('release');
});

test('generation comparison exposes selected before and after field values without saving',async({page})=>{
 await open(page);await create(page,'Before comparison');await expect(page.getByRole('heading',{name:'Before comparison',exact:true})).toBeVisible();await settings(page);await page.getByRole('button',{name:'確定データの世代を保存',exact:true}).click();await expect(page.getByRole('button',{name:'この世代の復元をプレビュー'})).toHaveCount(1);
 await page.locator('aside').getByRole('button',{name:'プロジェクト',exact:true}).click();await page.getByRole('button',{name:'編集',exact:true}).click();await page.getByLabel('名称（必須）').fill('After comparison');await page.getByRole('button',{name:'保存する',exact:true}).click();await expect(page.getByText('プロジェクトを保存しました',{exact:true})).toBeVisible();await settings(page);await page.getByRole('button',{name:'確定データの世代を保存',exact:true}).click();await expect(page.getByRole('button',{name:'この世代の復元をプレビュー'})).toHaveCount(2);
 await page.getByText('バックアップ世代間比較',{exact:true}).click();await page.getByLabel('比較元世代').selectOption({index:2});await page.getByLabel('比較先世代').selectOption({index:1});await page.getByRole('button',{name:/差分詳細：作品 /}).click();const detail=page.locator('.generation-field-detail');await expect(detail).toContainText('変更前："Before comparison"');await expect(detail).toContainText('変更後："After comparison"');const dl=page.waitForEvent('download');await detail.getByRole('button',{name:'選択詳細差分をJSON出力'}).click();const out=JSON.parse(await readFile((await (await dl).path())!,'utf8'));expect(out.changes.some((c:{before:unknown;after:unknown})=>c.before==='Before comparison'&&c.after==='After comparison')).toBeTruthy();
});

test('central deleted record index restores a project without changing its archive state',async({page})=>{
 await open(page);await create(page,'Central recovery');await expect(page.getByRole('heading',{name:'Central recovery',exact:true})).toBeVisible();await page.locator('.project').getByRole('button',{name:'アーカイブ',exact:true}).click();await confirm(page);await expect(page.getByText('アーカイブしました',{exact:true})).toBeVisible();await page.locator('.tabs').getByRole('button',{name:'アーカイブ',exact:true}).click();await page.locator('.project').getByRole('button',{name:'削除',exact:true}).click();await confirm(page);await expect(page.getByText('ゴミ箱へ移動しました',{exact:true})).toBeVisible();await settings(page);
 const p=page.locator('.deleted-records');await p.getByLabel('削除済み記録の分類').selectOption('project');await p.getByLabel('削除済み記録検索').fill('Central recovery');const row=p.locator('.line').filter({hasText:'Central recovery'});await expect(row).toHaveCount(1);page.once('dialog',d=>d.accept());await row.getByRole('button',{name:'復元',exact:true}).click();await expect(page.getByText('作品を復元しました',{exact:true})).toBeVisible();await expect(row).toHaveCount(0);
 await page.locator('aside').getByRole('button',{name:'プロジェクト',exact:true}).click();await page.locator('.tabs').getByRole('button',{name:'アーカイブ',exact:true}).click();await expect(page.getByRole('heading',{name:'Central recovery',exact:true})).toBeVisible();
});

test('saved CI observations filter and export without changing snapshots',async({page})=>{
 await open(page);const before=await page.evaluate(()=>{const base={repo:'example/repo',at:'2027-01-01T00:00:00Z',commits:[],branches:[],pulls:[],runs:[{id:1,name:'CI',status:'completed',conclusion:'failure',sha:'a'.repeat(40)}],pages:'',errors:[]};const next={...base,at:'2027-01-02T00:00:00Z',runs:[{...base.runs[0],conclusion:'success'},{...base.runs[0],id:2,status:'in_progress',conclusion:'未確定'}]};const raw=JSON.stringify([base,next]);localStorage.setItem('jdd-github-snapshots-v1',raw);return raw;});await page.reload();await expect(page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true})).toBeEnabled();await page.locator('aside').getByRole('button',{name:'外部連携',exact:true}).click();await page.getByText('保存済みCI観測履歴（2実行）',{exact:true}).click();await page.getByLabel('CI履歴結果').selectOption('success');await expect(page.getByText('CI観測 1/2実行',{exact:true})).toBeVisible();await page.getByText('example/repo ／ CI ／ #1 ／ success（2観測）',{exact:true}).click();await expect(page.getByText(/2027-01-01T00:00:00Z ／ completed ／ failure/)).toBeVisible();const dl=page.waitForEvent('download');await page.getByRole('button',{name:'CI観測履歴をJSON出力'}).click();const path=await(await dl).path();const report=JSON.parse((await readFile(path!)).toString('utf8'));expect(report.runs).toHaveLength(1);expect(report.runs[0].observations).toHaveLength(2);expect(await page.evaluate(()=>localStorage.getItem('jdd-github-snapshots-v1'))).toBe(before);await page.getByLabel('CI履歴結果').selectOption('failure');await expect(page.getByRole('button',{name:'CI観測履歴をJSON出力'})).toBeDisabled();
});

test('individual GitHub observation removal preserves other records',async({page})=>{
 await open(page);await page.evaluate(()=>{const a={repo:'example/repo',at:'2027-01-01T00:00:00Z',commits:[],branches:[],pulls:[],runs:[],pages:'',errors:[]};localStorage.setItem('jdd-github-snapshots-v1',JSON.stringify([a,{...a,at:'2027-01-02T00:00:00Z'}]));});await page.reload();await expect(page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true})).toBeEnabled();await page.locator('aside').getByRole('button',{name:'外部連携',exact:true}).click();await page.getByText('保存済みGitHub取得履歴（2/10）',{exact:true}).click();const row=page.locator('.line').filter({hasText:'example/repo ／ 2027-01-01T00:00:00Z'});await expect(row).toHaveCount(1);page.once('dialog',d=>d.accept());await row.getByRole('button',{name:'この取得記録を削除',exact:true}).click();await expect(page.getByText('保存済みGitHub取得履歴（1/10）',{exact:true})).toBeVisible();const rows=await page.evaluate(()=>JSON.parse(localStorage.getItem('jdd-github-snapshots-v1')??'[]'));expect(rows).toHaveLength(1);expect(rows[0].at).toBe('2027-01-02T00:00:00Z');
});

test('portfolio allows optional recorded activity basis and exports the chosen basis',async({page})=>{
 await open(page);await create(page,'Activity QA');await expect(page.getByRole('heading',{name:'Activity QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:'分析・報告',exact:true}).click();const p=page.locator('.portfolio-dashboard');await expect(p.getByLabel('停滞判定基準')).toHaveValue('project');await p.getByLabel('停滞判定基準').selectOption('recorded');await expect(p.locator('.portfolio-row').filter({hasText:'Activity QA'})).toContainText('最終観測：');await p.getByRole('button',{name:'作品別開発状況を開く：Activity QA'}).click();const dl=page.waitForEvent('download');await p.getByRole('button',{name:'作品別開発報告書出力'}).click();const report=await readFile((await(await dl).path())!,'utf8');expect(report).toContain('停滞候補判定 関連記録を含む');expect(report).toContain('最終観測');await p.getByLabel('停滞判定基準').selectOption('project');await expect(p.getByLabel('停滞判定基準')).toHaveValue('project');
});

test('saved PR observations filter historical titles and export without changing storage',async({page})=>{
 await open(page);const before=await page.evaluate(()=>{const a={repo:'example/repo',at:'2027-01-01T00:00:00Z',commits:[],branches:[],pulls:[{number:1,title:'Old title',state:'open',sha:'a'.repeat(40)}],runs:[],pages:'',errors:[]};const b={...a,at:'2027-01-02T00:00:00Z',pulls:[{...a.pulls[0],title:'New title',state:'closed'}]};const raw=JSON.stringify([a,b,{...a,repo:'example/other'}]);localStorage.setItem('jdd-github-snapshots-v1',raw);return raw;});await page.reload();await expect(page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true})).toBeEnabled();await page.locator('aside').getByRole('button',{name:'外部連携',exact:true}).click();await page.getByText('保存済みPR観測履歴（2件）',{exact:true}).click();await page.getByLabel('PR履歴状態').selectOption('closed');await page.getByLabel('PR履歴検索').fill('Old title');await expect(page.getByText('PR観測 1/2件',{exact:true})).toBeVisible();await page.getByText('example/repo ／ #1 ／ closed（2観測）',{exact:true}).click();await expect(page.getByRole('link',{name:'GitHub PR記録'})).toHaveAttribute('href','https://github.com/example/repo/pull/1');const dl=page.waitForEvent('download');await page.getByRole('button',{name:'PR観測履歴をJSON出力'}).click();const report=JSON.parse(await readFile((await(await dl).path())!,'utf8'));expect(report.pulls).toHaveLength(1);expect(report.pulls[0].observations).toHaveLength(2);expect(await page.evaluate(()=>localStorage.getItem('jdd-github-snapshots-v1'))).toBe(before);
});


test('formal candidate pages preserve risk and exact export scope',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'初期計画精査',exact:true}).click();const coverage=page.locator('.specification-coverage');await coverage.getByText('全2,950仕様の議題別照合・次期開発候補',{exact:true}).click();await coverage.getByRole('button',{name:'候補を選択：Q018',exact:true}).click();await coverage.getByLabel('候補抽出件数').selectOption('10');await coverage.getByRole('combobox',{name:'照合リスク',exact:true}).selectOption('unverified');await expect(coverage.getByRole('button',{name:'Q018-001の照合詳細'})).toBeVisible();await coverage.getByRole('button',{name:'次の候補ページ'}).click();await expect(coverage.getByRole('button',{name:'Q018-011の照合詳細'})).toBeVisible();await expect(coverage.getByRole('button',{name:'Q018-001の照合詳細'})).toHaveCount(0);
 const dl=page.waitForEvent('download');await coverage.getByRole('button',{name:'開発候補JSON出力'}).click();const p=JSON.parse(await readFile((await (await dl).path())!,'utf8'));expect(p.risk).toBe('unverified');expect(p.page).toBe(2);expect(p.items[0].id).toBe('Q018-011');await coverage.getByRole('button',{name:'優先開発指示文を生成'}).click();await expect(coverage.getByLabel('仕様照合の開発指示（コピー用）')).toHaveValue(/ページ：2\/10/);
 await coverage.getByRole('combobox',{name:'照合リスク',exact:true}).selectOption('failed');await expect(coverage.getByText('条件に一致する要対応候補なし')).toBeVisible();await expect(coverage.getByRole('button',{name:'次の候補ページ'})).toBeDisabled();await expect(coverage.getByRole('button',{name:'優先開発指示文を生成'})).toBeDisabled();await expect(coverage.getByLabel('仕様照合の開発指示（コピー用）')).toHaveCount(0);
});


test('formal full audit export includes all scoped IDs independently of candidate page and risk',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'初期計画精査',exact:true}).click();const coverage=page.locator('.specification-coverage');await coverage.getByText('全2,950仕様の議題別照合・次期開発候補',{exact:true}).click();await coverage.getByRole('button',{name:'候補を選択：Q018',exact:true}).click();await coverage.getByLabel('候補抽出件数').selectOption('10');await coverage.getByRole('button',{name:'候補を表示：対象SHAの受入未記録',exact:true}).click();await coverage.getByRole('button',{name:'次の候補ページ'}).click();const region=coverage.getByRole('region',{name:'仕様照合リスク集計'});await expect(region).toContainText('全 100件 ／ 要対応 100件');const dl=page.waitForEvent('download');await region.getByRole('button',{name:'対象全仕様の照合JSON出力'}).click();const report=JSON.parse(await readFile((await (await dl).path())!,'utf8'));expect(report.scope).toBe('Q018');expect(report.items).toHaveLength(100);expect(report.items[0].id).toBe('Q018-001');expect(report.items.at(-1).id).toBe('Q018-100');expect(report.counts.failed).toBe(0);expect(report.counts.unverified).toBe(100);
});


test('initial individual acceptance review pages all IDs and exports all 100 despite filter',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'初期計画精査',exact:true}).click();const coverage=page.locator('.specification-coverage');await coverage.getByText('全2,950仕様の議題別照合・次期開発候補',{exact:true}).click();await coverage.getByRole('button',{name:'候補を選択：Q018',exact:true}).click();const region=coverage.getByRole('region',{name:'初期100項目の個別試験照合'});await expect(region).toContainText('旧CIの部分証拠 55/100件 ／ 対象SHAの手動受入 0/100件');await region.getByLabel('初期個別試験の状態').selectOption('missing');await region.getByRole('button',{name:'次の個別試験ページ'}).click();await expect(region.getByRole('button',{name:'Q018-011の個別試験詳細'})).toBeVisible();await region.getByLabel('初期個別試験の状態').selectOption('retest');await expect(region.getByText('条件に一致する個別試験なし')).toBeVisible();const dl=page.waitForEvent('download');await region.getByRole('button',{name:'初期100項目の個別試験JSON出力'}).click();const report=JSON.parse(await readFile((await (await dl).path())!,'utf8'));expect(report.items).toHaveLength(100);expect(report.counts.missing).toBe(100);expect(report.baselinePartial).toBe(55);expect(report.awaitingRetest).toBe(0);
});


test('Q018-021 individual: reactor SVG loads and renders as header image',async({page,request})=>{
 await open(page);const response=await request.get('/icon.svg');expect(response.ok()).toBeTruthy();const source=await response.text();expect(source).toContain('viewBox="0 0 512 512"');expect(source).toContain('<circle');expect(source).toContain('<path');const image=page.locator('header img');await expect(image).toBeVisible();await expect.poll(()=>image.evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth>0)).toBe(true);
});
test('Q018-022 individual: wordmark visible in desktop and mobile header',async({page})=>{
 await open(page);for(const width of [1280,390]){await page.setViewportSize({width,height:844});await expect(page.locator('header .brand strong')).toHaveText('JARVIS');await expect(page.locator('header .brand small')).toHaveText('DEVELOPMENT DESK');await expect(page.locator('header .brand')).toBeVisible();}
});
test('Q018-023 individual: rounded square source and both generated PNG dimensions',async({request})=>{
 const svg=await request.get('/icon.svg');expect(svg.ok()).toBeTruthy();expect(await svg.text()).toMatch(/<rect width="512" height="512" rx="112"/);for(const size of [192,512]){const r=await request.get('/icon-'+size+'.png');expect(r.ok()).toBeTruthy();const bytes=await r.body();expect(bytes.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(bytes.readUInt32BE(16)).toBe(size);expect(bytes.readUInt32BE(20)).toBe(size);}
});
test('Q018-024 individual: midnight blue is applied to rendered application',async({page})=>{
 await open(page);await expect(page.locator('.app')).toHaveCSS('background-color','rgb(16, 27, 44)');await expect(page.locator('.app')).toHaveCSS('color','rgb(224, 237, 248)');
});
test('Q018-025 individual: shared design tokens resolve on actual elements in both themes',async({page})=>{
 await open(page);const app=page.locator('.app');const snapshot=()=>app.evaluate(el=>{const c=getComputedStyle(el);return ['--bg','--panel','--accent','--fg','--line','--buttonText','--side'].map(k=>c.getPropertyValue(k).trim().toLowerCase())});expect(await snapshot()).toEqual(['#101b2c','#1d2e44','#9bc6eb','#e0edf8','#3b5069','#102034','#142236']);await page.locator('header').getByRole('button',{name:'テーマ切替',exact:true}).click();expect(await snapshot()).toEqual(['#f0f4f9','#fff','#285d96','#20354e','#cbd8e5','white','#e4edf5']);
});
test('Q018-026 individual: shared typography and heading scale are applied',async({page})=>{
 await open(page);const info=await page.evaluate(()=>({body:getComputedStyle(document.body).fontFamily,button:getComputedStyle(document.querySelector('header button')!).fontFamily,h1:parseFloat(getComputedStyle(document.querySelector('main h1')!).fontSize),app:parseFloat(getComputedStyle(document.querySelector('.app')!).fontSize)}));expect(info.body).toContain('system-ui');expect(info.button).toContain('system-ui');expect(info.h1).toBeGreaterThan(info.app);
});
test('Q018-027 individual: default dark theme and explicit light-to-dark transition',async({page})=>{
 await open(page);const app=page.locator('.app'),button=page.locator('header').getByRole('button',{name:'テーマ切替',exact:true});await expect(app).not.toHaveClass('app light');await button.click();await expect(app).toHaveCSS('background-color','rgb(240, 244, 249)');await button.click();await expect(app).toHaveCSS('background-color','rgb(16, 27, 44)');await expect(button).toHaveAttribute('aria-pressed','false');
});
test('Q018-030 individual: manifest and favicon references resolve with declared icons',async({page,request})=>{
 await open(page);await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href','./manifest.webmanifest');await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href','./icon.svg');const r=await request.get('/manifest.webmanifest');expect(r.ok()).toBeTruthy();const m=await r.json();expect(m.name).toBe('JARVIS DEVELOPMENT DESK');expect(m.start_url).toBe('./');expect(m.scope).toBe('./');expect(m.icons.map((x:{sizes:string})=>x.sizes)).toEqual(['192x192','512x512','any']);for(const icon of m.icons)expect((await request.get('/'+icon.src)).ok()).toBeTruthy();
});
test('Q018-031 individual: shared header persists across room navigation',async({page})=>{
 await page.setViewportSize({width:1280,height:844});await open(page);const header=page.locator('header');await expect(header).toHaveCount(1);await expect(header).toHaveCSS('position','sticky');await page.locator('aside').getByRole('button',{name:'プロジェクト',exact:true}).click();await expect(page.getByRole('heading',{name:'プロジェクト管理室',exact:true})).toBeVisible();await expect(header).toBeVisible();await expect(header.locator('.brand strong')).toHaveText('JARVIS');
});
test('Q018-032 individual: desktop sidebar opens the chosen workspace and tracks current room',async({page})=>{
 await page.setViewportSize({width:1280,height:844});await open(page);const nav=page.locator('aside');await expect(nav).toBeVisible();await expect(nav.locator('button')).toHaveCount(16);const target=nav.getByRole('button',{name:'プロジェクト',exact:true});await target.click();await expect(target).toHaveAttribute('aria-current','page');await expect(nav.getByRole('button',{name:'開発司令室',exact:true})).not.toHaveAttribute('aria-current','page');await expect(page.getByRole('heading',{name:'プロジェクト管理室',exact:true})).toBeVisible();
});
test('Q018-033 individual: mobile bottom navigation opens projects and tracks current screen',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);const nav=page.locator('nav.bottom');await expect(nav).toBeVisible();await expect(nav.getByRole('button')).toHaveCount(4);const target=nav.getByRole('button',{name:'プロジェクト',exact:true});await target.click();await expect(target).toHaveAttribute('aria-current','page');await expect(page.getByRole('heading',{name:'プロジェクト管理室',exact:true})).toBeVisible();
});
test('Q018-039 individual: narrow and wide home layouts do not overflow viewport',async({page})=>{
 await open(page);for(const width of [1280,768,390,320]){await page.setViewportSize({width,height:844});await expect(page.locator('main h1')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();}
});

test('Q018-028 individual: light theme survives reload and can return to dark',async({page})=>{
 await open(page);const theme=page.locator('header').getByRole('button',{name:'テーマ切替',exact:true});await theme.click();await expect(page.locator('.app')).toHaveClass('app light');await page.reload();await open(page);await expect(page.locator('.app')).toHaveClass('app light');await theme.click();await expect(theme).toHaveAttribute('aria-pressed','false');
});
test('Q018-034 individual: desktop room transition updates active room and focus',async({page})=>{
 await page.setViewportSize({width:1280,height:844});await open(page);const nav=page.locator('aside');for(const name of ['公式仕様','初期計画精査','開発司令室']){const target=nav.getByRole('button',{name,exact:true});await target.click();await expect(target).toHaveAttribute('aria-current','page');await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);await expect(page.locator('main')).toBeFocused();await expect(page.locator('main h1')).toBeVisible();}
});
test('Q018-035 individual: shared panel and button styles apply to project form',async({page})=>{
 await open(page);await page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true}).click();const form=page.locator('form.panel.form'),save=form.getByRole('button',{name:'保存する',exact:true});await expect(form).toBeVisible();await expect(form).toHaveCSS('border-radius','14px');await expect(save).toHaveCSS('border-radius','9px');expect(await save.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
});
test('Q018-036 individual: required project form fields reject empty name and genre',async({page})=>{
 await open(page);await page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true}).click();const form=page.locator('form.panel.form'),name=form.getByLabel('名称（必須）'),genre=form.getByLabel('ジャンル（必須・読点で複数指定）');await expect(name).toHaveAttribute('required','');await expect(genre).toHaveAttribute('required','');await name.fill('');await genre.fill('');expect(await form.evaluate((el:HTMLFormElement)=>el.checkValidity())).toBe(false);await name.fill('Required QA');await genre.fill('ゲーム');expect(await form.evaluate((el:HTMLFormElement)=>el.checkValidity())).toBe(true);
});
test('Q018-037 individual: archive dialog is modal and cancel preserves project',async({page})=>{
 await open(page);await create(page,'Dialog QA');const card=page.locator('.project').filter({hasText:'Dialog QA'});await expect(card).toBeVisible();await card.getByRole('button',{name:'アーカイブ',exact:true}).click();const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();expect(await dialog.evaluate(el=>el.matches(':modal'))).toBe(true);await dialog.getByRole('button',{name:'キャンセル',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(card).toBeVisible();
});
test('Q018-038 individual: committed project success is conveyed through status notification',async({page})=>{
 await open(page);await create(page,'Notice QA');const notice=page.locator('.notice[role="status"]');await expect(notice).toHaveText('プロジェクトを保存しました');await expect(page.getByRole('heading',{name:'Notice QA',exact:true})).toBeVisible();
});
test('Q018-041 individual: home dashboard exposes live project count and official ledger metric',async({page})=>{
 await open(page);const metric=page.locator('.metric').filter({hasText:'登録作品'});await expect(metric.locator('strong')).toHaveText('0');await create(page,'Dashboard QA');await expect(page.getByRole('heading',{name:'Dashboard QA',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();await expect(metric.locator('strong')).toHaveText('1');await expect(page.locator('.metric').filter({hasText:'正式採用詳細仕様'}).locator('strong')).toHaveText('2640');
});
test('Q018-047 individual: home shortcut reaches official specification and audit rooms',async({page})=>{
 await open(page);await page.getByRole('button',{name:'公式仕様台帳へ',exact:true}).click();await expect(page.getByRole('heading',{name:'公式仕様台帳',exact:true})).toBeVisible();await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();await page.getByRole('button',{name:'初期計画100項目精査へ',exact:true}).click();await expect(page.locator('.specification-coverage')).toBeVisible();
});
test('Q018-051 individual: create project persists supplied name and genres in exported data',async({page})=>{
 await open(page);await create(page,'Create QA');await expect(page.getByRole('heading',{name:'Create QA',exact:true})).toBeVisible();await settings(page);const dl=page.waitForEvent('download');await page.getByRole('button',{name:'JSONバックアップ出力',exact:true}).click();const data=JSON.parse(await readFile((await(await dl).path())!,'utf8'));expect(data.projects).toHaveLength(1);expect(data.projects[0].name).toBe('Create QA');expect(data.projects[0].genres).toEqual(['ゲーム','音楽']);
});
test('Q018-056 individual: project detail displays stored identity and timestamps',async({page})=>{
 await open(page);await create(page,'Identity QA');const card=page.locator('.project').filter({hasText:'Identity QA'});await expect(card).toBeVisible();await card.getByText('詳細情報',{exact:true}).click();await expect(card.locator('details')).toContainText('ID:');await expect(card.locator('details')).toContainText('作成:');await expect(card.locator('details')).toContainText('更新:');await expect(card.locator('details p').first()).not.toHaveText('ID:');
});
test('Q018-061 individual: IndexedDB state contains committed project after save',async({page})=>{
 await open(page);await create(page,'IndexedDB QA');await expect(page.getByText('プロジェクトを保存しました',{exact:true})).toBeVisible();const stored=await page.evaluate(()=>new Promise<any>((resolve,reject)=>{const request=indexedDB.open('jdd-foundation-v1',1);request.onerror=()=>reject(request.error);request.onsuccess=()=>{const db=request.result,tx=db.transaction('state','readonly'),q=tx.objectStore('state').get('main');q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);tx.oncomplete=()=>db.close()}}));expect(stored.projects).toHaveLength(1);expect(stored.projects[0].name).toBe('IndexedDB QA');
});
test('Q018-071 individual: deletion requires confirmation and cancel is non-destructive',async({page})=>{
 await open(page);await create(page,'Delete QA');const card=page.locator('.project').filter({hasText:'Delete QA'});await expect(card).toBeVisible();await card.getByRole('button',{name:'削除',exact:true}).click();const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();await dialog.getByRole('button',{name:'キャンセル',exact:true}).click();await expect(card).toBeVisible();await card.getByRole('button',{name:'削除',exact:true}).click();await confirm(page);await expect(page.getByText('ゴミ箱へ移動しました',{exact:true})).toBeVisible();await expect(card).toHaveCount(0);await page.locator('.tabs').getByRole('button',{name:'ゴミ箱',exact:true}).click();await expect(card).toBeVisible();
});

test('Q018-005 individual: React application renders root and live project form',async({page})=>{
 await open(page);await expect(page.locator('#root .app')).toHaveCount(1);await page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true}).click();await expect(page.locator('form.panel.form')).toBeVisible();await page.getByLabel('名称（必須）').fill('React QA');await expect(page.getByLabel('名称（必須）')).toHaveValue('React QA');
});
test('Q018-040 individual: unavailable security features are explicitly disclosed',async({page})=>{
 await open(page);await settings(page);await expect(page.getByText(/同期・暗号化・認証は未実装です/)).toBeVisible();await expect(page.getByText(/秘密情報を入力しないでください/).first()).toBeVisible();
});
test('Q018-062 individual: theme value persists in LocalStorage independently of project state',async({page})=>{
 await open(page);await page.locator('header').getByRole('button',{name:'テーマ切替',exact:true}).click();expect(await page.evaluate(()=>localStorage.getItem('jdd-theme'))).toBe('light');await page.reload();await open(page);await expect(page.locator('.app')).toHaveClass('app light');await page.locator('header').getByRole('button',{name:'テーマ切替',exact:true}).click();expect(await page.evaluate(()=>localStorage.getItem('jdd-theme'))).toBe('dark');
});
test('Q018-066 individual: project survives reload and is reachable from normal list',async({page})=>{
 await open(page);await create(page,'Reload QA');await expect(page.getByRole('heading',{name:'Reload QA',exact:true})).toBeVisible();await page.reload();await open(page);await page.getByRole('button',{name:'一覧を見る'}).click();await expect(page.getByRole('heading',{name:'Reload QA',exact:true})).toBeVisible();
});
test('Q018-081 individual: production preview serves compiled module and loads application',async({page,request})=>{
 await open(page);const module=page.locator('script[type="module"][src]').first(),src=await module.getAttribute('src');expect(src).toMatch(/assets\/.*\.js$/);const r=await request.get(new URL(src!,page.url()).href);expect(r.ok()).toBeTruthy();expect((await r.body()).length).toBeGreaterThan(1000);await expect(page.locator('main h1')).toBeVisible();
});
test('Q018-082 individual: saved project data can be exported and read back after reload',async({page})=>{
 await open(page);await create(page,'Save Load QA');await expect(page.getByRole('heading',{name:'Save Load QA',exact:true})).toBeVisible();await page.reload();await open(page);await settings(page);const dl=page.waitForEvent('download');await page.getByRole('button',{name:'JSONバックアップ出力',exact:true}).click();const data=JSON.parse(await readFile((await(await dl).path())!,'utf8'));expect(data.schema).toBe(1);expect(data.projects).toHaveLength(1);expect(data.projects[0].name).toBe('Save Load QA');
});
test('Q018-083 individual: project creation rejects missing required values then accepts valid input',async({page})=>{
 await open(page);await page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true}).click();const form=page.locator('form.panel.form');await form.getByLabel('名称（必須）').fill('');await form.getByRole('button',{name:'保存する',exact:true}).click();await expect(form).toBeVisible();await form.getByLabel('名称（必須）').fill('Create Flow QA');await form.getByLabel('ジャンル（必須・読点で複数指定）').fill('ゲーム');await form.getByRole('button',{name:'保存する',exact:true}).click();await expect(page.getByRole('heading',{name:'Create Flow QA',exact:true})).toBeVisible();
});
test('Q018-084 individual: edit updates search and genre classification',async({page})=>{
 await open(page);await create(page,'Before Edit QA');await expect(page.getByRole('heading',{name:'Before Edit QA',exact:true})).toBeVisible();await page.locator('.project').getByRole('button',{name:'編集',exact:true}).click();await page.getByLabel('名称（必須）').fill('After Edit QA');await page.getByLabel('ジャンル（必須・読点で複数指定）').fill('Web');await page.getByRole('button',{name:'保存する',exact:true}).click();await expect(page.getByRole('heading',{name:'After Edit QA',exact:true})).toBeVisible();await page.getByLabel('プロジェクト検索').fill('Before Edit QA');await expect(page.locator('.project')).toHaveCount(0);await page.getByLabel('プロジェクト検索').fill('After Edit QA');await page.getByLabel('ジャンルで絞り込み').selectOption('Web');await expect(page.getByRole('heading',{name:'After Edit QA',exact:true})).toBeVisible();
});
test('Q018-085 individual: valid backup restoration requires preview and explicit confirmation',async({page})=>{
 await open(page);await create(page,'Restore QA');await expect(page.getByRole('heading',{name:'Restore QA',exact:true})).toBeVisible();await settings(page);const dl=page.waitForEvent('download');await page.getByRole('button',{name:'JSONバックアップ出力',exact:true}).click();const bytes=await readFile((await(await dl).path())!);const input=page.getByLabel('JSONファイル選択',{exact:true});await input.setInputFiles({name:'empty.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:1,projects:[],history:[]}))});await expect(page.getByRole('heading',{name:'復元プレビュー',exact:true})).toBeVisible();await page.getByRole('button',{name:'復元する',exact:true}).click();await confirm(page);await expect(page.getByText(/登録 0 件/)).toBeVisible();await input.setInputFiles({name:'saved.json',mimeType:'application/json',buffer:bytes});await page.getByRole('button',{name:'復元する',exact:true}).click();await confirm(page);await expect(page.getByText(/登録 1 件/)).toBeVisible();
});
test('Q018-086 individual: mobile viewport project form is reachable without horizontal overflow',async({page})=>{
 await page.setViewportSize({width:390,height:844});await open(page);await page.locator('nav.bottom').getByRole('button',{name:'プロジェクト',exact:true}).click();await page.getByRole('button',{name:'＋ 新規登録',exact:true}).click();await expect(page.getByLabel('名称（必須）')).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});
test('Q018-087 individual: desktop browser reaches core rooms with visible headings',async({page})=>{
 await page.setViewportSize({width:1280,height:844});await open(page);for(const name of ['プロジェクト','公式仕様','品質保証','保存・設定']){await page.locator('aside').getByRole('button',{name,exact:true}).click();await expect(page.locator('main h1')).toHaveCount(1);await expect(page.locator('main h1')).toBeVisible();}
});

test('Q018-029 individual: startup loading state remains visible until real IndexedDB open succeeds',async({page})=>{
 await page.addInitScript(()=>{
  const original=indexedDB.open.bind(indexedDB);let released=false;const pending:Array<()=>void>=[];
  window.addEventListener('jdd-qa-release-startup',()=>{released=true;for(const next of pending.splice(0))next()},{once:true});
  Object.defineProperty(indexedDB,'open',{configurable:true,value:(name:string,version?:number)=>{
   const req=version===undefined?original(name):original(name,version);
   req.addEventListener('success',event=>{if(!released){event.stopImmediatePropagation();pending.push(()=>req.onsuccess?.call(req,event))}},true);return req;
  }});
 });
 await page.goto('/');const startup=page.locator('.startup[role="status"]'),createButton=page.getByRole('button',{name:'＋ 新規プロジェクト',exact:true});
 await expect(startup).toContainText('コア起動・保存データを読み込み中');await expect(startup.locator('img')).toBeVisible();await expect(createButton).toBeDisabled();
 await page.evaluate(()=>window.dispatchEvent(new Event('jdd-qa-release-startup')));
 await expect(createButton).toBeEnabled();await expect(startup).toHaveCount(0);
});
test('Q018-088 individual: representative navigation and project buttons execute expected actions (partial coverage)',async({page})=>{
 await page.setViewportSize({width:1280,height:844});await open(page);
 const nav=page.locator('aside button');await expect(nav).toHaveCount(16);
 for(let i=0;i<16;i++){await nav.nth(i).click();await expect(nav.nth(i)).toHaveAttribute('aria-current','page');await expect(page.locator('main h1')).toBeVisible();}
 await page.locator('aside').getByRole('button',{name:'開発司令室',exact:true}).click();await create(page,'Button Operation QA');const card=page.locator('.project').filter({hasText:'Button Operation QA'});await expect(card).toBeVisible();
 await card.getByRole('button',{name:'編集',exact:true}).click();await expect(page.locator('form.panel.form')).toBeVisible();await page.getByLabel('名称（必須）').fill('Button Edited QA');await page.getByRole('button',{name:'保存する',exact:true}).click();const edited=page.locator('.project').filter({hasText:'Button Edited QA'});await expect(edited).toBeVisible();
 await edited.getByRole('button',{name:'アーカイブ',exact:true}).click();await confirm(page);await expect(page.getByText('アーカイブしました',{exact:true})).toBeVisible();await page.locator('.tabs').getByRole('button',{name:'アーカイブ',exact:true}).click();await expect(edited).toBeVisible();await edited.getByRole('button',{name:'削除',exact:true}).click();await confirm(page);await expect(page.getByText('ゴミ箱へ移動しました',{exact:true})).toBeVisible();await page.locator('.tabs').getByRole('button',{name:'ゴミ箱',exact:true}).click();await edited.getByRole('button',{name:'復元',exact:true}).click();await confirm(page);await expect(page.getByText('復元しました',{exact:true})).toBeVisible();
});
test('initial individual evidence filter lists only the three unconfirmed historical IDs',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'初期計画精査',exact:true}).click();const coverage=page.locator('.specification-coverage');await coverage.getByText('全2,950仕様の議題別照合・次期開発候補',{exact:true}).click();await coverage.getByRole('button',{name:'候補を選択：Q018',exact:true}).click();const region=coverage.getByRole('region',{name:'初期100項目の個別試験照合'});await expect(region).toContainText('旧・追加の部分証拠合計 97/100件');await region.getByLabel('初期個別試験の状態').selectOption('evidence-missing');await expect(region.locator('.entry-card')).toHaveCount(3);for(const id of ['Q018-001','Q018-029','Q018-088'])await expect(region.getByRole('button',{name:id+'の個別試験詳細'})).toBeVisible();
});

test('Q018-088 additional button operations: backup preview cancellation and explicit restore',async({page})=>{
 await open(page);await create(page,'Backup Buttons QA');await expect(page.getByRole('heading',{name:'Backup Buttons QA',exact:true})).toBeVisible();await settings(page);
 const dl=page.waitForEvent('download');await page.getByRole('button',{name:'JSONバックアップ出力',exact:true}).click();const bytes=await readFile((await(await dl).path())!);expect(JSON.parse(bytes.toString('utf8')).projects[0].name).toBe('Backup Buttons QA');
 const input=page.getByLabel('JSONファイル選択',{exact:true}),empty={name:'empty.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:1,projects:[],history:[]}))};await input.setInputFiles(empty);await expect(page.getByRole('heading',{name:'復元プレビュー',exact:true})).toBeVisible();await page.getByRole('button',{name:'取消',exact:true}).click();await expect(page.getByRole('heading',{name:'復元プレビュー',exact:true})).toHaveCount(0);await expect(page.getByText(/登録 1 件/)).toBeVisible();
 await input.setInputFiles({ ...empty,name:'empty-again.json'});await page.getByRole('button',{name:'復元する',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByRole('button',{name:'キャンセル',exact:true}).click();await expect(page.getByText(/登録 1 件/)).toBeVisible();await page.getByRole('button',{name:'復元する',exact:true}).click();await confirm(page);await expect(page.getByText(/登録 0 件/)).toBeVisible();
 await input.setInputFiles({name:'saved.json',mimeType:'application/json',buffer:bytes});await page.getByRole('button',{name:'復元する',exact:true}).click();await confirm(page);await expect(page.getByText(/登録 1 件/)).toBeVisible();
});
test('full audit evidence totals are exposed without treating historical checks as manual acceptance',async({page})=>{
 await open(page);await page.locator('aside').getByRole('button',{name:'初期計画精査',exact:true}).click();const coverage=page.locator('.specification-coverage');await coverage.getByText('全2,950仕様の議題別照合・次期開発候補',{exact:true}).click();await coverage.getByLabel('照合対象コミットSHA').fill('0a21e2b623e7c58ef4984390cc0b4a9931a250d3');const region=coverage.getByRole('region',{name:'実装証拠照合集計'});await expect(region).toContainText('過去CIの個別部分証拠 97件 ／ 対象SHA一致 18件');await expect(region).toContainText('上記の証拠記録なし 2853件');await coverage.getByRole('button',{name:'候補を選択：Q018',exact:true}).click();await expect(region).toContainText('上記の証拠記録なし 3件');const dl=page.waitForEvent('download');await coverage.getByRole('button',{name:'対象全仕様の照合JSON出力'}).click();const report=JSON.parse(await readFile((await(await dl).path())!,'utf8'));expect(report.evidenceCoverage.historicalPartial).toBe(97);expect(report.items.every((r:any)=>r.manualResult==='missing')).toBe(true);
});
