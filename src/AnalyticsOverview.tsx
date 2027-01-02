import React from 'react';
import type {Data} from './model';
import {analyticsRows,analyticsTotals} from './analyticsOverview';
import './analyticsOverview.css';
type Segment={label:string;count:number;tone:string};
function Stack({label,segments}:{label:string;segments:Segment[]}){
 const total=segments.reduce((n,s)=>n+s.count,0);
 return <div className="jdd-analytic-stack"><h4>{label}：{total}件</h4>{total?<div className="jdd-analytic-track" role="img" aria-label={label+'：'+segments.map(s=>s.label+' '+s.count+'件').join('、')}>{segments.filter(s=>s.count>0).map(s=><span key={s.label} data-tone={s.tone} style={{width:(s.count/total*100)+'%'}}/>)}</div>:<p>対象なし</p>}<div className="jdd-analytic-legend">{segments.map(s=><span key={s.label}><i data-tone={s.tone}/>{s.label} {s.count}</span>)}</div></div>
}
export default function AnalyticsOverview({data}:{data:Data}){
 const [query,setQuery]=React.useState(''),[sort,setSort]=React.useState('name'),[page,setPage]=React.useState(0);
 const today=new Date().toLocaleDateString('sv-SE');
 const rows=React.useMemo(()=>analyticsRows(data,today),[data,today]);
 const q=query.trim().normalize('NFKC').toLowerCase();
 const filtered=rows.filter(r=>r.name.normalize('NFKC').toLowerCase().includes(q)).sort((a,b)=>sort==='risks'?b.requiredPending+b.openBugs+b.work.overdue-a.requiredPending-a.openBugs-a.work.overdue||a.name.localeCompare(b.name,'ja'):sort==='tasks'?Object.values(b.tasks).reduce((n,v)=>n+v,0)-Object.values(a.tasks).reduce((n,v)=>n+v,0)||a.name.localeCompare(b.name,'ja'):a.name.localeCompare(b.name,'ja'));
 const total=analyticsTotals(filtered),last=Math.max(0,Math.ceil(filtered.length/20)-1),current=Math.min(page,last);
 const taskSegments=(v:typeof total.tasks):Segment[]=>[{label:'計画',count:v.planned,tone:'neutral'},{label:'作業中',count:v.active,tone:'blue'},{label:'報告済',count:v.reported,tone:'green'}];
 const testSegments=(v:typeof total.tests):Segment[]=>[{label:'合格申告',count:v.pass,tone:'green'},{label:'不合格',count:v.fail,tone:'red'},{label:'阻害',count:v.blocked,tone:'amber'},{label:'未記録',count:v.untested,tone:'neutral'}];
 const milestoneSegments=(v:typeof total.milestones):Segment[]=>[{label:'計画',count:v.planned,tone:'neutral'},{label:'進行中',count:v.active,tone:'blue'},{label:'完了申告',count:v.done,tone:'green'}];
 const maxHours=Math.max(1,total.plannedHours,total.actualHours);
 return <section className="panel jdd-analytics-overview" aria-labelledby="jdd-analytics-title"><h2 id="jdd-analytics-title">開発ポートフォリオ可視化</h2><p className="muted">通常作品の端末内記録を集計。タスク・試験・マイルストーンは異なる母数です。申告値は実測CI・正式受入ではありません。</p>
 <div className="jdd-analytic-filters"><label>分析作品検索<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label><label>分析作品並べ替え<select value={sort} onChange={e=>{setSort(e.target.value);setPage(0)}}><option value="name">作品名</option><option value="risks">要確認件数順</option><option value="tasks">タスク件数順</option></select></label></div>
 <p>対象作品 {filtered.length} / {rows.length}件</p><div className="jdd-analytic-grid">
 <Stack label="集計タスク" segments={taskSegments(total.tasks)}/><Stack label="集計品質試験" segments={testSegments(total.tests)}/><Stack label="集計マイルストーン" segments={milestoneSegments(total.milestones)}/>
 <div><h4>比較可能工数</h4><p>予定・実績の両方が記録された {total.compared}件</p>{total.compared?<><div>予定 {total.plannedHours.toFixed(2)} h<progress aria-label="比較可能予定工数" max={maxHours} value={total.plannedHours}/></div><div>実績 {total.actualHours.toFixed(2)} h<progress aria-label="比較可能実績工数" max={maxHours} value={total.actualHours}/></div><p>差分 {(total.actualHours-total.plannedHours).toFixed(2)} h</p></>:<p>比較対象なし（未入力を0時間と扱いません）</p>}</div></div>
 <p>必須試験未合格 {total.requiredPending}件 ／ 未解決不具合 {total.openBugs}件 ／ 期限超過 {total.overdue}件 ／ 工数超過 {total.overBudget}件</p>
 <div className="jdd-analytic-rows">{filtered.slice(current*20,current*20+20).map(r=><article className="jdd-analytic-project" key={r.id} aria-label={'作品分析 '+r.name}><h3>{r.name}</h3><Stack label="作品タスク" segments={taskSegments(r.tasks)}/><Stack label="作品品質試験" segments={testSegments(r.tests)}/><Stack label="作品マイルストーン" segments={milestoneSegments(r.milestones)}/><p>必須試験未合格 {r.requiredPending} ／ 未解決不具合 {r.openBugs} ／ 期限超過 {r.work.overdue}</p><p>進捗入力済み {r.work.progressRecorded}/{r.work.count}件・平均進捗（入力済みのみ）：{r.work.meanProgress===null?'未入力':r.work.meanProgress.toFixed(1)+'%'}</p><p>{r.work.compared?'比較工数 '+r.work.plannedHours.toFixed(2)+' → '+r.work.actualHours.toFixed(2)+' h（'+r.work.compared+'件）':'比較工数：未入力または片側のみ'}</p></article>)}</div>
 {!filtered.length&&<p>表示対象の作品はありません。</p>}{filtered.length>20&&<div className="toolbar"><button className="secondary" disabled={current===0} onClick={()=>setPage(current-1)}>前の分析ページ</button><span>{current+1}/{last+1}</span><button className="secondary" disabled={current===last} onClick={()=>setPage(current+1)}>次の分析ページ</button></div>}
 </section>
}
