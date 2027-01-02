import type {Data} from './model.ts';
import {specs} from './specs.ts';
const officialSpecIds=new Set(specs.map(s=>s.id));
export type Option={id:string;title:string;detail:string};
export type Decision={id:string;at:string;selected:string[];reason:string;revisionReason:string;snapshot?:{title:string;mode:Topic['mode'];options:Option[]}};
export type ReviewAction='approved'|'rejected'|'held';
export type InboxReview={id:string;at:string;action:ReviewAction;reason:string;title:string;mode:Topic['mode'];options:Option[];selected:string[];decisionId?:string};
export type Topic={id:string;title:string;mode:'single'|'multiple';options:Option[];vote:string[];decisions:Decision[];revisionReason:string;parentId?:string;edits?:TopicEdit[];tasks?:ImplementationTask[];inboxReviews?:InboxReview[]};
export type TopicEdit={at:string;reason:string;title:string;options:Option[]};
export type ImplementationTask={id:string;decisionId:string;title:string;status:'planned'|'active'|'reported';priority?:'S'|'A'|'B'|'C'|'D';version?:string;dependsOn?:string[];evidence?:TaskEvidence[];specIds?:string[]};
export type TaskEvidence={id:string;at:string;kind:'implementation'|'test';url:string;note:string;result:'unverified'|'pass'|'fail'};
export type SavedTemplate={id:string;name:string;json:string};
export type Meeting={id:string;title:string;projectId:string;createdAt:string;topics:Topic[]};
const id=()=>crypto.randomUUID();
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('会議データ形式が不正');return v as Record<string,unknown>}
function str(v:unknown,max:number,required=true):string{if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('会議入力が不正');return v.trim()}
function date(v:unknown){const s=str(v,40);if(!Number.isFinite(Date.parse(s)))throw Error('日時が不正');return s}
function arr(v:unknown,max:number):unknown[]{if(!Array.isArray(v)||v.length>max)throw Error('会議件数が不正');return v}
function unique(ids:string[]){if(new Set(ids).size!==ids.length)throw Error('会議ID重複')}
function readOptions(v:unknown):Option[]{const options=arr(v,20).map(o=>{const z=obj(o);return {id:str(z.id,100),title:str(z.title,200),detail:str(z.detail,2000,false)}});if(options.length<2)throw Error('選択肢は2件以上必要');unique(options.map(o=>o.id));return options}
function selected(v:unknown,options:Option[],mode:Topic['mode'],required=false){const s=arr(v,20).map(x=>str(x,100));unique(s);if((required&&!s.length)||(mode==='single'&&s.length>1)||s.some(x=>!options.some(o=>o.id===x)))throw Error('選択肢が不正');return s}
export function validateMeetings(input:unknown,projectIds:string[]):Meeting[]{
 const result=arr(input,1000).map(raw=>{const x=obj(raw);
 const topics=arr(x.topics,300).map(t=>{const y=obj(t);const mode=y.mode;if(mode!=='single'&&mode!=='multiple')throw Error('投票方式が不正');
 const options=readOptions(y.options);
 const decisions=arr(y.decisions,100).map((d,i)=>{const z=obj(d);const s=z.snapshot===undefined?undefined:obj(z.snapshot);if(s&&s.mode!=='single'&&s.mode!=='multiple')throw Error('保存版の方式が不正');const snapshot=s?{title:str(s.title,200),mode:s.mode as Topic['mode'],options:readOptions(s.options)}:undefined;return {id:str(z.id,100),at:date(z.at),selected:selected(z.selected,snapshot?.options??options,snapshot?.mode??mode,true),reason:str(z.reason,2000,false),revisionReason:str(z.revisionReason,1000,i>0),...(snapshot?{snapshot}:{})}});unique(decisions.map(d=>d.id));
 const revisionReason=str(y.revisionReason,1000,false);if(!decisions.length&&revisionReason)throw Error('再審議履歴が不正');
 const parentId=y.parentId===undefined?undefined:str(y.parentId,100);const edits=y.edits===undefined?undefined:arr(y.edits,100).map(e=>{const z=obj(e);return {at:date(z.at),reason:str(z.reason,1000),title:str(z.title,200),options:readOptions(z.options)}});const tasks=y.tasks===undefined?undefined:arr(y.tasks,200).map(e=>{const z=obj(e);const decisionId=str(z.decisionId,100);if(!decisions.some(d=>d.id===decisionId)||!['planned','active','reported'].includes(String(z.status)))throw Error('実装タスクの参照または状態が不正');return {id:str(z.id,100),decisionId,title:str(z.title,200),status:z.status as ImplementationTask['status'],...taskMetadata(z)}});if(tasks)unique(tasks.map(t=>t.id));
 const inboxReviews=y.inboxReviews===undefined?undefined:arr(y.inboxReviews,100).map(v=>{const r=obj(v),action=r.action,reviewMode=r.mode;if(action!=='approved'&&action!=='rejected'&&action!=='held')throw Error('承認状態が不正');if(reviewMode!=='single'&&reviewMode!=='multiple')throw Error('承認時の投票方式が不正');const reviewOptions=readOptions(r.options),chosen=selected(r.selected,reviewOptions,reviewMode,action==='approved'),decisionId=r.decisionId===undefined?undefined:str(r.decisionId,100);if(action==='approved'){const d=decisions.find(d=>d.id===decisionId);if(!d||JSON.stringify(d.selected)!==JSON.stringify(chosen)||!d.snapshot||d.snapshot.title!==r.title||d.snapshot.mode!==reviewMode||JSON.stringify(d.snapshot.options)!==JSON.stringify(reviewOptions))throw Error('承認と正式決定の参照が不正')}else if(decisionId!==undefined)throw Error('未採用判断に正式決定を紐付けできません');return {id:str(r.id,100),at:date(r.at),action,reason:str(r.reason,2000,action!=='approved'),title:str(r.title,200),mode:reviewMode,options:reviewOptions,selected:chosen,...(decisionId?{decisionId}:{})} as InboxReview;});if(inboxReviews)unique(inboxReviews.map(r=>r.id));
 return {id:str(y.id,100),title:str(y.title,200),mode,options,vote:selected(y.vote,options,mode),decisions,revisionReason,...(parentId?{parentId}:{}),...(edits?{edits}:{}),...(tasks?{tasks}:{}),...(inboxReviews?{inboxReviews}:{})} as Topic});
 unique(topics.map(t=>t.id));for(const [i,t] of topics.entries()){if(t.parentId&&!topics.slice(0,i).some(p=>p.id===t.parentId))throw Error('親議題の参照が不正');if(topicNumber(topics,t).split('.').length>5)throw Error('議題階層は5段まで');}const projectId=str(x.projectId,100);if(!projectIds.includes(projectId))throw Error('会議の紐付け先プロジェクトが存在しません');return {id:str(x.id,100),title:str(x.title,200),projectId,createdAt:date(x.createdAt),topics}});
 unique(result.map(x=>x.id));validateTaskGraph(result);return result;
}
export function createMeeting(d:Data,title:string,projectId:string):Data{
 if(!d.projects.some(p=>p.id===projectId&&!p.deleted&&!p.archived))throw Error('有効なプロジェクトを選択してください');
 return {...d,meetings:validateMeetings([...(d.meetings??[]),{id:id(),title,projectId,createdAt:new Date().toISOString(),topics:[]}],d.projects.map(p=>p.id))};
}
function editMeeting(d:Data,meetingId:string,fn:(m:Meeting)=>Meeting):Data{
 if(!d.meetings?.some(m=>m.id===meetingId))throw Error('会議が存在しません');
 return {...d,meetings:validateMeetings(d.meetings.map(m=>m.id===meetingId?fn(m):m),d.projects.map(p=>p.id))};
}
function editTopic(d:Data,mid:string,tid:string,fn:(t:Topic)=>Topic){return editMeeting(d,mid,m=>{if(!m.topics.some(t=>t.id===tid))throw Error('議題が存在しません');return {...m,topics:m.topics.map(t=>t.id===tid?fn(t):t)}})}
export function addTopic(d:Data,mid:string,title:string,mode:Topic['mode'],options:{title:string;detail:string}[],parentId?:string):Data{
 return editMeeting(d,mid,m=>({...m,topics:[...m.topics,{id:id(),title,mode,options:options.map(o=>({...o,id:id()})),vote:[],decisions:[],revisionReason:'',...(parentId?{parentId}:{})}]}));
}
export function isOpen(t:Topic){return t.decisions.length===0||!!t.revisionReason}
export function saveVote(d:Data,mid:string,tid:string,ids:string[]):Data{return editTopic(d,mid,tid,t=>{if(!isOpen(t))throw Error('正式採用済みです');return {...t,vote:selected(ids,t.options,t.mode,true)}})}
export function adopt(d:Data,mid:string,tid:string,reason:string):Data{return editTopic(d,mid,tid,t=>{if(!isOpen(t))throw Error('正式採用済みです');return {...t,decisions:[...t.decisions,{id:id(),at:new Date().toISOString(),selected:selected(t.vote,t.options,t.mode,true),reason,revisionReason:t.revisionReason,snapshot:{title:t.title,mode:t.mode,options:t.options}}],revisionReason:''}})}
/** A review is an explicit user action. Rejection/hold do not revoke an earlier adopted version. */
export function reviewTopic(d:Data,mid:string,tid:string,action:ReviewAction,reason:string):Data{
 const topic=d.meetings?.find(m=>m.id===mid)?.topics.find(t=>t.id===tid);
 if(!topic||!isOpen(topic))throw Error('審議中の議題を選択してください');
 if(action!=='approved'&&action!=='rejected'&&action!=='held')throw Error('承認状態が不正');
 if((topic.inboxReviews?.length??0)>=100)throw Error('意思決定履歴の上限100件');
 const note=str(reason,2000,action!=='approved');
 const next=action==='approved'?adopt(d,mid,tid,note):d;
 return editTopic(next,mid,tid,t=>({...t,inboxReviews:[...(t.inboxReviews??[]),{id:id(),at:new Date().toISOString(),action,reason:note,title:topic.title,mode:topic.mode,options:topic.options,selected:topic.vote,...(action==='approved'?{decisionId:t.decisions.at(-1)!.id}:{})}]}));
}
export function reopen(d:Data,mid:string,tid:string,reason:string):Data{return editTopic(d,mid,tid,t=>{if(isOpen(t))throw Error('すでに審議中です');return {...t,revisionReason:str(reason,1000),vote:[]}})}
const md=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/[\\`*_\[\]#|]/g,'\\$&').replace(/[\r\n]+/g,' ');
export function meetingMarkdown(m:Meeting,projectName:string):string{
 const lines=['# 公式開発仕様書 — '+md(m.title),'','プロジェクト：'+md(projectName),'会議ID：'+m.id,'採用と実装・検証は別管理。',''];
 for(const t of m.topics){const latest=t.decisions.at(-1);lines.push('## '+topicNumber(m.topics,t)+' '+md(latest?.snapshot?.title??t.title),'議題ID：'+t.id);if(!latest){lines.push('未採用（実装対象外）','');continue}lines.push('正式採用 第'+t.decisions.length+'版', '決定日時：'+latest.at,'実装・検証：未評価', ...(isOpen(t)?['再審議中（直近確定版を表示）']:[]));for(const o of decisionOptions(t,latest).filter(o=>latest.selected.includes(o.id)))lines.push('- '+md(o.title)+(o.detail?' — '+md(o.detail):''));if(latest.reason)lines.push('決定理由：'+md(latest.reason));lines.push('','### 決定履歴');for(const [i,h] of t.decisions.entries())lines.push('- 第'+(i+1)+'版 '+h.at+'：'+decisionOptions(t,h).filter(o=>h.selected.includes(o.id)).map(o=>md(o.title)).join('、')+(h.revisionReason?' / 再審議理由：'+md(h.revisionReason):''));lines.push('')}
 return lines.join('\n')+'\n';
}

export function topicNumber(topics:Topic[],t:Topic):string{
 const siblings=topics.filter(x=>x.parentId===t.parentId);const n=siblings.findIndex(x=>x.id===t.id)+1;if(n<1)throw Error('議題番号が不正');
 if(!t.parentId)return 'Q'+String(n).padStart(3,'0');
 const parent=topics.find(x=>x.id===t.parentId);if(!parent||topics.indexOf(parent)>=topics.indexOf(t))throw Error('親議題が不正');
 return topicNumber(topics,parent)+'.'+String(n).padStart(2,'0');
}
export function decisionOptions(t:Topic,d:Decision){return d.snapshot?.options??t.options}
export function reviseTopic(d:Data,mid:string,tid:string,title:string,options:{title:string;detail:string}[],reason:string):Data{
 return editTopic(d,mid,tid,t=>{if(!isOpen(t))throw Error('先に再審議してください');return {...t,title,options:options.map(o=>({...o,id:id()})),vote:[],decisions:t.decisions.map(x=>({...x,snapshot:x.snapshot??{title:t.title,mode:t.mode,options:t.options}})),edits:[...(t.edits??[]),{at:new Date().toISOString(),reason:str(reason,1000),title:t.title,options:t.options}]}});
}
export function parseTopicBatch(input:string):{title:string;mode:Topic['mode'];options:{title:string;detail:string}[]}[]{
 if(input.length>150000)throw Error('入力容量超過');const rows=arr(JSON.parse(input),100);if(!rows.length)throw Error('議題がありません');
 return rows.map(raw=>{const r=obj(raw);if(r.mode!=='single'&&r.mode!=='multiple')throw Error('投票方式が不正');const options=arr(r.options,20).map(o=>{const x=obj(o);return {title:str(x.title,200),detail:str(x.detail??'',2000,false)}});if(options.length<2)throw Error('選択肢は2件以上必要');return {title:str(r.title,200),mode:r.mode,options}});
}
export function addTopicBatch(d:Data,mid:string,input:string,parentId?:string):Data{return parseTopicBatch(input).reduce((next,t)=>addTopic(next,mid,t.title,t.mode,t.options,parentId),d)}
export function addImplementationTask(d:Data,mid:string,tid:string,title:string):Data{return editTopic(d,mid,tid,t=>{const latest=t.decisions.at(-1);if(!latest||isOpen(t))throw Error('確定済み議題を選択');return {...t,tasks:[...(t.tasks??[]),{id:id(),decisionId:latest.id,title:str(title,200),status:'planned'}]}})}
export function setTaskStatus(d:Data,mid:string,tid:string,taskId:string,status:ImplementationTask['status']):Data{const next=editTopic(d,mid,tid,t=>{const task=t.tasks?.find(x=>x.id===taskId);if(!task)throw Error('タスクなし');if(status!=='planned'&&taskBlocked(d,task))throw Error('依存タスクの実装報告が必要です');return {...t,tasks:t.tasks!.map(x=>x.id===taskId?{...x,status}:x)}});rejectNewDependencyConflict(d,next);return next}
export function adoptionMessage(m:Meeting,projectName:string):string{
 const lines=[projectName+' '+m.title+' 正式採用内容。'];
 for(const t of m.topics){const d=t.decisions.at(-1);if(!d)continue;lines.push(topicNumber(m.topics,t)+'：'+(d.snapshot?.title??t.title)+' 第'+t.decisions.length+'版'+(isOpen(t)?'（再審議中・直近確定版）':'')+'。正式採用：'+decisionOptions(t,d).filter(o=>d.selected.includes(o.id)).map(o=>o.title+(o.detail?'（'+o.detail+'）':'')).join('、')+'。決定理由：'+(d.reason||'なし')+'。')}
 return lines.join('\n')+'\n採用は実装・検証完了を意味しない。';
}
export function meetingJSON(m:Meeting,projectName:string):string{return JSON.stringify({format:'jdd-meeting-spec-v1',projectName,implementationVerified:false,meeting:m},null,2)}
export function meetingHTML(m:Meeting,projectName:string):string{
 const escape=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 return '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &apos;none&apos;; style-src &apos;unsafe-inline&apos;"><title>JDD 公式仕様書</title><style>body{font:16px system-ui;max-width:900px;margin:32px auto;padding:16px;color:#101b2c}pre{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.8}</style><h1>公式開発仕様書</h1><pre>'+escape(adoptionMessage(m,projectName))+'</pre><h2>決定履歴</h2><pre>'+escape(meetingMarkdown(m,projectName))+'</pre></html>';
}

const taskPriorities=['S','A','B','C','D'] as const;
function safeEvidenceURL(v:unknown){const raw=str(v,2048);const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('証拠URLは認証情報・クエリ・フラグメントなしのHTTPSに限定');return raw}
function taskMetadata(z:Record<string,unknown>):Partial<ImplementationTask>{
 const specIds=z.specIds===undefined?undefined:arr(z.specIds,2950).map(x=>str(x,30));if(specIds){unique(specIds);if(specIds.some(x=>!officialSpecIds.has(x)))throw Error('正式仕様IDが存在しません')}
 const priority=z.priority===undefined?undefined:z.priority;if(priority!==undefined&&!taskPriorities.includes(priority as typeof taskPriorities[number]))throw Error('優先度が不正');
 const version=z.version===undefined?undefined:str(z.version,60);if(version&&!/^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$/.test(version))throw Error('バージョン形式が不正');
 const dependsOn=z.dependsOn===undefined?undefined:arr(z.dependsOn,100).map(x=>str(x,100));if(dependsOn)unique(dependsOn);
 const evidence=z.evidence===undefined?undefined:arr(z.evidence,200).map(raw=>{const x=obj(raw);if(x.kind!=='implementation'&&x.kind!=='test')throw Error('証拠分類が不正');if(x.result!=='unverified'&&x.result!=='pass'&&x.result!=='fail')throw Error('検証結果が不正');if(x.kind==='implementation'&&x.result!=='unverified')throw Error('実装報告とテスト結果を分離してください');return {id:str(x.id,100),at:date(x.at),kind:x.kind,url:safeEvidenceURL(x.url),note:str(x.note,2000),result:x.result} as TaskEvidence});if(evidence)unique(evidence.map(e=>e.id));
 return {...(priority?{priority:priority as ImplementationTask['priority']}:{}),...(version?{version}:{}),...(dependsOn?{dependsOn}:{}),...(evidence?{evidence}:{}),...(specIds?.length?{specIds}:{})};
}
export function taskRows(meetings:Meeting[]){return meetings.flatMap(m=>m.topics.flatMap(t=>(t.tasks??[]).map(task=>({meeting:m,topic:t,task}))))}
function validateTaskGraph(meetings:Meeting[]){
 const rows=taskRows(meetings);unique(rows.map(r=>r.task.id));const byId=new Map(rows.map(r=>[r.task.id,r]));
 const degree=new Map<string,number>(),out=new Map<string,string[]>();
 for(const r of rows){const deps=r.task.dependsOn??[];degree.set(r.task.id,deps.length);for(const dep of deps){const target=byId.get(dep);if(!target||target.meeting.projectId!==r.meeting.projectId||dep===r.task.id)throw Error('依存タスク参照が不正');const list=out.get(dep)??[];list.push(r.task.id);out.set(dep,list)}}
 const queue=rows.filter(r=>!degree.get(r.task.id)).map(r=>r.task.id);for(let i=0;i<queue.length;i++){for(const child of out.get(queue[i])??[]){const n=degree.get(child)!-1;degree.set(child,n);if(!n)queue.push(child)}}if(queue.length!==rows.length)throw Error('循環依存は禁止です');
}
export function taskBlocked(d:Data,task:ImplementationTask){const statuses=new Map(taskRows(d.meetings??[]).map(r=>[r.task.id,r.task.status]));return (task.dependsOn??[]).some(id=>statuses.get(id)!=='reported')}
export function dependencyConflicts(d:Data){const rows=taskRows(d.meetings??[]);const statuses=new Map(rows.map(r=>[r.task.id,r.task.status]));return rows.flatMap(r=>r.task.status==='planned'?[]:(r.task.dependsOn??[]).filter(id=>statuses.get(id)!=='reported').map(id=>({taskId:r.task.id,dependencyId:id})));}
function rejectNewDependencyConflict(before:Data,after:Data){const old=new Set(dependencyConflicts(before).map(c=>JSON.stringify([c.taskId,c.dependencyId])));if(dependencyConflicts(after).some(c=>!old.has(JSON.stringify([c.taskId,c.dependencyId]))))throw Error('進行中・報告済みの後続タスクが依存条件を満たさなくなります。後続タスクを先に計画へ戻してください。');}
export function updateTaskPlan(d:Data,mid:string,tid:string,taskId:string,priority:NonNullable<ImplementationTask['priority']>,version:string,dependsOn:string[]):Data{
 const next=editTopic(d,mid,tid,t=>{if(!t.tasks?.some(x=>x.id===taskId))throw Error('タスクなし');return {...t,tasks:t.tasks.map(x=>x.id===taskId?{...x,priority,version:version.trim()||undefined,dependsOn}:x)}});rejectNewDependencyConflict(d,next);return next;
}
export function appendTaskEvidence(d:Data,mid:string,tid:string,taskId:string,kind:TaskEvidence['kind'],url:string,note:string,result:TaskEvidence['result']):Data{
 return editTopic(d,mid,tid,t=>{if(!t.tasks?.some(x=>x.id===taskId))throw Error('タスクなし');return {...t,tasks:t.tasks.map(x=>x.id===taskId?{...x,evidence:[...(x.evidence??[]),{id:id(),at:new Date().toISOString(),kind,url,note,result}]}:x)}})
}
export function validateTemplates(input:unknown):SavedTemplate[]{const rows=arr(input,100).map(raw=>{const x=obj(raw);const json=str(x.json,150000);parseTopicBatch(json);return {id:str(x.id,100),name:str(x.name,120),json}});unique(rows.map(r=>r.id));return rows}
export function saveTemplate(d:Data,name:string,json:string):Data{return {...d,templates:validateTemplates([...(d.templates??[]),{id:id(),name,json}])}}
export function taskCounts(d:Data){const tasks=taskRows(d.meetings??[]).map(x=>x.task);const statuses=new Map(tasks.map(t=>[t.id,t.status]));return {total:tasks.length,planned:tasks.filter(x=>x.status==='planned').length,active:tasks.filter(x=>x.status==='active').length,reported:tasks.filter(x=>x.status==='reported').length,blocked:tasks.filter(x=>(x.dependsOn??[]).some(id=>statuses.get(id)!=='reported')).length,withTest:tasks.filter(x=>x.evidence?.some(e=>e.kind==='test')).length}}

export function setTaskSpecs(d:Data,mid:string,tid:string,taskId:string,ids:string[]):Data{return editTopic(d,mid,tid,t=>{if(!t.tasks?.some(x=>x.id===taskId))throw Error('実装タスクが存在しません');return {...t,tasks:t.tasks.map(x=>x.id===taskId?{...x,specIds:ids}:x)}})}
export function parseTaskSpecIds(text:string){const ids=text.normalize('NFKC').trim().split(/[\s,、]+/).filter(Boolean).map(x=>x.toUpperCase());unique(ids);if(ids.length>2950||ids.some(x=>!officialSpecIds.has(x)))throw Error('正式仕様IDが不正です（例 Q018-064）');return ids}

/** Create planned tasks only, against the latest adopted decision. No automatic implementation claims. */
export function addSpecificationTaskBatch(d:Data,mid:string,tid:string,ids:string[],priority:NonNullable<ImplementationTask['priority']>='A',version=''):Data{
 if(!['S','A','B','C','D'].includes(priority)||version.length>60)throw Error('優先度・対象版が不正');
 if(!ids.length||ids.length>100||new Set(ids).size!==ids.length||ids.some(x=>!officialSpecIds.has(x)))throw Error('正式仕様IDを重複なく1〜100件指定してください');
 return editTopic(d,mid,tid,t=>{const latest=t.decisions.at(-1);if(!latest||isOpen(t))throw Error('確定済み議題を選択');
 const existing=new Set((t.tasks??[]).filter(x=>x.decisionId===latest.id).flatMap(x=>x.specIds??[]));
 const added=ids.filter(x=>!existing.has(x));if(!added.length)throw Error('指定仕様はこの決定版に登録済みです');
 if((t.tasks?.length??0)+added.length>200)throw Error('議題のタスク上限200件を超えます');
 return {...t,tasks:[...(t.tasks??[]),...added.map(specId=>({id:id(),decisionId:latest.id,title:'仕様 '+specId+' の実装・検証',status:'planned' as const,specIds:[specId],priority,...(version.trim()?{version:version.trim()}:{})}))]};
 });
}
