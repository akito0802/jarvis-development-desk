import React from 'react';
import {DecisionInbox} from './affectui/DecisionInbox';
import {isOpen,reviewTopic,topicNumber} from './meeting';
import type {Meeting,Topic,ReviewAction} from './meeting';
import {record} from './model';
import type {Data} from './model';
type Props={meeting:Meeting;data:Data;busy:boolean;commit:(d:Data,n:string)=>Promise<boolean>};
const labels:Record<ReviewAction,string>={approved:'承認',rejected:'却下',held:'保留'};
function ReviewActions({topic,meeting,data,busy,commit}:Props&{topic:Topic}){
 const [reason,setReason]=React.useState(''),[error,setError]=React.useState(''),[saving,setSaving]=React.useState(false);
 const lock=React.useRef(false);
 async function decide(action:ReviewAction){
  if(busy||lock.current)return;
  const message=action==='approved'?'保存済み投票を正式採用しますか？':labels[action]+'を記録しますか？ 過去の正式採用は変更されません。';
  if(!window.confirm(message))return;lock.current=true;setSaving(true);setError('');
  try{const next=reviewTopic(data,meeting.id,topic.id,action,reason);if(await commit(record(next,'意思決定：'+labels[action],topic.title),'意思決定を保存しました'))setReason('');else setError('保存が確定しませんでした。再確認してください。')}catch(e){setError(String(e))}finally{lock.current=false;setSaving(false)}
 }
 const disabled=busy||saving;
 return <><label>判断理由（却下・保留は必須）<textarea value={reason} maxLength={2000} disabled={disabled} onChange={e=>setReason(e.target.value)}/></label><div className="ui-dic__actions"><button type="button" className="ui-dic__btn ui-dic__btn--primary" disabled={disabled||!topic.vote.length} onClick={()=>void decide('approved')}>承認して正式採用</button><button type="button" className="ui-dic__btn" disabled={disabled||!reason.trim()} onClick={()=>void decide('rejected')}>却下を記録</button><button type="button" className="ui-dic__btn" disabled={disabled||!reason.trim()} onClick={()=>void decide('held')}>保留を記録</button></div>{!topic.vote.length&&<p>承認には議題カードで投票を保存してください。</p>}{error&&<p role="alert">{error}</p>}</>
}
export default function MeetingDecisionInbox(props:Props){
 const {meeting}=props;
 const [page,setPage]=React.useState(0),[query,setQuery]=React.useState('');
 const search=query.trim().normalize('NFKC').toLowerCase();
 const open=meeting.topics.filter(isOpen).filter(t=>!search||t.title.normalize('NFKC').toLowerCase().includes(search));
 const current=Math.min(page,Math.max(0,Math.ceil(open.length/20)-1));
 const items=open.slice(current*20,current*20+20).map(t=>({id:t.id,title:topicNumber(meeting.topics,t)+' '+t.title,detail:<><p>保存済み投票：{t.options.filter(o=>t.vote.includes(o.id)).map(o=>o.title).join('、')||'なし'}</p><p>直近のInbox判断：{t.inboxReviews?.length?labels[t.inboxReviews.at(-1)!.action]+'（履歴）':'未記録'}</p><p>過去の正式採用：{t.decisions.length}版</p></>,actions:<ReviewActions key={t.id+':'+t.vote.join('|')+':'+t.decisions.length} {...props} topic={t}/>}));
 const history=meeting.topics.flatMap(t=>(t.inboxReviews??[]).map(r=>({t,r}))).sort((a,b)=>b.r.at.localeCompare(a.r.at));
 return <section className="panel" aria-labelledby="meeting-inbox-title"><h2 id="meeting-inbox-title">承認・意思決定 Inbox</h2><p className="muted">選択中の会議のみ。承認は保存済み投票を正式採用し、却下・保留は判断履歴を追加するだけで審議中のままです。過去の採用・実装タスク・公開承認を変更しません。</p><label>承認議題検索<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}}/></label><p>該当 {open.length}件 ／ 最大20件ずつ表示</p><DecisionInbox items={items}/>{open.length>20&&<div className="toolbar"><button className="secondary" disabled={current===0} onClick={()=>setPage(current-1)}>前の判断候補</button><span>{current+1}/{Math.ceil(open.length/20)}</span><button className="secondary" disabled={(current+1)*20>=open.length} onClick={()=>setPage(current+1)}>次の判断候補</button></div>}<details className="jdd-review-log"><summary>Inbox意思決定履歴（{history.length}件）</summary>{history.length?<ol>{history.slice(0,100).map(({t,r})=><li key={t.id+':'+r.id}><strong>{labels[r.action]}：{r.title}</strong><p>{r.at} ／ {r.reason||'理由なし'}</p><p>判断時投票：{r.options.filter(o=>r.selected.includes(o.id)).map(o=>o.title).join('、')||'なし'}</p>{r.decisionId&&<p>正式採用 第{t.decisions.findIndex(d=>d.id===r.decisionId)+1}版</p>}</li>)}</ol>:<p>判断履歴なし</p>}{history.length>100&&<p>直近100件表示。全記録は会議JSONに含まれます。</p>}</details></section>
}
