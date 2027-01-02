import React from 'react';
import type {Data} from './model';
import {record} from './model';
import type {Mission,HandoffInput,Handoff} from './operations';
import {offerHandoff,answerHandoff,handoffMessage} from './operations';
import './missionHandoffs.css';

type Props={data:Data;busy:boolean;commit:(d:Data,n:string)=>Promise<boolean>;mission:Mission};
const blank=():HandoffInput=>({toId:'',implementation:'',remaining:'',tests:'',next:''});
const labels={pending:'回答待ち',accepted:'受領済み',returned:'差し戻し'};
function HandoffCard({entry,mission,data,busy,commit}:Props&{entry:Handoff}){
 const [note,setNote]=React.useState(''),[show,setShow]=React.useState(false),[err,setErr]=React.useState(''),[saving,setSaving]=React.useState(false);
 const agent=(id:string)=>data.operations?.agents.find(a=>a.id===id)?.name??id;
 const pending=entry.status==='pending';
 async function answer(status:'accepted'|'returned'){
 if(busy||saving||!note.trim())return;
 if(!window.confirm(status==='accepted'?'受領を記録し、台帳の担当者を変更しますか？':'差し戻しを記録しますか？'))return;
 setSaving(true);setErr('');try{if(!await commit(record(answerHandoff(data,mission.id,entry.id,status,note),'引き継ぎ回答',mission.title),'引き継ぎ回答を保存しました'))setErr('保存できませんでした')}catch(e){setErr(String(e))}finally{setSaving(false)}
 }
 return <article className="jdd-handoff-card"><div className="jdd-handoff-route"><strong>{agent(entry.fromId)}</strong><span aria-hidden="true">→</span><strong>{agent(entry.toId)}</strong><span className="jdd-handoff-status" data-handoff-status={entry.status}>{labels[entry.status]}</span></div><p className="muted">登録：{entry.at} ／ 手動記録・未検証</p>
 <details open={pending||undefined}><summary>引き継ぎ内容</summary><dl><dt>実装報告</dt><dd>{entry.implementation}</dd><dt>残存課題</dt><dd>{entry.remaining}</dd><dt>試験結果（申告）</dt><dd>{entry.tests}</dd><dt>次期開発指示</dt><dd>{entry.next}</dd></dl>{entry.response&&<p>回答：{entry.response.note} ／ {entry.response.at}</p>}</details>
 {pending&&<><label>引き継ぎ回答理由<textarea value={note} maxLength={2000} onChange={e=>setNote(e.target.value)} disabled={busy||saving}/></label><div className="toolbar"><button disabled={busy||saving||!note.trim()} onClick={()=>void answer('accepted')}>受領して担当変更</button><button className="secondary" disabled={busy||saving||!note.trim()} onClick={()=>void answer('returned')}>差し戻し</button></div></>}
 <button className="secondary" onClick={()=>setShow(v=>!v)}>{show?'引き継ぎ文を閉じる':'ChatGPT用引き継ぎ文を生成'}</button>{show&&<label>ChatGPT用引き継ぎ文（確認・コピー用）<textarea readOnly rows={12} value={handoffMessage(data,mission.id,entry.id)}/></label>}{err&&<p role="alert">{err}</p>}</article>
}
export default function MissionHandoffs(props:Props){
 const {data,busy,commit,mission}=props;
 const [draft,setDraft]=React.useState(blank),[error,setError]=React.useState(''),[saving,setSaving]=React.useState(false),[showAll,setShowAll]=React.useState(false);
 const entries=mission.handoffs??[],pending=entries.at(-1)?.status==='pending',agents=(data.operations?.agents??[]).filter(a=>a.id!==mission.agentId);
 const fields=[['implementation','引き継ぎ実装報告'],['remaining','引き継ぎ残存課題'],['tests','引き継ぎ試験結果（申告）'],['next','引き継ぎ次期開発指示']] as const;
 const valid=!!draft.toId&&fields.every(([k])=>!!draft[k].trim());
 async function submit(e:React.FormEvent){e.preventDefault();if(busy||saving||pending||!valid||!window.confirm('台帳に引き継ぎを登録しますか？ 外部AIへは送信されません。'))return;setSaving(true);setError('');try{if(await commit(record(offerHandoff(data,mission.id,draft),'引き継ぎ登録',mission.title),'引き継ぎを登録しました'))setDraft(blank());else setError('保存できませんでした')}catch(e){setError(String(e))}finally{setSaving(false)}}
 const disabled=busy||saving||pending;
 return <section className="jdd-handoff-panel" aria-label={'引き継ぎ管理 '+mission.title}><h4>担当者間の引き継ぎ</h4><p className="muted">端末内の手動記録。受領で台帳の担当を変更します。AIへの自動送信・実行や試験の自動認証は行いません。秘密情報を入力しないでください。</p>
 <form onSubmit={submit}><label>引き継ぎ先<select aria-label="引き継ぎ先" value={draft.toId} disabled={disabled} onChange={e=>setDraft(v=>({...v,toId:e.target.value}))}><option value="">選択</option>{agents.map(a=><option key={a.id} value={a.id}>{a.name} / {a.role}</option>)}</select></label>{fields.map(([k,l])=><label key={k}>{l}<textarea value={draft[k]} maxLength={4000} disabled={disabled} onChange={e=>setDraft(v=>({...v,[k]:e.target.value}))}/></label>)}<p className="muted">未実施・未確認の場合は、その旨を記録してください。</p><button disabled={disabled||!valid}>引き継ぎを登録</button></form>{pending&&<p>未回答の引き継ぎがあります。</p>}{!agents.length&&<p>別の担当者を登録してください。</p>}
 <p>引き継ぎ履歴：{entries.length}件</p>{[...entries].reverse().slice(0,showAll?entries.length:10).map(entry=><HandoffCard key={entry.id} {...props} entry={entry}/>)}{entries.length>10&&<button className="secondary" onClick={()=>setShowAll(v=>!v)}>{showAll?'直近10件のみ':'全履歴を表示'}</button>}{error&&<p role="alert">{error}</p>}</section>
}
