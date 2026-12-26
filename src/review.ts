import type {Data} from './model.ts';
import {specs} from './specs.ts';
import {acceptanceTotals} from './acceptance.ts';
import {dependencyConflicts} from './meeting.ts';
import {qualityHistoryIssues} from './release.ts';
export const verifiedBaseline={sha:'02e9b9580cada97f0284b8472d97cdc6037f60a4',run:'https://github.com/akito0802/jarvis-development-desk/actions/runs/51915612231',unit:67,browser:68,audit:0,individualChecks:34};
export const measuredBaseline={projects:20000,jsonBytes:5048928,node:'v22.23.5',samples:5,metrics:[{name:'JSON解析・検証',median:49.316},{name:'作品単位復元',median:43.207},{name:'横断検索',median:18.183},{name:'作品一覧検索',median:10.903},{name:'ページ抽出',median:0.003}]};
export function originalCoverage(d:Data){const registered=specs.filter(s=>{if(s.name!==null)return true;const q=s.id.slice(0,4),i=Number(s.id.slice(-3))-1;return !!(q==='Q003'?d.genreOriginals?.[i]:d.meetingOriginals?.[q]?.[i])}).length;return {registered,total:specs.length,missing:specs.length-registered}}
export function reviewSummary(d:Data){return {historyIssues:(d.releases??[]).reduce((n,r)=>n+qualityHistoryIssues(r).length,0),conflicts:dependencyConflicts(d).length,originals:originalCoverage(d),manual:acceptanceTotals(d,verifiedBaseline.sha),active:d.projects.filter(p=>!p.archived&&!p.deleted).length,archived:d.projects.filter(p=>p.archived&&!p.deleted).length,trash:d.projects.filter(p=>p.deleted).length}}

export const releaseBacklog=[{priority:'S',title:'正式原文の完全回収・照合',detail:'未登録原文は端末内の登録状況に連動。候補の推測登録は禁止。',page:'specs'},{priority:'S',title:'初期100項目の正式受入・全操作網羅',detail:'関連自動テストと責任者受入を区別。',page:'audit'},{priority:'S',title:'実機・保存復元・安全性確認',detail:'実機Safari、容量超過、第三者監査、公開承認は未完了。',page:'settings'},{priority:'A',title:'専門機能・外部サービス連携の拡張',detail:'全80ジャンル、AI自動実行、認証・同期は後続開発。',page:'special'},{priority:'A',title:'未実装機能・次期版の範囲確定',detail:'公開用基盤・公開URL検証は承認後。',page:'versions'}] as const;
export function completionReport(d:Data){const s=reviewSummary(d);return ['# v0.1.0 完成判定資料','判定：未完成・公開保留','基準CI #25：135件合格／依存監査0件（過去の検証結果）',verifiedBaseline.run,'基準SHA '+verifiedBaseline.sha,'端末内正式原文 '+s.originals.registered+'/'+s.originals.total+'、未登録 '+s.originals.missing,'基準SHAの手動受入記録 '+s.manual.recorded+'/100（正式受入とは別）','端末内依存矛盾 '+s.conflicts+'件','端末内品質履歴異常 '+s.historyIssues+'件','## 優先順位付き残課題',...releaseBacklog.map(x=>'- ['+x.priority+'] '+x.title+'：'+x.detail),'公開承認未取得。現在のコードの自動CI確認ではない。'].join('\n')+'\n'}

export function missingOriginalWorksheet(d:Data){return ['# 未登録原文照合用チェックリスト','正式原文の代替ではありません。空欄・候補・推測を正式登録しないでください。',...specs.filter(s=>s.name===null).filter(s=>{const q=s.id.slice(0,4),i=Number(s.id.slice(-3))-1;return !(q==='Q003'?d.genreOriginals?.[i]:d.meetingOriginals?.[q]?.[i])}).map(s=>'- '+s.id+'：原文未取得')].join('\n')+'\n'}
