import React from 'react';
import type {Data} from './model';
import type {Agent,Mission,Operations} from './operations';
import {emptyOperations,setAgentSupervisor} from './operations';
import {record} from './model';
import './agentTree.css';

const labels:Record<Mission['state'],string>={planned:'計画',active:'作業中（申告）',reported:'成果報告済（未検証）'};
type Props={data:Data;busy:boolean;commit:(d:Data,n:string)=>Promise<boolean>};
function SupervisorEditor({agent,o,data,busy,commit}:Props&{agent:Agent;o:Operations}){
 const [parent,setParent]=React.useState(agent.supervisorId??''),[error,setError]=React.useState('');
 return <div className="jdd-supervisor-editor">
 <label>直属の指揮担当者<select aria-label="直属の指揮担当者" value={parent} onChange={e=>{setParent(e.target.value);setError('')}} disabled={busy}><option value="">未設定（解除）</option>{o.agents.filter(a=>a.id!==agent.id).map(a=><option key={a.id} value={a.id}>{a.name} / {o.departments.find(d=>d.id===a.departmentId)?.name} / {a.id}</option>)}</select></label>
 <button type="button" className="secondary" disabled={busy||parent===(agent.supervisorId??'')} onClick={async()=>{try{setError('');await commit(record(setAgentSupervisor(data,agent.id,parent||undefined),'指揮系統更新',agent.name),'指揮系統を更新しました')}catch(e){setError(String(e))}}}>指揮系統を保存</button>
 {error&&<p role="alert">{error}</p>}
 </div>
}
function chain(agent:Agent,byId:Map<string,Agent>){
 const result:Agent[]=[];const seen=new Set([agent.id]);let parent=agent.supervisorId;
 while(parent&&!seen.has(parent)){const a=byId.get(parent);if(!a)break;seen.add(parent);result.push(a);parent=a.supervisorId}
 return result.reverse();
}
export default function AgentTree({data,busy,commit}:Props){
 const o=data.operations??emptyOperations();
 const [department,setDepartment]=React.useState(''),[status,setStatus]=React.useState(''),[query,setQuery]=React.useState(''),[selected,setSelected]=React.useState('');
 const agentById=new Map(o.agents.map(a=>[a.id,a])),projectById=new Map(data.projects.map(p=>[p.id,p]));
 const missionsByAgent=new Map<string,Mission[]>(),agentsByDepartment=new Map<string,Agent[]>();
 for(const a of o.agents){const list=agentsByDepartment.get(a.departmentId)??[];list.push(a);agentsByDepartment.set(a.departmentId,list)}
 for(const m of o.missions){const list=missionsByAgent.get(m.agentId)??[];list.push(m);missionsByAgent.set(m.agentId,list)}
 const needle=query.trim().normalize('NFKC').toLowerCase(),match=(value:string)=>value.normalize('NFKC').toLowerCase().includes(needle);
 const selectedAgent=agentById.get(selected),shown=o.departments.filter(d=>!department||d.id===department);
 function jump(id:string){const el=document.getElementById('jdd-mission-'+id);if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'start'})}}
 return <section className="panel jdd-agent-tree" aria-labelledby="agent-tree-title">
 <h2 id="agent-tree-title">AIチーム組織図・指揮系統</h2>
 <p className="muted">部門所属と担当ミッションは登録済み台帳から表示。直属の指揮担当者は明示的な設定のみ表示し、未設定は推測しません。AIの実稼働・指示送信・成果検証ではありません。</p>
 <div className="jdd-tree-filters"><label>組織図の部門<select aria-label="組織図の部門" value={department} onChange={e=>setDepartment(e.target.value)}><option value="">全部門</option>{o.departments.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
 <label>組織図のミッション状態<select aria-label="組織図のミッション状態" value={status} onChange={e=>setStatus(e.target.value)}><option value="">全状態</option>{Object.entries(labels).map(([key,value])=><option key={key} value={key}>{value}</option>)}</select></label>
 <label>組織図検索<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="部門・担当者・役割・作品・ミッション"/></label></div>
 <p>登録済み：部門 {o.departments.length} ／ 担当者 {o.agents.length} ／ ミッション {o.missions.length} ／ 指揮関係 {o.agents.filter(a=>a.supervisorId).length}</p>
 {o.departments.length===0?<p>部門を登録すると組織図が表示されます。</p>:<ul className="jdd-tree-branches">{shown.map(d=>{
 const agents=agentsByDepartment.get(d.id)??[],departmentMatch=match(d.name);
 const visible=agents.map(a=>{const all=missionsByAgent.get(a.id)??[],agentMatch=departmentMatch||match(a.name)||match(a.role);const missions=all.filter(m=>(!status||m.state===status)&&(agentMatch||match(m.title)||match(projectById.get(m.projectId)?.name??'')));return {a,all,missions,visible:(!needle||agentMatch||missions.length>0)&&(!status||missions.length>0)}}).filter(x=>x.visible);
 if((needle||status)&&!visible.length&&!(departmentMatch&&!status))return null;
 return <li key={d.id}><details open><summary>部門：{d.name} ／ 担当者 {visible.length}/{agents.length}</summary>
 {visible.length===0?<p>表示対象の担当者はありません。</p>:<ul>{visible.map(({a,all,missions})=>{const parents=chain(a,agentById);return <li key={a.id}><details open><summary>担当者：{a.name} ／ ミッション {missions.length}/{all.length}</summary>
 <p>役割：{a.role}</p><p>直属の指揮担当者：{a.supervisorId?(agentById.get(a.supervisorId)?.name??'参照不明'):'未設定'}</p>
 {parents.length>0&&<p className="jdd-chain">指揮系統：{[...parents,a].map(x=>x.name).join(' → ')}</p>}
 <button type="button" className="secondary" onClick={()=>setSelected(a.id)}>指揮関係を設定：{a.name}</button>
 {missions.length===0?<p>表示対象のミッションはありません。</p>:<ul>{missions.map(m=>{const p=projectById.get(m.projectId);return <li key={m.id} className="jdd-mission-node"><strong>{m.title}</strong><span>作品：{p?.name??'参照不明'}{p?.deleted?'（削除済み）':p?.archived?'（アーカイブ）':''}</span><span data-state={m.state}>{labels[m.state]}</span><button type="button" className="secondary" onClick={()=>jump(m.id)}>ミッション詳細：{m.title}</button></li>})}</ul>}</details></li>})}</ul>}</details></li>
 })}</ul>}
 {selectedAgent&&<section className="jdd-supervisor" aria-label="指揮関係編集"><h3>指揮関係編集：{selectedAgent.name}</h3><p>部門をまたぐ登録も可能。自己参照・循環参照は保存できません。</p><SupervisorEditor key={selectedAgent.id+':'+(selectedAgent.supervisorId??'')} agent={selectedAgent} o={o} data={data} busy={busy} commit={commit}/><button type="button" className="secondary" onClick={()=>setSelected('')}>指揮関係編集を閉じる</button></section>}
 </section>
}
