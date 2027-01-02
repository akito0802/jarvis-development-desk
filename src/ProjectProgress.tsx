import React from 'react';
import AnalyticsOverview from './AnalyticsOverview';
import TechnologyProgress from './TechnologyProgress';
import type {Data} from './model';
import {projectProgressRows} from './specCatalog';
export default function ProjectProgress({data}:{data:Data}){
 const projects=React.useMemo(()=>data.projects.filter(p=>!p.deleted&&!p.archived),[data.projects]);
 const [selection,setSelection]=React.useState(''),[query,setQuery]=React.useState('');
 const chosen=projects.find(p=>p.id===selection);
 const report=React.useMemo(()=>chosen?projectProgressRows(data,chosen.id):null,[data,chosen]);
 const filtered=projects.filter(p=>p.name.normalize('NFKC').toLowerCase().includes(query.normalize('NFKC').trim().toLowerCase()));
 function bar(n:number,d:number,label:string){return <><p>{label}：{n}/{d}（{d?Math.round(n/d*100)+'%':'対象なし'}）</p><progress aria-label={label} value={n} max={d||1}/></>}
 return <><AnalyticsOverview data={data}/><section className="panel project-progress"><h2>プロジェクト別進捗分析</h2><p className="muted">通常作品の現在の端末内記録。実装報告・試験合格申告は正式受入ではありません。版ラベルと正式バージョン台帳の対象タスクを区別します。</p><label>進捗対象作品検索<input value={query} onChange={e=>setQuery(e.target.value)}/></label><label>進捗対象プロジェクト<select value={selection} onChange={e=>setSelection(e.target.value)}><option value="">選択してください</option>{filtered.slice(0,100).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}{chosen&&!filtered.slice(0,100).some(p=>p.id===chosen.id)&&<option value={chosen.id}>{chosen.name}（選択中）</option>}</select></label><p>候補 {filtered.length}件（最大100件表示。検索で絞り込み）</p>{report&&<><h3>{report.name}</h3><TechnologyProgress name={report.name}/>{bar(report.reported,report.total,'作品の実装報告率')}<p>紐付け仕様 {report.linkedSpecs}件 ／ 最新試験不合格タスク {report.failed}件</p><details><summary>正式バージョン別進捗</summary>{!report.releases.length&&<p>登録版なし</p>}{report.releases.map(v=><article key={v.id} className="entry-card"><strong>{v.name} ／ {v.stage}</strong>{bar(v.reported,v.total,'版の実装報告率')}{bar(v.pass,v.tests,'版の試験合格申告率')}<p>関連仕様 {v.linkedSpecs}件 ／ 不合格 {v.fail}件 ／ 未記録 {v.unrecorded}件 ／ 不足参照 {v.missingTaskRefs}件</p></article>)}</details><details><summary>タスク対象版ラベル別集計</summary>{report.labels.map(v=><article className="entry-card" key={v.label}><strong>{v.label||'ラベル未設定'}</strong>{bar(v.reported,v.total,'ラベルの実装報告率')}<p>関連仕様 {v.linkedSpecs}件 ／ 最新不合格 {v.failed}件</p></article>)}</details></>}</section></>
}
