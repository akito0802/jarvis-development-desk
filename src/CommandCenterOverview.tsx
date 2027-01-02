import React from 'react';
import type {Data} from './model';
import {taskCounts} from './meeting';
import {qualityTotals} from './release';
import {ChangeSummary} from './affectui/ChangeSummary';
import './commandCenterOverview.css';

type Props={data:Data;ready:boolean;go:(page:string)=>void};

export default function CommandCenterOverview({data,ready,go}:Props){
 if(!ready)return <section className="panel jdd-command-overview"><h2>開発状況・変更記録</h2><p>保存データの読み込み後に表示します。</p></section>;
 const tasks=taskCounts(data),qa=qualityTotals(data);
 const recent=data.history.slice(0,5);
 const status=[
  {label:'実装報告（未検証）',change:tasks.reported+' / '+tasks.total+'件'},
  {label:'依存待ち',change:tasks.blocked+'件',tone:tasks.blocked>0?'bad' as const:'neutral' as const},
  {label:'試験合格申告',change:qa.pass+' / '+qa.tests+'件'},
  {label:'未解決不具合',change:qa.openBugs+'件',tone:qa.openBugs>0?'bad' as const:'neutral' as const}
 ];
 return <section className="panel jdd-command-overview" aria-labelledby="jdd-command-overview-title">
 <div className="line"><h2 id="jdd-command-overview-title">開発状況・変更記録</h2><small>端末内データ</small></div>
 <p className="muted">現在の台帳と保存された操作記録を表示。AIの稼働状況・実測CI・正式受入とは異なります。</p>
 <div className="jdd-overview-grid">
 <div><ChangeSummary className="jdd-change-summary" title="現在の開発状況" period="現在値" changes={status}/><div className="toolbar"><button className="secondary" onClick={()=>go('tasks')}>実装タスクを確認</button><button className="secondary" onClick={()=>go('quality')}>品質記録を確認</button></div></div>
 <div>{recent.length?<ChangeSummary className="jdd-change-summary" title="直近の操作記録" period={recent.length+'件'} changes={recent.map(h=>({label:h.action,change:(h.target||'対象未記録')+'\n'+new Date(h.at).toLocaleString('ja-JP')}))}/>:<div className="jdd-overview-empty"><h3>直近の操作記録</h3><p>保存された操作記録はまだありません。</p></div>}<div className="toolbar"><button className="secondary" onClick={()=>go('analysis')}>開発操作履歴を確認</button></div></div>
 </div>
 </section>
}
