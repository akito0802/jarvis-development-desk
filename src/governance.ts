import {mergeRecords} from './merge.ts';
import type {Data} from './model.ts';
import {releaseMetrics} from './release.ts';
import type {Release} from './release.ts';
import {taskRows} from './meeting.ts';
import {repoKey} from './model.ts';
export type Revision={id:string;at:string;title:string;body:string;reason:string;approval?:{at:string;by:string;note:string}};
export type DesignDoc={id:string;projectId:string;revisions:Revision[]};
export type GitEvidence={id:string;releaseId:string;at:string;kind:'commit'|'pr'|'ci';url:string;note:string};
export type ChangeNote={id:string;releaseId:string;at:string;kind:'feature'|'fix'|'docs';text:string};
export type Governance={documents:DesignDoc[];evidence:GitEvidence[];changes:ChangeNote[]};
const uid=()=>crypto.randomUUID(),now=()=>new Date().toISOString();
export const emptyGovernance=():Governance=>({documents:[],evidence:[],changes:[]});
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('管理記録形式が不正');return v as Record<string,unknown>}
function str(v:unknown,max:number,required=true){if(typeof v!=='string'||v.length>max||(required&&!v.trim()))throw Error('入力が不正');return v.trim()}
function body(v:unknown){if(typeof v!=='string'||!v.trim()||v.length>100000)throw Error('仕様書本文が不正');return v}
function arr(v:unknown,max:number){if(!Array.isArray(v)||v.length>max)throw Error('件数が不正');return v as unknown[]}
function at(v:unknown){const x=str(v,40);if(!Number.isFinite(Date.parse(x)))throw Error('日時が不正');return x}
function unique(ids:string[]){if(new Set(ids).size!==ids.length)throw Error('記録ID重複')}
export function githubEvidenceURL(raw:unknown,kind:GitEvidence['kind']){
 const value=str(raw,2048),u=new URL(value);
 if(u.protocol!=='https:'||u.hostname!=='github.com'||u.port||u.username||u.password||u.search||u.hash)throw Error('GitHubのHTTPS証拠URLのみ登録できます');
 const base='^/[A-Za-z0-9-]+/[A-Za-z0-9_.-]+/';
 const tail=kind==='commit'?'commit/[a-fA-F0-9]{40}':kind==='pr'?'pull/[1-9][0-9]*':'actions/runs/[1-9][0-9]*';
 if(!new RegExp(base+tail+'/?throw Error('証拠分類とURLが一致しません');return value;
}
export function validateGovernance(raw:unknown,d:Pick<Data,'projects'|'releases'>):Governance{
 const x=obj(raw),releases=d.releases??[];
 const documents=arr(x.documents,1000).map(v=>{const o=obj(v),projectId=str(o.projectId,100);if(!d.projects.some(p=>p.id===projectId))throw Error('資料の作品参照が不正');
 const revisions=arr(o.revisions,200).map((v,i)=>{const r=obj(v);const a=r.approval===undefined?undefined:obj(r.approval);return {id:str(r.id,100),at:at(r.at),title:str(r.title,200),body:body(r.body),reason:str(r.reason,1000,i>0),...(a?{approval:{at:at(a.at),by:str(a.by,120),note:str(a.note,1000)}}:{})}});
 if(!revisions.length)throw Error('版がありません');unique(revisions.map(r=>r.id));return {id:str(o.id,100),projectId,revisions}});
 const evidence=arr(x.evidence,10000).map(v=>{const o=obj(v),releaseId=str(o.releaseId,100),kind=o.kind;if(kind!=='commit'&&kind!=='pr'&&kind!=='ci')throw Error('証拠分類が不正');if(!releases.some(r=>r.id===releaseId))throw Error('証拠の版参照が不正');return {id:str(o.id,100),releaseId,at:at(o.at),kind,url:githubEvidenceURL(o.url,kind),note:str(o.note,2000)} as GitEvidence});
 const changes=arr(x.changes,10000).map(v=>{const o=obj(v),releaseId=str(o.releaseId,100),kind=o.kind;if(kind!=='feature'&&kind!=='fix'&&kind!=='docs')throw Error('変更分類が不正');if(!releases.some(r=>r.id===releaseId))throw Error('変更の版参照が不正');return {id:str(o.id,100),releaseId,at:at(o.at),kind,text:str(o.text,2000)} as ChangeNote});
 unique(documents.map(x=>x.id));unique(evidence.map(x=>x.id));unique(changes.map(x=>x.id));return {documents,evidence,changes};
}
function set(d:Data,g:Governance):Data{return {...d,governance:validateGovernance(g,d)}}
export function createDocument(d:Data,projectId:string,title:string,text:string){if(!d.projects.some(p=>p.id===projectId&&!p.deleted&&!p.archived))throw Error('有効な作品を選択してください');const g=d.governance??emptyGovernance();return set(d,{...g,documents:[...g.documents,{id:uid(),projectId,revisions:[{id:uid(),at:now(),title,body:text,reason:''}]}]})}
function edit(d:Data,docId:string,fn:(x:DesignDoc)=>DesignDoc){const g=d.governance??emptyGovernance();if(!g.documents.some(x=>x.id===docId))throw Error('資料なし');return set(d,{...g,documents:g.documents.map(x=>x.id===docId?fn(x):x)})}
export function reviseDocument(d:Data,docId:string,title:string,text:string,reason:string){return edit(d,docId,x=>({...x,revisions:[...x.revisions,{id:uid(),at:now(),title,body:text,reason}]}))}
export function approveDocument(d:Data,docId:string,revisionId:string,by:string,note:string){return edit(d,docId,x=>{const r=x.revisions.at(-1)!;if(r.id!==revisionId||r.approval)throw Error('最新未承認版のみ承認可能');return {...x,revisions:x.revisions.map(v=>v.id===revisionId?{...v,approval:{at:now(),by,note}}:v)}})}
export function addGitEvidence(d:Data,releaseId:string,kind:GitEvidence['kind'],url:string,note:string){const g=d.governance??emptyGovernance();return set(d,{...g,evidence:[...g.evidence,{id:uid(),releaseId,kind,url,note,at:now()}]})}
export function addChange(d:Data,releaseId:string,kind:ChangeNote['kind'],text:string){const g=d.governance??emptyGovernance();return set(d,{...g,changes:[...g.changes,{id:uid(),releaseId,kind,text,at:now()}]})}
export function mergeGovernance(current:Governance|undefined,incoming:Governance|undefined,d:Pick<Data,'projects'|'releases'>){
 if(!current&&!incoming)return undefined;
 const a=current??emptyGovernance(),b=incoming??emptyGovernance();
 function merge<T extends {id:string}>(x:T[],y:T[]){return mergeRecords(x,y,'公式資料・証拠・変更履歴の競合')}
 return validateGovernance({documents:merge(a.documents,b.documents),evidence:merge(a.evidence,b.evidence),changes:merge(a.changes,b.changes)},d)
}
export function releaseGate(d:Data,r:Release){
 const m=releaseMetrics(d,r),e=(d.governance?.evidence??[]).filter(x=>x.releaseId===r.id),coverage=releaseEvidenceCoverage(d,r);
 const checks=[{name:'採用仕様あり',ok:r.decisionIds.length>0},{name:'全対象タスクの実装報告あり',ok:m.tasks>0&&m.reported===m.tasks&&m.dependencyConflicts===0},{name:'必須テストあり・全件合格申告',ok:r.cases.some(x=>x.required)&&m.requiredPending===0},{name:'不合格・実施不能なし',ok:m.fail+m.blocked===0},{name:'未解決不具合なし',ok:m.openBugs===0&&m.historyIssues===0},{name:'コミット・PR・CIのURL登録',ok:['commit','pr','ci'].every(k=>e.some(x=>x.kind===k))},{name:'対象タスクごとの実装証拠・必須試験',ok:coverage.tasks.length>0&&coverage.missingImplementation===0&&coverage.missingRequiredTest===0&&coverage.incompleteRequiredTest===0},{name:'GitHub証拠のリポジトリ整合性',ok:coverage.repositoryConsistent}];
 return {checks,ready:checks.every(x=>x.ok)};
}
export function releaseReport(d:Data,r:Release,notesOnly=false){
 const p=d.projects.find(x=>x.id===r.projectId),g=d.governance??emptyGovernance(),m=releaseMetrics(d,r),gate=releaseGate(d,r);
 const coverage=releaseEvidenceCoverage(d,r);
 const lines=['# '+(notesOnly?'リリースノート':'公式開発報告書')+' — '+r.name,'作品：'+(p?.name??'不明'),'出力日時：'+now(),'工程：'+r.stage,'目標：'+r.goal,'予定日：'+(r.targetDate||'未定'),'公開承認・外部検証は別途必要。','## 変更履歴',...g.changes.filter(x=>x.releaseId===r.id).map(x=>'- '+x.at+' ['+x.kind+'] '+x.text)];
 if(!notesOnly)lines.push('## 実装・品質（手動申告）','仕様 '+r.decisionIds.length+'件 / 実装報告 '+m.reported+'/'+m.tasks+' / 合格申告 '+m.pass+'/'+m.tests+' / 未実施 '+m.untested+' / 未解決不具合 '+m.openBugs,'## 参考品質ゲート',...gate.checks.map(x=>'- '+(x.ok?'充足':'未充足')+'：'+x.name),'外部CIの合否は自動確認していません。','## タスク別証拠（手動記録・未検証）',...coverage.tasks.map(t=>'- '+t.title+'：実装証拠 '+(t.implementationEvidence?'あり':'なし')+' / 最新実装証拠 '+t.implementationResult+' / 必須試験 '+t.requiredPassed+'/'+t.requiredTests),'GitHubリポジトリ整合性：'+(coverage.repositoryConsistent?'一致':'未充足'),'## GitHub証拠（URL登録・未検証）',...g.evidence.filter(x=>x.releaseId===r.id).map(x=>'- '+x.kind+' '+x.url+' — '+x.note));
 return lines.join('\n')+'\n'
}

/** Manual evidence consistency only; does not query external services or attest to implementation. */
export function releaseEvidenceCoverage(d:Data,r:Release){
 const ids=new Set(r.taskIds),rows=taskRows(d.meetings??[]).filter(x=>ids.has(x.task.id)&&x.meeting.projectId===r.projectId);
 const byTask=new Map<string,Release['cases']>();for(const c of r.cases){if(!c.taskId)continue;const list=byTask.get(c.taskId)??[];list.push(c);byTask.set(c.taskId,list)}
 const tasks=rows.map(({task})=>{const cases=byTask.get(task.id)??[],required=cases.filter(c=>c.required),latest=(task.evidence??[]).filter(e=>e.kind==='implementation').reduce<NonNullable<typeof task.evidence>[number]|undefined>((prev,e)=>!prev||Date.parse(e.at)>=Date.parse(prev.at)?e:prev,undefined);return {id:task.id,title:task.title,reported:task.status==='reported',implementationEvidence:!!latest&&latest.result!=='fail',implementationResult:latest?.result??'missing',requiredTests:required.length,requiredPassed:required.filter(c=>c.runs.at(-1)?.result==='pass').length}});
 const evidence=(d.governance?.evidence??[]).filter(e=>e.releaseId===r.id);const repos=new Set(evidence.map(e=>{const u=new URL(e.url);return repoKey('https://github.com/'+u.pathname.split('/').slice(1,3).join('/'))}).filter((x):x is string=>!!x));const expected=repoKey(d.projects.find(p=>p.id===r.projectId)?.url??'');const invalidRepoEvidence=evidence.filter(e=>{const u=new URL(e.url);return !repoKey('https://github.com/'+u.pathname.split('/').slice(1,3).join('/'))}).length;
 return {tasks,repository:expected,observedRepositories:[...repos],repositoryConsistent:invalidRepoEvidence===0&&repos.size===1&&(!expected||repos.has(expected)),invalidRepoEvidence,missingImplementation:tasks.filter(t=>!t.implementationEvidence).length,missingRequiredTest:tasks.filter(t=>!t.requiredTests).length,incompleteRequiredTest:tasks.filter(t=>t.requiredTests>0&&t.requiredPassed!==t.requiredTests).length};
}
).test(u.pathname)||!repoKey('https://github.com/'+u.pathname.split('/').slice(1,3).join('/')))throw Error('証拠分類とURLが一致しません');return value;
}
export function validateGovernance(raw:unknown,d:Pick<Data,'projects'|'releases'>):Governance{
 const x=obj(raw),releases=d.releases??[];
 const documents=arr(x.documents,1000).map(v=>{const o=obj(v),projectId=str(o.projectId,100);if(!d.projects.some(p=>p.id===projectId))throw Error('資料の作品参照が不正');
 const revisions=arr(o.revisions,200).map((v,i)=>{const r=obj(v);const a=r.approval===undefined?undefined:obj(r.approval);return {id:str(r.id,100),at:at(r.at),title:str(r.title,200),body:body(r.body),reason:str(r.reason,1000,i>0),...(a?{approval:{at:at(a.at),by:str(a.by,120),note:str(a.note,1000)}}:{})}});
 if(!revisions.length)throw Error('版がありません');unique(revisions.map(r=>r.id));return {id:str(o.id,100),projectId,revisions}});
 const evidence=arr(x.evidence,10000).map(v=>{const o=obj(v),releaseId=str(o.releaseId,100),kind=o.kind;if(kind!=='commit'&&kind!=='pr'&&kind!=='ci')throw Error('証拠分類が不正');if(!releases.some(r=>r.id===releaseId))throw Error('証拠の版参照が不正');return {id:str(o.id,100),releaseId,at:at(o.at),kind,url:githubEvidenceURL(o.url,kind),note:str(o.note,2000)} as GitEvidence});
 const changes=arr(x.changes,10000).map(v=>{const o=obj(v),releaseId=str(o.releaseId,100),kind=o.kind;if(kind!=='feature'&&kind!=='fix'&&kind!=='docs')throw Error('変更分類が不正');if(!releases.some(r=>r.id===releaseId))throw Error('変更の版参照が不正');return {id:str(o.id,100),releaseId,at:at(o.at),kind,text:str(o.text,2000)} as ChangeNote});
 unique(documents.map(x=>x.id));unique(evidence.map(x=>x.id));unique(changes.map(x=>x.id));return {documents,evidence,changes};
}
function set(d:Data,g:Governance):Data{return {...d,governance:validateGovernance(g,d)}}
export function createDocument(d:Data,projectId:string,title:string,text:string){if(!d.projects.some(p=>p.id===projectId&&!p.deleted&&!p.archived))throw Error('有効な作品を選択してください');const g=d.governance??emptyGovernance();return set(d,{...g,documents:[...g.documents,{id:uid(),projectId,revisions:[{id:uid(),at:now(),title,body:text,reason:''}]}]})}
function edit(d:Data,docId:string,fn:(x:DesignDoc)=>DesignDoc){const g=d.governance??emptyGovernance();if(!g.documents.some(x=>x.id===docId))throw Error('資料なし');return set(d,{...g,documents:g.documents.map(x=>x.id===docId?fn(x):x)})}
export function reviseDocument(d:Data,docId:string,title:string,text:string,reason:string){return edit(d,docId,x=>({...x,revisions:[...x.revisions,{id:uid(),at:now(),title,body:text,reason}]}))}
export function approveDocument(d:Data,docId:string,revisionId:string,by:string,note:string){return edit(d,docId,x=>{const r=x.revisions.at(-1)!;if(r.id!==revisionId||r.approval)throw Error('最新未承認版のみ承認可能');return {...x,revisions:x.revisions.map(v=>v.id===revisionId?{...v,approval:{at:now(),by,note}}:v)}})}
export function addGitEvidence(d:Data,releaseId:string,kind:GitEvidence['kind'],url:string,note:string){const g=d.governance??emptyGovernance();return set(d,{...g,evidence:[...g.evidence,{id:uid(),releaseId,kind,url,note,at:now()}]})}
export function addChange(d:Data,releaseId:string,kind:ChangeNote['kind'],text:string){const g=d.governance??emptyGovernance();return set(d,{...g,changes:[...g.changes,{id:uid(),releaseId,kind,text,at:now()}]})}
export function mergeGovernance(current:Governance|undefined,incoming:Governance|undefined,d:Pick<Data,'projects'|'releases'>){
 if(!current&&!incoming)return undefined;
 const a=current??emptyGovernance(),b=incoming??emptyGovernance();
 function merge<T extends {id:string}>(x:T[],y:T[]){return mergeRecords(x,y,'公式資料・証拠・変更履歴の競合')}
 return validateGovernance({documents:merge(a.documents,b.documents),evidence:merge(a.evidence,b.evidence),changes:merge(a.changes,b.changes)},d)
}
export function releaseGate(d:Data,r:Release){
 const m=releaseMetrics(d,r),e=(d.governance?.evidence??[]).filter(x=>x.releaseId===r.id),coverage=releaseEvidenceCoverage(d,r);
 const checks=[{name:'採用仕様あり',ok:r.decisionIds.length>0},{name:'全対象タスクの実装報告あり',ok:m.tasks>0&&m.reported===m.tasks&&m.dependencyConflicts===0},{name:'必須テストあり・全件合格申告',ok:r.cases.some(x=>x.required)&&m.requiredPending===0},{name:'不合格・実施不能なし',ok:m.fail+m.blocked===0},{name:'未解決不具合なし',ok:m.openBugs===0&&m.historyIssues===0},{name:'コミット・PR・CIのURL登録',ok:['commit','pr','ci'].every(k=>e.some(x=>x.kind===k))},{name:'対象タスクごとの実装証拠・必須試験',ok:coverage.tasks.length>0&&coverage.missingImplementation===0&&coverage.missingRequiredTest===0&&coverage.incompleteRequiredTest===0},{name:'GitHub証拠のリポジトリ整合性',ok:coverage.repositoryConsistent}];
 return {checks,ready:checks.every(x=>x.ok)};
}
export function releaseReport(d:Data,r:Release,notesOnly=false){
 const p=d.projects.find(x=>x.id===r.projectId),g=d.governance??emptyGovernance(),m=releaseMetrics(d,r),gate=releaseGate(d,r);
 const coverage=releaseEvidenceCoverage(d,r);
 const lines=['# '+(notesOnly?'リリースノート':'公式開発報告書')+' — '+r.name,'作品：'+(p?.name??'不明'),'出力日時：'+now(),'工程：'+r.stage,'目標：'+r.goal,'予定日：'+(r.targetDate||'未定'),'公開承認・外部検証は別途必要。','## 変更履歴',...g.changes.filter(x=>x.releaseId===r.id).map(x=>'- '+x.at+' ['+x.kind+'] '+x.text)];
 if(!notesOnly)lines.push('## 実装・品質（手動申告）','仕様 '+r.decisionIds.length+'件 / 実装報告 '+m.reported+'/'+m.tasks+' / 合格申告 '+m.pass+'/'+m.tests+' / 未実施 '+m.untested+' / 未解決不具合 '+m.openBugs,'## 参考品質ゲート',...gate.checks.map(x=>'- '+(x.ok?'充足':'未充足')+'：'+x.name),'外部CIの合否は自動確認していません。','## タスク別証拠（手動記録・未検証）',...coverage.tasks.map(t=>'- '+t.title+'：実装証拠 '+(t.implementationEvidence?'あり':'なし')+' / 最新実装証拠 '+t.implementationResult+' / 必須試験 '+t.requiredPassed+'/'+t.requiredTests),'GitHubリポジトリ整合性：'+(coverage.repositoryConsistent?'一致':'未充足'),'## GitHub証拠（URL登録・未検証）',...g.evidence.filter(x=>x.releaseId===r.id).map(x=>'- '+x.kind+' '+x.url+' — '+x.note));
 return lines.join('\n')+'\n'
}

/** Manual evidence consistency only; does not query external services or attest to implementation. */
export function releaseEvidenceCoverage(d:Data,r:Release){
 const ids=new Set(r.taskIds),rows=taskRows(d.meetings??[]).filter(x=>ids.has(x.task.id)&&x.meeting.projectId===r.projectId);
 const byTask=new Map<string,Release['cases']>();for(const c of r.cases){if(!c.taskId)continue;const list=byTask.get(c.taskId)??[];list.push(c);byTask.set(c.taskId,list)}
 const tasks=rows.map(({task})=>{const cases=byTask.get(task.id)??[],required=cases.filter(c=>c.required),latest=(task.evidence??[]).filter(e=>e.kind==='implementation').reduce<NonNullable<typeof task.evidence>[number]|undefined>((prev,e)=>!prev||Date.parse(e.at)>=Date.parse(prev.at)?e:prev,undefined);return {id:task.id,title:task.title,reported:task.status==='reported',implementationEvidence:!!latest&&latest.result!=='fail',implementationResult:latest?.result??'missing',requiredTests:required.length,requiredPassed:required.filter(c=>c.runs.at(-1)?.result==='pass').length}});
 const evidence=(d.governance?.evidence??[]).filter(e=>e.releaseId===r.id);const repos=new Set(evidence.map(e=>{const u=new URL(e.url);return repoKey('https://github.com/'+u.pathname.split('/').slice(1,3).join('/'))}).filter((x):x is string=>!!x));const expected=repoKey(d.projects.find(p=>p.id===r.projectId)?.url??'');const invalidRepoEvidence=evidence.filter(e=>{const u=new URL(e.url);return !repoKey('https://github.com/'+u.pathname.split('/').slice(1,3).join('/'))}).length;
 return {tasks,repository:expected,observedRepositories:[...repos],repositoryConsistent:invalidRepoEvidence===0&&repos.size===1&&(!expected||repos.has(expected)),invalidRepoEvidence,missingImplementation:tasks.filter(t=>!t.implementationEvidence).length,missingRequiredTest:tasks.filter(t=>!t.requiredTests).length,incompleteRequiredTest:tasks.filter(t=>t.requiredTests>0&&t.requiredPassed!==t.requiredTests).length};
}
