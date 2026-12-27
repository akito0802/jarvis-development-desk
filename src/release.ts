import type {Data} from './model.ts';
import {specs} from './specs.ts';
const officialBugSpecIds=new Set(specs.map(s=>s.id));
import {taskRows,topicNumber,decisionOptions,dependencyConflicts} from './meeting.ts';
export const stages=['計画','設計','実装','検証','公開承認待ち','保守'] as const;
export const results=['pass','fail','blocked'] as const;
export const bugStates=['open','fixing','fixed','retested','reopened'] as const;
export type TestResult=typeof results[number];
export type BugState=typeof bugStates[number];
const bugTransitions:Record<BugState,BugState[]>={open:['fixing'],fixing:['fixed','reopened'],fixed:['retested','reopened'],retested:['reopened'],reopened:['fixing']};
export type TestRun={id:string;at:string;result:TestResult;note:string;url:string};
export type TestCase={id:string;title:string;expected:string;required:boolean;taskId:string;runs:TestRun[]};
export type BugChange={at:string;state:BugState;note:string};
export type Bug={id:string;title:string;severity:'critical'|'major'|'minor';testId:string;history:BugChange[];specIds?:string[]};
export type ReleaseCondition={id:string;title:string;history:{at:string;met:boolean;note:string}[]};
export type Release={id:string;projectId:string;name:string;goal:string;targetDate:string;stage:typeof stages[number];decisionIds:string[];taskIds:string[];cases:TestCase[];bugs:Bug[];conditions?:ReleaseCondition[]};
const id=()=>crypto.randomUUID(), now=()=>new Date().toISOString();
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('管理データ形式が不正');return v as Record<string,unknown>}
function str(v:unknown,max:number,required=true){if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('入力値が不正');return v.trim()}
function arr(v:unknown,max:number){if(!Array.isArray(v)||v.length>max)throw Error('件数が不正');return v as unknown[]}
function choice<T extends string>(v:unknown,allowed:readonly T[]):T{if(typeof v!=='string'||!allowed.includes(v as T))throw Error('状態が不正');return v as T}
function unique(v:string[]){if(new Set(v).size!==v.length)throw Error('ID重複');return v}
function at(v:unknown){const x=str(v,40);if(!Number.isFinite(Date.parse(x)))throw Error('日時が不正');return x}
function date(v:unknown){const x=str(v,10,false);if(x&&(!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x))||new Date(x).toISOString().slice(0,10)!==x))throw Error('目標日が不正');return x}
function url(v:unknown){const x=str(v,2048,false);if(x){const u=new URL(x);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('証拠URLは認証情報等を含まないHTTPSに限定')}return x}
export function decisionRows(d:Pick<Data,'meetings'>){return (d.meetings??[]).flatMap(m=>m.topics.flatMap(t=>t.decisions.map((decision,i)=>({projectId:m.projectId,decisionId:decision.id,label:m.title+' / '+topicNumber(m.topics,t)+' '+(decision.snapshot?.title??t.title)+' 第'+(i+1)+'版：'+decisionOptions(t,decision).filter(o=>decision.selected.includes(o.id)).map(o=>o.title).join('、')}))))}
export function validateReleases(input:unknown,d:Pick<Data,'projects'|'meetings'>):Release[]{
 const decisions=decisionRows(d),tasks=taskRows(d.meetings??[]),projectIds=new Set(d.projects.map(p=>p.id));const decisionRefs=new Map<string,number>();for(const x of decisions){const key=JSON.stringify([x.projectId,x.decisionId]);decisionRefs.set(key,(decisionRefs.get(key)??0)+1)}const taskRefs=new Map(tasks.map(x=>[x.task.id,x]));
 const rows=arr(input,1000).map(raw=>{const x=obj(raw),projectId=str(x.projectId,100);if(!projectIds.has(projectId))throw Error('バージョンのプロジェクト参照が不正');
 const name=str(x.name,60);if(!/^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$/.test(name))throw Error('バージョン名が不正');
 const decisionIds=unique(arr(x.decisionIds,10000).map(v=>str(v,100))),taskIds=unique(arr(x.taskIds,10000).map(v=>str(v,100)));
 if(decisionIds.some(i=>decisionRefs.get(JSON.stringify([projectId,i]))!==1))throw Error('採用仕様参照が不正');
 const selectedDecisions=new Set(decisionIds),selectedTasks=new Set(taskIds);if(taskIds.some(i=>{const r=taskRefs.get(i);return !r||r.meeting.projectId!==projectId||!selectedDecisions.has(r.task.decisionId)}))throw Error('タスク・採用仕様参照が不正');
 const cases=arr(x.cases,1000).map(raw=>{const c=obj(raw),taskId=str(c.taskId,100,false);if(taskId&&!selectedTasks.has(taskId))throw Error('テスト対象タスク参照が不正');if(typeof c.required!=='boolean')throw Error('必須区分が不正');
 const runs=arr(c.runs,200).map(raw=>{const r=obj(raw);return {id:str(r.id,100),at:at(r.at),result:choice(r.result,results),note:str(r.note,2000),url:url(r.url)}});unique(runs.map(r=>r.id));return {id:str(c.id,100),title:str(c.title,200),expected:str(c.expected,2000),required:c.required,taskId,runs}});
 unique(cases.map(c=>c.id));
 const bugs=arr(x.bugs,1000).map(raw=>{const b=obj(raw),testId=str(b.testId,100,false);if(testId&&!cases.some(c=>c.id===testId))throw Error('不具合のテスト参照が不正');const history=arr(b.history,200).map(raw=>{const h=obj(raw);return {at:at(h.at),state:choice(h.state,bugStates),note:str(h.note,2000)}});if(!history.length||history[0].state!=='open')throw Error('不具合履歴が不正');const specIds=b.specIds===undefined?undefined:unique(arr(b.specIds,2950).map(v=>str(v,30)));if(specIds?.some(id=>!officialBugSpecIds.has(id)))throw Error('不具合の正式仕様IDが不正');return {id:str(b.id,100),title:str(b.title,200),severity:choice(b.severity,['critical','major','minor'] as const),testId,history,...(specIds?.length?{specIds}:{})}});
 const conditions=x.conditions===undefined?undefined:arr(x.conditions,100).map(v=>{const c=obj(v),history=arr(c.history,100).map(v=>{const h=obj(v);if(typeof h.met!=='boolean')throw Error('追加条件状態不正');return {at:at(h.at),met:h.met,note:str(h.note,2000)}});if(history.some((h,i)=>i>0&&Date.parse(h.at)<Date.parse(history[i-1].at)))throw Error('追加条件履歴順不正');return {id:str(c.id,100),title:str(c.title,200),history}});if(conditions)unique(conditions.map(c=>c.id));
 unique(bugs.map(b=>b.id));return {id:str(x.id,100),projectId,name,goal:str(x.goal,2000,false),targetDate:date(x.targetDate),stage:choice(x.stage,stages),decisionIds,taskIds,cases,bugs,...(conditions?{conditions}:{})};
 });unique(rows.map(r=>r.id));unique(rows.map(r=>r.projectId+'\u0000'+r.name.toLowerCase()));return rows;
}
function set(d:Data,rows:Release[]):Data{return {...d,releases:validateReleases(rows,d)}}
function edit(d:Data,rid:string,fn:(r:Release)=>Release){if(!d.releases?.some(r=>r.id===rid))throw Error('バージョンなし');return set(d,d.releases.map(r=>r.id===rid?fn(r):r))}
export function createRelease(d:Data,projectId:string,name:string,goal:string,targetDate:string):Data{if(!d.projects.some(p=>p.id===projectId&&!p.deleted&&!p.archived))throw Error('有効な作品を選択してください');return set(d,[...(d.releases??[]),{id:id(),projectId,name,goal,targetDate,stage:'計画',decisionIds:[],taskIds:[],cases:[],bugs:[]}])}
export function updateRelease(d:Data,rid:string,stage:Release['stage'],goal:string,targetDate:string){return edit(d,rid,r=>({...r,stage,goal,targetDate}))}
export function linkDecision(d:Data,rid:string,decisionId:string){return edit(d,rid,r=>({...r,decisionIds:[...new Set([...r.decisionIds,decisionId])]}))}
export function linkTask(d:Data,rid:string,taskId:string){return edit(d,rid,r=>{const row=taskRows(d.meetings??[]).find(x=>x.task.id===taskId&&x.meeting.projectId===r.projectId);if(!row)throw Error('タスクが存在しません');return {...r,decisionIds:[...new Set([...r.decisionIds,row.task.decisionId])],taskIds:[...new Set([...r.taskIds,taskId])]}})}
export function addCase(d:Data,rid:string,title:string,expected:string,required:boolean,taskId:string){return edit(d,rid,r=>({...r,cases:[...r.cases,{id:id(),title,expected,required,taskId,runs:[]}]}))}
export function addRun(d:Data,rid:string,cid:string,result:TestResult,note:string,evidence:string){return edit(d,rid,r=>{if(!r.cases.some(c=>c.id===cid))throw Error('テストなし');return {...r,cases:r.cases.map(c=>c.id===cid?{...c,runs:[...c.runs,{id:id(),at:now(),result,note,url:evidence}]}:c)}})}
export function addBug(d:Data,rid:string,title:string,severity:Bug['severity'],testId:string,note:string,specIds:string[]=[]){return edit(d,rid,r=>({...r,bugs:[...r.bugs,{id:id(),title,severity,testId,...(specIds.length?{specIds}:{}),history:[{at:now(),state:'open',note}]}]}))}
export function changeBug(d:Data,rid:string,bid:string,state:BugState,note:string){return edit(d,rid,r=>{const b=r.bugs.find(b=>b.id===bid);if(!b)throw Error('不具合なし');const prev=b.history.at(-1)!.state;if(!bugTransitions[prev].includes(state))throw Error('不具合の工程順が不正');if(state==='retested'&&b.testId){const latest=r.cases.find(c=>c.id===b.testId)?.runs.at(-1);const fixed=b.history.at(-1)!;if(!latest||latest.result!=='pass'||Date.parse(latest.at)<Date.parse(fixed.at))throw Error('修正記録以降の関連テスト合格記録が必要です');}return {...r,bugs:r.bugs.map(x=>x.id===bid?{...x,history:[...x.history,{at:now(),state,note}]}:x)}})}
/** Legacy history is preserved, but inconsistent transitions cannot satisfy the quality gate. */
export function qualityHistoryIssues(r:Release){const issues:string[]=[];for(const c of r.cases)if(c.runs.some((x,i)=>i>0&&Date.parse(x.at)<Date.parse(c.runs[i-1].at)))issues.push('test:'+c.id);for(const b of r.bugs){let invalid=false;for(let i=1;i<b.history.length;i++){const p=b.history[i-1],n=b.history[i];if(!bugTransitions[p.state].includes(n.state)||Date.parse(n.at)<Date.parse(p.at))invalid=true;if(n.state==='retested'&&b.testId){const runs=r.cases.find(c=>c.id===b.testId)?.runs??[];const prior=runs.filter(x=>Date.parse(x.at)>=Date.parse(p.at)&&Date.parse(x.at)<=Date.parse(n.at));if(prior.at(-1)?.result!=='pass')invalid=true}}if(invalid)issues.push('bug:'+b.id)}return issues}
export function releaseMetrics(d:Data,r:Release){const taskIds=new Set(r.taskIds);const tasks=taskRows(d.meetings??[]).filter(x=>taskIds.has(x.task.id));const latest=r.cases.map(c=>c.runs.at(-1)?.result);return {historyIssues:qualityHistoryIssues(r).length,dependencyConflicts:dependencyConflicts(d).filter(c=>taskIds.has(c.taskId)).length,tasks:tasks.length,reported:tasks.filter(x=>x.task.status==='reported').length,tests:r.cases.length,pass:latest.filter(x=>x==='pass').length,fail:latest.filter(x=>x==='fail').length,blocked:latest.filter(x=>x==='blocked').length,untested:latest.filter(x=>!x).length,requiredPending:r.cases.filter(c=>c.required&&c.runs.at(-1)?.result!=='pass').length,openBugs:r.bugs.filter(b=>b.history.at(-1)?.state!=='retested').length,criticalOpen:r.bugs.filter(b=>b.severity==='critical'&&b.history.at(-1)?.state!=='retested').length}}
export function qualityTotals(d:Data){return (d.releases??[]).reduce((n,r)=>{const m=releaseMetrics(d,r);return {versions:n.versions+1,tests:n.tests+m.tests,pass:n.pass+m.pass,fail:n.fail+m.fail,openBugs:n.openBugs+m.openBugs}}, {versions:0,tests:0,pass:0,fail:0,openBugs:0})}

export function addReleaseCondition(d:Data,rid:string,title:string){return edit(d,rid,r=>({...r,conditions:[...(r.conditions??[]),{id:id(),title,history:[]}]}))}
export function recordReleaseCondition(d:Data,rid:string,cid:string,met:boolean,note:string){return edit(d,rid,r=>{if(!r.conditions?.some(c=>c.id===cid))throw Error('追加条件なし');return {...r,conditions:r.conditions.map(c=>c.id===cid?{...c,history:[...c.history,{at:now(),met,note}]}:c)}})}

/** Explicit links and links through a test's task are distinguished. */
export function specificationDefectRows(d:Data,id:string){
 if(!officialBugSpecIds.has(id))throw Error('正式仕様IDが不正');
 const tasks=new Map(taskRows(d.meetings??[]).map(r=>[r.task.id,r.task]));
 return (d.releases??[]).flatMap(r=>{const cases=new Map(r.cases.map(c=>[c.id,c]));return r.bugs.flatMap(b=>{
 const explicit=!!b.specIds?.includes(id),taskId=cases.get(b.testId)?.taskId,viaTask=!!(taskId&&tasks.get(taskId)?.specIds?.includes(id));
 return explicit||viaTask?[{releaseId:r.id,projectId:r.projectId,version:r.name,bugId:b.id,title:b.title,severity:b.severity,state:b.history.at(-1)!.state,explicit,viaTask}]:[]
 })})
}

/** Index open defect counts once across explicit and test-task specification links. */
export function specificationOpenDefectCounts(d:Data){
 const tasks=new Map(taskRows(d.meetings??[]).map(r=>[r.task.id,r.task])),counts=new Map<string,number>();
 for(const r of d.releases??[]){const cases=new Map(r.cases.map(c=>[c.id,c]));for(const b of r.bugs){if(b.history.at(-1)?.state==='retested')continue;const t=tasks.get(cases.get(b.testId)?.taskId??'');for(const id of new Set([...(b.specIds??[]),...(t?.specIds??[])]))counts.set(id,(counts.get(id)??0)+1)}}
 return counts
}
